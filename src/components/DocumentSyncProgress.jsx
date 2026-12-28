import React, { useEffect, useMemo, useState } from 'react';
import { SarvamLogomark } from './SarvamBrand.jsx';

const SCAN_LINES = [72, 92, 64, 88, 56, 82, 46];

function formatBytes(bytes = 0) {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatElapsed(ms) {
  return `${Math.max(0, ms / 1000).toFixed(1)}s`;
}

export function DocumentSyncProgress({
  isOpen = false,
  stage = 'document', // 'document' | 'keyterms' | 'scenarios' | 'complete'
  filename = '',
  fileSize = 0,
  hasFile = false,
  startedAtMs = 0,
  resultSummary = null, // { keyterms: [], drillCount: 0, drillTitles: [] }
  onContinue,
}) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [scanTick, setScanTick] = useState(0);

  useEffect(() => {
    if (!isOpen) return undefined;
    const id = setInterval(() => {
      setNowMs(Date.now());
      setScanTick((t) => t + 1);
    }, 90);
    return () => clearInterval(id);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || stage !== 'complete') return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape' || e.key === 'Enter') onContinue?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onContinue, stage]);

  const originMs = startedAtMs > 0 ? startedAtMs : nowMs;
  const elapsedMs = Math.max(0, nowMs - originMs);
  const elapsedSec = elapsedMs / 1000;

  const progressPct = useMemo(() => {
    if (stage === 'complete') return 100;
    if (stage === 'document') {
      return Math.min(34, Math.round(8 + 26 * (1 - Math.exp(-elapsedSec / 1.2))));
    }
    if (stage === 'keyterms') {
      return Math.min(68, Math.round(35 + 33 * (1 - Math.exp(-Math.max(0, elapsedSec - 0.8) / 1.6))));
    }
    return Math.min(93, Math.round(69 + 24 * (1 - Math.exp(-Math.max(0, elapsedSec - 1.9) / 2.0))));
  }, [elapsedSec, stage]);

  if (!isOpen) return null;

  const isDone = stage === 'complete';
  const activeIdx = isDone ? 3 : stage === 'scenarios' ? 2 : stage === 'keyterms' ? 1 : 0;

  const steps = [
    {
      key: 'document',
      num: '01',
      title: hasFile ? 'Reading document & layout' : 'Reading role brief & notes',
      model: hasFile ? 'sarvam-doc-ai' : 'context-parser',
    },
    {
      key: 'keyterms',
      num: '02',
      title: 'Extracting domain keyterms',
      model: 'saaras:v4',
    },
    {
      key: 'scenarios',
      num: '03',
      title: 'Generating tailored speaking drills',
      model: 'sarvam-105b',
    },
  ];

  const heading = isDone
    ? `${resultSummary?.drillCount || 3} tailored ${resultSummary?.drillCount === 1 ? 'drill' : 'drills'} ready`
    : stage === 'document'
      ? hasFile
        ? 'Scanning your document'
        : 'Parsing your context'
      : stage === 'keyterms'
        ? 'Extracting custom vocabulary'
        : 'Generating your scenarios';

  const scanTopPct = isDone ? 100 : (scanTick * 2.8) % 100;
  const sizeLabel = formatBytes(fileSize);
  const previewTerms = Array.isArray(resultSummary?.keyterms)
    ? resultSummary.keyterms.filter(Boolean).slice(0, 6)
    : [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/35 backdrop-blur-[3px] fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="fm-doc-sync-title"
      aria-live="polite"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200/90 bg-white px-5 py-6 sm:px-7 sm:py-7 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-x-1.5 text-xs text-slate-500 min-w-0">
              <SarvamLogomark tone="dark" size={12} className="shrink-0" />
              <span className="shrink-0">Document AI</span>
              {filename && (
                <>
                  <span aria-hidden="true" className="shrink-0">·</span>
                  <span className="truncate min-w-0 font-medium text-slate-700">
                    {filename}
                  </span>
                </>
              )}
              {sizeLabel && (
                <>
                  <span aria-hidden="true" className="shrink-0">·</span>
                  <span className="font-mono tabular-nums shrink-0">{sizeLabel}</span>
                </>
              )}
            </div>
            <h2
              id="fm-doc-sync-title"
              className="mt-1.5 text-lg font-semibold tracking-tight text-slate-950"
            >
              {heading}
            </h2>
          </div>

          <div className="text-right shrink-0 font-mono tabular-nums">
            <div className="text-lg font-semibold text-slate-950 leading-none">{progressPct}%</div>
            <div className="mt-1.5 text-[11px] text-slate-500">{formatElapsed(elapsedMs)}</div>
          </div>
        </div>

        {/* Miniature Document Scanner Stage */}
        <div
          className="mt-5 rounded-xl border border-slate-200/80 bg-slate-50/80 p-3.5 sm:p-4 flex items-center gap-4"
          aria-hidden="true"
        >
          <div className="relative w-16 h-20 shrink-0 rounded-lg border border-slate-200 bg-white p-2 flex flex-col justify-between overflow-hidden shadow-xs">
            {SCAN_LINES.map((w, i) => (
              <span
                key={i}
                style={{ width: `${w}%` }}
                className={`block h-[3px] rounded-full transition-colors duration-300 ${
                  isDone
                    ? 'bg-emerald-400/85'
                    : i * 14 <= scanTopPct
                      ? 'bg-blue-500/70'
                      : 'bg-slate-200'
                }`}
              />
            ))}
            {!isDone && (
              <div
                style={{ top: `${scanTopPct}%` }}
                className="absolute inset-x-0 h-[2px] bg-blue-600 shadow-[0_0_10px_2px_rgba(37,99,235,0.45)]"
              />
            )}
          </div>

          <div className="min-w-0 flex-1 space-y-2">
            {isDone && previewTerms.length > 0 ? (
              <>
                <div className="text-[11px] font-medium text-emerald-700">
                  {resultSummary.keyterms.length} keyterms armed for Saaras v4
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {previewTerms.map((term) => (
                    <span
                      key={term}
                      className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-white border border-emerald-200 text-slate-800"
                    >
                      {term}
                    </span>
                  ))}
                  {resultSummary.keyterms.length > previewTerms.length && (
                    <span className="inline-flex items-center px-1.5 py-0.5 text-[11px] font-mono tabular-nums text-slate-500">
                      +{resultSummary.keyterms.length - previewTerms.length}
                    </span>
                  )}
                </div>
              </>
            ) : (
              <div className="space-y-1.5">
                <div className="text-xs font-medium text-slate-800">
                  {stage === 'document'
                    ? 'Pulling clean text and headings from your material…'
                    : stage === 'keyterms'
                      ? 'Identifying acronyms, names, and domain jargon…'
                      : 'Drafting 3 focused speaking prompts grounded in your work…'}
                </div>
                <div className="text-[11px] text-slate-500">
                  {stage === 'document'
                    ? 'Runs securely through Sarvam Document AI.'
                    : stage === 'keyterms'
                      ? 'Seeds Saaras v4 so project terms transcribe accurately.'
                      : 'Prepares your Tailored Drills tab automatically.'}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Hairline Progress Track */}
        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progressPct}
          className="mt-4 h-[3px] w-full rounded-full bg-slate-100 overflow-hidden"
        >
          <div
            style={{ width: `${progressPct}%` }}
            className={`h-full rounded-full transition-[width] duration-150 ease-out ${
              isDone ? 'bg-emerald-500' : 'bg-slate-900'
            }`}
          />
        </div>

        {/* 3-Step Pipeline */}
        <ol className="mt-4 divide-y divide-slate-100">
          {steps.map((item, idx) => {
            const done = idx < activeIdx;
            const active = idx === activeIdx;
            return (
              <li
                key={item.key}
                className="flex items-center justify-between gap-3 py-2.5 text-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-4 text-center font-mono text-[11px] shrink-0 ${
                      done
                        ? 'text-emerald-600 font-semibold'
                        : active
                          ? 'text-blue-600 font-semibold'
                          : 'text-slate-400'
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
          <span>
            {isDone
              ? 'Ready under your Tailored tab.'
              : 'Keep this tab open — usually finishes in a few seconds.'}
          </span>
          {isDone && (
            <button
              type="button"
              onClick={onContinue}
              className="btn btn-primary btn-sm"
            >
              View Tailored Drills →
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
