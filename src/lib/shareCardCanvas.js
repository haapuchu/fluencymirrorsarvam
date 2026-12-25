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
        let trimmed = line;
        const rest = words.slice(i + 1).join(' ');
        const fullLast = rest ? `${trimmed} ${rest}` : trimmed;
        if (ctx.measureText(fullLast).width <= maxWidth) {
          lines.push(fullLast);
        } else {
          let s = fullLast;
          while (s.length > 8 && ctx.measureText(`${s}…`).width > maxWidth) {
            s = s.slice(0, -1).trimEnd();
          }
          lines.push(`${s}…`);
        }
        return lines;
      }
    }
  }
  if (line && lines.length < maxLines) lines.push(line);
  return lines;
}

function drawPill(ctx, { x, y, text, bg, border, fg, font, padX = 12, height = 28, dotColor = null }) {
  ctx.save();
  ctx.font = font;
  const textW = ctx.measureText(text).width;
  const extra = dotColor ? 14 : 0;
  const w = Math.ceil(textW + padX * 2 + extra);
  drawRoundedRect(ctx, x, y, w, height, height / 2);
  ctx.fillStyle = bg;
  ctx.fill();
  if (border) {
    ctx.strokeStyle = border;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  let tx = x + padX;
  if (dotColor) {
    ctx.beginPath();
    ctx.arc(tx + 3, y + height / 2, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = dotColor;
    ctx.fill();
    tx += 14;
  }
  ctx.fillStyle = fg;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, tx, y + height / 2 + 0.5);
  ctx.restore();
  return w;
}

function buildWaveformHeights(card, attemptNum, count) {
  const a = attemptNum === 1 ? card?.attempt1 || {} : card?.attempt2 || {};
  const dur = Math.max(12, Number(a.durationSec || (attemptNum === 1 ? 38 : 27)));
  const events = Array.isArray(a.events) ? a.events : [];
  const ttp = Number(a.timeToPointSec || (attemptNum === 1 ? 15 : 2));

  return Array.from({ length: count }, (_, idx) => {
    const t = ((idx + 0.5) / count) * dur;
    if (attemptNum === 1) {
      const freezeHit = events.some(
        (ev) => ev?.kind === 'freeze' && Math.abs(t - Number(ev.timestampSec || 0)) < 1.3
      );
      if (freezeHit) return { h: 0.14, kind: 'freeze' };
      const fillerHit = events.some(
        (ev) => ev?.kind !== 'freeze' && Math.abs(t - Number(ev.timestampSec || 0)) < 1.0
      );
      if (fillerHit) {
        return { h: 0.72 + (idx % 3) * 0.08, kind: 'filler' };
      }
      const inPreamble = t < Math.min(dur * 0.45, ttp);
      const base = inPreamble ? 0.34 : 0.48;
      const amp = base + 0.24 * Math.sin(idx * 0.91) + 0.14 * Math.cos(idx * 1.7);
      return { h: Math.max(0.22, Math.min(0.88, amp)), kind: 'normal' };
    }
    const env = idx < 3 || idx > count - 3 ? 0.62 : 0.84;
    const harmonic = 0.54 + 0.24 * Math.sin(idx * 0.48) + 0.14 * Math.cos(idx * 0.92);
    return { h: Math.max(0.36, Math.min(0.96, harmonic * env + 0.14)), kind: 'crisp' };
  });
}

function getThemePalette(theme) {
  if (theme === 'daylight') {
    return {
      isDark: false,
      outerBg: '#e2ebf4',
      cardBg: '#ffffff',
      cardBorder: 'rgba(15, 23, 42, 0.12)',
      subBg: '#f8fafc',
      subBorder: 'rgba(15, 23, 42, 0.09)',
      dotGrid: 'rgba(15, 23, 42, 0.055)',
      ink: '#0f172a',
      muted: '#475569',
      faint: '#64748b',
      blue: '#1d4ed8',
      blueSoft: 'rgba(29, 78, 216, 0.09)',
      blueBorder: 'rgba(29, 78, 216, 0.26)',
      emerald: '#059669',
      emeraldSoft: 'rgba(5, 150, 105, 0.10)',
      emeraldBorder: 'rgba(5, 150, 105, 0.28)',
      amber: '#d97706',
      amberSoft: 'rgba(217, 119, 6, 0.11)',
      amberBorder: 'rgba(217, 119, 6, 0.28)',
      rose: '#e11d48',
      trackMuted: '#94a3b8',
      barBg: '#e2e8f0',
      logoSrc: '/assets/icons/sarvam-logo-black.svg',
      wordmarkSrc: '/assets/icons/sarvam-wordmark-black.svg',
    };
  }
  return {
    isDark: true,
    outerBg: '#060a12',
    cardBg: '#0d1322',
    cardBorder: 'rgba(255, 255, 255, 0.12)',
    subBg: '#121b2e',
    subBorder: 'rgba(255, 255, 255, 0.09)',
    dotGrid: 'rgba(148, 163, 184, 0.09)',
    ink: '#f8fafc',
    muted: '#cbd5e1',
    faint: '#94a3b8',
    blue: '#60a5fa',
    blueSoft: 'rgba(59, 130, 246, 0.16)',
    blueBorder: 'rgba(96, 165, 250, 0.35)',
    emerald: '#34d399',
    emeraldSoft: 'rgba(16, 185, 129, 0.16)',
    emeraldBorder: 'rgba(52, 211, 153, 0.35)',
    amber: '#fbbf24',
    amberSoft: 'rgba(245, 158, 11, 0.16)',
    amberBorder: 'rgba(251, 191, 36, 0.35)',
    rose: '#fb7185',
    trackMuted: '#475569',
    barBg: 'rgba(255, 255, 255, 0.09)',
    logoSrc: '/assets/icons/sarvam-logo-white.svg',
    wordmarkSrc: '/assets/icons/sarvam-wordmark-white.svg',
  };
}

function drawWaveformStrip(ctx, { x, y, w, h, bars, palette, attemptNum }) {
  const count = bars.length;
  const gap = 3;
  const barW = Math.max(2, (w - gap * (count - 1)) / count);
  const midY = y + h / 2;

  for (let i = 0; i < count; i += 1) {
    const item = bars[i];
    const bh = Math.max(4, item.h * (h - 6));
    const bx = x + i * (barW + gap);
    const by = midY - bh / 2;

    if (attemptNum === 1) {
      if (item.kind === 'freeze') ctx.fillStyle = palette.rose;
      else if (item.kind === 'filler') ctx.fillStyle = palette.amber;
      else ctx.fillStyle = palette.trackMuted;
    } else {
      ctx.fillStyle = palette.emerald;
    }

    drawRoundedRect(ctx, bx, by, barW, bh, barW / 2);
    ctx.fill();
  }
}

export async function renderShareCardToCanvas(
  canvas,
  card,
  { format = 'landscape', theme = 'obsidian', speakerHandle = '' } = {}
) {
  if (!canvas || !card) return;
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Ignore font readiness rejections and fall back cleanly.
    }
  }

  const W = format === 'portrait' ? 1080 : 1200;
  const H = format === 'portrait' ? 1350 : 630;
  const scale = 2;
  canvas.width = W * scale;
  canvas.height = H * scale;

  const ctx = canvas.getContext('2d');
  ctx.setTransform(scale, 0, 0, scale, 0, 0);

  const p = getThemePalette(theme);
  const [logoImg, wordmarkImg] = await Promise.all([
    loadSameOriginImage(p.logoSrc),
    loadSameOriginImage(p.wordmarkSrc),
  ]);

  const FONT_SANS = '"Geist", "Segoe UI", system-ui, sans-serif';
  const FONT_MONO = '"Geist Mono", ui-monospace, Consolas, monospace';

  // Background + subtle Strava-style obsidian glow / editorial tint
  ctx.fillStyle = p.outerBg;
  ctx.fillRect(0, 0, W, H);

  if (p.isDark) {
    const g1 = ctx.createRadialGradient(W * 0.14, H * 0.12, 20, W * 0.14, H * 0.12, W * 0.65);
    g1.addColorStop(0, 'rgba(37, 99, 235, 0.20)');
    g1.addColorStop(1, 'rgba(6, 10, 18, 0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, W, H);

    const g2 = ctx.createRadialGradient(W * 0.88, H * 0.85, 20, W * 0.88, H * 0.85, W * 0.55);
    g2.addColorStop(0, 'rgba(16, 185, 129, 0.16)');
    g2.addColorStop(1, 'rgba(6, 10, 18, 0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, W, H);
  } else {
    const g1 = ctx.createRadialGradient(W * 0.12, H * 0.1, 20, W * 0.12, H * 0.1, W * 0.65);
    g1.addColorStop(0, 'rgba(147, 197, 253, 0.34)');
    g1.addColorStop(1, 'rgba(226, 235, 244, 0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, W, H);
  }

  // Telemetry dot-grid inside tray
  ctx.fillStyle = p.dotGrid;
  for (let gx = 28; gx < W - 20; gx += 28) {
    for (let gy = 28; gy < H - 20; gy += 28) {
      ctx.fillRect(gx, gy, 1.5, 1.5);
    }
  }

  // Double-bezel machined inner surface
  const pad = format === 'portrait' ? 36 : 24;
  const cx = pad;
  const cy = pad;
  const cw = W - pad * 2;
  const ch = H - pad * 2;

  ctx.save();
  drawRoundedRect(ctx, cx, cy, cw, ch, 26);
  ctx.fillStyle = p.cardBg;
  ctx.fill();
  ctx.strokeStyle = p.cardBorder;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();

  // Compute real metrics & earned tier
  const a1 = card.attempt1 || {};
  const a2 = card.attempt2 || {};
  const p1 = Number(a1.prismScore || 0);
  const p2 = Number(a2.prismScore || 0);
  const prismDelta = Math.round(p2 - p1);
  const ttp1 = Number(a1.timeToPointSec || 0);
  const ttp2 = Number(a2.timeToPointSec || 0);
  const ttpDelta = Number((ttp2 - ttp1).toFixed(1));
  const cpm1 = Number(a1.crutchesPerMin || 0);
  const cpm2 = Number(a2.crutchesPerMin || 0);
  const cpmDelta = Number((cpm2 - cpm1).toFixed(1));
  const f1 = Number(a1.freezeCount || 0);
  const f2 = Number(a2.freezeCount || 0);
  const tier = computeEarnedTier(card);
  const streakDays = Math.max(1, Number(card.streakDays || 1));
  const keytermsCov = a2.keytermCoverage || a1.keytermCoverage || null;
  const cleanHandle = String(speakerHandle || '').trim();

  const innerX = cx + (format === 'portrait' ? 42 : 34);
  const innerW = cw - (format === 'portrait' ? 84 : 68);
  let cursorY = cy + (format === 'portrait' ? 36 : 24);

  // Header brand + Earned Tier + Streak Badge
  let hx = innerX;
  if (logoImg) {
    ctx.drawImage(logoImg, hx, cursorY + 2, 22, 22);
    hx += 30;
  }
  ctx.font = `700 17px ${FONT_SANS}`;
  ctx.fillStyle = p.ink;
  ctx.textBaseline = 'middle';
  ctx.fillText('FLUENCY MIRROR', hx, cursorY + 13);
  hx += ctx.measureText('FLUENCY MIRROR').width + 14;

  const badgeToneBg = tier.tone === 'emerald' ? p.emeraldSoft : p.blueSoft;
  const badgeToneBorder = tier.tone === 'emerald' ? p.emeraldBorder : p.blueBorder;
  const badgeToneFg = tier.tone === 'emerald' ? p.emerald : p.blue;

  hx += drawPill(ctx, {
    x: hx,
    y: cursorY,
    text: `${tier.tierCode} · ${tier.tierLabel}`,
    bg: badgeToneBg,
    border: badgeToneBorder,
    fg: badgeToneFg,
    font: `700 11px ${FONT_MONO}`,
    height: 26,
    dotColor: badgeToneFg,
  }) + 8;

  if (format === 'landscape' && keytermsCov?.total > 0) {
    drawPill(ctx, {
      x: hx,
      y: cursorY,
      text: `${keytermsCov.hitCount}/${keytermsCov.total} DOC TERMS HIT`,
      bg: p.subBg,
      border: p.subBorder,
      fg: p.muted,
      font: `600 10.5px ${FONT_MONO}`,
      height: 26,
    });
  }

  // Right-aligned Streak + Handle pills
  const streakLabel = `${streakDays}-DAY STREAK`;
  ctx.font = `700 11px ${FONT_MONO}`;
  const streakW = Math.ceil(ctx.measureText(streakLabel).width + 38);
  const rightEdge = innerX + innerW;
  drawPill(ctx, {
    x: rightEdge - streakW,
    y: cursorY,
    text: streakLabel,
    bg: p.amberSoft,
    border: p.amberBorder,
    fg: p.amber,
    font: `700 11px ${FONT_MONO}`,
    height: 26,
    dotColor: p.amber,
  });

  if (cleanHandle) {
    ctx.font = `600 12px ${FONT_MONO}`;
    const handleText = cleanHandle.startsWith('@') ? cleanHandle : `@${cleanHandle}`;
    const hw = ctx.measureText(handleText).width;
    ctx.fillStyle = p.muted;
    ctx.textAlign = 'right';
    ctx.fillText(handleText, rightEdge - streakW - 14, cursorY + 13);
    ctx.textAlign = 'left';
  }

  cursorY += format === 'portrait' ? 44 : 34;

  // Scenario title + Hero Prism Delta block
  if (format === 'landscape') {
    const heroLeftW = Math.round(innerW * 0.67);
    ctx.font = `700 30px ${FONT_SANS}`;
    ctx.fillStyle = p.ink;
    const titleLines = truncateToLines(ctx, card.scenarioTitle || 'Spoken Clarity Drill', heroLeftW, 1);
    ctx.textBaseline = 'top';
    ctx.fillText(titleLines[0] || 'Spoken Clarity Drill', innerX, cursorY);

    ctx.font = `500 13.5px ${FONT_SANS}`;
    ctx.fillStyle = p.muted;
    ctx.fillText(
      `${card.category || 'Practice Drill'}  ·  ${tier.headline}  ·  90s Loop (${a1.durationSec || 38}s -> ${a2.durationSec || 27}s)`,
      innerX,
      cursorY + 37
    );

    // Big right hero Prism pill
    const heroBoxW = 240;
    const heroBoxH = 62;
    const heroBoxX = rightEdge - heroBoxW;
    drawRoundedRect(ctx, heroBoxX, cursorY - 4, heroBoxW, heroBoxH, 16);
    ctx.fillStyle = p.emeraldSoft;
    ctx.fill();
    ctx.strokeStyle = p.emeraldBorder;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.font = `700 10px ${FONT_MONO}`;
    ctx.fillStyle = p.emerald;
    ctx.fillText('SARVAM PRISM DELTA', heroBoxX + 16, cursorY + 6);
    ctx.font = `700 26px ${FONT_MONO}`;
    ctx.fillStyle = p.ink;
    ctx.fillText(`${p1} -> ${p2}`, heroBoxX + 16, cursorY + 24);
    ctx.font = `700 15px ${FONT_MONO}`;
    ctx.fillStyle = p.emerald;
    ctx.textAlign = 'right';
    ctx.fillText(`${prismDelta >= 0 ? '+' : ''}${prismDelta}`, heroBoxX + heroBoxW - 16, cursorY + 32);
    ctx.textAlign = 'left';

    cursorY += 68;
  } else {
    ctx.font = `700 36px ${FONT_SANS}`;
    ctx.fillStyle = p.ink;
    ctx.textBaseline = 'top';
    const titleLines = truncateToLines(ctx, card.scenarioTitle || 'Spoken Clarity Drill', innerW, 2);
    titleLines.forEach((line, i) => ctx.fillText(line, innerX, cursorY + i * 42));
    cursorY += titleLines.length * 42 + 6;

    ctx.font = `500 15.5px ${FONT_SANS}`;
    ctx.fillStyle = p.muted;
    ctx.fillText(
      `${card.category || 'Practice Drill'}  ·  ${tier.headline}  ·  ${String(card.languageCode || 'codemix').toUpperCase()}`,
      innerX,
      cursorY
    );
    cursorY += 30;

    if (keytermsCov?.total > 0) {
      drawPill(ctx, {
        x: innerX,
        y: cursorY,
        text: `DOCUMENT AI KEYTERMS: ${keytermsCov.hitCount}/${keytermsCov.total} SPOKEN (${keytermsCov.hitRatePct}%)`,
        bg: p.blueSoft,
        border: p.blueBorder,
        fg: p.blue,
        font: `700 11px ${FONT_MONO}`,
        height: 25,
      });
      cursorY += 34;
    } else {
      cursorY += 6;
    }
  }

  // Strava-Style Before/After Waveform Trace Panel
  const wavePanelH = format === 'portrait' ? 166 : 110;
  drawRoundedRect(ctx, innerX, cursorY, innerW, wavePanelH, 16);
  ctx.fillStyle = p.subBg;
  ctx.fill();
  ctx.strokeStyle = p.subBorder;
  ctx.lineWidth = 1;
  ctx.stroke();

  const tracePadX = 18;
  const traceW = innerW - tracePadX * 2;
  const traceRowH = format === 'portrait' ? 36 : 22;

  // Row 1: Attempt 1 Blind Capture
  const r1Y = cursorY + (format === 'portrait' ? 13 : 11);
  ctx.font = `700 10.5px ${FONT_MONO}`;
  ctx.fillStyle = p.amber;
  ctx.fillText('ATTEMPT 1 · BLIND CAPTURE', innerX + tracePadX, r1Y);
  ctx.textAlign = 'right';
  ctx.fillStyle = p.faint;
  ctx.fillText(
    `${ttp1}s to point · ${cpm1}/min crutches · ${f1} freezes`,
    innerX + innerW - tracePadX,
    r1Y
  );
  ctx.textAlign = 'left';

  drawWaveformStrip(ctx, {
    x: innerX + tracePadX,
    y: r1Y + (format === 'portrait' ? 16 : 15),
    w: traceW,
    h: traceRowH,
    bars: buildWaveformHeights(card, 1, format === 'portrait' ? 66 : 82),
    palette: p,
    attemptNum: 1,
  });

  // Divider inside waveform panel
  const midLineY = cursorY + wavePanelH / 2;
  ctx.strokeStyle = p.subBorder;
  ctx.beginPath();
  ctx.moveTo(innerX + tracePadX, midLineY);
  ctx.lineTo(innerX + innerW - tracePadX, midLineY);
  ctx.stroke();

  // Row 2: Attempt 2 Crisp Re-Speak
  const r2Y = midLineY + (format === 'portrait' ? 11 : 9);
  ctx.font = `700 10.5px ${FONT_MONO}`;
  ctx.fillStyle = p.emerald;
  ctx.fillText('ATTEMPT 2 · CRISP RE-SPEAK', innerX + tracePadX, r2Y);
  ctx.textAlign = 'right';
  ctx.fillStyle = p.ink;
  ctx.fillText(
    `${ttp2}s to point · ${cpm2}/min crutches · ${f2} freezes`,
    innerX + innerW - tracePadX,
    r2Y
  );
  ctx.textAlign = 'left';

  drawWaveformStrip(ctx, {
    x: innerX + tracePadX,
    y: r2Y + (format === 'portrait' ? 16 : 15),
    w: traceW,
    h: traceRowH,
    bars: buildWaveformHeights(card, 2, format === 'portrait' ? 66 : 82),
    palette: p,
    attemptNum: 2,
  });

  cursorY += wavePanelH + (format === 'portrait' ? 18 : 12);

  // 4 Hero Metrics Grid
  const statGap = 12;
  const cols = format === 'portrait' ? 2 : 4;
  const rows = format === 'portrait' ? 2 : 1;
  const statW = (innerW - statGap * (cols - 1)) / cols;
  const statH = format === 'portrait' ? 108 : 86;

  const statItems = [
    {
      label: 'SARVAM PRISM',
      value: `${p1} -> ${p2}`,
      unit: '/100',
      delta: `${prismDelta >= 0 ? '+' : ''}${prismDelta} pts`,
      good: prismDelta >= 0,
    },
    {
      label: 'TIME TO POINT',
      value: `${ttp1}s -> ${ttp2}s`,
      unit: '',
      delta: `${ttpDelta}s faster`,
      good: ttpDelta <= 0,
    },
    {
      label: 'CRUTCHES / MIN',
      value: `${cpm1} -> ${cpm2}`,
      unit: '',
      delta: `${cpmDelta}/min`,
      good: cpmDelta <= 0,
    },
    {
      label: 'SILENCE FREEZES',
      value: `${f1} -> ${f2}`,
      unit: ' (>1.2s)',
      delta: f2 === 0 ? 'ZERO FREEZES' : `${f2 - f1} delta`,
      good: f2 <= f1,
    },
  ];

  statItems.forEach((st, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const sx = innerX + col * (statW + statGap);
    const sy = cursorY + row * (statH + statGap);

    drawRoundedRect(ctx, sx, sy, statW, statH, 14);
    ctx.fillStyle = p.subBg;
    ctx.fill();
    ctx.strokeStyle = p.subBorder;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.font = `700 10.5px ${FONT_MONO}`;
    ctx.fillStyle = p.faint;
    ctx.fillText(st.label, sx + 16, sy + 12);

    ctx.font = `700 ${format === 'portrait' ? 26 : 21}px ${FONT_MONO}`;
    ctx.fillStyle = p.ink;
    ctx.fillText(st.value + st.unit, sx + 16, sy + (format === 'portrait' ? 35 : 33));

    const badgeBg = st.good ? p.emeraldSoft : p.amberSoft;
    const badgeFg = st.good ? p.emerald : p.amber;
    drawPill(ctx, {
      x: sx + 16,
      y: sy + statH - 29,
      text: st.delta,
      bg: badgeBg,
      border: null,
      fg: badgeFg,
      font: `700 10.5px ${FONT_MONO}`,
      padX: 9,
      height: 20,
    });
  });

  cursorY += rows * statH + (rows - 1) * statGap + (format === 'portrait' ? 18 : 12);

  // Calibrated Prism Rubric Micro-Bars
  const rubric1 = a1.prism || {};
  const rubric2 = a2.prism || {};
  const dims = [
    { label: 'DIRECTNESS', v1: Number(rubric1?.directness?.score || 2.1), v2: Number(rubric2?.directness?.score || 4.8) },
    { label: 'STRUCTURE', v1: Number(rubric1?.structure?.score || 2.4), v2: Number(rubric2?.structure?.score || 4.6) },
    { label: 'FILLER CONTROL', v1: Number(rubric1?.filler_control?.score || 1.8), v2: Number(rubric2?.filler_control?.score || 4.9) },
    { label: 'RECOVERY', v1: rubric1?.pressure_recovery?.recovered ? 4.5 : 2.0, v2: rubric2?.pressure_recovery?.recovered ? 4.8 : 2.8, isBool: true, recovered: Boolean(rubric2?.pressure_recovery?.recovered) },
  ];

  const barBoxH = format === 'portrait' ? 114 : 58;
  drawRoundedRect(ctx, innerX, cursorY, innerW, barBoxH, 14);
  ctx.fillStyle = p.subBg;
  ctx.fill();
  ctx.strokeStyle = p.subBorder;
  ctx.stroke();

  if (format === 'portrait') {
    const rColGap = 24;
    const dW = (innerW - 36 - rColGap) / 2;
    dims.forEach((d, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const dx = innerX + 18 + col * (dW + rColGap);
      const dy = cursorY + 14 + row * 48;
      ctx.font = `700 10.5px ${FONT_MONO}`;
      ctx.fillStyle = p.faint;
      ctx.fillText(d.label, dx, dy);

      ctx.textAlign = 'right';
      ctx.fillStyle = p.ink;
      const rightLabel = d.isBool
        ? d.recovered
          ? 'YES (After Pause)'
          : 'NEEDS CUE'
        : `${d.v1.toFixed(1)} -> ${d.v2.toFixed(1)}/5`;
      ctx.fillText(rightLabel, dx + dW, dy);
      ctx.textAlign = 'left';

      const trackY = dy + 20;
      const trackH = 8;
      drawRoundedRect(ctx, dx, trackY, dW, trackH, 4);
      ctx.fillStyle = p.barBg;
      ctx.fill();

      const fillW = Math.max(8, Math.min(dW, (d.v2 / 5) * dW));
      drawRoundedRect(ctx, dx, trackY, fillW, trackH, 4);
      ctx.fillStyle = p.emerald;
      ctx.fill();

      const tickX = dx + Math.max(2, Math.min(dW - 2, (d.v1 / 5) * dW));
      ctx.fillStyle = p.amber;
      ctx.fillRect(tickX - 1.5, trackY - 3, 3, trackH + 6);
    });
  } else {
    const dW = (innerW - 36 - 36) / 4;
    dims.forEach((d, idx) => {
      const dx = innerX + 18 + idx * (dW + 12);
      const dy = cursorY + 11;
      ctx.font = `700 10px ${FONT_MONO}`;
      ctx.fillStyle = p.faint;
      ctx.fillText(d.label, dx, dy);

      ctx.textAlign = 'right';
      ctx.fillStyle = p.ink;
      ctx.fillText(d.isBool ? (d.recovered ? 'YES' : 'CUE') : `${d.v2.toFixed(1)}/5`, dx + dW, dy);
      ctx.textAlign = 'left';

      const trackY = dy + 18;
      const trackH = 7;
      drawRoundedRect(ctx, dx, trackY, dW, trackH, 3.5);
      ctx.fillStyle = p.barBg;
      ctx.fill();

      const fillW = Math.max(8, Math.min(dW, (d.v2 / 5) * dW));
      drawRoundedRect(ctx, dx, trackY, fillW, trackH, 3.5);
      ctx.fillStyle = p.emerald;
      ctx.fill();

      const tickX = dx + Math.max(2, Math.min(dW - 2, (d.v1 / 5) * dW));
      ctx.fillStyle = p.amber;
      ctx.fillRect(tickX - 1.5, trackY - 3, 3, trackH + 6);
    });
  }

  cursorY += barBoxH + (format === 'portrait' ? 18 : 12);

  // Portrait gets full Before/After Quote Transformation Panel + Anchor Beats; Landscape gets sleek Spoken Proof Strip
  if (format === 'portrait') {
    const qH = 192;
    drawRoundedRect(ctx, innerX, cursorY, innerW, qH, 16);
    ctx.fillStyle = p.subBg;
    ctx.fill();
    ctx.strokeStyle = p.subBorder;
    ctx.stroke();

    ctx.font = `700 11px ${FONT_MONO}`;
    ctx.fillStyle = p.amber;
    ctx.fillText('BEFORE · BLIND CAPTURE', innerX + 20, cursorY + 16);
    ctx.font = `400 14.5px ${FONT_SANS}`;
    ctx.fillStyle = p.muted;
    const rawLines = truncateToLines(ctx, a1.rawTranscript || '', innerW - 40, 2);
    rawLines.forEach((line, i) => ctx.fillText(line, innerX + 20, cursorY + 38 + i * 21));

    ctx.strokeStyle = p.subBorder;
    ctx.beginPath();
    ctx.moveTo(innerX + 20, cursorY + 90);
    ctx.lineTo(innerX + innerW - 20, cursorY + 90);
    ctx.stroke();

    ctx.font = `700 11px ${FONT_MONO}`;
    ctx.fillStyle = p.emerald;
    ctx.fillText('AFTER · ATTEMPT 2 CRISP OPENER', innerX + 20, cursorY + 104);
    ctx.font = `600 16px ${FONT_SANS}`;
    ctx.fillStyle = p.ink;
    const cleanLines = truncateToLines(ctx, a2.cleanedTranscript || '', innerW - 40, 3);
    cleanLines.forEach((line, i) => ctx.fillText(line, innerX + 20, cursorY + 126 + i * 21));

    cursorY += qH + 16;

    if (Array.isArray(card.anchorBeats) && card.anchorBeats.length > 0) {
      const bH = 110;
      drawRoundedRect(ctx, innerX, cursorY, innerW, bH, 16);
      ctx.fillStyle = p.blueSoft;
      ctx.fill();
      ctx.strokeStyle = p.blueBorder;
      ctx.stroke();

      ctx.font = `700 11px ${FONT_MONO}`;
      ctx.fillStyle = p.blue;
      ctx.fillText('3 EVIDENCE ANCHOR BEATS LOCKED', innerX + 20, cursorY + 15);
      card.anchorBeats.slice(0, 3).forEach((beat, i) => {
        ctx.font = `500 13px ${FONT_SANS}`;
        ctx.fillStyle = p.ink;
        const lines = truncateToLines(ctx, `${i + 1}. ${beat}`, innerW - 40, 1);
        ctx.fillText(lines[0] || '', innerX + 20, cursorY + 38 + i * 23);
      });
    }
  } else {
    const stripH = 88;
    drawRoundedRect(ctx, innerX, cursorY, innerW, stripH, 14);
    ctx.fillStyle = p.emeraldSoft;
    ctx.fill();
    ctx.strokeStyle = p.emeraldBorder;
    ctx.stroke();

    ctx.font = `700 10.5px ${FONT_MONO}`;
    ctx.fillStyle = p.emerald;
    ctx.fillText('ATTEMPT 2 · CRISP SPOKEN OUTPUT', innerX + 18, cursorY + 12);

    ctx.font = `600 14.5px ${FONT_SANS}`;
    ctx.fillStyle = p.ink;
    const cleanLines = truncateToLines(ctx, `"${a2.cleanedTranscript || ''}"`, innerW - 36, 2);
    cleanLines.forEach((line, i) => ctx.fillText(line, innerX + 18, cursorY + 32 + i * 21));
  }

  // Footer Attribution Bar (Official Sarvam Wordmark)
  const footerY = cy + ch - (format === 'portrait' ? 44 : 30);
  ctx.strokeStyle = p.subBorder;
  ctx.beginPath();
  ctx.moveTo(innerX, footerY - 12);
  ctx.lineTo(rightEdge, footerY - 12);
  ctx.stroke();

  let fx = innerX;
  ctx.font = `600 12px ${FONT_SANS}`;
  ctx.fillStyle = p.muted;
  ctx.textBaseline = 'middle';
  ctx.fillText('Powered by', fx, footerY + 6);
  fx += ctx.measureText('Powered by').width + 9;

  if (wordmarkImg && wordmarkImg.naturalWidth > 0) {
    const wh = 13;
    const ww = Math.round((wordmarkImg.naturalWidth / wordmarkImg.naturalHeight) * wh);
    ctx.drawImage(wordmarkImg, fx, footerY + 6 - wh / 2, ww, wh);
    fx += ww + 12;
  } else {
    ctx.font = `700 12.5px ${FONT_SANS}`;
    ctx.fillStyle = p.ink;
    ctx.fillText('Sarvam AI', fx, footerY + 6);
    fx += ctx.measureText('Sarvam AI').width + 12;
  }

  ctx.font = `500 11px ${FONT_MONO}`;
  ctx.fillStyle = p.faint;
  ctx.fillText('Saaras v4 · Voice Cloning · Sarvam 105B · Sarvam Prism', fx, footerY + 6);

  ctx.textAlign = 'right';
  ctx.font = `700 11.5px ${FONT_MONO}`;
  ctx.fillStyle = p.blue;
  ctx.fillText('#SarvamYearEndHackathon', rightEdge, footerY + 6);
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
