import React, { useEffect, useMemo, useState } from 'react';
import { LANGUAGES } from '../data/scenarios.js';
import { SarvamLogomark } from './SarvamBrand.jsx';

const BAR_WEIGHTS = [
  32, 54, 78, 46, 86, 62, 38, 92, 68, 44, 74, 88, 56, 40,
  26, 22, 64, 90, 72, 52, 82, 60, 48, 76, 84, 58, 42, 30,
];

const PIPELINE_STEPS = [
  {
    key: 'stt',
    num: '01',
    title: 'Speech transcription & word timestamps',
    model: 'saaras:v4',
  },
  {
    key: 'llm',
    num: '02',
    title: 'Filler alignment & Anchor Beats',
    model: 'sarvam-105b',
  },
  {
    key: 'prism',
    num: '03',
    title: 'Calibrated clarity rubric',
    model: 'sarvam-prism',
  },
];

function formatElapsed(ms) {
  const sec = Math.max(0, ms / 1000);
  return `${sec.toFixed(1)}s`;
}

export function AudioAnalysisProgress({
  stage = 'stt', // 'stt' | 'llm' | 'prism' | 'complete'
  attemptLabel = 'Attempt 1',
  audioDurationSec = 0,
  languageCode = 'codemix',
  keytermsCount = 0,
  startedAtMs = 0,
  isSample = false,
}) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [pulseTick, setPulseTick] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setNowMs(Date.now());
      setPulseTick((t) => t + 1);
    }, 90);
    return () => clearInterval(id);
  }, []);

  const originMs = startedAtMs > 0 ? startedAtMs : nowMs;
  const elapsedMs = Math.max(0, nowMs - originMs);
  const elapsedSec = elapsedMs / 1000;

  // Asymptotic real-stage progress: never falsely hits 100% before backend responds.
  const progressPct = useMemo(() => {
    if (stage === 'complete') return 100;
    if (stage === 'stt') {
      return Math.min(34, Math.round(6 + 28 * (1 - Math.exp(-elapsedSec / 1.4))));
    }
    if (stage === 'llm') {
      const startBase = isSample ? 16 : 36;
      const ceiling = 72;
      return Math.min(
        ceiling,
        Math.round(startBase + (ceiling - startBase) * (1 - Math.exp(-Math.max(0, elapsedSec - (isSample ? 0 : 0.9)) / 1.9)))
      );
    }
    // 'prism' stage: eases smoothly toward 93% while waiting for final JSON payload
    return Math.min(
      93,
      Math.round(73 + 20 * (1 - Math.exp(-Math.max(0, elapsedSec - 2.2) / 2.2)))
    );
  }, [elapsedSec, isSample, stage]);

  const activeIdx =
    stage === 'complete' ? 3 : stage === 'prism' ? 2 : stage === 'llm' ? 1 : 0;

  const heading =
    stage === 'complete'
      ? 'Diagnostics ready'
      : stage === 'stt'
        ? 'Transcribing audio stream'
        : stage === 'prism'
          ? 'Scoring spoken clarity'
          : isSample
            ? 'Analyzing sample recording'
            : 'Analyzing spoken delivery';

  const langLabel =
    LANGUAGES.find((l) => l.code === languageCode)?.label || languageCode || 'EN + Hinglish';

  const scannedBars = Math.round((progressPct / 100) * BAR_WEIGHTS.length);

  return (
    <section
      aria-live="polite"
      aria-label="Audio analysis progress"
      className="max-w-xl mx-auto rounded-2xl border border-slate-200 bg-white px-5 py-6 sm:px-7 sm:py-7 shadow-sm fade-in"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <SarvamLogomark tone="dark" size={12} />
            <span>{attemptLabel}</span>
            {audioDurationSec > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{Number(audioDurationSec).toFixed(1)}s clip</span>
              </>
            )}
          </div>
          <h2 className="mt-1.5 text-lg font-semibold tracking-tight text-slate-950">
            {heading}
          </h2>
        </div>

        <div className="text-right shrink-0 font-mono tabular-nums">
          <div className="text-lg font-semibold text-slate-950 leading-none">{progressPct}%</div>
          <div className="mt-1.5 text-[11px] text-slate-500">{formatElapsed(elapsedMs)}</div>
        </div>
      </div>

      {/* Audio Scanline */}
      <div className="mt-5 h-10 flex items-center gap-[3px]" aria-hidden="true">
        {BAR_WEIGHTS.map((weight, idx) => {
          const isDone = idx < scannedBars;
          const isHead = stage !== 'complete' && Math.abs(idx - scannedBars) <= 1;
          const ripple = isHead ? 10 * Math.sin(pulseTick * 0.45 + idx * 0.7) : 0;
          const heightPct = Math.max(18, Math.min(100, Math.round(weight + ripple)));

          return (
            <span
              key={idx}
              style={{ height: `${heightPct}%` }}
              className={`flex-1 rounded-full transition-colors duration-200 ${
                stage === 'complete'
                  ? 'bg-emerald-500'
                  : isHead
                    ? 'bg-blue-600'
                    : isDone
                      ? 'bg-slate-800'
                      : 'bg-slate-200'
              }`}
            />
          );
        })}
      </div>

      {/* Hairline Continuous Progress Track */}
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progressPct}
        aria-label="Analysis completion"
        className="mt-3 h-[3px] w-full overflow-hidden rounded-full bg-slate-100"
      >
        <div
          className={`h-full rounded-full transition-all duration-200 ease-out ${
            stage === 'complete' ? 'bg-emerald-500' : 'bg-slate-950'
          }`}
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Pipeline Ledger */}
      <ol className="mt-5 divide-y divide-slate-100 border-t border-slate-100">
        {PIPELINE_STEPS.map((item, idx) => {
          const done = idx < activeIdx;
          const active = idx === activeIdx;

          return (
            <li
              key={item.key}
              className="py-2.5 flex items-center justify-between gap-3 text-xs"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`font-mono text-[11px] tabular-nums shrink-0 ${
                    done
                      ? 'text-emerald-600'
                      : active
                        ? 'text-blue-700 font-semibold'
                        : 'text-slate-500'
                  }`}
                >
                  {done ? '✓' : item.num}
                </span>
                <span
                  className={`truncate ${
                    done
                      ? 'text-slate-600'
                      : active
                        ? 'text-slate-950 font-medium'
                        : 'text-slate-500'
                  }`}
                >
                  {item.title}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span
                  className={`font-mono text-[11px] ${
                    active ? 'text-slate-700' : 'text-slate-500'
                  }`}
                >
                  {item.model}
                </span>
                {active && (
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-pulse"
                    aria-hidden="true"
                  />
                )}
              </div>
            </li>
          );
        })}
      </ol>

      <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
        <span>{langLabel}</span>
        <span>
          {isSample
            ? 'Sample preview · Pre-generated Sarvam AI diagnostics'
            : keytermsCount > 0
              ? `${keytermsCount} keyterms applied`
              : '16 kHz PCM capture'}
        </span>
      </div>
    </section>
  );
}
