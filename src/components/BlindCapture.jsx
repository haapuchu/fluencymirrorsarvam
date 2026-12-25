import React, { useState } from 'react';
import { SarvamAttribution, SarvamLogomark } from './SarvamBrand.jsx';

export function BlindCapture({
  scenario,
  attemptNumber,
  isDefense = false,
  defenseFocus = '',
  parentTitle = '',
  localizedPrompt = null,
  whisperMode,
  cutMeOff,
  status,
  analyzing,
  elapsedSec,
  volumeLevel,
  noiseWarning,
  liveNudge,
  interruptionEvent,
  silenceFreezes,
  anchorBeats = [],
  captureError,
  onStopAndAnalyze,
  onCancel,
}) {
  const [preferOriginalPrompt, setPreferOriginalPrompt] = useState(false);
  const targetSec = scenario?.targetSec || (attemptNumber === 2 ? 30 : 45);
  const remainingSec = Math.max(0, targetSec - elapsedSec);
  const hasLocalized = Boolean(
    !isDefense &&
      localizedPrompt?.translatedPrompt &&
      localizedPrompt?.scenarioId === scenario?.id
  );

  return (
    <div className="max-w-2xl mx-auto space-y-5 fade-in">
      <div className="card p-5 bg-slate-50/70 border-zinc-200 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="badge bg-zinc-900 text-white">
              {isDefense ? '20S LIVE DEFENSE' : `ATTEMPT ${attemptNumber}`}
            </span>
            {isDefense && defenseFocus && (
              <span className="badge bg-blue-50 text-blue-700 border border-blue-200">{defenseFocus}</span>
            )}
            <span className="badge badge-neutral">{scenario?.category}</span>
            {hasLocalized && (
              <span className="badge bg-blue-50 text-blue-700 border border-blue-200">
                Mayura · {localizedPrompt.targetLang}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {hasLocalized && (
              <button
                type="button"
                onClick={() => setPreferOriginalPrompt((v) => !v)}
                className="text-[11px] font-medium text-blue-700 hover:underline"
              >
                {preferOriginalPrompt ? `Show ${localizedPrompt.targetLang}` : 'Show English'}
              </button>
            )}
            <span className="badge badge-neutral">{status}</span>
          </div>
        </div>
        <p className="text-sm sm:text-base font-medium text-zinc-900 leading-relaxed">
          {hasLocalized && !preferOriginalPrompt ? localizedPrompt.translatedPrompt : scenario?.prompt}
        </p>
        {hasLocalized && !preferOriginalPrompt && (
          <p className="text-[11px] text-zinc-500">
            English reference: &ldquo;{scenario?.prompt}&rdquo;
          </p>
        )}
        {isDefense && parentTitle && (
          <p className="text-[11px] text-zinc-500">
            Sparring follow-up from &ldquo;{parentTitle}&rdquo; · your Attempt 1/2 diagnostics stay saved.
          </p>
        )}
      </div>

      {attemptNumber === 2 && anchorBeats.length > 0 && (
        <div className="card p-4 bg-emerald-50/50 border-emerald-200/80 space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-emerald-800">
            Speak From Your 3 Anchor Beats
          </div>
          <div className="grid gap-1.5 text-xs text-zinc-800">
            {anchorBeats.map((b, i) => (
              <div key={i} className="px-2.5 py-1.5 rounded bg-white border border-emerald-200/70 font-medium">
                {b}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="fm-grain-stage rounded-2xl p-3 sm:p-5">
        <div className="card p-5 sm:p-6 space-y-5 shadow-md">
          <div className="grid gap-5 sm:grid-cols-12 sm:items-center py-1">
            <div className="hidden sm:block sm:col-span-5">
              <div className="rounded-xl overflow-hidden border border-slate-200 shadow-sm bg-slate-900">
                <img
                  src="/assets/img/photo-mic.jpg"
                  alt="Studio microphone capturing 16 kHz mono audio"
                  width="960"
                  height="638"
                  className="w-full aspect-[3/2] object-cover block"
                  decoding="async"
                />
              </div>
            </div>

            <div className="sm:col-span-7 flex flex-col items-center gap-3.5 py-1">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-zinc-500">
                <SarvamLogomark tone="dark" size={12} />
                <span>Blind Acoustic Capture</span>
              </div>
              <div className="timer-display text-zinc-900">{remainingSec}s</div>
              <div className={`mic-ring ${status === 'recording' ? 'active' : ''}`} aria-hidden="true">
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
                  <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                  <line x1="12" y1="19" x2="12" y2="22" />
                </svg>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                {whisperMode && <span className="whisper-tag">Hostel Whisper 3.2x Active</span>}
                {cutMeOff && <span className="badge badge-neutral">Live Cut-Me-Off Armed</span>}
                <span className="badge badge-neutral">
                  Freezes &gt;1.2s:{' '}
                  <strong className={`font-mono ml-1 ${silenceFreezes.length > 0 ? 'text-rose-700' : 'text-zinc-900'}`}>
                    {silenceFreezes.length}
                  </strong>
                </span>
              </div>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs text-zinc-500 mb-1.5">
              <span>16 kHz Mono PCM Signal</span>
              <span className="font-mono text-zinc-600">{volumeLevel}%</span>
            </div>
            <div className="volume-track">
              <div
                className={`volume-fill ${status === 'recording' ? 'recording' : ''}`}
                style={{ width: `${Math.max(4, volumeLevel)}%` }}
              />
            </div>
          </div>

          <div className="pt-2 border-t border-zinc-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-zinc-500 text-center sm:text-left">
            <span>Live transcript stays hidden during Blind Capture so you speak naturally without editing mid-sentence.</span>
            <SarvamAttribution
              tone="dark"
              prefix="Saaras v4 ·"
              size={10}
              className="justify-center sm:justify-end shrink-0"
              prefixClassName="text-[11px] text-zinc-500"
            />
          </div>
        </div>
      </div>

      {noiseWarning && (
        <div className="alert alert-warning">
          <span>{noiseWarning}</span>
        </div>
      )}

      {(interruptionEvent || liveNudge) && (
        <div className="alert alert-info flex-col gap-1">
          <div className="flex items-center justify-between w-full text-[11px] font-semibold uppercase tracking-wide">
            <span>
              {interruptionEvent
                ? `Live Interruption (${interruptionEvent.model} at ${interruptionEvent.atSec}s)`
                : 'Live Coach Prompt'}
            </span>
          </div>
          <span className="font-medium text-sm text-zinc-900">
            &ldquo;{interruptionEvent?.text || liveNudge}&rdquo;
          </span>
        </div>
      )}

      {captureError && (
        <div className="alert alert-error">
          <span>{captureError}</span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3 pt-1">
        <button
          type="button"
          onClick={onStopAndAnalyze}
          disabled={analyzing || status === 'finalizing'}
          aria-busy={analyzing || status === 'finalizing'}
          className="btn btn-primary btn-lg w-full sm:w-auto inline-flex items-center justify-center gap-2"
        >
          {analyzing || status === 'finalizing' ? 'Transcribing with Saaras v4…' : 'Stop & Analyze'}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={analyzing || status === 'finalizing'}
          className="btn btn-ghost"
        >
          {isDefense ? 'Cancel -> Back to Mirror' : 'Cancel'}
        </button>
      </div>
    </div>
  );
}
