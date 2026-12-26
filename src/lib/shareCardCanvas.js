import { computeEarnedTier } from './storage.js';

const imageCache = new Map();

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
  { format = 'landscape', theme = 'obsidian', speakerHandle = '' } = {}
) {
  if (!canvas || !card) return;
  if (typeof document !== 'undefined' && document.fonts) {
    try {
      await Promise.allSettled([
        document.fonts.load('400 24px "Instrument Serif"'),
        document.fonts.load('italic 400 18px "Instrument Serif"'),
        document.fonts.load('600 96px "Geist"'),
        document.fonts.load('500 12px "Geist Mono"'),
        document.fonts.ready,
      ]);
    } catch {
      // Ignore font readiness rejections cleanly.
    }
  }

  const W = format === 'portrait' ? 1080 : 1200;
  const H = format === 'portrait' ? 1350 : 630;
  const scale = 2;
  canvas.width = W * scale;
  canvas.height = H * scale;

  const ctx = canvas.getContext('2d');
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, W, H);

  const p = getEditorialPalette(theme);
  const [logoImg, wordmarkImg, motifImg] = await Promise.all([
    loadSameOriginImage(p.logoSrc),
    loadSameOriginImage(p.wordmarkSrc),
    loadSameOriginImage(p.motifSrc),
  ]);

  const FONT_SERIF = '"Instrument Serif", Georgia, "Times New Roman", serif';
  const FONT_SANS = '"Geist", system-ui, -apple-system, sans-serif';
  const FONT_MONO = '"Geist Mono", ui-monospace, Consolas, monospace';

  if (!p.isTransparent) {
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
  const keytermsCov = a2.keytermCoverage || a1.keytermCoverage || null;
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

  const rawQuoteText = String(a1.rawTranscript || '').trim();
  const cleanQuoteText = String(a2.cleanedTranscript || '').trim();
  const anchorBeatsList = Array.isArray(card.anchorBeats)
    ? card.anchorBeats.map((b) => String(b || '').trim()).filter(Boolean).slice(0, 3)
    : [];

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
    drawTrackedText(
      ctx,
      String(card.category || 'PRACTICE DRILL').toUpperCase(),
      lx,
      topY + 8,
      1.4
    );

    // Right side metadata (no cheap pill boxes — restrained editorial telemetry)
    let rx = rightEdge;
    ctx.font = `600 11px ${FONT_MONO}`;
    const streakTxt = `DAY ${String(streakDays).padStart(2, '0')} STREAK`;
    ctx.fillStyle = p.accentWarm;
    const sw = drawTrackedText(ctx, streakTxt, rx, topY + 8, 1.4, 'right');
    rx -= sw + 10;
    ctx.save();
    clearCtxShadow(ctx);
    ctx.beginPath();
    ctx.arc(rx, topY + 8, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    rx -= 14;

    if (displayHandle) {
      ctx.fillStyle = p.faint;
      ctx.textAlign = 'right';
      ctx.fillText('·', rx, topY + 8);
      rx -= 14;
      ctx.fillStyle = p.ink;
      ctx.font = `500 11.5px ${FONT_MONO}`;
      ctx.fillText(displayHandle, rx, topY + 8);
      rx -= ctx.measureText(displayHandle).width + 14;
    } else if (keytermsCov?.total > 0) {
      ctx.fillStyle = p.faint;
      ctx.textAlign = 'right';
      ctx.fillText('·', rx, topY + 8);
      rx -= 14;
      ctx.fillStyle = p.muted;
      ctx.font = `500 11px ${FONT_MONO}`;
      const ktTxt = `${keytermsCov.hitCount}/${keytermsCov.total} DOC TERMS HIT`;
      ctx.fillText(ktTxt, rx, topY + 8);
      ctx.textAlign = 'left';
    }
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
    drawTrackedText(ctx, `${tier.tierCode}  ·  ${tier.tierLabel}`, padX, ly, 1.8);
    ly += 22;

    // Monumental Hero Score (`91 /100`)
    ctx.font = `600 96px ${FONT_SANS}`;
    ctx.fillStyle = p.ink;
    const scoreStr = String(p2);
    ctx.fillText(scoreStr, padX - 3, ly - 4);
    const scoreW = ctx.measureText(scoreStr).width;

    ctx.font = `400 24px ${FONT_MONO}`;
    ctx.fillStyle = p.faint;
    ctx.fillText('/100', padX + scoreW + 4, ly + 56);

    // Clean Lift Subhead next to/below score
    ly += 102;
    ctx.font = `500 12.5px ${FONT_MONO}`;
    ctx.fillStyle = p.accentCrisp;
    ctx.fillText(
      `Sarvam Prism  ${p1} → ${p2}  (${prismDelta >= 0 ? '+' : ''}${prismDelta} pts)`,
      padX,
      ly
    );

    ly += 28;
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
        ctx.fillStyle = p.muted;
        const beforeLines = truncateToLines(ctx, `“${rawQuoteText}”`, leftW, 2);
        beforeLines.forEach((line, i) => ctx.fillText(line, padX, ly + i * 21));
        ly += beforeLines.length * 21 + 14;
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
      `90s loop  ·  ${a1.durationSec || 38}s → ${a2.durationSec || 27}s`,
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
      h: 46,
      bars: buildPrecisionSpectrum(card, 1, 138),
      palette: p,
      attemptNum: 1,
    });
    ry += 60;

    // Attempt 2 label + micro-spectrum
    ctx.font = `500 10.5px ${FONT_MONO}`;
    ctx.fillStyle = p.accentCrisp;
    ctx.fillText('02  CRISP RE-SPEAK', rxStart, ry);
    ctx.textAlign = 'right';
    ctx.fillStyle = p.ink;
    ctx.fillText(`${ttp2}s to point · ${cpm2}/min · ${f2} freezes`, rightEdge, ry);
    ctx.textAlign = 'left';
    ry += 18;

    drawPrecisionWaveform(ctx, {
      x: rxStart,
      y: ry,
      w: rightColW,
      h: 46,
      bars: buildPrecisionSpectrum(card, 2, 138),
      palette: p,
      attemptNum: 2,
    });
    ry += 64;

    drawHairlineH(ctx, rxStart, rightEdge, ry, p.hairline);
    ry += 22;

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
      if (idx > 0) drawHairlineV(ctx, sx, ry + 2, ry + 86, p.hairline);

      ctx.font = `500 10px ${FONT_MONO}`;
      ctx.fillStyle = p.faint;
      drawTrackedText(ctx, st.label, sx + sxPad, ry, 1.4);

      ctx.font = `600 40px ${FONT_SANS}`;
      ctx.fillStyle = p.ink;
      ctx.fillText(st.hero, sx + sxPad, ry + 18);

      ctx.font = `400 11.5px ${FONT_MONO}`;
      ctx.fillStyle = p.muted;
      ctx.fillText(st.sub, sx + sxPad, ry + 68);
    });

    ry += 102;
    if (dims.length > 0) {
      drawHairlineH(ctx, rxStart, rightEdge, ry, p.hairline);
      ry += 20;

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

    ctx.textAlign = 'right';
    ctx.font = `500 11px ${FONT_MONO}`;
    ctx.fillStyle = p.muted;
    ctx.fillText('#SarvamYearEndHackathon', rightEdge, fy);
    ctx.textAlign = 'left';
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
  ctx.font = `600 12px ${FONT_MONO}`;
  ctx.fillStyle = p.accentWarm;
  const streakTxt = `DAY ${String(streakDays).padStart(2, '0')} STREAK`;
  const sw = drawTrackedText(ctx, streakTxt, rx, py + 9, 1.5, 'right');
  rx -= sw + 10;
  ctx.save();
  clearCtxShadow(ctx);
  ctx.beginPath();
  ctx.arc(rx, py + 9, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  rx -= 16;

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

  // Monumental Hero Row: Left huge score (`91 /100`), Right vertical rule + earned breakdown
  const heroSplitX = padX + 340;
  ctx.font = `600 116px ${FONT_SANS}`;
  ctx.fillStyle = p.ink;
  const sStr = String(p2);
  ctx.fillText(sStr, padX - 4, py - 8);
  const sW = ctx.measureText(sStr).width;
  ctx.font = `400 28px ${FONT_MONO}`;
  ctx.fillStyle = p.faint;
  ctx.fillText('/100', padX + sW + 6, py + 66);

  drawHairlineV(ctx, heroSplitX, py + 8, py + 114, p.hairline);
  const metaX = heroSplitX + 32;
  ctx.font = `600 12px ${FONT_MONO}`;
  ctx.fillStyle = p.accentCrisp;
  drawTrackedText(ctx, `${tier.tierCode}  ·  ${tier.tierLabel}`, metaX, py + 12, 1.8);

  ctx.font = `400 24px ${FONT_SERIF}`;
  ctx.fillStyle = p.ink;
  ctx.fillText(tier.headline, metaX, py + 42);

  ctx.font = `500 14px ${FONT_MONO}`;
  ctx.fillStyle = p.muted;
  ctx.fillText(
    `Sarvam Prism  ${p1} → ${p2} (${prismDelta >= 0 ? '+' : ''}${prismDelta} pts)`,
    metaX,
    py + 82
  );

  if (keytermsCov?.total > 0) {
    ctx.font = `400 12px ${FONT_MONO}`;
    ctx.fillStyle = p.faint;
    ctx.fillText(
      `Document AI Keyterms: ${keytermsCov.hitCount}/${keytermsCov.total} spoken (${keytermsCov.hitRatePct}%)`,
      metaX,
      py + 106
    );
  }

  py += 144;
  drawHairlineH(ctx, padX, rightEdge, py, p.hairline);
  py += 30;

  // Precision Waveform Section
  ctx.font = `500 11.5px ${FONT_MONO}`;
  ctx.fillStyle = p.muted;
  drawTrackedText(ctx, 'ACOUSTIC CADENCE CONTOUR', padX, py, 1.8);
  ctx.textAlign = 'right';
  ctx.fillStyle = p.faint;
  ctx.fillText(`90-SECOND LOOP (${a1.durationSec || 38}s → ${a2.durationSec || 27}s)`, rightEdge, py);
  ctx.textAlign = 'left';
  py += 34;

  ctx.font = `500 11.5px ${FONT_MONO}`;
  ctx.fillStyle = p.accentWarm;
  ctx.fillText('01  ATTEMPT 1 · BLIND CAPTURE', padX, py);
  ctx.textAlign = 'right';
  ctx.fillStyle = p.muted;
  ctx.fillText(`${ttp1}s to point  ·  ${cpm1}/min  ·  ${f1} freezes`, rightEdge, py);
  ctx.textAlign = 'left';
  py += 22;

  drawPrecisionWaveform(ctx, {
    x: padX,
    y: py,
    w: innerW,
    h: 58,
    bars: buildPrecisionSpectrum(card, 1, 178),
    palette: p,
    attemptNum: 1,
  });
  py += 80;

  ctx.font = `500 11.5px ${FONT_MONO}`;
  ctx.fillStyle = p.accentCrisp;
  ctx.fillText('02  ATTEMPT 2 · CRISP RE-SPEAK', padX, py);
  ctx.textAlign = 'right';
  ctx.fillStyle = p.ink;
  ctx.fillText(`${ttp2}s to point  ·  ${cpm2}/min  ·  ${f2} freezes`, rightEdge, py);
  ctx.textAlign = 'left';
  py += 22;

  drawPrecisionWaveform(ctx, {
    x: padX,
    y: py,
    w: innerW,
    h: 58,
    bars: buildPrecisionSpectrum(card, 2, 178),
    palette: p,
    attemptNum: 2,
  });
  py += 84;

  drawHairlineH(ctx, padX, rightEdge, py, p.hairline);
  py += 30;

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
    if (idx > 0) drawHairlineV(ctx, sx, py + 4, py + 104, p.hairline);

    ctx.font = `500 11px ${FONT_MONO}`;
    ctx.fillStyle = p.faint;
    drawTrackedText(ctx, st.label, sx + xPad, py, 1.6);

    ctx.font = `600 50px ${FONT_SANS}`;
    ctx.fillStyle = p.ink;
    ctx.fillText(st.hero, sx + xPad, py + 22);

    ctx.font = `400 13px ${FONT_MONO}`;
    ctx.fillStyle = p.muted;
    ctx.fillText(st.sub, sx + xPad, py + 84);
  });

  py += 136;
  if (dims.length > 0) {
    drawHairlineH(ctx, padX, rightEdge, py, p.hairline);
    py += 32;

    // 2×2 Rubric Micro-Lines (real measured scores only)
    const pGap = 44;
    const prW = (innerW - pGap) / 2;
    dims.forEach((d, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const dx = padX + col * (prW + pGap);
      const dy = py + row * 52;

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

      const trackY = dy + 23;
      drawSharpRect(ctx, dx, trackY, prW, 3, p.barTrack);

      const fillW = Math.max(4, Math.min(prW, (d.v2 / 5) * prW));
      drawSharpRect(ctx, dx, trackY, fillW, 3, p.accentCrisp);

      if (d.v1 !== null) {
        const tickX = dx + Math.max(1, Math.min(prW - 2, (d.v1 / 5) * prW));
        drawSharpRect(ctx, tickX, trackY - 3.5, 2.5, 10, p.accentWarm);
      }
    });

    py += Math.ceil(dims.length / 2) * 52 + 16;
  }

  // Spoken Quote Transformation OR Anchor Beats (never draw empty quotes)
  if (rawQuoteText || cleanQuoteText) {
    drawHairlineH(ctx, padX, rightEdge, py, p.hairline);
    py += 32;

    ctx.font = `500 10.5px ${FONT_MONO}`;
    ctx.fillStyle = p.faint;
    const pQuoteLabel =
      rawQuoteText && cleanQuoteText
        ? 'SPOKEN TRANSFORMATION · BEFORE → AFTER'
        : cleanQuoteText
          ? 'ATTEMPT 2 DELIVERED ANSWER'
          : 'ATTEMPT 1 BLIND CAPTURE';
    drawTrackedText(ctx, pQuoteLabel, padX, py, 1.6);
    py += 26;

    if (rawQuoteText) {
      ctx.font = `italic 400 19px ${FONT_SERIF}`;
      ctx.fillStyle = p.muted;
      const rawLines = truncateToLines(ctx, `“${rawQuoteText}”`, innerW, 2);
      rawLines.forEach((line, i) => ctx.fillText(line, padX, py + i * 26));
      py += rawLines.length * 26 + 20;
    }

    if (cleanQuoteText) {
      ctx.font = `400 26.5px ${FONT_SERIF}`;
      const cleanLines = truncateToLines(ctx, `“${cleanQuoteText}”`, innerW - 24, 4);
      const blockH = Math.max(52, cleanLines.length * 34 - 4);
      drawSharpRect(ctx, padX, py + 4, 3, blockH, p.accentCrisp);

      ctx.fillStyle = p.ink;
      cleanLines.forEach((line, i) => ctx.fillText(line, padX + 22, py + i * 33));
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
  }

  // Subtle decorative Sarvam motif center divider + Colophon Footer
  const footerLineY = H - 96;
  drawHairlineH(ctx, padX, rightEdge, footerLineY, p.hairline);
  if (motifImg && motifImg.naturalWidth > 0) {
    ctx.save();
    clearCtxShadow(ctx);
    ctx.globalAlpha = p.isTransparent ? 0.35 : 0.22;
    const mw = 96;
    const mh = Math.round((mw * motifImg.naturalHeight) / motifImg.naturalWidth);
    ctx.drawImage(motifImg, (W - mw) / 2, footerLineY - mh / 2, mw, mh);
    ctx.restore();
  }

  const fy = H - 52;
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

  ctx.textAlign = 'right';
  ctx.font = `500 12px ${FONT_MONO}`;
  ctx.fillStyle = p.muted;
  ctx.fillText('#SarvamYearEndHackathon', rightEdge, fy);
  ctx.textAlign = 'left';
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
