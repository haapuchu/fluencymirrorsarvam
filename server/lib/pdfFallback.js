import zlib from 'node:zlib';

/**
 * Lightweight zero-dependency fallback PDF text extractor used only when
 * Sarvam Document AI (Sarvam Vision) is unavailable or running without an API key.
 * Supports FlateDecode and ASCII85Decode streams as well as uncompressed PDF text blocks.
 */

function decodeAscii85(input) {
  let clean = '';
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (ch === '~' && input[i + 1] === '>') break;
    if (ch === '<' && input[i + 1] === '~') {
      i += 1;
      continue;
    }
    if (!/\s/.test(ch)) clean += ch;
  }

  const out = [];
  let i = 0;
  while (i < clean.length) {
    if (clean[i] === 'z') {
      out.push(0, 0, 0, 0);
      i += 1;
      continue;
    }
    const remaining = clean.length - i;
    const take = Math.min(5, remaining);
    if (take < 2) break;
    const digits = [];
    for (let j = 0; j < take; j += 1) {
      digits.push(clean.charCodeAt(i + j) - 33);
    }
    while (digits.length < 5) digits.push(84);

    let val = 0;
    for (const d of digits) {
      val = val * 85 + d;
    }

    const bytes = [
      (val >>> 24) & 0xff,
      (val >>> 16) & 0xff,
      (val >>> 8) & 0xff,
      val & 0xff,
    ];
    for (let b = 0; b < take - 1; b += 1) {
      out.push(bytes[b]);
    }
    i += take;
  }
  return Buffer.from(out);
}

function unescapePdfString(str) {
  return str
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, ' ')
    .replace(/\\t/g, ' ')
    .replace(/\\\(/g, '(')
    .replace(/\\\)/g, ')')
    .replace(/\\\\/g, '\\')
    .replace(/\\([0-7]{1,3})/g, (_, oct) => String.fromCharCode(parseInt(oct, 8)));
}

function extractTextTokens(decodedStr) {
  const parts = [];
  const tjArray = decodedStr.match(/\[[^\]]*\]\s*TJ/g) || [];
  for (const block of tjArray) {
    const inner = block.match(/\((?:\\.|[^\\)])*\)/g) || [];
    const chunk = inner.map((lit) => unescapePdfString(lit.slice(1, -1))).join('');
    if (chunk.trim()) parts.push(chunk);
  }

  const tjSingles = decodedStr.match(/\((?:\\.|[^\\)])*\)\s*Tj/g) || [];
  for (const single of tjSingles) {
    const m = single.match(/\((?:\\.|[^\\)])*\)/);
    if (m) parts.push(unescapePdfString(m[0].slice(1, -1)));
  }

  return parts.join(' ');
}

export function extractFallbackPdfText(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 8) {
    throw new Error('INVALID_PDF');
  }
  const header = buffer.subarray(0, 8).toString('latin1');
  if (!header.includes('%PDF-')) {
    throw new Error('INVALID_PDF');
  }

  const raw = buffer.toString('latin1');
  const extractedChunks = [];

  let cursor = 0;
  while (cursor < raw.length) {
    const streamIdx = raw.indexOf('stream', cursor);
    if (streamIdx === -1) break;

    const dictHeader = raw.slice(Math.max(0, streamIdx - 320), streamIdx);
    let dataStart = streamIdx + 6;
    if (raw[dataStart] === '\r' && raw[dataStart + 1] === '\n') dataStart += 2;
    else if (raw[dataStart] === '\n' || raw[dataStart] === '\r') dataStart += 1;

    const endIdx = raw.indexOf('endstream', dataStart);
    if (endIdx === -1) break;

    const streamBuf = buffer.subarray(dataStart, endIdx);
    const hasAscii85 = /ASCII85Decode/i.test(dictHeader);
    const hasFlate = /FlateDecode/i.test(dictHeader);

    let working = streamBuf;
    if (hasAscii85) {
      try {
        working = decodeAscii85(working.toString('latin1'));
      } catch {
        // fallback cleanly
      }
    }

    if (hasFlate) {
      try {
        const inflated = zlib.inflateSync(working).toString('latin1');
        const txt = extractTextTokens(inflated);
        if (txt.trim()) extractedChunks.push(txt);
      } catch {
        try {
          const inflated = zlib.inflateRawSync(working).toString('latin1');
          const txt = extractTextTokens(inflated);
          if (txt.trim()) extractedChunks.push(txt);
        } catch {
          // non-deflate stream
        }
      }
    } else {
      const txt = extractTextTokens(working.toString('latin1'));
      if (txt.trim()) extractedChunks.push(txt);
    }

    cursor = endIdx + 9;
  }

  const combined = extractedChunks.join(' ').replace(/\s+/g, ' ').trim();
  if (combined.length >= 20) {
    return combined;
  }

  const asciiFallback = raw.replace(/[^\x20-\x7E\n]+/g, ' ').replace(/\s+/g, ' ').trim();
  return asciiFallback.length >= 40 ? asciiFallback : '';
}
