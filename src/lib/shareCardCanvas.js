import QRCode from 'qrcode';
import { computeEarnedTier } from './storage.js';

const DEFAULT_QR_URL = 'https://fluencymirrorsarvam.onrender.com';

const LANGUAGE_BADGE_MAP = {
  codemix: 'EN + HINGLISH',
  'en-IN': 'INDIAN ENGLISH',
  'hi-IN': 'HINDI',
  'ta-IN': 'TAMIL + EN',
  'te-IN': 'TELUGU + EN',
  'kn-IN': 'KANNADA + EN',
  'bn-IN': 'BENGALI + EN',
  'mr-IN': 'MARATHI + EN',
  'gu-IN': 'GUJARATI + EN',
  'ml-IN': 'MALAYALAM + EN',
  'pa-IN': 'PUNJABI + EN',
  'od-IN': 'ODIA + EN',
};

function resolveLanguageBadge(code = 'codemix') {
  return LANGUAGE_BADGE_MAP[code] || String(code || 'CODEMIX').toUpperCase();
}

function drawQrMatrix(ctx, { url = DEFAULT_QR_URL, x, y, size = 46, fg = '#F5F3EE', bg = '#090B0F', isTransparent = false }) {
  try {
    const qr = QRCode.create(url, { errorCorrectionLevel: 'M' });
    const count = qr.modules.size;
    const quiet = 1;
    const cell = size / (count + quiet * 2);

    ctx.save();
    clearCtxShadow(ctx);
    if (isTransparent) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
      drawRoundedRect(ctx, x, y, size, size, 4);
      ctx.fill();
      ctx.fillStyle = '#090B0F';
    } else {
      ctx.fillStyle = bg;
      ctx.fillRect(x, y, size, size);
      ctx.fillStyle = fg;
    }

    for (let r = 0; r < count; r += 1) {
      for (let c = 0; c < count; c += 1) {
        if (qr.modules.get(r, c)) {
          const mx = x + (c + quiet) * cell;
          const my = y + (r + quiet) * cell;
          ctx.fillRect(mx, my, Math.ceil(cell), Math.ceil(cell));
        }
      }
    }
    ctx.restore();
  } catch {
    // Skip QR cleanly if encoding fails
  }
}

function drawWeekDots(ctx, { rightX, centerY, weekActivity = null, streakDays = 1, palette, fontMono, compact = false }) {
  const days =
    Array.isArray(weekActivity) && weekActivity.length === 7
      ? weekActivity
      : ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((lbl, idx) => ({
          shortLabel: lbl,
          count: idx >= 7 - Math.min(7, streakDays) ? 1 : 0,
          isToday: idx === 6,
        }));

  const step = compact ? 13 : 16;
  const r = compact ? 2.6 : 3.1;
  const totalW = (days.length - 1) * step;
  const startX = rightX - totalW;

  ctx.save();
  clearCtxShadow(ctx);
  ctx.font = `500 ${compact ? 7.5 : 8.5}px ${fontMono}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';

  days.forEach((d, idx) => {
    const cx = startX + idx * step;
    const active = Number(d?.count || 0) > 0;
    const isToday = Boolean(d?.isToday);
    ctx.beginPath();
    ctx.arc(cx, centerY - (compact ? 3 : 3.5), r, 0, Math.PI * 2);
    if (active) {
      ctx.fillStyle = palette.accentCrisp;
      ctx.fill();
    } else {
      ctx.strokeStyle = isToday ? palette.accentWarm : palette.hairline;
      ctx.lineWidth = isToday ? 1.3 : 1;
      ctx.stroke();
    }

    const ch = String(d?.shortLabel || '').charAt(0).toUpperCase() || '·';
    ctx.fillStyle = active ? palette.ink : palette.faint;
    ctx.fillText(ch, cx, centerY + (compact ? 2.5 : 3.5));
  });

  ctx.restore();
  return totalW + r * 2;
}

function drawMotifDivider(ctx, { x1, x2, y, motifImg, color, isTransparent = false, motifWidth = 96 }) {
  if (!motifImg || !motifImg.naturalWidth) {
    drawHairlineH(ctx, x1, x2, y, color);
    return;
  }
  const cx = (x1 + x2) / 2;
  const gapHalf = motifWidth / 2 + 18;
  drawHairlineH(ctx, x1, Math.max(x1, cx - gapHalf), y, color);
  drawHairlineH(ctx, Math.min(x2, cx + gapHalf), x2, y, color);

  ctx.save();
  clearCtxShadow(ctx);
  ctx.globalAlpha = isTransparent ? 0.52 : 0.42;
  const mh = Math.round((motifWidth * motifImg.naturalHeight) / motifImg.naturalWidth);
  ctx.drawImage(motifImg, cx - motifWidth / 2, y - mh / 2, motifWidth, mh);
  ctx.restore();
}

const imageCache = new Map();
let cachedGrainDark = null;
let cachedGrainLight = null;
let fontsReadyPromise = null;

function drawCoverImage(ctx, img, targetW, targetH) {
  const iw = img?.naturalWidth || img?.width || 0;
  const ih = img?.naturalHeight || img?.height || 0;
  if (!iw || !ih) return;
  const imgRatio = iw / ih;
  const targetRatio = targetW / targetH;
  let sx = 0;
  let sy = 0;
  let sw = iw;
  let sh = ih;
  if (imgRatio > targetRatio) {
    sw = ih * targetRatio;
    sx = (iw - sw) / 2;
  } else {
    sh = iw / targetRatio;
    sy = (ih - sh) / 2;
  }
  ctx.save();
  clearCtxShadow(ctx);
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
  ctx.restore();
}

function getGrainTile(isDark) {
  if (typeof document === 'undefined') return null;
  if (isDark && cachedGrainDark) return cachedGrainDark;
  if (!isDark && cachedGrainLight) return cachedGrainLight;

  const size = 160;
  const tile = document.createElement('canvas');
  tile.width = size;
  tile.height = size;
  const tctx = tile.getContext('2d');
  const img = tctx.createImageData(size, size);
  const data = img.data;
  // Deterministic LCG so exports stay identical across re-renders
  let seed = isDark ? 1337 : 4201;
  for (let i = 0; i < data.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const v = (seed >>> 24) & 255;
    const tone = isDark ? 255 : 30;
    data[i] = tone;
    data[i + 1] = tone;
    data[i + 2] = tone;
    data[i + 3] = Math.round((v / 255) * (isDark ? 9 : 11));
  }
  tctx.putImageData(img, 0, 0);
  if (isDark) cachedGrainDark = tile;
  else cachedGrainLight = tile;
  return tile;
}

function formatEditorialDate(dateInput) {
  const d = dateInput ? new Date(dateInput) : new Date();
  if (Number.isNaN(d.getTime())) return '';
  const day = String(d.getDate()).padStart(2, '0');
  const month = d.toLocaleString('en-US', { month: 'short' }).toUpperCase();
  const year = d.getFullYear();
  return `${day} ${month} ${year}`;
}

function extractFlaggedWordSet(events = []) {
  const set = new Set();
  if (!Array.isArray(events)) return set;
  for (const ev of events) {
    if (!ev || ev.kind === 'freeze') continue;
    const raw = String(ev.word || '').toLowerCase().replace(/[^a-z0-9\u0900-\u097f]+/gi, '').trim();
    if (raw) set.add(raw);
  }
  return set;
}

function drawAnnotatedSerifLines(ctx, { text, x, y, maxWidth, maxLines, lineHeight, baseColor, highlightColor, flaggedWords }) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return 0;

  const lines = [];
  let lineTokens = [];
  let lineText = '';

  const pushWrapped = (rawWord) => {
    const clean = rawWord.toLowerCase().replace(/[^a-z0-9\u0900-\u097f]+/gi, '');
    const isHit = Boolean(clean && flaggedWords && flaggedWords.has(clean));
    return { text: rawWord, isHit };
  };

  for (let i = 0; i < words.length; i += 1) {
    const candidate = lineText ? `${lineText} ${words[i]}` : words[i];
    if (ctx.measureText(candidate).width <= maxWidth || lineTokens.length === 0) {
      lineTokens.push(pushWrapped(words[i]));
      lineText = candidate;
    } else {
      lines.push(lineTokens);
      if (lines.length === maxLines - 1) {
        const restTokens = words.slice(i).map(pushWrapped);
        let assembled = restTokens.map((t) => t.text).join(' ');
        if (ctx.measureText(assembled).width > maxWidth) {
          let kept = [...restTokens];
          while (kept.length > 1) {
            kept.pop();
            const probe = `${kept.map((t) => t.text).join(' ')}…`;
            if (ctx.measureText(probe).width <= maxWidth) {
              kept[kept.length - 1] = {
                ...kept[kept.length - 1],
                text: `${kept[kept.length - 1].text}…`,
              };
              lines.push(kept);
              kept = null;
              break;
            }
          }
          if (kept) lines.push([{ text: `${restTokens[0].text}…`, isHit: restTokens[0].isHit }]);
        } else {
          lines.push(restTokens);
        }
        lineTokens = [];
        break;
      }
      lineTokens = [pushWrapped(words[i])];
      lineText = words[i];
    }
  }
  if (lineTokens.length > 0 && lines.length < maxLines) {
    lines.push(lineTokens);
  }

  const spaceW = ctx.measureText(' ').width;
  lines.forEach((tokens, lineIdx) => {
    let cx = x;
    const ly = y + lineIdx * lineHeight;
    tokens.forEach((tok, tokIdx) => {
      const display = tokIdx === 0 && lineIdx === 0
        ? `“${tok.text}`
        : tokIdx === tokens.length - 1 && lineIdx === lines.length - 1 && !tok.text.endsWith('…')
          ? `${tok.text}”`
          : tok.text;
      const w = ctx.measureText(display).width;
      ctx.fillStyle = tok.isHit ? highlightColor : baseColor;
      ctx.fillText(display, cx, ly);
      if (tok.isHit) {
        const core = tok.text.replace(/^“|”$|…$/g, '');
        const coreW = ctx.measureText(core).width;
        const leadW = display.startsWith('“') ? ctx.measureText('“').width : 0;
        drawSharpRect(ctx, cx + leadW, ly + lineHeight * 0.78, coreW, 1, highlightColor);
      }
      cx += w + spaceW;
    });
  });

  return lines.length;
}

function drawPreambleRuler(ctx, { x, y, w, dur1, ttp1, dur2, ttp2, palette, fontMono, compact = false }) {
  const maxDur = Math.max(12, dur1 || 0, dur2 || 0, ttp1 || 0, ttp2 || 0);
  const ratio = ttp1 > 0 && ttp2 > 0 ? ttp1 / ttp2 : 0;
  const speedTag = ratio >= 1.5 ? `${ratio.toFixed(1)}× faster to point` : ttp1 > ttp2 ? `-${(ttp1 - ttp2).toFixed(1)}s preamble` : 'opening pace';
  const labelSize = compact ? 9.5 : 10.5;
  const barH = compact ? 6 : 8;

  ctx.font = `500 ${labelSize}px ${fontMono}`;
  ctx.fillStyle = palette.faint;
  ctx.textBaseline = 'top';
  drawTrackedText(ctx, 'TIME BEFORE POINT', x, y, 1.3);
  ctx.textAlign = 'right';
  ctx.fillStyle = palette.accentCrisp;
  ctx.fillText(speedTag, x + w, y);
  ctx.textAlign = 'left';

  const row1Y = y + (compact ? 17 : 20);
  const totalW1 = Math.max(14, (Math.max(ttp1, dur1 || ttp1) / maxDur) * w);
  const preW1 = Math.max(4, Math.min(totalW1, (ttp1 / maxDur) * w));
  drawSharpRect(ctx, x, row1Y, totalW1, barH, palette.barTrack);
  if (ttp1 > 0) drawSharpRect(ctx, x, row1Y, preW1, barH, palette.accentWarm);

  const row2Y = row1Y + barH + (compact ? 6 : 8);
  const totalW2 = Math.max(14, (Math.max(ttp2, dur2 || ttp2) / maxDur) * w);
  const preW2 = Math.max(4, Math.min(totalW2, (ttp2 / maxDur) * w));
  drawSharpRect(ctx, x, row2Y, totalW2, barH, palette.barTrack);
  if (ttp2 > 0) drawSharpRect(ctx, x, row2Y, preW2, barH, palette.accentCrisp);

  return row2Y + barH;
}

function loadSameOriginImage(src) {
  if (!src) return Promise.resolve(null);
  if (imageCache.has(src)) return imageCache.get(src);
  const promise = new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
  imageCache.set(src, promise);
  return promise;
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function clearCtxShadow(ctx) {
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
}

function drawSharpRect(ctx, x, y, w, h, fill) {
  ctx.save();
  clearCtxShadow(ctx);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}

function drawHairlineH(ctx, x1, x2, y, color) {
  ctx.save();
  clearCtxShadow(ctx);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x1, y + 0.5);
  ctx.lineTo(x2, y + 0.5);
  ctx.stroke();
  ctx.restore();
}

function drawHairlineV(ctx, x, y1, y2, color) {
  ctx.save();
  clearCtxShadow(ctx);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + 0.5, y1);
  ctx.lineTo(x + 0.5, y2);
  ctx.stroke();
  ctx.restore();
}

function drawTrackedText(ctx, text, x, y, tracking = 1.6, align = 'left') {
  const str = String(text || '');
  if (!str) return 0;
  ctx.save();
  let totalW = 0;
  const widths = [];
  for (let i = 0; i < str.length; i += 1) {
    const w = ctx.measureText(str[i]).width;
    widths.push(w);
    totalW += w + (i < str.length - 1 ? tracking : 0);
  }
  let cx = align === 'right' ? x - totalW : align === 'center' ? x - totalW / 2 : x;
  ctx.textAlign = 'left';
  for (let i = 0; i < str.length; i += 1) {
    ctx.fillText(str[i], cx, y);
    cx += widths[i] + tracking;
  }
  ctx.restore();
  return totalW;
}

function truncateToLines(ctx, text, maxWidth, maxLines) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lines = [];
  let line = '';

  for (let i = 0; i < words.length; i += 1) {
    const candidate = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(candidate).width <= maxWidth) {
      line = candidate;
    } else {
      if (line) lines.push(line);
      line = words[i];
      if (lines.length === maxLines - 1) {
        const rest = words.slice(i + 1).join(' ');
        let fullLast = rest ? `${line} ${rest}` : line;
        if (ctx.measureText(fullLast).width > maxWidth) {
          while (fullLast.length > 8 && ctx.measureText(`${fullLast}…`).width > maxWidth) {
            fullLast = fullLast.slice(0, -1).trimEnd();
          }
          fullLast = `${fullLast}…`;
        }
        lines.push(fullLast);
        return lines;
      }
    }
  }
  if (line && lines.length < maxLines) lines.push(line);
  return lines;
}

function buildPrecisionSpectrum(card, attemptNum, count) {
  const a = attemptNum === 1 ? card?.attempt1 || {} : card?.attempt2 || {};
  const dur = Math.max(12, Number(a.durationSec || (attemptNum === 1 ? 38 : 27)));
  const events = Array.isArray(a.events) ? a.events : [];
  const ttp = Number(a.timeToPointSec || (attemptNum === 1 ? 15 : 2));

  return Array.from({ length: count }, (_, idx) => {
    const t = ((idx + 0.5) / count) * dur;
    if (attemptNum === 1) {
      const freezeHit = events.some(
        (ev) => ev?.kind === 'freeze' && Math.abs(t - Number(ev.timestampSec || 0)) < 1.15
      );
      if (freezeHit) return { h: 0.06, kind: 'freeze' };

      const fillerHit = events.some(
        (ev) => ev?.kind !== 'freeze' && Math.abs(t - Number(ev.timestampSec || 0)) < 0.72
      );
      if (fillerHit) {
        const spike = 0.64 + 0.28 * Math.abs(Math.sin(idx * 1.4));
        return { h: Math.min(0.95, spike), kind: 'filler' };
      }

      const inPreamble = t < Math.min(dur * 0.45, ttp);
      const rough =
        (inPreamble ? 0.24 : 0.38) +
        0.22 * Math.abs(Math.sin(idx * 0.67)) +
        0.18 * Math.abs(Math.cos(idx * 1.31)) +
        (idx % 7 === 0 ? 0.08 : 0);
      return { h: Math.max(0.12, Math.min(0.84, rough)), kind: 'normal' };
    }

    // Attempt 2: poised, rhythmic editorial waveform envelope
    const edgeFade = Math.sin(((idx + 1) / (count + 1)) * Math.PI);
    const cadence =
      0.34 +
      0.28 * edgeFade +
      0.16 * Math.sin(idx * 0.42) +
      0.12 * Math.cos(idx * 0.85);
    return { h: Math.max(0.16, Math.min(0.92, cadence)), kind: 'crisp' };
  });
}

function drawPrecisionWaveform(ctx, { x, y, w, h, bars, palette, attemptNum }) {
  const count = bars.length;
  const step = w / count;
  const tickW = Math.max(1.5, Math.min(2.2, step * 0.48));
  const midY = y + h / 2;

  ctx.save();
  clearCtxShadow(ctx);

  // Fine center zero-crossing axis
  drawHairlineH(ctx, x, x + w, midY, palette.axisLine);

  for (let i = 0; i < count; i += 1) {
    const b = bars[i];
    const bx = x + i * step + (step - tickW) / 2;
    const bh = Math.max(2, b.h * (h - 4));
    const by = midY - bh / 2;

    if (attemptNum === 1) {
      if (b.kind === 'freeze') {
        ctx.fillStyle = palette.freeze;
        ctx.fillRect(bx, midY - 1, tickW, 2);
        continue;
      }
      ctx.fillStyle = b.kind === 'filler' ? palette.accentWarm : palette.waveMuted;
    } else {
      ctx.fillStyle = palette.accentCrisp;
    }

    ctx.fillRect(bx, by, tickW, bh);
  }
  ctx.restore();
}

function getEditorialPalette(theme) {
  if (theme === 'ivory') {
    return {
      isDark: false,
      isTransparent: false,
      bg: '#F5F2EB',
      ink: '#161614',
      muted: '#5C5951',
      faint: '#8A857A',
      hairline: 'rgba(22, 22, 20, 0.11)',
      axisLine: 'rgba(22, 22, 20, 0.08)',
      waveMuted: 'rgba(22, 22, 20, 0.25)',
      accentCrisp: '#047857',
      accentWarm: '#B45309',
      freeze: '#BE123C',
      cobalt: '#1D4ED8',
      barTrack: 'rgba(22, 22, 20, 0.09)',
      logoSrc: '/assets/icons/sarvam-logo-black.svg',
      wordmarkSrc: '/assets/icons/sarvam-wordmark-black.svg',
      motifSrc: '/assets/icons/sarvam-motif-ink.svg',
      textShadow: false,
    };
  }
  if (theme === 'transparent') {
    return {
      isDark: true,
      isTransparent: true,
      bg: 'transparent',
      ink: '#FFFFFF',
      muted: 'rgba(255, 255, 255, 0.86)',
      faint: 'rgba(255, 255, 255, 0.68)',
      hairline: 'rgba(255, 255, 255, 0.26)',
      axisLine: 'rgba(255, 255, 255, 0.18)',
      waveMuted: 'rgba(255, 255, 255, 0.44)',
      accentCrisp: '#6EE7B7',
      accentWarm: '#FCD34D',
      freeze: '#FDA4AF',
      cobalt: '#93C5FD',
      barTrack: 'rgba(255, 255, 255, 0.20)',
      logoSrc: '/assets/icons/sarvam-logo-white.svg',
      wordmarkSrc: '/assets/icons/sarvam-wordmark-white.svg',
      motifSrc: '/assets/icons/sarvam-motif.svg',
      textShadow: true,
    };
  }
  // Obsidian Noir (default)
  return {
    isDark: true,
    isTransparent: false,
    bg: '#090B0F',
    ink: '#F5F3EE',
    muted: '#A3A098',
    faint: '#6B6A64',
    hairline: 'rgba(255, 255, 255, 0.10)',
    axisLine: 'rgba(255, 255, 255, 0.08)',
    waveMuted: 'rgba(245, 243, 238, 0.24)',
    accentCrisp: '#34D399',
    accentWarm: '#E2B75B',
    freeze: '#FB7185',
    cobalt: '#7DD3FC',
    barTrack: 'rgba(255, 255, 255, 0.09)',
    logoSrc: '/assets/icons/sarvam-logo-white.svg',
    wordmarkSrc: '/assets/icons/sarvam-wordmark-white.svg',
    motifSrc: '/assets/icons/sarvam-motif.svg',
    textShadow: false,
  };
}

export async function renderShareCardToCanvas(
  canvas,
  card,
  {
    format = 'landscape',
    theme = 'obsidian',
    speakerHandle = '',
    heroStat = 'prism',
    hideTranscript = false,
    showHashtag = true,
    showQr = true,
    qrUrl = DEFAULT_QR_URL,
    backdropImage = null,
    backdropScrim = 0.56,
  } = {}
) {
  if (!canvas || !card) return;
  if (typeof document !== 'undefined' && document.fonts) {
    if (!fontsReadyPromise) {
      fontsReadyPromise = Promise.allSettled([
        document.fonts.load('400 24px "Instrument Serif"'),
        document.fonts.load('italic 400 18px "Instrument Serif"'),
        document.fonts.load('600 96px "Geist"'),
        document.fonts.load('500 12px "Geist Mono"'),
        document.fonts.ready,
      ]);
    }
    try {
      await fontsReadyPromise;
    } catch {
      // Ignore font readiness rejections cleanly.
    }
  }

  const W = format === 'portrait' || format === 'square' ? 1080 : 1200;
  const H = format === 'portrait' ? 1350 : format === 'square' ? 1080 : 630;
  const scale = 2;
  if (canvas.width !== W * scale) canvas.width = W * scale;
  if (canvas.height !== H * scale) canvas.height = H * scale;

  const ctx = canvas.getContext('2d');
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, W, H);

  const hasPhotoBackdrop = Boolean(
    backdropImage && (backdropImage.naturalWidth || backdropImage.width) > 0
  );
  const p = getEditorialPalette(hasPhotoBackdrop ? 'transparent' : theme);
  const [logoImg, wordmarkImg, motifImg] = await Promise.all([
    loadSameOriginImage(p.logoSrc),
    loadSameOriginImage(p.wordmarkSrc),
    loadSameOriginImage(p.motifSrc),
  ]);

  const INDIC_FALLBACK = '"Noto Sans Devanagari", "Noto Sans Tamil", "Noto Sans Telugu", "Noto Sans Kannada", "Noto Sans Bengali", "Noto Sans Gujarati", "Noto Sans Malayalam", "Noto Sans Gurmukhi", "Noto Sans Oriya"';
  const FONT_SERIF = `"Instrument Serif", ${INDIC_FALLBACK}, Georgia, "Times New Roman", serif`;
  const FONT_SANS = `"Geist", ${INDIC_FALLBACK}, system-ui, -apple-system, sans-serif`;
  const FONT_MONO = `"Geist Mono", ${INDIC_FALLBACK}, ui-monospace, Consolas, monospace`;

  if (hasPhotoBackdrop) {
    drawCoverImage(ctx, backdropImage, W, H);
    const scrimAlpha = Math.max(0.2, Math.min(0.85, Number(backdropScrim) || 0.56));
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, `rgba(9, 11, 15, ${scrimAlpha.toFixed(2)})`);
    grad.addColorStop(1, `rgba(9, 11, 15, ${Math.min(0.92, scrimAlpha + 0.16).toFixed(2)})`);
    ctx.save();
    clearCtxShadow(ctx);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.52)';
    ctx.shadowBlur = 9;
    ctx.shadowOffsetY = 1;
  } else if (!p.isTransparent) {
    ctx.fillStyle = p.bg;
    ctx.fillRect(0, 0, W, H);

    if (p.isDark) {
      // Very restraint atmospheric lighting — subtle corner warmth, zero neon glow
      const gTop = ctx.createRadialGradient(W * 0.85, H * 0.08, 10, W * 0.85, H * 0.08, W * 0.55);
      gTop.addColorStop(0, 'rgba(52, 211, 153, 0.065)');
      gTop.addColorStop(1, 'rgba(9, 11, 15, 0)');
      ctx.fillStyle = gTop;
      ctx.fillRect(0, 0, W, H);

      const gBot = ctx.createRadialGradient(W * 0.12, H * 0.9, 10, W * 0.12, H * 0.9, W * 0.5);
      gBot.addColorStop(0, 'rgba(226, 183, 91, 0.045)');
      gBot.addColorStop(1, 'rgba(9, 11, 15, 0)');
      ctx.fillStyle = gBot;
      ctx.fillRect(0, 0, W, H);
    } else {
      // Archival paper subtle vignette
      const gPaper = ctx.createRadialGradient(W * 0.5, H * 0.4, W * 0.15, W * 0.5, H * 0.4, W * 0.85);
      gPaper.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
      gPaper.addColorStop(1, 'rgba(228, 222, 210, 0.28)');
      ctx.fillStyle = gPaper;
      ctx.fillRect(0, 0, W, H);
    }

    // Subtle analog film / cotton-paper grain (skipped on transparent overlay)
    const grainTile = getGrainTile(p.isDark);
    if (grainTile) {
      const pattern = ctx.createPattern(grainTile, 'repeat');
      if (pattern) {
        ctx.save();
        ctx.fillStyle = pattern;
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
      }
    }
  } else {
    // Keep text readable over photos without muddying hairlines or waveform ticks.
    ctx.shadowColor = 'rgba(0, 0, 0, 0.52)';
    ctx.shadowBlur = 9;
    ctx.shadowOffsetY = 1;
  }

  const a1 = card.attempt1 || {};
  const a2 = card.attempt2 || {};
  const p1 = Number(a1.prismScore || 0);
  const p2 = Number(a2.prismScore || 0);
  const prismDelta = Math.round(p2 - p1);
  const ttp1 = Number(a1.timeToPointSec || 0);
  const ttp2 = Number(a2.timeToPointSec || 0);
  const ttpSaved = Number((ttp1 - ttp2).toFixed(1));
  const cpm1 = Number(a1.crutchesPerMin || 0);
  const cpm2 = Number(a2.crutchesPerMin || 0);
  const f1 = Number(a1.freezeCount || 0);
  const f2 = Number(a2.freezeCount || 0);
  const tier = computeEarnedTier(card);
  const streakDays = Math.max(1, Number(card.streakDays || 1));
  const repNumber = Math.max(1, Number(card.repNumber || streakDays || 1));
  const repLabel = `REP #${String(repNumber).padStart(3, '0')}`;
  const dateLabel = formatEditorialDate(card.createdAt);
  const keytermsCov = a2.keytermCoverage || a1.keytermCoverage || null;
  const flaggedWords = extractFlaggedWordSet(a1.events);
  const speedRatio = ttp1 > 0 && ttp2 > 0 ? (ttp1 / ttp2).toFixed(1) : null;
  const cpmDiff = Number((cpm2 - cpm1).toFixed(1));
  const heroMetric =
    heroStat === 'time'
      ? {
          eyebrow: `${repLabel}${dateLabel ? `  ·  ${dateLabel}` : ''}`,
          main: ttpSaved > 0 ? `-${ttpSaved.toFixed(1)}` : `${ttp2.toFixed(1)}`,
          unit: 's',
          sub:
            speedRatio && Number(speedRatio) >= 1.5
              ? `Time to Point  ${ttp1}s → ${ttp2}s  (${speedRatio}× faster)`
              : `Time to Point  ${ttp1}s → ${ttp2}s`,
          subColor: p.accentCrisp,
        }
      : heroStat === 'fillers'
        ? {
            eyebrow: `${repLabel}${dateLabel ? `  ·  ${dateLabel}` : ''}`,
            main: cpm2.toFixed(1),
            unit: '/min',
            sub: `Crutches/min  ${cpm1.toFixed(1)} → ${cpm2.toFixed(1)}  (${cpmDiff > 0 ? '+' : ''}${cpmDiff}/min)`,
            subColor: cpmDiff <= 0 ? p.accentCrisp : p.accentWarm,
          }
        : {
            eyebrow: `${repLabel}${dateLabel ? `  ·  ${dateLabel}` : ''}`,
            main: String(p2),
            unit: '/100',
            sub: `Sarvam Prism  ${p1} → ${p2}  (${prismDelta >= 0 ? '+' : ''}${prismDelta} pts)`,
            subColor: prismDelta >= 0 ? p.accentCrisp : p.accentWarm,
          };
  const rawHandle = String(speakerHandle || '').trim();
  const cleanHandle = rawHandle.replace(/^@+/, '').trim();
  const displayHandle = cleanHandle.length >= 2 ? `@${cleanHandle}` : '';

  const rubric1 = a1.prism || {};
  const rubric2 = a2.prism || {};
  const toFiniteScore = (val) => {
    if (val === null || val === undefined || val === '') return null;
    const n = Number(val);
    return Number.isFinite(n) ? n : null;
  };
  const dims = [];
  const d1 = toFiniteScore(rubric1?.directness?.score);
  const d2 = toFiniteScore(rubric2?.directness?.score);
  if (d2 !== null) dims.push({ label: 'DIRECTNESS', v1: d1, v2: d2 });
  const s1 = toFiniteScore(rubric1?.structure?.score);
  const s2 = toFiniteScore(rubric2?.structure?.score);
  if (s2 !== null) dims.push({ label: 'STRUCTURE', v1: s1, v2: s2 });
  const fc1 = toFiniteScore(rubric1?.filler_control?.score);
  const fc2 = toFiniteScore(rubric2?.filler_control?.score);
  if (fc2 !== null) dims.push({ label: 'FILLER CONTROL', v1: fc1, v2: fc2 });
  if (typeof rubric2?.pressure_recovery?.recovered === 'boolean') {
    const rec1 =
      typeof rubric1?.pressure_recovery?.recovered === 'boolean'
        ? rubric1.pressure_recovery.recovered
          ? 4.5
          : 2.0
        : null;
    dims.push({
      label: 'RECOVERY',
      v1: rec1,
      v2: rubric2.pressure_recovery.recovered ? 4.8 : 2.8,
      isBool: true,
      recovered: rubric2.pressure_recovery.recovered,
    });
  }

  const rawQuoteText = hideTranscript ? '' : String(a1.rawTranscript || '').trim();
  const cleanQuoteText = hideTranscript ? '' : String(a2.cleanedTranscript || '').trim();
  const anchorBeatsList =
    !hideTranscript && Array.isArray(card.anchorBeats)
      ? card.anchorBeats.map((b) => String(b || '').trim()).filter(Boolean).slice(0, 3)
      : [];
  const langBadge = resolveLanguageBadge(card.languageCode);
  const wpm2 = Math.round(Number(a2.wordsPerMin || 0));
  const wpm1 = Math.round(Number(a1.wordsPerMin || 0));
  const paceLabel =
    wpm2 > 0
      ? wpm1 > 0
        ? `${wpm1} → ${wpm2} WPM`
        : `${wpm2} WPM`
      : '';
  const footerTagText = showHashtag
    ? '#SarvamYearEndHackathon'
    : 'fluencymirrorsarvam.onrender.com';

  if (format === 'landscape') {
    const padX = 54;
    const innerW = W - padX * 2;
    const rightEdge = padX + innerW;
    const topY = 42;

    // 1. Top Editorial Header Bar
    let lx = padX;
    if (logoImg) {
      ctx.save();
      clearCtxShadow(ctx);
      ctx.drawImage(logoImg, lx, topY - 1, 18, 18);
      ctx.restore();
      lx += 26;
    }
    ctx.font = `600 11px ${FONT_MONO}`;
    ctx.fillStyle = p.ink;
    ctx.textBaseline = 'middle';
    lx += drawTrackedText(ctx, 'FLUENCY MIRROR', lx, topY + 8, 2.0) + 12;

    ctx.fillStyle = p.faint;
    ctx.fillText('·', lx, topY + 8);
    lx += 16;

    ctx.font = `500 11px ${FONT_MONO}`;
    ctx.fillStyle = p.muted;
    const catTxt = String(card.category || 'PRACTICE DRILL').toUpperCase();
    lx += drawTrackedText(ctx, catTxt, lx, topY + 8, 1.3) + 10;

    ctx.fillStyle = p.faint;
    ctx.fillText('·', lx, topY + 8);
    lx += 14;

    ctx.fillStyle = p.accentCrisp;
    drawTrackedText(ctx, langBadge, lx, topY + 8, 1.2);

    // Right side: DAY streak + 7-day M-S habit dot strip
    let rx = rightEdge;
    const dotsW = drawWeekDots(ctx, {
      rightX: rx,
      centerY: topY + 6,
      weekActivity: card.weekActivity,
      streakDays,
      palette: p,
      fontMono: FONT_MONO,
      compact: true,
    });
    rx -= dotsW + 18;

    ctx.font = `600 11px ${FONT_MONO}`;
    const streakTxt = `DAY ${String(streakDays).padStart(2, '0')} STREAK`;
    ctx.fillStyle = p.accentWarm;
    drawTrackedText(ctx, streakTxt, rx, topY + 8, 1.4, 'right');
    ctx.textAlign = 'left';

    const headerBottomY = 78;
    drawHairlineH(ctx, padX, rightEdge, headerBottomY, p.hairline);

    // 2. Two-Column Architectural Split (Left 418px Editorial Thesis | Right 620px Precision Telemetry)
    const splitX = 504;
    const footerTopY = 556;
    drawHairlineV(ctx, splitX, headerBottomY + 18, footerTopY - 18, p.hairline);

    // LEFT COLUMN
    const leftW = splitX - padX - 34;
    let ly = headerBottomY + 26;

    ctx.font = `500 10.5px ${FONT_MONO}`;
    ctx.fillStyle = p.muted;
    ctx.textBaseline = 'top';
    const eyebrowFull = displayHandle
      ? `${heroMetric.eyebrow}  ·  ${displayHandle}`
      : heroMetric.eyebrow;
    drawTrackedText(ctx, eyebrowFull, padX, ly, 1.5);
    ly += 22;

    // Monumental Hero Stat (`91 /100`, `-13.1 s`, or `0.0 /min`)
    ctx.font = `600 92px ${FONT_SANS}`;
    ctx.fillStyle = p.ink;
    ctx.fillText(heroMetric.main, padX - 3, ly - 2);
    const scoreW = ctx.measureText(heroMetric.main).width;

    ctx.font = `400 23px ${FONT_MONO}`;
    ctx.fillStyle = p.faint;
    ctx.fillText(heroMetric.unit, padX + scoreW + 5, ly + 56);

    // Clean Delta Line below hero stat
    ly += 98;
    ctx.font = `500 12.5px ${FONT_MONO}`;
    ctx.fillStyle = heroMetric.subColor;
    ctx.fillText(heroMetric.sub, padX, ly);

    ly += 26;
    drawHairlineH(ctx, padX, padX + leftW, ly, p.hairline);
    ly += 20;

    // Editorial Serif Before/After Spoken Quote Contrast (never draw empty quotes)
    if (rawQuoteText || cleanQuoteText) {
      ctx.font = `500 10px ${FONT_MONO}`;
      ctx.fillStyle = p.faint;
      const quoteLabel =
        rawQuoteText && cleanQuoteText
          ? 'ATTEMPT 1 → ATTEMPT 2 VERBATIM CONTRAST'
          : cleanQuoteText
            ? 'ATTEMPT 2 DELIVERED ANSWER'
            : 'ATTEMPT 1 BLIND CAPTURE';
      drawTrackedText(ctx, quoteLabel, padX, ly, 1.4);
      ly += 22;

      if (rawQuoteText) {
        ctx.font = `italic 400 16px ${FONT_SERIF}`;
        const linesDrawn = drawAnnotatedSerifLines(ctx, {
          text: rawQuoteText,
          x: padX,
          y: ly,
          maxWidth: leftW,
          maxLines: 2,
          lineHeight: 21,
          baseColor: p.muted,
          highlightColor: p.accentWarm,
          flaggedWords,
        });
        ly += linesDrawn * 21 + 14;
      }

      if (cleanQuoteText) {
        ctx.font = `400 21.5px ${FONT_SERIF}`;
        const afterLines = truncateToLines(ctx, `“${cleanQuoteText}”`, leftW - 18, 5);
        const lineStep = afterLines.length >= 5 ? 24 : 26;
        const quoteBlockH = Math.max(44, afterLines.length * lineStep - 4);
        drawSharpRect(ctx, padX, ly + 3, 2.5, quoteBlockH, p.accentCrisp);

        ctx.fillStyle = p.ink;
        afterLines.forEach((line, i) => ctx.fillText(line, padX + 16, ly + i * lineStep));
      }
    } else if (anchorBeatsList.length > 0) {
      ctx.font = `500 10px ${FONT_MONO}`;
      ctx.fillStyle = p.faint;
      drawTrackedText(ctx, 'KEY ANCHOR BEATS', padX, ly, 1.4);
      ly += 24;

      ctx.font = `400 17.5px ${FONT_SERIF}`;
      anchorBeatsList.forEach((beat) => {
        const beatLines = truncateToLines(ctx, beat, leftW - 16, 2);
        const blockH = Math.max(20, beatLines.length * 22 - 2);
        drawSharpRect(ctx, padX, ly + 2, 2, blockH, p.accentCrisp);
        ctx.fillStyle = p.ink;
        beatLines.forEach((line, i) => ctx.fillText(line, padX + 13, ly + i * 22));
        ly += blockH + 14;
      });
    } else if (hideTranscript) {
      ctx.font = `500 10px ${FONT_MONO}`;
      ctx.fillStyle = p.faint;
      drawTrackedText(ctx, 'PRIVACY MODE', padX, ly, 1.4);
      ly += 24;
      ctx.font = `400 24px ${FONT_SERIF}`;
      ctx.fillStyle = p.ink;
      const scLines = truncateToLines(ctx, card.scenarioTitle || 'Spoken Clarity Drill', leftW, 2);
      scLines.forEach((line, i) => ctx.fillText(line, padX, ly + i * 30));
      ly += scLines.length * 30 + 12;
      ctx.font = `italic 400 16px ${FONT_SERIF}`;
      ctx.fillStyle = p.muted;
      ctx.fillText('Spoken transcript hidden for privacy.', padX, ly);
    } else {
      ctx.font = `500 10px ${FONT_MONO}`;
      ctx.fillStyle = p.faint;
      drawTrackedText(ctx, 'SCENARIO', padX, ly, 1.4);
      ly += 24;
      ctx.font = `400 26px ${FONT_SERIF}`;
      ctx.fillStyle = p.ink;
      const scLines = truncateToLines(ctx, card.scenarioTitle || 'Spoken Clarity Drill', leftW, 3);
      scLines.forEach((line, i) => ctx.fillText(line, padX, ly + i * 32));
    }

    // RIGHT COLUMN (X = splitX + 34 to rightEdge, width = 610)
    const rxStart = splitX + 34;
    const rightColW = rightEdge - rxStart;
    let ry = headerBottomY + 26;

    // Waveform Section (no outer card border)
    ctx.font = `500 10.5px ${FONT_MONO}`;
    ctx.fillStyle = p.muted;
    drawTrackedText(ctx, 'ACOUSTIC CADENCE TRACE', rxStart, ry, 1.6);

    ctx.textAlign = 'right';
    ctx.fillStyle = p.faint;
    ctx.fillText(
      `90s loop  ·  ${a1.durationSec || 38}s → ${a2.durationSec || 27}s${paceLabel ? `  ·  ${paceLabel}` : ''}`,
      rightEdge,
      ry
    );
    ctx.textAlign = 'left';
    ry += 26;

    // Attempt 1 label + micro-spectrum
    ctx.font = `500 10.5px ${FONT_MONO}`;
    ctx.fillStyle = p.accentWarm;
    ctx.fillText('01  BLIND CAPTURE', rxStart, ry);
    ctx.textAlign = 'right';
    ctx.fillStyle = p.muted;
    ctx.fillText(`${ttp1}s to point · ${cpm1}/min · ${f1} freezes`, rightEdge, ry);
    ctx.textAlign = 'left';
    ry += 18;

    drawPrecisionWaveform(ctx, {
      x: rxStart,
      y: ry,
      w: rightColW,
      h: 40,
      bars: buildPrecisionSpectrum(card, 1, 138),
      palette: p,
      attemptNum: 1,
    });
    ry += 52;

    // Attempt 2 label + micro-spectrum
    ctx.font = `500 10.5px ${FONT_MONO}`;
    ctx.fillStyle = p.accentCrisp;
    ctx.fillText('02  CRISP RE-SPEAK', rxStart, ry);
    ctx.textAlign = 'right';
    ctx.fillStyle = p.ink;
    ctx.fillText(`${ttp2}s to point · ${cpm2}/min · ${f2} freezes`, rightEdge, ry);
    ctx.textAlign = 'left';
    ry += 17;

    drawPrecisionWaveform(ctx, {
      x: rxStart,
      y: ry,
      w: rightColW,
      h: 40,
      bars: buildPrecisionSpectrum(card, 2, 138),
      palette: p,
      attemptNum: 2,
    });
    ry += 52;

    ry = drawPreambleRuler(ctx, {
      x: rxStart,
      y: ry,
      w: rightColW,
      dur1: Number(a1.durationSec || 38),
      ttp1,
      dur2: Number(a2.durationSec || 27),
      ttp2,
      palette: p,
      fontMono: FONT_MONO,
      compact: true,
    });
    ry += 18;

    drawHairlineH(ctx, rxStart, rightEdge, ry, p.hairline);
    ry += 20;

    // 3 Hairline Typographic Stat Columns (Zero box borders)
    const statCols = [
      {
        label: 'TIME TO POINT',
        hero: `${ttp2}s`,
        sub: `${ttp1}s → ${ttp2}s (${ttpSaved > 0 ? `-${ttpSaved}s` : 'on target'})`,
      },
      {
        label: 'CRUTCHES / MIN',
        hero: `${cpm2.toFixed(1)}`,
        sub: `down from ${cpm1.toFixed(1)}/min`,
      },
      {
        label: 'SILENCE FREEZES',
        hero: String(f2),
        sub: f2 === 0 && f1 > 0 ? `${f1} freezes cleared` : `from ${f1} (>1.2s)`,
      },
    ];
    const sColW = rightColW / 3;
    statCols.forEach((st, idx) => {
      const sx = rxStart + idx * sColW;
      const sxPad = idx === 0 ? 0 : 18;
      if (idx > 0) drawHairlineV(ctx, sx, ry + 2, ry + 80, p.hairline);

      ctx.font = `500 10px ${FONT_MONO}`;
      ctx.fillStyle = p.faint;
      drawTrackedText(ctx, st.label, sx + sxPad, ry, 1.4);

      ctx.font = `600 38px ${FONT_SANS}`;
      ctx.fillStyle = p.ink;
      ctx.fillText(st.hero, sx + sxPad, ry + 18);

      ctx.font = `400 11px ${FONT_MONO}`;
      ctx.fillStyle = p.muted;
      ctx.fillText(st.sub, sx + sxPad, ry + 64);
    });

    ry += 94;
    if (dims.length > 0) {
      drawHairlineH(ctx, rxStart, rightEdge, ry, p.hairline);
      ry += 18;

      // Minimal Hairline Rubric Lines (real measured scores only)
      const rGap = 18;
      const rW = (rightColW - rGap * Math.max(0, dims.length - 1)) / dims.length;
      dims.forEach((d, idx) => {
        const dx = rxStart + idx * (rW + rGap);
        ctx.font = `500 9.5px ${FONT_MONO}`;
        ctx.fillStyle = p.faint;
        ctx.fillText(d.label, dx, ry);

        ctx.textAlign = 'right';
        ctx.fillStyle = p.ink;
        ctx.fillText(d.isBool ? (d.recovered ? 'YES' : 'CUE') : d.v2.toFixed(1), dx + rW, ry);
        ctx.textAlign = 'left';

        const trackY = ry + 18;
        drawSharpRect(ctx, dx, trackY, rW, 2.5, p.barTrack);

        const fillW = Math.max(4, Math.min(rW, (d.v2 / 5) * rW));
        drawSharpRect(ctx, dx, trackY, fillW, 2.5, p.accentCrisp);

        if (d.v1 !== null) {
          const tickX = dx + Math.max(1, Math.min(rW - 2, (d.v1 / 5) * rW));
          drawSharpRect(ctx, tickX, trackY - 3, 2, 8.5, p.accentWarm);
        }
      });
    }

    // 3. Bottom Colophon Bar
    drawHairlineH(ctx, padX, rightEdge, footerTopY, p.hairline);
    const fy = footerTopY + 34;

    let fx = padX;
    ctx.textBaseline = 'middle';
    ctx.font = `500 11.5px ${FONT_SANS}`;
    ctx.fillStyle = p.muted;
    ctx.fillText('Powered by', fx, fy);
    fx += ctx.measureText('Powered by').width + 9;

    if (wordmarkImg && wordmarkImg.naturalWidth > 0) {
      const wh = 12.5;
      const ww = Math.round((wordmarkImg.naturalWidth / wordmarkImg.naturalHeight) * wh);
      ctx.save();
      clearCtxShadow(ctx);
      ctx.drawImage(wordmarkImg, fx, fy - wh / 2, ww, wh);
      ctx.restore();
      fx += ww + 16;
    } else {
      ctx.font = `600 12px ${FONT_SANS}`;
      ctx.fillStyle = p.ink;
      ctx.fillText('Sarvam AI', fx, fy);
      fx += ctx.measureText('Sarvam AI').width + 16;
    }

    ctx.font = `400 11px ${FONT_MONO}`;
    ctx.fillStyle = p.faint;
    ctx.fillText('Saaras v4  ·  Instant Voice Cloning  ·  Sarvam 105B  ·  Sarvam Prism', fx, fy);

    const qrSize = 46;
    const tagRightX = showQr ? rightEdge - qrSize - 14 : rightEdge;
    ctx.textAlign = 'right';
    ctx.font = `500 11px ${FONT_MONO}`;
    ctx.fillStyle = p.muted;
    ctx.fillText(footerTagText, tagRightX, fy);
    ctx.textAlign = 'left';

    if (showQr) {
      drawQrMatrix(ctx, {
        url: qrUrl,
        x: rightEdge - qrSize,
        y: footerTopY + 14,
        size: qrSize,
        fg: p.ink,
        bg: p.isDark ? '#090B0F' : '#F5F2EB',
        isTransparent: p.isTransparent,
      });
    }
    return;
  }

  // SQUARE FEED LAYOUT (1080 × 1080 — LinkedIn carousels & Instagram feeds)
  if (format === 'square') {
    const padX = 62;
    const innerW = W - padX * 2;
    const rightEdge = padX + innerW;
    let sy = 48;

    let lx = padX;
    if (logoImg) {
      ctx.save();
      clearCtxShadow(ctx);
      ctx.drawImage(logoImg, lx, sy - 1, 19, 19);
      ctx.restore();
      lx += 27;
    }
    ctx.font = `600 11.5px ${FONT_MONO}`;
    ctx.fillStyle = p.ink;
    ctx.textBaseline = 'middle';
    drawTrackedText(ctx, 'FLUENCY MIRROR', lx, sy + 8, 2.2);

    let rx = rightEdge;
    const sDotsW = drawWeekDots(ctx, {
      rightX: rx,
      centerY: sy + 6,
      weekActivity: card.weekActivity,
      streakDays,
      palette: p,
      fontMono: FONT_MONO,
      compact: true,
    });
    rx -= sDotsW + 18;
    ctx.font = `600 11.5px ${FONT_MONO}`;
    ctx.fillStyle = p.accentWarm;
    drawTrackedText(ctx, `DAY ${String(streakDays).padStart(2, '0')} STREAK`, rx, sy + 8, 1.4, 'right');
    ctx.textAlign = 'left';

    sy = 90;
    drawHairlineH(ctx, padX, rightEdge, sy, p.hairline);
    sy += 26;

    ctx.textBaseline = 'top';
    ctx.font = `500 11px ${FONT_MONO}`;
    ctx.fillStyle = p.muted;
    const sqEyebrow = [
      String(card.category || 'PRACTICE DRILL').toUpperCase(),
      langBadge,
      repLabel,
      dateLabel,
      displayHandle,
    ]
      .filter(Boolean)
      .join('  ·  ');
    drawTrackedText(ctx, sqEyebrow, padX, sy, 1.4);
    sy += 22;

    ctx.font = `400 46px ${FONT_SERIF}`;
    ctx.fillStyle = p.ink;
    const sqTitleLines = truncateToLines(ctx, card.scenarioTitle || 'Spoken Clarity Drill', innerW, 2);
    sqTitleLines.forEach((line, i) => ctx.fillText(line, padX, sy + i * 50));
    sy += sqTitleLines.length * 50 + 18;

    // Hero Stat Row
    const sqSplitX = padX + 335;
    ctx.font = `600 94px ${FONT_SANS}`;
    ctx.fillStyle = p.ink;
    ctx.fillText(heroMetric.main, padX - 3, sy - 4);
    const sqHeroW = ctx.measureText(heroMetric.main).width;
    ctx.font = `400 24px ${FONT_MONO}`;
    ctx.fillStyle = p.faint;
    ctx.fillText(heroMetric.unit, padX + sqHeroW + 5, sy + 56);

    drawHairlineV(ctx, sqSplitX, sy + 6, sy + 92, p.hairline);
    const sqMetaX = sqSplitX + 28;
    ctx.font = `600 11px ${FONT_MONO}`;
    ctx.fillStyle = p.accentCrisp;
    drawTrackedText(ctx, `${tier.tierCode}  ·  ${tier.tierLabel}`, sqMetaX, sy + 10, 1.6);

    ctx.font = `400 22px ${FONT_SERIF}`;
    ctx.fillStyle = p.ink;
    ctx.fillText(tier.headline, sqMetaX, sy + 34);

    ctx.font = `500 12.5px ${FONT_MONO}`;
    ctx.fillStyle = heroMetric.subColor;
    ctx.fillText(heroMetric.sub, sqMetaX, sy + 68);

    sy += 116;
    drawHairlineH(ctx, padX, rightEdge, sy, p.hairline);
    sy += 22;

    // Waveforms + Preamble Ruler
    ctx.font = `500 10.5px ${FONT_MONO}`;
    ctx.fillStyle = p.muted;
    drawTrackedText(ctx, 'ACOUSTIC CADENCE', padX, sy, 1.6);
    ctx.textAlign = 'right';
    ctx.fillStyle = p.faint;
    ctx.fillText(
      `90s loop  ·  ${a1.durationSec || 38}s → ${a2.durationSec || 27}s${paceLabel ? `  ·  ${paceLabel}` : ''}`,
      rightEdge,
      sy
    );
    ctx.textAlign = 'left';
    sy += 22;

    ctx.font = `500 10.5px ${FONT_MONO}`;
    ctx.fillStyle = p.accentWarm;
    ctx.fillText('01  BLIND CAPTURE', padX, sy);
    ctx.textAlign = 'right';
    ctx.fillStyle = p.muted;
    ctx.fillText(`${ttp1}s to point · ${cpm1}/min · ${f1} freezes`, rightEdge, sy);
    ctx.textAlign = 'left';
    sy += 17;
    drawPrecisionWaveform(ctx, {
      x: padX,
      y: sy,
      w: innerW,
      h: 40,
      bars: buildPrecisionSpectrum(card, 1, 162),
      palette: p,
      attemptNum: 1,
    });
    sy += 52;

    ctx.font = `500 10.5px ${FONT_MONO}`;
    ctx.fillStyle = p.accentCrisp;
    ctx.fillText('02  CRISP RE-SPEAK', padX, sy);
    ctx.textAlign = 'right';
    ctx.fillStyle = p.ink;
    ctx.fillText(`${ttp2}s to point · ${cpm2}/min · ${f2} freezes`, rightEdge, sy);
    ctx.textAlign = 'left';
    sy += 17;
    drawPrecisionWaveform(ctx, {
      x: padX,
      y: sy,
      w: innerW,
      h: 40,
      bars: buildPrecisionSpectrum(card, 2, 162),
      palette: p,
      attemptNum: 2,
    });
    sy += 52;

    sy = drawPreambleRuler(ctx, {
      x: padX,
      y: sy,
      w: innerW,
      dur1: Number(a1.durationSec || 38),
      ttp1,
      dur2: Number(a2.durationSec || 27),
      ttp2,
      palette: p,
      fontMono: FONT_MONO,
      compact: true,
    });
    sy += 20;

    drawHairlineH(ctx, padX, rightEdge, sy, p.hairline);
    sy += 22;

    // 3 Stat Columns
    const sqCols = [
      { label: 'TIME TO POINT', hero: `${ttp2}s`, sub: `${ttp1}s → ${ttp2}s` },
      { label: 'CRUTCHES / MIN', hero: cpm2.toFixed(1), sub: `from ${cpm1.toFixed(1)}/min` },
      {
        label: 'SILENCE FREEZES',
        hero: String(f2),
        sub: f2 === 0 && f1 > 0 ? `${f1} cleared` : `from ${f1} (>1.2s)`,
      },
    ];
    const sqColW = innerW / 3;
    sqCols.forEach((st, idx) => {
      const sx = padX + idx * sqColW;
      const xPad = idx === 0 ? 0 : 24;
      if (idx > 0) drawHairlineV(ctx, sx, sy + 2, sy + 82, p.hairline);
      ctx.font = `500 10.5px ${FONT_MONO}`;
      ctx.fillStyle = p.faint;
      drawTrackedText(ctx, st.label, sx + xPad, sy, 1.4);
      ctx.font = `600 42px ${FONT_SANS}`;
      ctx.fillStyle = p.ink;
      ctx.fillText(st.hero, sx + xPad, sy + 18);
      ctx.font = `400 12px ${FONT_MONO}`;
      ctx.fillStyle = p.muted;
      ctx.fillText(st.sub, sx + xPad, sy + 68);
    });
    sy += 98;

    if (dims.length > 0) {
      drawHairlineH(ctx, padX, rightEdge, sy, p.hairline);
      sy += 20;
      const sGap = 24;
      const srW = (innerW - sGap * Math.max(0, dims.length - 1)) / dims.length;
      dims.forEach((d, idx) => {
        const dx = padX + idx * (srW + sGap);
        ctx.font = `500 10px ${FONT_MONO}`;
        ctx.fillStyle = p.faint;
        ctx.fillText(d.label, dx, sy);
        ctx.textAlign = 'right';
        ctx.fillStyle = p.ink;
        ctx.fillText(d.isBool ? (d.recovered ? 'YES' : 'CUE') : d.v2.toFixed(1), dx + srW, sy);
        ctx.textAlign = 'left';
        const trackY = sy + 20;
        drawSharpRect(ctx, dx, trackY, srW, 2.5, p.barTrack);
        drawSharpRect(ctx, dx, trackY, Math.max(4, Math.min(srW, (d.v2 / 5) * srW)), 2.5, p.accentCrisp);
        if (d.v1 !== null) {
          drawSharpRect(ctx, dx + Math.max(1, Math.min(srW - 2, (d.v1 / 5) * srW)), trackY - 3, 2, 8.5, p.accentWarm);
        }
      });
      sy += 42;
    }

    if (rawQuoteText || cleanQuoteText) {
      drawHairlineH(ctx, padX, rightEdge, sy, p.hairline);
      sy += 20;
      if (rawQuoteText) {
        ctx.font = `italic 400 17px ${FONT_SERIF}`;
        const linesDrawn = drawAnnotatedSerifLines(ctx, {
          text: rawQuoteText,
          x: padX,
          y: sy,
          maxWidth: innerW,
          maxLines: 1,
          lineHeight: 22,
          baseColor: p.muted,
          highlightColor: p.accentWarm,
          flaggedWords,
        });
        sy += linesDrawn * 22 + 12;
      }
      if (cleanQuoteText) {
        ctx.font = `400 22px ${FONT_SERIF}`;
        const sqCleanLines = truncateToLines(ctx, `“${cleanQuoteText}”`, innerW - 20, 2);
        const sqBlockH = Math.max(36, sqCleanLines.length * 27 - 4);
        drawSharpRect(ctx, padX, sy + 3, 2.5, sqBlockH, p.accentCrisp);
        ctx.fillStyle = p.ink;
        sqCleanLines.forEach((line, i) => ctx.fillText(line, padX + 16, sy + i * 27));
      }
    } else if (hideTranscript) {
      drawHairlineH(ctx, padX, rightEdge, sy, p.hairline);
      sy += 22;
      ctx.font = `italic 400 18px ${FONT_SERIF}`;
      ctx.fillStyle = p.muted;
      ctx.fillText('Spoken transcript hidden for privacy.', padX, sy);
    }

    // Knockout motif footer divider + Colophon + QR
    const footerLineY = H - 94;
    drawMotifDivider(ctx, {
      x1: padX,
      x2: rightEdge,
      y: footerLineY,
      motifImg,
      color: p.hairline,
      isTransparent: p.isTransparent,
      motifWidth: 88,
    });

    const fy = H - 46;
    ctx.textBaseline = 'middle';
    let fx = padX;
    ctx.font = `500 12.5px ${FONT_SANS}`;
    ctx.fillStyle = p.muted;
    ctx.fillText('Powered by', fx, fy);
    fx += ctx.measureText('Powered by').width + 9;
    if (wordmarkImg && wordmarkImg.naturalWidth > 0) {
      const wh = 13.5;
      const ww = Math.round((wordmarkImg.naturalWidth / wordmarkImg.naturalHeight) * wh);
      ctx.save();
      clearCtxShadow(ctx);
      ctx.drawImage(wordmarkImg, fx, fy - wh / 2, ww, wh);
      ctx.restore();
      fx += ww + 14;
    } else {
      ctx.font = `600 13px ${FONT_SANS}`;
      ctx.fillStyle = p.ink;
      ctx.fillText('Sarvam AI', fx, fy);
      fx += ctx.measureText('Sarvam AI').width + 14;
    }
    ctx.font = `400 11px ${FONT_MONO}`;
    ctx.fillStyle = p.faint;
    ctx.fillText('Saaras v4  ·  Voice Cloning  ·  Prism', fx, fy);

    const qrSize = 54;
    ctx.textAlign = 'right';
    ctx.font = `500 11.5px ${FONT_MONO}`;
    ctx.fillStyle = p.muted;
    ctx.fillText(footerTagText, showQr ? rightEdge - qrSize - 16 : rightEdge, fy);
    ctx.textAlign = 'left';

    if (showQr) {
      drawQrMatrix(ctx, {
        url: qrUrl,
        x: rightEdge - qrSize,
        y: H - 72,
        size: qrSize,
        fg: p.ink,
        bg: p.isDark ? '#090B0F' : '#F5F2EB',
        isTransparent: p.isTransparent,
      });
    }
    return;
  }

  // PORTRAIT POSTER LAYOUT (1080 × 1350)
  const padX = 68;
  const innerW = W - padX * 2;
  const rightEdge = padX + innerW;
  let py = 58;

  // Header
  let lx = padX;
  if (logoImg) {
    ctx.save();
    clearCtxShadow(ctx);
    ctx.drawImage(logoImg, lx, py - 1, 20, 20);
    ctx.restore();
    lx += 28;
  }
  ctx.font = `600 12px ${FONT_MONO}`;
  ctx.fillStyle = p.ink;
  ctx.textBaseline = 'middle';
  drawTrackedText(ctx, 'FLUENCY MIRROR', lx, py + 9, 2.4);

  let rx = rightEdge;
  const pDotsW = drawWeekDots(ctx, {
    rightX: rx,
    centerY: py + 7,
    weekActivity: card.weekActivity,
    streakDays,
    palette: p,
    fontMono: FONT_MONO,
    compact: false,
  });
  rx -= pDotsW + 20;

  ctx.font = `600 12px ${FONT_MONO}`;
  ctx.fillStyle = p.accentWarm;
  const streakTxt = `DAY ${String(streakDays).padStart(2, '0')}`;
  const sw = drawTrackedText(ctx, streakTxt, rx, py + 9, 1.5, 'right');
  rx -= sw + 14;

  if (displayHandle) {
    ctx.fillStyle = p.faint;
    ctx.textAlign = 'right';
    ctx.fillText('·', rx, py + 9);
    rx -= 14;
    ctx.fillStyle = p.ink;
    ctx.fillText(displayHandle, rx, py + 9);
    ctx.textAlign = 'left';
  }

  py = 102;
  drawHairlineH(ctx, padX, rightEdge, py, p.hairline);
  py += 34;

  // Category eyebrow + Editorial Serif Headline
  ctx.textBaseline = 'top';
  ctx.font = `500 12px ${FONT_MONO}`;
  ctx.fillStyle = p.muted;
  drawTrackedText(
    ctx,
    `${String(card.category || 'PRACTICE DRILL').toUpperCase()}  ·  ${String(card.languageCode || 'CODEMIX').toUpperCase()}`,
    padX,
    py,
    1.8
  );
  py += 26;

  ctx.font = `400 56px ${FONT_SERIF}`;
  ctx.fillStyle = p.ink;
  const titleLines = truncateToLines(ctx, card.scenarioTitle || 'Spoken Clarity Drill', innerW, 2);
  titleLines.forEach((line, i) => ctx.fillText(line, padX, py + i * 60));
  py += titleLines.length * 60 + 20;

  // Monumental Hero Row: Left huge selected hero stat, Right vertical rule + rep/tier breakdown
  const heroSplitX = padX + 365;
  ctx.font = `600 108px ${FONT_SANS}`;
  ctx.fillStyle = p.ink;
  ctx.fillText(heroMetric.main, padX - 4, py - 4);
  const sW = ctx.measureText(heroMetric.main).width;
  ctx.font = `400 26px ${FONT_MONO}`;
  ctx.fillStyle = p.faint;
  ctx.fillText(heroMetric.unit, padX + sW + 6, py + 62);

  drawHairlineV(ctx, heroSplitX, py + 6, py + 108, p.hairline);
  const metaX = heroSplitX + 30;
  ctx.font = `600 11.5px ${FONT_MONO}`;
  ctx.fillStyle = p.accentCrisp;
  drawTrackedText(ctx, `${heroMetric.eyebrow}`, metaX, py + 10, 1.6);

  ctx.font = `400 24px ${FONT_SERIF}`;
  ctx.fillStyle = p.ink;
  ctx.fillText(tier.headline, metaX, py + 38);

  ctx.font = `500 13.5px ${FONT_MONO}`;
  ctx.fillStyle = heroMetric.subColor;
  ctx.fillText(heroMetric.sub, metaX, py + 76);

  if (keytermsCov?.total > 0) {
    ctx.font = `400 12px ${FONT_MONO}`;
    ctx.fillStyle = p.faint;
    ctx.fillText(
      `Document AI Keyterms: ${keytermsCov.hitCount}/${keytermsCov.total} spoken (${keytermsCov.hitRatePct}%)`,
      metaX,
      py + 100
    );
  }

  py += 130;
  drawHairlineH(ctx, padX, rightEdge, py, p.hairline);
  py += 24;

  // Precision Waveform Section
  ctx.font = `500 11.5px ${FONT_MONO}`;
  ctx.fillStyle = p.muted;
  drawTrackedText(ctx, 'ACOUSTIC CADENCE CONTOUR', padX, py, 1.8);
  ctx.textAlign = 'right';
  ctx.fillStyle = p.faint;
  ctx.fillText(
    `90S LOOP (${a1.durationSec || 38}s → ${a2.durationSec || 27}s${paceLabel ? ` · ${paceLabel}` : ''})`,
    rightEdge,
    py
  );
  ctx.textAlign = 'left';
  py += 28;

  ctx.font = `500 11.5px ${FONT_MONO}`;
  ctx.fillStyle = p.accentWarm;
  ctx.fillText('01  ATTEMPT 1 · BLIND CAPTURE', padX, py);
  ctx.textAlign = 'right';
  ctx.fillStyle = p.muted;
  ctx.fillText(`${ttp1}s to point  ·  ${cpm1}/min  ·  ${f1} freezes`, rightEdge, py);
  ctx.textAlign = 'left';
  py += 20;

  drawPrecisionWaveform(ctx, {
    x: padX,
    y: py,
    w: innerW,
    h: 48,
    bars: buildPrecisionSpectrum(card, 1, 178),
    palette: p,
    attemptNum: 1,
  });
  py += 64;

  ctx.font = `500 11.5px ${FONT_MONO}`;
  ctx.fillStyle = p.accentCrisp;
  ctx.fillText('02  ATTEMPT 2 · CRISP RE-SPEAK', padX, py);
  ctx.textAlign = 'right';
  ctx.fillStyle = p.ink;
  ctx.fillText(`${ttp2}s to point  ·  ${cpm2}/min  ·  ${f2} freezes`, rightEdge, py);
  ctx.textAlign = 'left';
  py += 20;

  drawPrecisionWaveform(ctx, {
    x: padX,
    y: py,
    w: innerW,
    h: 48,
    bars: buildPrecisionSpectrum(card, 2, 178),
    palette: p,
    attemptNum: 2,
  });
  py += 66;

  py = drawPreambleRuler(ctx, {
    x: padX,
    y: py,
    w: innerW,
    dur1: Number(a1.durationSec || 38),
    ttp1,
    dur2: Number(a2.durationSec || 27),
    ttp2,
    palette: p,
    fontMono: FONT_MONO,
    compact: false,
  });
  py += 22;

  drawHairlineH(ctx, padX, rightEdge, py, p.hairline);
  py += 24;

  // 3 Architectural Stat Columns
  const pCols = [
    {
      label: 'TIME TO POINT',
      hero: `${ttp2}s`,
      sub: `${ttp1}s → ${ttp2}s (${ttpSaved > 0 ? `-${ttpSaved}s` : 'crisp'})`,
    },
    {
      label: 'CRUTCHES / MIN',
      hero: cpm2.toFixed(1),
      sub: `down from ${cpm1.toFixed(1)}/min`,
    },
    {
      label: 'SILENCE FREEZES',
      hero: String(f2),
      sub: f2 === 0 && f1 > 0 ? `${f1} freezes cleared` : `from ${f1} (>1.2s)`,
    },
  ];
  const pColW = innerW / 3;
  pCols.forEach((st, idx) => {
    const sx = padX + idx * pColW;
    const xPad = idx === 0 ? 0 : 28;
    if (idx > 0) drawHairlineV(ctx, sx, py + 4, py + 94, p.hairline);

    ctx.font = `500 11px ${FONT_MONO}`;
    ctx.fillStyle = p.faint;
    drawTrackedText(ctx, st.label, sx + xPad, py, 1.6);

    ctx.font = `600 46px ${FONT_SANS}`;
    ctx.fillStyle = p.ink;
    ctx.fillText(st.hero, sx + xPad, py + 20);

    ctx.font = `400 12.5px ${FONT_MONO}`;
    ctx.fillStyle = p.muted;
    ctx.fillText(st.sub, sx + xPad, py + 76);
  });

  py += 116;
  if (dims.length > 0) {
    drawHairlineH(ctx, padX, rightEdge, py, p.hairline);
    py += 24;

    // 2×2 Rubric Micro-Lines (real measured scores only)
    const pGap = 44;
    const prW = (innerW - pGap) / 2;
    dims.forEach((d, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const dx = padX + col * (prW + pGap);
      const dy = py + row * 48;

      ctx.font = `500 11px ${FONT_MONO}`;
      ctx.fillStyle = p.faint;
      drawTrackedText(ctx, d.label, dx, dy, 1.4);

      ctx.textAlign = 'right';
      ctx.fillStyle = p.ink;
      const scoreText = d.isBool
        ? d.recovered
          ? 'YES (Recovered)'
          : 'NEEDS CUE'
        : d.v1 !== null
          ? `${d.v1.toFixed(1)} → ${d.v2.toFixed(1)}/5`
          : `${d.v2.toFixed(1)}/5`;
      ctx.fillText(scoreText, dx + prW, dy);
      ctx.textAlign = 'left';

      const trackY = dy + 22;
      drawSharpRect(ctx, dx, trackY, prW, 3, p.barTrack);

      const fillW = Math.max(4, Math.min(prW, (d.v2 / 5) * prW));
      drawSharpRect(ctx, dx, trackY, fillW, 3, p.accentCrisp);

      if (d.v1 !== null) {
        const tickX = dx + Math.max(1, Math.min(prW - 2, (d.v1 / 5) * prW));
        drawSharpRect(ctx, tickX, trackY - 3.5, 2.5, 10, p.accentWarm);
      }
    });

    py += Math.ceil(dims.length / 2) * 48 + 12;
  }

  // Spoken Quote Transformation OR Anchor Beats (never draw empty quotes)
  if (rawQuoteText || cleanQuoteText) {
    drawHairlineH(ctx, padX, rightEdge, py, p.hairline);
    py += 24;

    ctx.font = `500 10.5px ${FONT_MONO}`;
    ctx.fillStyle = p.faint;
    const pQuoteLabel =
      rawQuoteText && cleanQuoteText
        ? 'SPOKEN TRANSFORMATION · BEFORE → AFTER'
        : cleanQuoteText
          ? 'ATTEMPT 2 DELIVERED ANSWER'
          : 'ATTEMPT 1 BLIND CAPTURE';
    drawTrackedText(ctx, pQuoteLabel, padX, py, 1.6);
    py += 24;

    if (rawQuoteText) {
      ctx.font = `italic 400 19px ${FONT_SERIF}`;
      const rawLinesCount = drawAnnotatedSerifLines(ctx, {
        text: rawQuoteText,
        x: padX,
        y: py,
        maxWidth: innerW,
        maxLines: 2,
        lineHeight: 25,
        baseColor: p.muted,
        highlightColor: p.accentWarm,
        flaggedWords,
      });
      py += rawLinesCount * 25 + 16;
    }

    if (cleanQuoteText) {
      ctx.font = `400 25.5px ${FONT_SERIF}`;
      const cleanLines = truncateToLines(ctx, `“${cleanQuoteText}”`, innerW - 24, 3);
      const blockH = Math.max(48, cleanLines.length * 32 - 4);
      drawSharpRect(ctx, padX, py + 4, 3, blockH, p.accentCrisp);

      ctx.fillStyle = p.ink;
      cleanLines.forEach((line, i) => ctx.fillText(line, padX + 22, py + i * 31));
    }
  } else if (anchorBeatsList.length > 0) {
    drawHairlineH(ctx, padX, rightEdge, py, p.hairline);
    py += 32;

    ctx.font = `500 10.5px ${FONT_MONO}`;
    ctx.fillStyle = p.faint;
    drawTrackedText(ctx, 'KEY ANCHOR BEATS', padX, py, 1.6);
    py += 28;

    ctx.font = `400 23px ${FONT_SERIF}`;
    anchorBeatsList.forEach((beat) => {
      const beatLines = truncateToLines(ctx, beat, innerW - 24, 2);
      const blockH = Math.max(30, beatLines.length * 30 - 4);
      drawSharpRect(ctx, padX, py + 3, 3, blockH, p.accentCrisp);
      ctx.fillStyle = p.ink;
      beatLines.forEach((line, i) => ctx.fillText(line, padX + 20, py + i * 30));
      py += blockH + 22;
    });
  } else if (hideTranscript) {
    drawHairlineH(ctx, padX, rightEdge, py, p.hairline);
    py += 26;
    ctx.font = `500 10.5px ${FONT_MONO}`;
    ctx.fillStyle = p.faint;
    drawTrackedText(ctx, 'PRIVACY MODE', padX, py, 1.6);
    py += 28;
    ctx.font = `italic 400 21px ${FONT_SERIF}`;
    ctx.fillStyle = p.muted;
    ctx.fillText('Spoken transcript hidden for privacy.', padX, py);
  }

  // Clean knockout Sarvam motif center divider + Colophon Footer + QR
  const footerLineY = H - 98;
  drawMotifDivider(ctx, {
    x1: padX,
    x2: rightEdge,
    y: footerLineY,
    motifImg,
    color: p.hairline,
    isTransparent: p.isTransparent,
    motifWidth: 96,
  });

  const fy = H - 48;
  ctx.textBaseline = 'middle';
  let fx = padX;
  ctx.font = `500 13px ${FONT_SANS}`;
  ctx.fillStyle = p.muted;
  ctx.fillText('Powered by', fx, fy);
  fx += ctx.measureText('Powered by').width + 10;

  if (wordmarkImg && wordmarkImg.naturalWidth > 0) {
    const wh = 15;
    const ww = Math.round((wordmarkImg.naturalWidth / wordmarkImg.naturalHeight) * wh);
    ctx.save();
    clearCtxShadow(ctx);
    ctx.drawImage(wordmarkImg, fx, fy - wh / 2, ww, wh);
    ctx.restore();
    fx += ww + 16;
  } else {
    ctx.font = `600 13.5px ${FONT_SANS}`;
    ctx.fillStyle = p.ink;
    ctx.fillText('Sarvam AI', fx, fy);
    fx += ctx.measureText('Sarvam AI').width + 16;
  }

  ctx.font = `400 11.5px ${FONT_MONO}`;
  ctx.fillStyle = p.faint;
  ctx.fillText('Saaras v4  ·  Instant Voice Cloning  ·  Sarvam Prism', fx, fy);

  const pQrSize = 58;
  ctx.textAlign = 'right';
  ctx.font = `500 12px ${FONT_MONO}`;
  ctx.fillStyle = p.muted;
  ctx.fillText(footerTagText, showQr ? rightEdge - pQrSize - 16 : rightEdge, fy);
  ctx.textAlign = 'left';

  if (showQr) {
    drawQrMatrix(ctx, {
      url: qrUrl,
      x: rightEdge - pQrSize,
      y: H - 76,
      size: pQrSize,
      fg: p.ink,
      bg: p.isDark ? '#090B0F' : '#F5F2EB',
      isTransparent: p.isTransparent,
    });
  }
}

export async function renderShareCardToBlob(card, options = {}, mimeType = 'image/png', quality = 0.96) {
  const canvas = document.createElement('canvas');
  await renderShareCardToCanvas(canvas, card, options);
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Could not serialize Flex Card canvas image.'));
      },
      mimeType,
      quality
    );
  });
}
