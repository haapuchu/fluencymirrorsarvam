import React, { useMemo, useState } from 'react';
import {
  clearCrutchMemory,
  clearSessions,
  computeDailyStreak,
  loadCrutchMemory,
  loadSessions,
  recordCrutchesToMemory,
  recordPracticeSession,
} from '../lib/storage.js';

function MiniTrendChart({ title, unit = '', points = [], stroke = '#2563eb', lowerIsBetter = true }) {
  const width = 420;
  const height = 140;
  const padX = 28;
  const padY = 20;

  if (points.length === 0) {
    return (
      <div className="card p-5">
        <div className="text-sm font-semibold text-zinc-900">{title}</div>
        <div className="mt-6 text-center text-xs text-zinc-500">
          Complete a drill or load sample data to chart your spoken progress.
        </div>
      </div>
    );
  }

  const values = points.map((p) => Number(p.value || 0));
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const span = Math.max(1, maxVal - minVal);

  const coords = points.map((p, idx) => {
    const x =
      points.length === 1
        ? width / 2
        : padX + (idx / (points.length - 1)) * (width - padX * 2);
    const norm = (Number(p.value || 0) - minVal) / span;
    const y = height - padY - norm * (height - padY * 2);
    return { ...p, x, y };
  });

  const pathD = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x} ${c.y}`).join(' ');
  const latest = values[values.length - 1];
  const first = values[0];
  const diff = Number((latest - first).toFixed(1));
  const good = lowerIsBetter ? diff <= 0 : diff >= 0;

  return (
    <div className="card p-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-sm font-semibold text-zinc-900">{title}</div>
          <div className="text-xs text-zinc-500">Last {points.length} sessions</div>
        </div>
        <div className="text-right">
          <div className="font-mono text-xl font-bold text-zinc-900">
            {latest}
            {unit}
          </div>
          {points.length > 1 && (
            <span className={`badge mt-0.5 ${good ? 'badge-success' : 'badge-warning'}`}>
              {diff > 0 ? '+' : ''}
              {diff}
              {unit}
            </span>
          )}
        </div>
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} className="mt-3 w-full overflow-visible">
        <line x1={padX} y1={height - padY} x2={width - padX} y2={height - padY} stroke="#e2e8f0" />
        <path d={pathD} fill="none" stroke={stroke} strokeWidth="2.5" strokeLinecap="round" />
        {coords.map((c, idx) => (
          <g key={idx}>
            <circle cx={c.x} cy={c.y} r="4.2" fill="#ffffff" stroke={stroke} strokeWidth="2.2" />
            <text
              x={c.x}
              y={c.y - 9}
              textAnchor="middle"
              fontSize="10"
              fill="#334155"
              fontWeight="600"
            >
              {c.value}
              {unit}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

export function DashboardPage({ onNavigate }) {
  const [sessions, setSessions] = useState(() => loadSessions());
  const [memory, setMemory] = useState(() => loadCrutchMemory());

  const streak = useMemo(() => computeDailyStreak(sessions), [sessions]);
  const chronological = useMemo(() => [...sessions].slice(0, 12).reverse(), [sessions]);
  const topCrutches = useMemo(
    () =>
      Object.entries(memory?.topCrutches || {})
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([word, count]) => ({ word, count })),
    [memory]
  );

  const timeToPointSeries = chronological.map((s, idx) => ({
    label: `#${idx + 1}`,
    value: Number(s.attempt2?.timeToPointSec ?? s.attempt1?.timeToPointSec ?? 0),
  }));

  const crutchesSeries = chronological.map((s, idx) => ({
    label: `#${idx + 1}`,
    value: Number(s.attempt2?.crutchesPerMin ?? s.attempt1?.crutchesPerMin ?? 0),
  }));

  const prismSeries = chronological.map((s, idx) => ({
    label: `#${idx + 1}`,
    value: Number(s.attempt2?.prismScore ?? s.attempt1?.prismScore ?? 0),
  }));

  const handleSeedDemoHistory = () => {
    const now = Date.now();
    const samples = [
      { daysAgo: 2, title: 'Explain Final-Year Project', cat: 'Campus Placement', t1: 14.8, t2: 4.5, c1: 10.2, c2: 3.1, p1: 52, p2: 76 },
      { daysAgo: 1, title: 'Explain Your Idea Without Jargon Drift', cat: '60-Second Pitch / Explain Your Idea', t1: 11.2, t2: 3.2, c1: 8.6, c2: 1.8, p1: 60, p2: 84 },
      { daysAgo: 0, title: 'Anchor Your Target Offer Without Hedging', cat: 'Salary & Rate Negotiation', t1: 9.4, t2: 2.1, c1: 7.5, c2: 0.5, p1: 66, p2: 91 },
    ];
    for (const s of samples) {
      recordPracticeSession({
        createdAt: new Date(now - s.daysAgo * 86400000).toISOString(),
        scenarioTitle: s.title,
        category: s.cat,
        attempt1: { timeToPointSec: s.t1, crutchesPerMin: s.c1, freezeCount: 2, prismScore: s.p1 },
        attempt2: { timeToPointSec: s.t2, crutchesPerMin: s.c2, freezeCount: 0, prismScore: s.p2 },
      });
    }
    const nextMem = recordCrutchesToMemory([
      { kind: 'hinglish', word: 'matlab' },
      { kind: 'hinglish', word: 'matlab' },
      { kind: 'filler', word: 'actually' },
      { kind: 'filler', word: 'basically' },
      { kind: 'hinglish', word: 'toh' },
    ]);
    setSessions(loadSessions());
    setMemory(nextMem);
  };

  return (
    <div className="space-y-5 fade-in">
      <div className="card p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="badge badge-neutral mb-1.5">Resolution 04 · Learn a New Skill</span>
          <h1 className="text-xl sm:text-2xl font-bold text-zinc-950 tracking-tight">
            Spoken Clarity Progress &amp; Crutch Heatmap
          </h1>
          <p className="text-xs sm:text-sm text-zinc-500 mt-1">
            Local-first skill log tracking Time-to-Point, filler reduction, daily streak, and Sarvam Prism gains.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {sessions.length === 0 && (
            <button type="button" onClick={handleSeedDemoHistory} className="btn btn-ghost btn-sm bg-white">
              Load 3-Day Sample Trend
            </button>
          )}
          <button type="button" onClick={() => onNavigate('/app?warmup=1')} className="btn btn-primary btn-sm">
            Start 60-Second Daily Warm-Up -&gt;
          </button>
        </div>
      </div>

      <div className="grid gap-3.5 sm:grid-cols-3">
        <div className="metric-card">
          <div className="metric-label">Daily Practice Streak</div>
          <div className="metric-value text-zinc-950 font-mono">
            {streak.currentStreak} {streak.currentStreak === 1 ? 'day' : 'days'}
          </div>
          {streak.practicedToday && <span className="badge badge-success mt-2">Done Today</span>}
        </div>
        <div className="metric-card">
          <div className="metric-label">Completed Drills</div>
          <div className="metric-value text-zinc-950 font-mono">{streak.totalSessions}</div>
        </div>
        <div className="metric-card">
          <div className="metric-label">Top Recurring Crutch</div>
          <div className="text-lg font-semibold text-zinc-900 mt-1">
            {topCrutches[0] ? `"${topCrutches[0].word}" (${topCrutches[0].count}x)` : 'None logged yet'}
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <MiniTrendChart title="Time to Point (Final)" unit="s" points={timeToPointSeries} stroke="#2563eb" lowerIsBetter />
        <MiniTrendChart title="Crutches / Min" points={crutchesSeries} stroke="#d97706" lowerIsBetter />
        <MiniTrendChart title="Sarvam Prism Clarity" unit="/100" points={prismSeries} stroke="#059669" lowerIsBetter={false} />
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <div className="card p-5 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-zinc-900">Top Crutch Heatmap</h2>
            {topCrutches.length > 0 && (
              <button
                type="button"
                onClick={() => setMemory(clearCrutchMemory())}
                className="text-xs text-zinc-400 hover:text-red-600 font-medium"
              >
                Reset
              </button>
            )}
          </div>
          {topCrutches.length === 0 ? (
            <p className="mt-4 text-xs text-zinc-500">Complete a drill or load sample data to inspect frequent verbal crutches.</p>
          ) : (
            <div className="mt-4 space-y-2.5">
              {topCrutches.map((item) => {
                const maxC = topCrutches[0].count || 1;
                const pct = Math.max(12, Math.round((item.count / maxC) * 100));
                return (
                  <div key={item.word}>
                    <div className="flex justify-between text-xs font-medium text-zinc-700">
                      <span>&ldquo;{item.word}&rdquo;</span>
                      <span className="font-mono">{item.count}x</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-zinc-100 mt-1 overflow-hidden">
                      <div className="h-full rounded-full bg-amber-500" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="card p-5 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-zinc-900">Recent Sessions</h2>
            {sessions.length > 0 && (
              <button
                type="button"
                onClick={() => setSessions(clearSessions())}
                className="text-xs text-zinc-400 hover:text-red-600 font-medium"
              >
                Clear
              </button>
            )}
          </div>
          {sessions.length === 0 ? (
            <p className="mt-4 text-xs text-zinc-500">No drills logged yet. Complete Attempt 2 in the Studio to save progress.</p>
          ) : (
            <div className="mt-3 divide-y divide-zinc-100">
              {sessions.slice(0, 8).map((s) => (
                <div key={s.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="font-semibold text-zinc-900">{s.scenarioTitle}</div>
                    <div className="text-zinc-500">{s.dayKey} · {s.category}</div>
                  </div>
                  <div className="flex gap-2">
                    <span className="badge badge-neutral">
                      TTP: {s.attempt1?.timeToPointSec}s -&gt; {s.attempt2?.timeToPointSec ?? s.attempt1?.timeToPointSec}s
                    </span>
                    <span className="badge badge-success">
                      Prism: {s.attempt1?.prismScore} -&gt; {s.attempt2?.prismScore ?? s.attempt1?.prismScore}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
