import React from 'react';
import { LabelSlideButton, RollingCounter } from './StudioPrimitives.jsx';

export function RespeakComparison({ attempt1, attempt2, onCreateShareCard }) {
  if (!attempt1 || !attempt2) return null;

  const ttpDelta = Number((attempt2.timeToPointSec - attempt1.timeToPointSec).toFixed(1));
  const cpmDelta = Number((attempt2.crutchesPerMin - attempt1.crutchesPerMin).toFixed(1));
  const freezeDelta = attempt2.freezeCount - attempt1.freezeCount;
  const p1 = Number(attempt1?.prism?.clarityScore || 0);
  const p2 = Number(attempt2?.prism?.clarityScore || 0);
  const prismDelta = p2 - p1;

  const getBadge = (val, unit = '', higherIsBetter = false) => {
    const improved = higherIsBetter ? val > 0 : val < 0;
    const worse = higherIsBetter ? val < 0 : val > 0;
    if (improved) {
      return { cls: 'badge-success', label: `${val > 0 ? '+' : ''}${val}${unit} improved` };
    }
    if (worse) {
      return { cls: 'badge-danger', label: `${val > 0 ? '+' : ''}${val}${unit} shifted` };
    }
    return { cls: 'badge-neutral', label: `0${unit} unchanged` };
  };

  const metrics = [
    {
      label: 'Time-to-Point',
      before: `${attempt1.timeToPointSec}s`,
      afterVal: Number(attempt2.timeToPointSec || 0),
      afterDecimals: 1,
      afterSuffix: 's',
      badge: getBadge(ttpDelta, 's', false),
    },
    {
      label: 'Crutches / min',
      before: attempt1.crutchesPerMin,
      afterVal: Number(attempt2.crutchesPerMin || 0),
      afterDecimals: 1,
      afterSuffix: '',
      badge: getBadge(cpmDelta, '/min', false),
    },
    {
      label: 'Freezes >1.2s',
      before: attempt1.freezeCount,
      afterVal: Number(attempt2.freezeCount || 0),
      afterDecimals: 0,
      afterSuffix: '',
      badge: getBadge(freezeDelta, '', false),
    },
    {
      label: 'Sarvam Prism',
      before: p1,
      afterVal: p2,
      afterDecimals: 0,
      afterSuffix: '/100',
      badge: getBadge(prismDelta, ' pts', true),
    },
  ];

  const prism1 = attempt1?.prism || {};
  const prism2 = attempt2?.prism || {};
  const rubricDims = [
    {
      label: 'Directness',
      v1: Number(prism1?.directness?.score || 0),
      v2: Number(prism2?.directness?.score || 0),
    },
    {
      label: 'Structure',
      v1: Number(prism1?.structure?.score || 0),
      v2: Number(prism2?.structure?.score || 0),
    },
    {
      label: 'Filler Control',
      v1: Number(prism1?.filler_control?.score || 0),
      v2: Number(prism2?.filler_control?.score || 0),
    },
  ];
  const rec1 = Boolean(prism1?.pressure_recovery?.recovered);
  const rec2 = Boolean(prism2?.pressure_recovery?.recovered);

  return (
    <div className="card p-4 sm:p-5 mb-4 sm:mb-5 fade-in border-slate-300 min-w-0 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="badge bg-slate-900 text-white">Re-Speak Delta</span>
          <span className="text-xs sm:text-sm font-semibold text-slate-900">
            Attempt 1 -&gt; Attempt 2
          </span>
        </div>
        {onCreateShareCard && (
          <LabelSlideButton
            variant="accent"
            size="sm"
            arrow="->"
            onClick={onCreateShareCard}
          >
            Create Shareable Delta Card
          </LabelSlideButton>
        )}
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-4 sm:gap-3">
        {metrics.map((m) => (
          <div
            key={m.label}
            className="p-3 sm:p-4 rounded-lg bg-slate-50/80 border border-slate-200 flex items-center justify-between gap-2 sm:block sm:text-center sm:space-y-2 min-w-0"
          >
            <div className="metric-label !mb-0 sm:!mb-1 shrink-0">{m.label}</div>
            <div className="text-xs sm:text-sm text-slate-500 tabular-nums shrink-0">
              <span className="font-mono tabular-nums">{m.before}</span>
              <span className="mx-1 sm:mx-1.5 text-slate-500">-&gt;</span>
              <span className="font-mono tabular-nums text-sm sm:text-base font-bold text-slate-900">
                <RollingCounter
                  value={m.afterVal}
                  decimals={m.afterDecimals}
                  suffix={m.afterSuffix}
                  duration={680}
                />
              </span>
            </div>
            <div className="shrink-0">
              <span className={`badge ${m.badge.cls}`}>{m.badge.label}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Calibrated Sarvam Prism 4-Dimension Rubric Comparison */}
      <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2.5 text-xs">
        <span className="text-xs font-semibold text-slate-700">
          Sarvam Prism Rubric
        </span>
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          {rubricDims.map((d) => {
            const diff = Number((d.v2 - d.v1).toFixed(1));
            return (
              <div
                key={d.label}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white border border-slate-200/90 tabular-nums"
              >
                <span className="text-slate-500">{d.label}:</span>
                <span className="font-mono tabular-nums text-slate-600">{d.v1.toFixed(1)}</span>
                <span className="text-slate-500">-&gt;</span>
                <span className="font-mono tabular-nums font-semibold text-slate-950">
                  <RollingCounter value={d.v2} decimals={1} duration={640} />
                </span>
                {diff !== 0 && (
                  <span className={`text-[11px] font-semibold ${diff > 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                    ({diff > 0 ? `+${diff}` : diff})
                  </span>
                )}
              </div>
            );
          })}
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white border border-slate-200/90">
            <span className="text-slate-500">Recovery:</span>
            <span className="text-slate-600">{rec1 ? 'Yes' : 'Stalled'}</span>
            <span className="text-slate-500">-&gt;</span>
            <span className={`font-semibold ${rec2 ? 'text-emerald-700' : 'text-amber-700'}`}>
              {rec2 ? 'Recovered' : 'Needs Cue'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
