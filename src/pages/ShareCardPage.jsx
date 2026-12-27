import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  buildLast7DayActivity,
  buildSessionNotesMarkdown,
  computeDailyStreak,
  computeEarnedTier,
  decodeShareCardFromHash,
  encodeShareCardToHash,
  loadShareCard,
  loadShareCardAsync,
  loadSpeakerHandle,
  saveSpeakerHandle,
} from '../lib/storage.js';
import { renderShareCardToBlob, renderShareCardToCanvas } from '../lib/shareCardCanvas.js';
import { SarvamAttribution, SarvamLogomark, SarvamMotif } from '../components/SarvamBrand.jsx';

export function ShareCardPage({ shareId = 'demo', onNavigate }) {
  const [card, setCard] = useState(() => loadShareCard(shareId));
  const [loading, setLoading] = useState(() => !loadShareCard(shareId));
  const [copiedMode, setCopiedMode] = useState('');
  const [format, setFormat] = useState('landscape'); // 'landscape' | 'square' | 'portrait'
  const [theme, setTheme] = useState('obsidian'); // 'obsidian' | 'ivory' | 'transparent'
  const [heroStat, setHeroStat] = useState('prism'); // 'prism' | 'time' | 'fillers'
  const [hideTranscript, setHideTranscript] = useState(false);
  const [showHashtag, setShowHashtag] = useState(true);
  const [showQr, setShowQr] = useState(true);
  const [captionTab, setCaptionTab] = useState('x'); // 'x' | 'linkedin' | 'discord'
  const [backdropObj, setBackdropObj] = useState(null); // { url, img, name }
  const [backdropScrim, setBackdropScrim] = useState(0.56);
  const [overlayPreview, setOverlayPreview] = useState('checker'); // 'checker' | 'dark' | 'daylight'
  const [speakerHandle, setSpeakerHandle] = useState(() => loadSpeakerHandle());
  const [exportStatus, setExportStatus] = useState('');
  const [renderingCanvas, setRenderingCanvas] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const canvasRef = useRef(null);
  const backdropInputRef = useRef(null);
  const backdropUrlRef = useRef('');

  useEffect(() => {
    return () => {
      if (backdropUrlRef.current) {
        URL.revokeObjectURL(backdropUrlRef.current);
        backdropUrlRef.current = '';
      }
    };
  }, []);

  const handleBackdropUpload = (event) => {
    const file = event.target?.files?.[0];
    if (event.target) event.target.value = '';
    if (!file || !file.type.startsWith('image/')) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      if (backdropUrlRef.current) URL.revokeObjectURL(backdropUrlRef.current);
      backdropUrlRef.current = url;
      setBackdropObj({ url, img, name: file.name });
      setExportStatus(`Photo backdrop loaded (${file.name})`);
      setTimeout(() => setExportStatus(''), 3000);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setExportStatus('Could not read that image file.');
    };
    img.src = url;
  };

  const handleClearBackdrop = () => {
    if (backdropUrlRef.current) {
      URL.revokeObjectURL(backdropUrlRef.current);
      backdropUrlRef.current = '';
    }
    setBackdropObj(null);
  };

  useEffect(() => {
    const hashCard =
      typeof window !== 'undefined' ? decodeShareCardFromHash(window.location.hash) : null;
    const sync = loadShareCard(shareId);
    if (hashCard && (!sync || shareId === 'shared' || hashCard.id === shareId)) {
      setCard(hashCard);
      if (hashCard.sharedMeta?.heroStat) setHeroStat(hashCard.sharedMeta.heroStat);
      if (hashCard.sharedMeta?.hideTranscript) setHideTranscript(true);
      if (hashCard.sharedMeta?.speakerHandle) setSpeakerHandle(hashCard.sharedMeta.speakerHandle);
      setLoading(false);
      return;
    }
    if (sync) {
      setCard(sync);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    loadShareCardAsync(shareId)
      .then((res) => {
        if (!cancelled) {
          setCard(res || hashCard || null);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCard(hashCard || null);
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [shareId]);

  const effectiveCard = useMemo(() => {
    if (!card) return null;
    if (card.isSharedSnapshot && Array.isArray(card.weekActivity)) {
      return card;
    }
    const liveStreak = computeDailyStreak();
    const liveWeek = buildLast7DayActivity();
    return {
      ...card,
      streakDays: Math.max(Number(card.streakDays || 0), Number(liveStreak.currentStreak || 0), 1),
      repNumber: Math.max(1, Number(card.repNumber || liveStreak.totalSessions || 1)),
      weekActivity: Array.isArray(card.weekActivity) ? card.weekActivity : liveWeek,
    };
  }, [card]);

  const renderOptions = useMemo(
    () => ({
      format,
      theme,
      speakerHandle,
      heroStat,
      hideTranscript,
      showHashtag,
      showQr,
      qrUrl: 'https://fluencymirrorsarvam.onrender.com',
      backdropImage: backdropObj?.img || null,
      backdropScrim,
    }),
    [
      format,
      theme,
      speakerHandle,
      heroStat,
      hideTranscript,
      showHashtag,
      showQr,
      backdropObj,
      backdropScrim,
    ]
  );

  useEffect(() => {
    if (!effectiveCard || !canvasRef.current) return undefined;
    let cancelled = false;
    setRenderingCanvas(true);
    renderShareCardToCanvas(canvasRef.current, effectiveCard, renderOptions)
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setRenderingCanvas(false);
      });
    return () => {
      cancelled = true;
    };
  }, [effectiveCard, renderOptions]);

  if (loading) {
    return (
      <div className="max-w-xl mx-auto card p-8 text-center text-xs text-slate-500">
        Loading Spoken Clarity Summary…
      </div>
    );
  }

  if (!effectiveCard) {
    return (
      <div className="max-w-xl mx-auto card p-8 text-center space-y-3">
        <h1 className="text-lg font-semibold text-slate-900">Share Card Not Found Locally</h1>
        <p className="text-xs text-slate-500">
          Share cards are stored locally in your browser (IndexedDB + localStorage). View the sample card or complete a drill first.
        </p>
        <div className="flex justify-center gap-2 pt-2">
          <button type="button" onClick={() => onNavigate('/share/demo')} className="btn btn-ghost btn-sm bg-white">
            View Sample Card
          </button>
          <button type="button" onClick={() => onNavigate('/app')} className="btn btn-primary btn-sm">
            Open Studio
          </button>
        </div>
      </div>
    );
  }

  const a1 = effectiveCard.attempt1 || {};
  const a2 = effectiveCard.attempt2 || {};
  const ttpDelta = Number(((a2.timeToPointSec || 0) - (a1.timeToPointSec || 0)).toFixed(1));
  const cpmDelta = Number(((a2.crutchesPerMin || 0) - (a1.crutchesPerMin || 0)).toFixed(1));
  const prismDelta = Math.round((a2.prismScore || 0) - (a1.prismScore || 0));
  const tier = computeEarnedTier(effectiveCard);
  const keytermsCov = a2.keytermCoverage || a1.keytermCoverage || null;

  const shareSummary = [
    `Trained spoken clarity in 90 seconds on Fluency Mirror (Powered by @SarvamAI):`,
    `${tier.tierCode} · ${tier.tierLabel} (${effectiveCard.streakDays}-day streak)`,
    `Scenario: ${effectiveCard.scenarioTitle}`,
    `Time-to-Point: ${a1.timeToPointSec}s → ${a2.timeToPointSec}s (${ttpDelta}s)`,
    `Crutches/min: ${a1.crutchesPerMin} → ${a2.crutchesPerMin} (${cpmDelta})`,
    `Sarvam Prism Clarity: ${a1.prismScore}/100 → ${a2.prismScore}/100 (${prismDelta >= 0 ? '+' : ''}${prismDelta} pts)`,
    `Built with Saaras v4, Instant Voice Cloning, Sarvam 105B, Sarvam Prism & Sarvam's latest TTS model.`,
    `#SarvamYearEndHackathon @SarvamForDevs`,
  ].join('\n');

  const shortPost = [
    `Day ${effectiveCard.streakDays} practicing out loud on Fluency Mirror (${effectiveCard.scenarioTitle}):`,
    `Time to point: ${a1.timeToPointSec}s → ${a2.timeToPointSec}s | Fillers: ${a1.crutchesPerMin} → ${a2.crutchesPerMin}/min | Prism: ${a1.prismScore} → ${a2.prismScore}.`,
    showHashtag ? '#SarvamYearEndHackathon @SarvamForDevs' : 'https://fluencymirrorsarvam.onrender.com',
  ].join('\n');

  const linkedinPost = [
    `Day ${effectiveCard.streakDays} of a 90-second daily speaking habit (Upskill track).`,
    '',
    `Drill: ${effectiveCard.scenarioTitle}`,
    `- Time to point: ${a1.timeToPointSec}s → ${a2.timeToPointSec}s`,
    `- Fillers: ${a1.crutchesPerMin} → ${a2.crutchesPerMin}/min`,
    `- Silence freezes: ${a1.freezeCount ?? 0} → ${a2.freezeCount ?? 0}`,
    `- Sarvam Prism: ${a1.prismScore}/100 → ${a2.prismScore}/100`,
    '',
    `Built on Sarvam AI (Saaras v4, Instant Voice Cloning, Sarvam 105B, and Prism) so I can hear the tightened take in my own voice.`,
    showHashtag ? '#SarvamYearEndHackathon #BuildWithSarvam' : 'https://fluencymirrorsarvam.onrender.com',
  ].join('\n');

  const discordPost = [
    `**Fluency Mirror — ${effectiveCard.scenarioTitle}** (Day ${effectiveCard.streakDays})`,
    `TTP: ${a1.timeToPointSec}s → ${a2.timeToPointSec}s · Fillers: ${a1.crutchesPerMin} → ${a2.crutchesPerMin}/min · Prism: ${a1.prismScore} → ${a2.prismScore}/100`,
    `https://fluencymirrorsarvam.onrender.com`,
  ].join('\n');

  const activeCaption =
    captionTab === 'linkedin' ? linkedinPost : captionTab === 'discord' ? discordPost : shortPost;

  const handleCopyShareLink = async () => {
    const encoded = encodeShareCardToHash(effectiveCard, {
      hideTranscript,
      speakerHandle,
      heroStat,
    });
    const base =
      typeof window !== 'undefined' ? window.location.origin : 'https://fluencymirrorsarvam.onrender.com';
    const url = encoded
      ? `${base}/share/${effectiveCard.id || 'shared'}#d=${encoded}`
      : `${base}/share/${effectiveCard.id || 'demo'}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedMode('link');
      setExportStatus(
        hideTranscript
          ? 'Copied private link (transcripts omitted)'
          : 'Copied portable link — works on any browser'
      );
      setTimeout(() => setCopiedMode(''), 2400);
      setTimeout(() => setExportStatus(''), 4000);
    } catch {
      setCopiedMode('');
    }
  };

  const handleCopyText = async (text, mode) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMode(mode);
      setTimeout(() => setCopiedMode(''), 2200);
    } catch {
      setCopiedMode('');
    }
  };

  const handleDownloadPng = async () => {
    try {
      setExportStatus('Rendering PNG…');
      const blob = await renderShareCardToBlob(effectiveCard, renderOptions);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const slug = String(effectiveCard.scenarioTitle || 'delta')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 32);
      const dimsLabel =
        format === 'portrait' ? '1080×1350' : format === 'square' ? '1080×1080' : '1200×630';
      a.href = url;
      a.download = `fluency-mirror-${slug}-${format}-${theme}.png`;
      a.click();
      setExportStatus(`Downloaded ${dimsLabel} PNG`);
      setTimeout(() => URL.revokeObjectURL(url), 2800);
      setTimeout(() => setExportStatus(''), 4500);
    } catch (err) {
      setExportStatus(err?.message || 'Unable to export PNG.');
    }
  };

  const handleCopyImage = async () => {
    try {
      if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
        setExportStatus('Image clipboard is unavailable — click Download PNG instead.');
        return;
      }
      setExportStatus('Copying PNG…');
      const blob = await renderShareCardToBlob(effectiveCard, renderOptions);
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      setExportStatus('Copied 2× PNG — paste directly into X or LinkedIn');
      setTimeout(() => setExportStatus(''), 3500);
    } catch {
      setExportStatus('Image clipboard was blocked — click Download PNG instead.');
    }
  };

  const p1 = a1.prism || {};
  const p2 = a2.prism || {};
  const hasRealNum = (v) => v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v));
  const hasRubricDims =
    hasRealNum(p1?.directness?.score) &&
    hasRealNum(p2?.directness?.score) &&
    hasRealNum(p1?.structure?.score) &&
    hasRealNum(p2?.structure?.score) &&
    hasRealNum(p1?.filler_control?.score) &&
    hasRealNum(p2?.filler_control?.score);

  const checkerboardStyle =
    theme === 'transparent' && !backdropObj
      ? overlayPreview === 'dark'
        ? {
            backgroundColor: '#0f172a',
            backgroundImage: 'linear-gradient(rgba(9,11,15,0.42), rgba(9,11,15,0.68)), url(/assets/img/photo-desk.jpg)',
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }
        : overlayPreview === 'daylight'
          ? {
              backgroundColor: '#1e293b',
              backgroundImage: 'linear-gradient(rgba(9,11,15,0.46), rgba(9,11,15,0.68)), url(/assets/img/photo-headphones.jpg)',
              backgroundSize: 'cover',
              backgroundPosition: 'center',
            }
          : {
              backgroundColor: '#1e293b',
              backgroundImage:
                'linear-gradient(45deg, #0f172a 25%, transparent 25%), linear-gradient(-45deg, #0f172a 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #0f172a 75%), linear-gradient(-45deg, transparent 75%, #0f172a 75%)',
              backgroundSize: '20px 20px',
              backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
            }
      : undefined;

  return (
    <div className="max-w-5xl mx-auto space-y-5 fade-in min-w-0">
      {/* Calm Gallery Header */}
      <div className="flex flex-wrap items-end justify-between gap-3 fm-no-print">
        <div>
          <div className="text-xs font-medium tracking-wide text-slate-500">
            Progress Card · {tier.tierCode}
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-950 tracking-tight mt-0.5">
            Before &amp; After Summary
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={handleDownloadPng} className="btn btn-primary btn-sm">
            Download PNG
          </button>
          <button type="button" onClick={handleCopyImage} className="btn btn-ghost btn-sm bg-white border border-slate-200">
            Copy Image
          </button>
          <button
            type="button"
            onClick={handleCopyShareLink}
            className="btn btn-ghost btn-sm bg-white border border-slate-200"
          >
            {copiedMode === 'link' ? 'Copied Link' : 'Copy Share Link'}
          </button>
          <button
            type="button"
            onClick={() => handleCopyText(buildSessionNotesMarkdown(effectiveCard), 'md')}
            className="btn btn-ghost btn-sm bg-white border border-slate-200"
          >
            {copiedMode === 'md' ? 'Copied .md' : 'Copy Notes (.md)'}
          </button>
          <button type="button" onClick={() => onNavigate('/app')} className="btn btn-ghost btn-sm text-slate-600">
            New Drill →
          </button>
        </div>
      </div>

      {/* Minimal Gallery Stage & Finish Switcher */}
      <div className="card p-4 sm:p-6 space-y-4 fm-no-print">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex flex-wrap items-end gap-4">
            <div>
              <span className="block text-xs font-medium text-slate-600 mb-1.5">
                Format
              </span>
              <div className="inline-flex rounded-lg bg-slate-100 p-0.5 border border-slate-200">
                <button
                  type="button"
                  onClick={() => setFormat('landscape')}
                  className={`min-h-[36px] sm:min-h-0 px-3 py-1.5 sm:px-2.5 sm:py-1 rounded-md text-xs font-medium transition-all ${
                    format === 'landscape'
                      ? 'bg-white text-slate-950 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Wide
                </button>
                <button
                  type="button"
                  onClick={() => setFormat('square')}
                  className={`min-h-[36px] sm:min-h-0 px-3 py-1.5 sm:px-2.5 sm:py-1 rounded-md text-xs font-medium transition-all ${
                    format === 'square'
                      ? 'bg-white text-slate-950 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Square
                </button>
                <button
                  type="button"
                  onClick={() => setFormat('portrait')}
                  className={`min-h-[36px] sm:min-h-0 px-3 py-1.5 sm:px-2.5 sm:py-1 rounded-md text-xs font-medium transition-all ${
                    format === 'portrait'
                      ? 'bg-white text-slate-950 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Story
                </button>
              </div>
            </div>

            <div>
              <span className="block text-xs font-medium text-slate-600 mb-1.5">
                Edition
              </span>
              <div className="inline-flex rounded-lg bg-slate-100 p-0.5 border border-slate-200">
                <button
                  type="button"
                  onClick={() => setTheme('obsidian')}
                  className={`min-h-[36px] sm:min-h-0 px-3 py-1.5 sm:px-2.5 sm:py-1 rounded-md text-xs font-medium transition-all ${
                    theme === 'obsidian'
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Noir
                </button>
                <button
                  type="button"
                  onClick={() => setTheme('ivory')}
                  className={`min-h-[36px] sm:min-h-0 px-3 py-1.5 sm:px-2.5 sm:py-1 rounded-md text-xs font-medium transition-all ${
                    theme === 'ivory'
                      ? 'bg-[#f5f2eb] text-slate-950 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Ivory Paper
                </button>
                <button
                  type="button"
                  onClick={() => setTheme('transparent')}
                  className={`min-h-[36px] sm:min-h-0 px-3 py-1.5 sm:px-2.5 sm:py-1 rounded-md text-xs font-medium transition-all ${
                    theme === 'transparent'
                      ? 'bg-white text-slate-950 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Clear Overlay
                </button>
              </div>
            </div>

            <div>
              <span className="block text-xs font-medium text-slate-600 mb-1.5">
                Hero Stat
              </span>
              <div className="inline-flex rounded-lg bg-slate-100 p-0.5 border border-slate-200">
                {[
                  { key: 'prism', label: 'Prism' },
                  { key: 'time', label: 'Time Saved' },
                  { key: 'fillers', label: 'Fillers' },
                ].map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setHeroStat(opt.key)}
                    className={`min-h-[36px] sm:min-h-0 px-3 py-1.5 sm:px-2.5 sm:py-1 rounded-md text-xs font-medium transition-all ${
                      heroStat === opt.key
                        ? 'bg-white text-slate-950 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="min-w-[190px]">
              <label
                htmlFor="fm-speaker-handle"
                className="block text-xs font-medium text-slate-600 mb-1.5"
              >
                Attribution Tag
              </label>
              <input
                id="fm-speaker-handle"
                name="speakerHandle"
                type="text"
                maxLength={36}
                placeholder="Your @handle (optional)"
                value={speakerHandle}
                onChange={(e) => {
                  const val = e.target.value;
                  setSpeakerHandle(val);
                  saveSpeakerHandle(val);
                }}
                className="w-full px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />
            </div>
          </div>

          <div className="text-[11px] font-mono text-slate-500">
            {exportStatus ? (
              <span className="text-emerald-700 font-semibold">{exportStatus}</span>
            ) : renderingCanvas ? (
              'Rendering 2× PNG…'
            ) : theme === 'transparent' ? (
              'Transparent PNG overlay'
            ) : (
              format === 'square'
                ? '1080×1080 · 2× PNG'
                : format === 'portrait'
                  ? '1080×1350 · 2× PNG'
                  : '1200×630 · 2× PNG'
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-700">
          <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={hideTranscript}
              onChange={(e) => setHideTranscript(e.target.checked)}
              className="accent-slate-900"
            />
            <span>Hide transcript</span>
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showHashtag}
              onChange={(e) => setShowHashtag(e.target.checked)}
              className="accent-slate-900"
            />
            <span>Show hackathon hashtag</span>
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showQr}
              onChange={(e) => setShowQr(e.target.checked)}
              className="accent-slate-900"
            />
            <span>Corner QR code</span>
          </label>

          <input
            ref={backdropInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleBackdropUpload}
            className="hidden"
          />

          <div className="flex flex-wrap items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={() => backdropInputRef.current?.click()}
              className="px-2.5 py-1 rounded-md border border-slate-200 bg-white text-xs font-medium text-slate-800 hover:border-slate-900"
            >
              {backdropObj ? 'Change Photo' : 'Upload Photo Backdrop'}
            </button>

            {backdropObj && (
              <>
                <label className="inline-flex items-center gap-1.5 text-[11px] font-medium tabular-nums text-slate-600">
                  <span>Scrim {Math.round(backdropScrim * 100)}%</span>
                  <input
                    type="range"
                    min="0.25"
                    max="0.80"
                    step="0.05"
                    value={backdropScrim}
                    onChange={(e) => setBackdropScrim(Number(e.target.value))}
                    className="w-20 accent-slate-900"
                  />
                </label>
                <button
                  type="button"
                  onClick={handleClearBackdrop}
                  className="text-[11px] font-medium text-rose-700 hover:text-rose-900"
                >
                  Remove
                </button>
              </>
            )}

            {theme === 'transparent' && !backdropObj && (
              <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-0.5 border border-slate-200">
                {[
                  { key: 'checker', label: 'Grid' },
                  { key: 'dark', label: 'Dark Photo' },
                  { key: 'daylight', label: 'Daylight' },
                ].map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setOverlayPreview(opt.key)}
                    className={`px-2 py-0.5 rounded text-[11px] font-medium transition-all ${
                      overlayPreview === opt.key
                        ? 'bg-white text-slate-950 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div
          style={checkerboardStyle}
          className="flex justify-center rounded-xl border border-slate-200/80 bg-slate-100/70 p-4 sm:p-7 overflow-hidden"
        >
          <canvas
            id="fm-share-canvas-preview"
            ref={canvasRef}
            role="img"
            aria-label={`Shareable spoken clarity card for ${effectiveCard.scenarioTitle}: Sarvam Prism ${a1.prismScore} to ${a2.prismScore}, Time-to-Point ${a1.timeToPointSec}s to ${a2.timeToPointSec}s`}
            className={`block h-auto rounded-lg shadow-2xl transition-all ${
              format === 'portrait'
                ? 'w-full max-w-[430px]'
                : format === 'square'
                  ? 'w-full max-w-[540px]'
                  : 'w-full max-w-[860px]'
            } ${theme === 'transparent' ? 'shadow-none' : ''}`}
          />
        </div>
      </div>

      {/* Platform Caption Tabs */}
      <div className="card p-4 sm:p-5 space-y-3 fm-no-print">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-lg bg-slate-100 p-0.5 border border-slate-200">
            {[
              { key: 'x', label: 'X' },
              { key: 'linkedin', label: 'LinkedIn' },
              { key: 'discord', label: 'Discord / WhatsApp' },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setCaptionTab(tab.key)}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-all ${
                  captionTab === tab.key
                    ? 'bg-white text-slate-950 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => handleCopyText(activeCaption, `cap-${captionTab}`)}
            className="btn btn-primary btn-sm"
          >
            {copiedMode === `cap-${captionTab}`
              ? 'Copied Caption'
              : `Copy ${captionTab === 'x' ? 'X' : captionTab === 'linkedin' ? 'LinkedIn' : 'Discord'} Caption`}
          </button>
        </div>
        <pre className="m-0 rounded-lg bg-slate-50 border border-slate-200/80 px-3.5 py-2.5 text-xs text-slate-700 whitespace-pre-wrap font-sans leading-relaxed">
          {activeCaption}
        </pre>
      </div>

      {/* Collapsible Full Session Telemetry & Print View (keeps page crisp above the fold) */}
      <div className="card p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 fm-no-print">
          <button
            type="button"
            onClick={() => setShowDetails((v) => !v)}
            className="text-xs font-semibold text-slate-800 hover:text-slate-950 flex items-center gap-2"
          >
            <span>{showDetails ? 'Hide Full Session Transcript & Print View' : 'Show Full Session Transcript, Anchor Beats & Print View'}</span>
          </button>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => handleCopyText(shareSummary, 'full')} className="btn btn-ghost btn-sm bg-white">
              {copiedMode === 'full' ? 'Copied Summary' : 'Copy Full Summary'}
            </button>
            <button type="button" onClick={() => window.print()} className="btn btn-ghost btn-sm bg-white">
              Print / Save PDF
            </button>
          </div>
        </div>

        {(showDetails || typeof window !== 'undefined' && window.matchMedia?.('print').matches) && (
          <div className="pt-4 border-t border-slate-100 space-y-4 fade-in">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="badge bg-slate-900 text-white inline-flex items-center gap-1.5">
                    <SarvamLogomark tone="light" size={11} />
                    <span>Fluency Mirror</span>
                  </span>
                  <span className="badge badge-neutral">{effectiveCard.category}</span>
                  <SarvamAttribution tone="dark" prefix="Verified by" size={11} className="text-[11px]" />
                </div>
                <h2 className="mt-2 text-lg font-bold text-slate-950">{effectiveCard.scenarioTitle}</h2>
              </div>
              <div className="text-right font-mono text-sm font-bold text-emerald-700">
                Prism {a1.prismScore} → {a2.prismScore} ({prismDelta >= 0 ? `+${prismDelta}` : prismDelta} pts)
              </div>
            </div>

            {hasRubricDims && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono">
                <span>Directness {Number(p1.directness.score).toFixed(1)} → {Number(p2.directness.score).toFixed(1)}</span>
                <span>Structure {Number(p1.structure.score).toFixed(1)} → {Number(p2.structure.score).toFixed(1)}</span>
                <span>Fillers {Number(p1.filler_control.score).toFixed(1)} → {Number(p2.filler_control.score).toFixed(1)}</span>
                <span>Recovery: {p2.pressure_recovery?.recovered ? 'Yes' : 'Needs Cue'}</span>
              </div>
            )}

            {keytermsCov?.total > 0 && (
              <div className="px-3.5 py-2.5 rounded-lg bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-900">
                  Document AI Keyterms Hit: {keytermsCov.hitCount}/{keytermsCov.total} ({keytermsCov.hitRatePct}%)
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {(keytermsCov.hitTerms || []).slice(0, 8).map((term) => (
                    <span key={term} className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700 text-[11px] font-mono">
                      {term}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-1.5">
                  Before · Attempt 1 Blind Capture
                </div>
                <p className="text-xs text-slate-700 leading-[1.6] max-w-[62ch]">{a1.rawTranscript}</p>
              </div>
              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-emerald-800 mb-1.5">
                  After · Attempt 2 Crisp Answer
                </div>
                <p className="text-xs font-medium text-slate-900 leading-[1.6] max-w-[62ch]">{a2.cleanedTranscript}</p>
              </div>
            </div>

            {Array.isArray(effectiveCard.anchorBeats) && effectiveCard.anchorBeats.length > 0 && (
              <div className="grid gap-2 sm:grid-cols-3 text-xs text-slate-800">
                {effectiveCard.anchorBeats.map((b, i) => (
                  <div key={i} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    {b}
                  </div>
                ))}
              </div>
            )}

            <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
              <SarvamAttribution tone="dark" prefix="Powered by" size={11} />
              <SarvamMotif tone="dark" width={64} className="hidden sm:inline-block" />
              <span className="font-mono">#SarvamYearEndHackathon</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
