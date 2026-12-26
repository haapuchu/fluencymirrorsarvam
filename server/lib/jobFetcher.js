import dns from 'node:dns/promises';
import net from 'node:net';

function isPrivateOrLoopbackIp(ip) {
  if (!ip) return true;
  const normalized = String(ip).trim().toLowerCase().replace(/^\[|\]$/g, '');
  let cleanIp = normalized.startsWith('::ffff:') ? normalized.slice(7) : normalized;
  const v4Hex = normalized.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i);
  if (v4Hex) {
    const hi = parseInt(v4Hex[1], 16);
    const lo = parseInt(v4Hex[2], 16);
    cleanIp = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
  }
  if (net.isIPv4(cleanIp)) {
    const parts = cleanIp.split('.').map(Number);
    if (parts[0] === 10 || parts[0] === 127 || parts[0] === 0) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    if (parts[0] === 100 && parts[1] >= 64 && parts[1] <= 127) return true;
    return false;
  }
  return (
    cleanIp === '::1' ||
    cleanIp === '::' ||
    cleanIp.startsWith('fc') ||
    cleanIp.startsWith('fd') ||
    cleanIp.startsWith('fe80')
  );
}

function decodeHtmlEntities(str = '') {
  return str
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#x27;/gi, "'");
}

function stripHtml(html = '') {
  return decodeHtmlEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/\s+/g, ' ')
    .trim();
}

function extractMeta(html, attrName, attrValue) {
  const rx = new RegExp(`<meta[^>]+${attrName}=["']${attrValue}["'][^>]+content=["']([\\s\\S]*?)["']`, 'i');
  const rxRev = new RegExp(`<meta[^>]+content=["']([\\s\\S]*?)["'][^>]+${attrName}=["']${attrValue}["']`, 'i');
  const match = html.match(rx) || html.match(rxRev);
  return match ? decodeHtmlEntities(match[1]).trim() : '';
}

function extractJobPostingJsonLd(html) {
  const scripts = [...html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  for (const m of scripts) {
    try {
      const parsed = JSON.parse(m[1].trim());
      const items = Array.isArray(parsed) ? parsed : parsed?.['@graph'] ? parsed['@graph'] : [parsed];
      for (const item of items) {
        if (item && (item['@type'] === 'JobPosting' || (Array.isArray(item['@type']) && item['@type'].includes('JobPosting')))) {
          return {
            title: String(item.title || '').trim(),
            company: String(item.hiringOrganization?.name || '').trim(),
            description: stripHtml(String(item.description || '')),
          };
        }
      }
    } catch {
      // ignore malformed JSON-LD
    }
  }
  return null;
}

export async function validateExternalHttpUrl(rawUrl) {
  let parsedUrl;
  try {
    parsedUrl = new URL(String(rawUrl || '').trim());
  } catch {
    throw new Error('Please enter a valid URL starting with https://');
  }

  if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
    throw new Error('Only http and https URLs are supported.');
  }

  const hostLower = parsedUrl.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (hostLower === 'localhost' || hostLower.endsWith('.local')) {
    throw new Error('Local or private network URLs are not allowed.');
  }

  if (net.isIP(hostLower)) {
    if (isPrivateOrLoopbackIp(hostLower)) {
      throw new Error('Private or internal IP addresses are not allowed.');
    }
    return parsedUrl;
  }

  try {
    const records = await dns.lookup(parsedUrl.hostname, { all: true });
    if (records.some((r) => isPrivateOrLoopbackIp(r.address))) {
      throw new Error('Private or internal IP addresses are not allowed.');
    }
  } catch (err) {
    if (err.message.includes('not allowed')) throw err;
    throw new Error(`Could not resolve host "${parsedUrl.hostname}".`);
  }

  return parsedUrl;
}

export async function fetchJobPostingFromUrl(rawUrl, fetchOverride = null) {
  let currentUrl = await validateExternalHttpUrl(rawUrl);
  const hostLower = currentUrl.hostname.toLowerCase();
  const fetcher = fetchOverride || fetch;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    let response = null;
    for (let hop = 0; hop <= 3; hop += 1) {
      response = await fetcher(currentUrl.toString(), {
        signal: controller.signal,
        redirect: 'manual',
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
        },
      });

      const isRedirect = response.status >= 300 && response.status < 400;
      const location = response.headers?.get?.('location');
      if (!isRedirect || !location) break;

      if (hop === 3) {
        throw new Error('Too many redirects while reading URL.');
      }
      const nextTarget = new URL(location, currentUrl).toString();
      currentUrl = await validateExternalHttpUrl(nextTarget);
    }

    const html = (await response.text()).slice(0, 500000);
    const isLinkedIn = hostLower.includes('linkedin.com');
    const authWallDetected =
      response.status === 999 ||
      response.status === 401 ||
      response.status === 403 ||
      /authwall|sign in to view|join linkedin|security verification/i.test(html.slice(0, 5000));

    const jsonLd = extractJobPostingJsonLd(html);
    const titleTag = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '';
    const ogTitle = extractMeta(html, 'property', 'og:title');
    const ogDesc = extractMeta(html, 'property', 'og:description') || extractMeta(html, 'name', 'description');

    const title = jsonLd?.title || ogTitle || decodeHtmlEntities(titleTag).trim();
    const company = jsonLd?.company || '';
    const bodyText = jsonLd?.description || stripHtml(html);

    let combinedText = '';
    if (jsonLd?.description && jsonLd.description.length > 80) {
      combinedText = `${title ? `Role: ${title}\n` : ''}${company ? `Company: ${company}\n` : ''}${jsonLd.description}`;
    } else if (!authWallDetected && bodyText.length > 140) {
      combinedText = `${title ? `Role: ${title}\n` : ''}${ogDesc ? `${ogDesc}\n\n` : ''}${bodyText}`;
    } else if (ogDesc && ogDesc.length > 50 && !/sign in|log in|join linkedin/i.test(ogDesc)) {
      combinedText = `${title ? `Role: ${title}\n` : ''}${ogDesc}`;
    }

    if (!combinedText || combinedText.length < 60) {
      return {
        fetched: false,
        requiresManualPaste: true,
        url: currentUrl.toString(),
        title: title && !/sign in|linkedin login/i.test(title) ? title : '',
        company,
        jobText: '',
        message: isLinkedIn
          ? 'LinkedIn requires sign-in to read full job details directly. Please copy-paste the job description text below.'
          : 'Could not extract full job text from this URL. Please copy-paste the job description below.',
      };
    }

    return {
      fetched: true,
      requiresManualPaste: false,
      url: currentUrl.toString(),
      title: title.slice(0, 160),
      company: company.slice(0, 100),
      jobText: combinedText.slice(0, 6000),
      message: `Loaded job details${title ? ` for "${title.slice(0, 70)}"` : ''}.`,
    };
  } catch (err) {
    if (String(err?.message || '').includes('not allowed') || String(err?.message || '').includes('redirects')) {
      throw err;
    }
    return {
      fetched: false,
      requiresManualPaste: true,
      url: currentUrl.toString(),
      title: '',
      company: '',
      jobText: '',
      message:
        err.name === 'AbortError'
          ? 'Job link timed out. Paste the job description text below.'
          : 'Could not read the remote job page directly. Paste the job description text below.',
    };
  } finally {
    clearTimeout(timeout);
  }
}
