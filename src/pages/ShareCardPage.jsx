import React, { useEffect, useState } from 'react';
import { loadShareCard, loadShareCardAsync } from '../lib/storage.js';
import { SarvamAttribution, SarvamLogomark, SarvamMotif } from '../components/SarvamBrand.jsx';

export function ShareCardPage({ shareId = 'demo', onNavigate }) {
  const [card, setCard] = useState(() => loadShareCard(shareId));
  const [loading, setLoading] = useState(() => !loadShareCard(shareId));
  const [copiedMode, setCopiedMode] = useState('');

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

  if (loading) {
    return (
      <div className="max-w-xl mx-auto card p-8 text-center text-xs text-zinc-500">
        Loading Shareable Delta Card…
      </div>
    );
  }

  if (!card) {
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

  const a1 = card.attempt1 || {};
  const a2 = card.attempt2 || {};
  const ttpDelta = Number(((a2.timeToPointSec || 0) - (a1.timeToPointSec || 0)).toFixed(1));
  const cpmDelta = Number(((a2.crutchesPerMin || 0) - (a1.crutchesPerMin || 0)).toFixed(1));
  const prismDelta = Math.round((a2.prismScore || 0) - (a1.prismScore || 0));

  const shareSummary = [
    `Trained spoken clarity on Fluency Mirror (Powered by @SarvamAI):`,
    `Scenario: ${card.scenarioTitle}`,
    `Time-to-Point: ${a1.timeToPointSec}s -> ${a2.timeToPointSec}s (${ttpDelta}s)`,
    `Crutches/min: ${a1.crutchesPerMin} -> ${a2.crutchesPerMin} (${cpmDelta})`,
    `Sarvam Prism Clarity: ${a1.prismScore}/100 -> ${a2.prismScore}/100 (${prismDelta >= 0 ? '+' : ''}${prismDelta} pts)`,
    `Built with Saaras v4, Instant Voice Cloning, Sarvam 105B, Sarvam Prism & Sarvam's latest TTS model.`,
    `#SarvamYearEndHackathon @SarvamForDevs`,
  ].join('\n');

  const shortPost = [
    `Practiced "${card.scenarioTitle}" on Fluency Mirror using @SarvamAI:`,
    `Time-to-Point ${a1.timeToPointSec}s -> ${a2.timeToPointSec}s | Sarvam Prism ${a1.prismScore} -> ${a2.prismScore}/100.`,
    `#SarvamYearEndHackathon @SarvamForDevs`,
  ].join('\n');

  const handleCopy = async (text, mode) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMode(mode);
      setTimeout(() => setCopiedMode(''), 2200);
    } catch {
      setCopiedMode('');
    }
  };

  const p1 = a1.prism || {};
  const p2 = a2.prism || {};
  const hasRubricDims =
    p1?.directness?.score !== undefined && p2?.directness?.score !== undefined;

  return (
    <div className="max-w-3xl mx-auto space-y-4 fade-in">
      <div className="flex flex-wrap items-center justify-between gap-2 fm-no-print">
        <div>
          <span className="badge badge-neutral mb-1">Before &amp; After Delta Card</span>
          <h1 className="text-xl font-bold text-zinc-950 tracking-tight">Measured Spoken Clarity Delta</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => handleCopy(shareSummary, 'full')} className="btn btn-accent btn-sm">
            {copiedMode === 'full' ? 'Copied Summary' : 'Copy Share Summary'}
          </button>
          <button type="button" onClick={() => handleCopy(shortPost, 'short')} className="btn btn-ghost btn-sm bg-white">
            {copiedMode === 'short' ? 'Copied X Post' : 'Copy Short Post'}
          </button>
          <button type="button" onClick={() => window.print()} className="btn btn-ghost btn-sm bg-white">
            Print / Save PDF
          </button>
          <button type="button" onClick={() => onNavigate('/app')} className="btn btn-primary btn-sm">
            New Drill -&gt;
          </button>
        </div>
      </div>

      <div className="fm-grain-stage rounded-2xl p-3 sm:p-5">
        <div className="card p-5 sm:p-7 space-y-5 shadow-md">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-zinc-100 pb-4">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="badge bg-zinc-900 text-white inline-flex items-center gap-1.5">
                  <SarvamLogomark tone="light" size={11} />
                  <span>Fluency Mirror</span>
                </span>
                <span className="badge badge-neutral">{card.category}</span>
                <SarvamAttribution
                  tone="dark"
                  prefix="Verified by"
                  size={11}
                  className="px-2 py-0.5 rounded-full bg-slate-50 border border-slate-200/80 text-[11px]"
                />
              </div>
              <h2 className="mt-2 text-xl font-bold text-zinc-950">{card.scenarioTitle}</h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                Evaluated with Sarvam Prism · Language: {card.languageCode || 'codemix'}
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <div className="hidden sm:block w-[118px] rounded-xl overflow-hidden border border-slate-200/90 bg-slate-50 p-1 shadow-sm">
                <img
                  src="/assets/img/photo-headphones.jpg"
                  alt="Studio monitoring headphones"
                  width="960"
                  height="640"
                  className="w-full aspect-[3/2] object-cover rounded-lg"
                />
              </div>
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

          {Array.isArray(card.anchorBeats) && card.anchorBeats.length > 0 && (
            <div className="pt-3 border-t border-zinc-100">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500 mb-2">
                3 Anchor Beats Practiced
              </div>
              <div className="grid gap-2 sm:grid-cols-3 text-xs text-zinc-800">
                {card.anchorBeats.map((b, i) => (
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
