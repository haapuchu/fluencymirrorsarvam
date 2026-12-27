import React, { useState } from 'react';
import { MirrorOrb } from './MirrorOrb.jsx';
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
  isStalling = false,
  isCutoffSpeaking = false,
  cutoffOutputVolume = 0,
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
      <div className="card p-5 bg-slate-50/70 border-slate-200 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="badge bg-slate-900 text-white">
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
        <p className="text-sm sm:text-base font-medium text-slate-900 leading-relaxed">
          {hasLocalized && !preferOriginalPrompt ? localizedPrompt.translatedPrompt : scenario?.prompt}
        </p>
        {hasLocalized && !preferOriginalPrompt && (
          <p className="text-[11px] text-slate-500">
            English reference: &ldquo;{scenario?.prompt}&rdquo;
          </p>
        )}
        {isDefense && parentTitle && (
          <p className="text-[11px] text-slate-500">
            Sparring follow-up from &ldquo;{parentTitle}&rdquo; · your Attempt 1/2 diagnostics stay saved.
          </p>
        )}
      </div>

      {attemptNumber === 2 && anchorBeats.length > 0 && (
        <div className="card p-4 bg-emerald-50/50 border-emerald-200/80 space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-emerald-800">
            Speak From Your 3 Anchor Beats
          </div>
          <div className="grid gap-1.5 text-xs text-slate-800">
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
            <div className="flex justify-center sm:col-span-5">
              <MirrorOrb
                mode="capture"
                size={168}
                state={
                  isCutoffSpeaking
                    ? 'speaking'
                    : analyzing || status === 'finalizing'
                      ? 'thinking'
                      : status === 'connecting'
                        ? 'connecting'
                        : status === 'recording'
                          ? 'listening'
                          : status === 'error'
                            ? 'error'
                            : 'idle'
                }
                inputVolume={Math.min(1, (Number(volumeLevel) || 0) / 100)}
                outputVolume={cutoffOutputVolume}
                freezeAlert={Boolean(isStalling && !isCutoffSpeaking)}
                cutOffAlert={Boolean(isCutoffSpeaking)}
                showFooterBadge={true}
              />
            </div>

            <div className="sm:col-span-7 flex flex-col items-center sm:items-start gap-3 py-1">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                <SarvamLogomark tone="dark" size={12} />
                <span>Blind Acoustic Capture</span>
              </div>
              <div className="timer-display text-slate-900">{remainingSec}s</div>
              <p className="text-xs text-slate-500 text-center sm:text-left leading-relaxed max-w-xs">
                {isCutoffSpeaking
                  ? 'Counterpart interrupting — respond directly to the bottom line.'
                  : isStalling
                    ? 'Silence stall detected — keep a steady spoken beat or take one clean breath.'
                    : 'Live aperture tracks voice energy and >1.2s freezes while captions stay hidden.'}
              </p>

              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-0.5">
                {whisperMode && <span className="whisper-tag">Hostel Whisper 3.2x Active</span>}
                {cutMeOff && <span className="badge badge-neutral">Live Cut-Me-Off Armed</span>}
                <span className="badge badge-neutral">
                  Freezes &gt;1.2s:{' '}
                  <strong className={`font-mono tabular-nums ml-1 ${silenceFreezes.length > 0 ? 'text-rose-700' : 'text-slate-900'}`}>
                    {silenceFreezes.length}
                  </strong>
                </span>
              </div>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
              <span>16 kHz Mono PCM Signal</span>
              <span className="font-mono tabular-nums text-slate-600">{volumeLevel}%</span>
            </div>
            <div className="volume-track">
              <div
                className={`volume-fill ${status === 'recording' ? 'recording' : ''}`}
                style={{ width: `${Math.max(4, volumeLevel)}%` }}
              />
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500 text-center sm:text-left">
            <span>Live transcript stays hidden during Blind Capture so you speak naturally without editing mid-sentence.</span>
            <SarvamAttribution
              tone="dark"
              prefix="Saaras v4 ·"
              size={10}
              className="justify-center sm:justify-end shrink-0"
              prefixClassName="text-[11px] text-slate-500"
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
          <span className="text-[19px] text-slate-950 fm-quote-serif">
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
