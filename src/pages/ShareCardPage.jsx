import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  computeDailyStreak,
  computeEarnedTier,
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
  const [format, setFormat] = useState('landscape'); // 'landscape' | 'portrait'
  const [theme, setTheme] = useState('obsidian'); // 'obsidian' | 'daylight'
  const [speakerHandle, setSpeakerHandle] = useState(() => loadSpeakerHandle());
  const [exportStatus, setExportStatus] = useState('');
  const [renderingCanvas, setRenderingCanvas] = useState(false);
  const canvasRef = useRef(null);

  useEffect(() => {
    const sync = loadShareCard(shareId);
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
          setCard(res);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [shareId]);

  const effectiveCard = useMemo(() => {
    if (!card) return null;
    const liveStreak = computeDailyStreak();
    return {
      ...card,
      streakDays: Math.max(Number(card.streakDays || 0), Number(liveStreak.currentStreak || 0), 1),
    };
  }, [card]);

  useEffect(() => {
    if (!effectiveCard || !canvasRef.current) return undefined;
    let cancelled = false;
    setRenderingCanvas(true);
    renderShareCardToCanvas(canvasRef.current, effectiveCard, {
      format,
      theme,
      speakerHandle,
    })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setRenderingCanvas(false);
      });
    return () => {
      cancelled = true;
    };
  }, [effectiveCard, format, theme, speakerHandle]);

  if (loading) {
    return (
      <div className="max-w-xl mx-auto card p-8 text-center text-xs text-zinc-500">
        Loading Shareable Delta Card…
      </div>
    );
  }

  if (!effectiveCard) {
    return (
      <div className="max-w-xl mx-auto card p-8 text-center space-y-3">
        <h1 className="text-lg font-semibold text-zinc-900">Share Card Not Found Locally</h1>
        <p className="text-xs text-zinc-500">
          Share cards are stored locally in your browser (IndexedDB + localStorage). View the sample Delta Card or complete a drill first.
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
    `Time-to-Point: ${a1.timeToPointSec}s -> ${a2.timeToPointSec}s (${ttpDelta}s)`,
    `Crutches/min: ${a1.crutchesPerMin} -> ${a2.crutchesPerMin} (${cpmDelta})`,
    `Sarvam Prism Clarity: ${a1.prismScore}/100 -> ${a2.prismScore}/100 (${prismDelta >= 0 ? '+' : ''}${prismDelta} pts)`,
    `Built with Saaras v4, Instant Voice Cloning, Sarvam 105B, Sarvam Prism & Sarvam's latest TTS model.`,
    `#SarvamYearEndHackathon @SarvamForDevs`,
  ].join('\n');

  const shortPost = [
    `${tier.tierCode} (${effectiveCard.streakDays}-day streak) on "${effectiveCard.scenarioTitle}" with @SarvamAI:`,
    `Time-to-Point ${a1.timeToPointSec}s -> ${a2.timeToPointSec}s | Sarvam Prism ${a1.prismScore} -> ${a2.prismScore}/100 (+${prismDelta}).`,
    `#SarvamYearEndHackathon @SarvamForDevs`,
  ].join('\n');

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
      const blob = await renderShareCardToBlob(effectiveCard, { format, theme, speakerHandle });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const slug = String(effectiveCard.scenarioTitle || 'delta')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 32);
      a.href = url;
      a.download = `fluency-mirror-${slug}-${format}-${theme}.png`;
      a.click();
      setExportStatus(`Downloaded ${format === 'portrait' ? '1080×1350' : '1200×630'} PNG`);
      setTimeout(() => {
        URL.revokeObjectURL(url);
      }, 2800);
      setTimeout(() => {
        setExportStatus('');
      }, 4500);
    } catch (err) {
      setExportStatus(err?.message || 'Unable to export PNG.');
    }
  };

  const handleCopyImage = async () => {
    try {
      if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
        setExportStatus('Browser blocked direct image clipboard—use Download PNG instead.');
        return;
      }
      setExportStatus('Copying PNG…');
      const blob = await renderShareCardToBlob(effectiveCard, { format, theme, speakerHandle });
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      setExportStatus('PNG copied—paste directly into X or LinkedIn');
      setTimeout(() => setExportStatus(''), 2800);
    } catch {
      setExportStatus('Image clipboard blocked by browser—click Download PNG Flex Card.');
    }
  };

  const p1 = a1.prism || {};
  const p2 = a2.prism || {};
  const hasRubricDims =
    p1?.directness?.score !== undefined && p2?.directness?.score !== undefined;

  return (
    <div className="max-w-4xl mx-auto space-y-5 fade-in min-w-0">
      {/* Header + Action Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 fm-no-print">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="badge badge-neutral">Before &amp; After Flex Card</span>
            <span className="badge bg-zinc-900 text-white font-mono">
              {tier.tierCode} · {tier.tierLabel}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-zinc-950 tracking-tight">
            Measured Spoken Clarity Delta
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={handleDownloadPng} className="btn btn-primary btn-sm">
            Download PNG Flex Card
          </button>
          <button type="button" onClick={handleCopyImage} className="btn btn-accent btn-sm">
            Copy PNG Image
          </button>
          <button type="button" onClick={() => handleCopyText(shortPost, 'short')} className="btn btn-ghost btn-sm bg-white">
            {copiedMode === 'short' ? 'Copied X Post' : 'Copy X Post'}
          </button>
          <button type="button" onClick={() => handleCopyText(shareSummary, 'full')} className="btn btn-ghost btn-sm bg-white">
            {copiedMode === 'full' ? 'Copied Summary' : 'Copy Summary'}
          </button>
          <button type="button" onClick={() => window.print()} className="btn btn-ghost btn-sm bg-white">
            Print / PDF
          </button>
          <button type="button" onClick={() => onNavigate('/app')} className="btn btn-ghost btn-sm bg-white">
            New Drill -&gt;
          </button>
        </div>
      </div>

      {/* Strava / Duolingo Flex Studio Customizer + Live Canvas Preview */}
      <div className="card p-4 sm:p-5 space-y-4 fm-no-print">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-zinc-100 pb-3.5">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <span className="block text-[10.5px] font-semibold uppercase tracking-wide text-zinc-500 mb-1">
                Export Layout
              </span>
              <div className="inline-flex rounded-lg bg-zinc-100 p-0.5 border border-zinc-200">
                <button
                  type="button"
                  onClick={() => setFormat('landscape')}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-all ${
                    format === 'landscape'
                      ? 'bg-white text-zinc-950 shadow-sm'
                      : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  Wide (1200×630)
                </button>
                <button
                  type="button"
                  onClick={() => setFormat('portrait')}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-all ${
                    format === 'portrait'
                      ? 'bg-white text-zinc-950 shadow-sm'
                      : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  Story (1080×1350)
                </button>
              </div>
            </div>

            <div>
              <span className="block text-[10.5px] font-semibold uppercase tracking-wide text-zinc-500 mb-1">
                Surface Finish
              </span>
              <div className="inline-flex rounded-lg bg-zinc-100 p-0.5 border border-zinc-200">
                <button
                  type="button"
                  onClick={() => setTheme('obsidian')}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-all ${
                    theme === 'obsidian'
                      ? 'bg-zinc-900 text-white shadow-sm'
                      : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  Obsidian
                </button>
                <button
                  type="button"
                  onClick={() => setTheme('daylight')}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-all ${
                    theme === 'daylight'
                      ? 'bg-white text-zinc-950 shadow-sm'
                      : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  Daylight
                </button>
              </div>
            </div>

            <div className="min-w-[175px]">
              <label
                htmlFor="fm-speaker-handle"
                className="block text-[10.5px] font-semibold uppercase tracking-wide text-zinc-500 mb-1"
              >
                Handle / Name on Card
              </label>
              <input
                id="fm-speaker-handle"
                name="speakerHandle"
                type="text"
                maxLength={36}
                placeholder="@yourhandle (optional)"
                value={speakerHandle}
                onChange={(e) => {
                  const val = e.target.value;
                  setSpeakerHandle(val);
                  saveSpeakerHandle(val);
                }}
                className="w-full px-2.5 py-1 rounded-lg bg-white border border-zinc-200 text-xs text-zinc-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
          </div>

          <div className="text-[11px] font-medium text-zinc-500">
            {exportStatus ? (
              <span className="text-emerald-700 font-semibold">{exportStatus}</span>
            ) : renderingCanvas ? (
              'Updating hi-DPI card…'
            ) : (
              '2× Retina PNG · Official Sarvam SVG Seal'
            )}
          </div>
        </div>

        <div className="flex justify-center bg-slate-100/80 border border-slate-200/80 rounded-xl p-3 sm:p-5 overflow-hidden">
          <canvas
            id="fm-share-canvas-preview"
            ref={canvasRef}
            role="img"
            aria-label={`Shareable spoken clarity card for ${effectiveCard.scenarioTitle}: Sarvam Prism ${a1.prismScore} to ${a2.prismScore}, Time-to-Point ${a1.timeToPointSec}s to ${a2.timeToPointSec}s`}
            className={`block h-auto rounded-xl shadow-lg transition-all ${
              format === 'portrait' ? 'w-full max-w-[440px]' : 'w-full max-w-[820px]'
            }`}
          />
        </div>
      </div>

      {/* Accessible DOM / Print-Ready Verified Telemetry Breakdown */}
      <div className="fm-grain-stage rounded-2xl p-3 sm:p-5">
        <div className="card p-5 sm:p-7 space-y-5 shadow-md">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-zinc-100 pb-4">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="badge bg-zinc-900 text-white inline-flex items-center gap-1.5">
                  <SarvamLogomark tone="light" size={11} />
                  <span>Fluency Mirror</span>
                </span>
                <span className="badge badge-neutral">{effectiveCard.category}</span>
                <span className="badge bg-amber-50 text-amber-800 border border-amber-200 font-mono">
                  {effectiveCard.streakDays}-DAY STREAK
                </span>
                <SarvamAttribution
                  tone="dark"
                  prefix="Verified by"
                  size={11}
                  className="px-2 py-0.5 rounded-full bg-slate-50 border border-slate-200/80 text-[11px]"
                />
              </div>
              <h2 className="mt-2 text-xl font-bold text-zinc-950">{effectiveCard.scenarioTitle}</h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                {tier.tierCode} · {tier.headline} · Evaluated with Sarvam Prism ({effectiveCard.languageCode || 'codemix'})
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <div className="px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-right">
                <div className="text-[10px] font-semibold uppercase tracking-wide text-emerald-800">
                  Prism Gain
                </div>
                <div className="font-mono text-xl font-bold text-emerald-700">
                  {prismDelta >= 0 ? `+${prismDelta}` : prismDelta} pts
                </div>
              </div>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-4 text-center">
            <div className="p-3 rounded-lg bg-slate-50 border border-zinc-200">
              <div className="metric-label">Time to Point</div>
              <div className="font-mono text-lg font-bold text-zinc-950">
                {a1.timeToPointSec}s -&gt; {a2.timeToPointSec}s
              </div>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-zinc-200">
              <div className="metric-label">Crutches / Min</div>
              <div className="font-mono text-lg font-bold text-zinc-950">
                {a1.crutchesPerMin} -&gt; {a2.crutchesPerMin}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-zinc-200">
              <div className="metric-label">Freezes</div>
              <div className="font-mono text-lg font-bold text-zinc-950">
                {a1.freezeCount} -&gt; {a2.freezeCount}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-zinc-200">
              <div className="metric-label">Sarvam Prism</div>
              <div className="font-mono text-lg font-bold text-blue-700">
                {a1.prismScore} -&gt; {a2.prismScore}
              </div>
            </div>
          </div>

          {hasRubricDims && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-zinc-200/80 text-xs">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
                Calibrated Rubric
              </span>
              <div className="flex flex-wrap gap-2.5 font-mono text-[11px] text-zinc-700">
                <span>
                  Directness {Number(p1.directness.score).toFixed(1)} -&gt;{' '}
                  <strong className="text-zinc-950">{Number(p2.directness.score).toFixed(1)}</strong>
                </span>
                <span>·</span>
                <span>
                  Structure {Number(p1.structure.score).toFixed(1)} -&gt;{' '}
                  <strong className="text-zinc-950">{Number(p2.structure.score).toFixed(1)}</strong>
                </span>
                <span>·</span>
                <span>
                  Fillers {Number(p1.filler_control.score).toFixed(1)} -&gt;{' '}
                  <strong className="text-zinc-950">{Number(p2.filler_control.score).toFixed(1)}</strong>
                </span>
                <span>·</span>
                <span className={p2.pressure_recovery?.recovered ? 'text-emerald-700 font-semibold' : ''}>
                  Recovery: {p2.pressure_recovery?.recovered ? 'Yes' : 'Needs Cue'}
                </span>
              </div>
            </div>
          )}

          {keytermsCov?.total > 0 && (
            <div className="px-3.5 py-2.5 rounded-xl bg-blue-50/50 border border-blue-200/80 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-blue-900">
                Document AI Keyterms Hit: {keytermsCov.hitCount}/{keytermsCov.total} ({keytermsCov.hitRatePct}%)
              </span>
              <div className="flex flex-wrap gap-1.5">
                {(keytermsCov.hitTerms || []).slice(0, 8).map((term) => (
                  <span key={term} className="px-2 py-0.5 rounded bg-white border border-blue-200 text-blue-900 text-[11px] font-medium">
                    {term}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-amber-800 mb-1.5">
                Before · Attempt 1 Blind Capture
              </div>
              <p className="text-xs text-zinc-700 leading-relaxed">{a1.rawTranscript}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-emerald-50/50 border border-emerald-200">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-emerald-800 mb-1.5">
                After · Attempt 2 Crisp Answer
              </div>
              <p className="text-xs font-medium text-zinc-900 leading-relaxed">{a2.cleanedTranscript}</p>
            </div>
          </div>

          {Array.isArray(effectiveCard.anchorBeats) && effectiveCard.anchorBeats.length > 0 && (
            <div className="pt-3 border-t border-zinc-100">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500 mb-2">
                3 Anchor Beats Practiced
              </div>
              <div className="grid gap-2 sm:grid-cols-3 text-xs text-zinc-800">
                {effectiveCard.anchorBeats.map((b, i) => (
                  <div key={i} className="p-2.5 rounded-lg bg-zinc-50 border border-zinc-200">
                    {b}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="pt-3 border-t border-zinc-100 flex flex-wrap items-center justify-between gap-3 text-[11px] text-zinc-500">
            <div className="flex flex-wrap items-center gap-2.5">
              <SarvamAttribution tone="dark" prefix="Powered by" size={12} prefixClassName="text-[11px] text-zinc-600" />
              <span className="hidden sm:inline text-zinc-300">|</span>
              <span>Saaras v4 · Instant Voice Cloning · Bulbul v4 · Mayura Translate · Dictate · Sarvam 105B · Token Factory · Sarvam Prism · Document AI</span>
            </div>
            <div className="flex items-center gap-2.5">
              <SarvamMotif tone="dark" width={72} className="hidden sm:inline-block" />
              <span className="font-semibold text-blue-700">#SarvamYearEndHackathon · @SarvamAI</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
