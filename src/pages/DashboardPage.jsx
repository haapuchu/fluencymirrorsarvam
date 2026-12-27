import React, { useEffect, useMemo, useState } from 'react';
import { SarvamAttribution, SarvamLogomark } from '../components/SarvamBrand.jsx';
import { RollingCounter } from '../components/StudioPrimitives.jsx';
import {
  attachShareIdToSession,
  buildLast7DayActivity,
  buildSessionNotesMarkdown,
  clearCrutchMemory,
  clearSessions,
  computeDailyStreak,
  hydrateStorageFromIndexedDb,
  loadCrutchMemory,
  loadSessions,
  recordCrutchesToMemory,
  recordPracticeSession,
  saveShareCard,
} from '../lib/storage.js';

function MiniTrendChart({
  title,
  unit = '',
  points = [],
  stroke = '#2563eb',
  goalValue = null,
  goalLabel = '',
  lowerIsBetter = true,
}) {
  const width = 420;
  const height = 148;
  const padX = 28;
  const padY = 22;

  if (points.length === 0) {
    return (
      <div className="card p-5 flex flex-col justify-between">
        <div>
          <div className="text-sm font-semibold text-slate-900">{title}</div>
          <div className="text-xs text-slate-500 mt-0.5">Waiting for recorded sessions</div>
        </div>
        <div className="mt-6 py-4 rounded-lg bg-slate-50 border border-dashed border-slate-200 text-center text-xs text-slate-500">
          Complete a drill or click &ldquo;Load 3-Day Sample Trend&rdquo; to chart progress.
        </div>
      </div>
    );
  }

  const values = points.map((p) => Number(p.value || 0));
  const domainVals = goalValue !== null ? [...values, goalValue] : values;
  const minVal = Math.min(...domainVals);
  const maxVal = Math.max(...domainVals);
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
  const goalY =
    goalValue !== null
      ? height - padY - ((goalValue - minVal) / span) * (height - padY * 2)
      : null;

  const latest = values[values.length - 1];
  const first = values[0];
  const diff = Number((latest - first).toFixed(1));
  const good = lowerIsBetter ? diff <= 0 : diff >= 0;

  return (
    <div className="card p-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-sm font-semibold text-slate-900">{title}</div>
          <div className="text-xs text-slate-500">
            Last {points.length} {points.length === 1 ? 'session' : 'sessions'}
          </div>
        </div>
        <div className="text-right">
          <div className="font-mono tabular-nums text-xl font-bold text-slate-900">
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

      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`${title} trend across ${points.length} sessions, latest value ${latest}${unit}`}
        className="mt-3 w-full overflow-visible"
      >
        <line x1={padX} y1={height - padY} x2={width - padX} y2={height - padY} stroke="#e2e8f0" />
        {goalY !== null && (
          <g>
            <line
              x1={padX}
              y1={goalY}
              x2={width - padX}
              y2={goalY}
              stroke="#94a3b8"
              strokeDasharray="4 4"
              strokeWidth="1"
            />
            {goalLabel && (
              <text
                x={width - padX}
                y={goalY - 5}
                textAnchor="end"
                fontSize="11"
                fill="#5c6b7e"
                paintOrder="stroke"
                stroke="#ffffff"
                strokeWidth="3.5"
                strokeLinejoin="round"
              >
                {goalLabel}
              </text>
            )}
          </g>
        )}
        <path d={pathD} fill="none" stroke={stroke} strokeWidth="2.5" strokeLinecap="round" />
        {coords.map((c, idx) => (
          <g key={idx}>
            <circle cx={c.x} cy={c.y} r="4.2" fill="#ffffff" stroke={stroke} strokeWidth="2.2">
              <title>
                {c.dayKey || c.label}: {c.value}
                {unit}
              </title>
            </circle>
            <text
              x={c.x}
              y={c.y - 10}
              textAnchor="middle"
              fontSize="11"
              fill="#334155"
              fontWeight="600"
              paintOrder="stroke"
              stroke="#ffffff"
              strokeWidth="3.5"
              strokeLinejoin="round"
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
  const [idbActive, setIdbActive] = useState(false);
  const [copiedSessionId, setCopiedSessionId] = useState('');

  useEffect(() => {
    let cancelled = false;
    hydrateStorageFromIndexedDb()
      .then((res) => {
        if (cancelled) return;
        setSessions(res.sessions);
        setIdbActive(res.idbActive);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const streak = useMemo(() => computeDailyStreak(sessions), [sessions]);
  const last7Days = useMemo(() => buildLast7DayActivity(sessions), [sessions]);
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
    dayKey: s.dayKey,
    value: Number(s.attempt2?.timeToPointSec ?? s.attempt1?.timeToPointSec ?? 0),
  }));

  const crutchesSeries = chronological.map((s, idx) => ({
    label: `#${idx + 1}`,
    dayKey: s.dayKey,
    value: Number(s.attempt2?.crutchesPerMin ?? s.attempt1?.crutchesPerMin ?? 0),
  }));

  const prismSeries = chronological.map((s, idx) => ({
    label: `#${idx + 1}`,
    dayKey: s.dayKey,
    value: Number(s.attempt2?.prismScore ?? s.attempt1?.prismScore ?? 0),
  }));

  const handleSeedDemoHistory = () => {
    const now = Date.now();
    const samples = [
      {
        daysAgo: 2,
        scenarioId: 'placement-project',
        title: 'Explain Final-Year Project',
        cat: 'Campus Placement',
        t1: 14.8,
        t2: 4.5,
        c1: 10.2,
        c2: 3.1,
        p1: 52,
        p2: 76,
        tightenedScript:
          'I cut search API p99 latency from 310ms to 78ms by caching session lookups in Redis and batching Postgres aggregations under 800 concurrent requests.',
        anchorBeats: [
          'Lead: State the 310ms to 78ms p99 latency drop immediately.',
          'Mechanism: Name Redis session caching and batched Postgres reads.',
          'Tradeoff: Note 30s eventual staleness mitigated with write-through invalidation.',
        ],
      },
      {
        daysAgo: 1,
        scenarioId: 'sixty-second-pitch',
        title: 'Explain Your Idea Without Jargon Drift',
        cat: '60-Second Pitch / Explain Your Idea',
        t1: 11.2,
        t2: 3.2,
        c1: 8.6,
        c2: 1.8,
        p1: 60,
        p2: 84,
        tightenedScript:
          'Fluency Mirror trains spoken clarity in 90 seconds a day using Sarvam AI speech diagnostics, cutting preamble latency by over half with voice-cloned playback.',
        anchorBeats: [
          'Problem: Professionals ramble and lose listeners in the first 10 seconds.',
          'Solution: 90-second Blind Capture + Voice Cloning mirror powered by Sarvam AI.',
          'Proof: Measured Attempt 1 to Attempt 2 Sarvam Prism delta scores.',
        ],
      },
      {
        daysAgo: 0,
        scenarioId: 'salary-negotiation',
        title: 'Anchor Your Target Offer Without Hedging',
        cat: 'Salary & Rate Negotiation',
        t1: 9.4,
        t2: 2.1,
        c1: 7.5,
        c2: 0.5,
        p1: 66,
        p2: 91,
        shareId: 'demo',
        tightenedScript:
          'Thank you for the offer. Based on three years cutting checkout API latency by 40 percent, I am targeting 24 LPA base and ready to sign this week once we align there.',
        anchorBeats: [
          'Lead: Thank the team and state your target 24 LPA base in sentence one.',
          'Proof: Cite reducing checkout API latency by 40 percent in production.',
          'Impact: Commit clearly to signing this week once base aligns.',
        ],
      },
    ];
    for (const s of samples) {
      recordPracticeSession({
        createdAt: new Date(now - s.daysAgo * 86400000).toISOString(),
        scenarioId: s.scenarioId,
        scenarioTitle: s.title,
        category: s.cat,
        shareId: s.shareId || null,
        tightenedScript: s.tightenedScript,
        anchorBeats: s.anchorBeats,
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

  const handleOpenShareCard = (session) => {
    if (!session) return;
    if (session.shareId) {
      onNavigate(`/share/${session.shareId}`);
      return;
    }
    const id = saveShareCard({
      scenarioTitle: session.scenarioTitle || session.category,
      category: session.category || 'Daily Clarity',
      languageCode: session.languageCode || 'codemix',
      streakDays: Math.max(1, streak.currentStreak || 1),
      attempt1: {
        timeToPointSec: session.attempt1?.timeToPointSec || 0,
        crutchesPerMin: session.attempt1?.crutchesPerMin || 0,
        freezeCount: session.attempt1?.freezeCount || 0,
        prismScore: session.attempt1?.prismScore || 0,
      },
      attempt2: {
        timeToPointSec: session.attempt2?.timeToPointSec ?? session.attempt1?.timeToPointSec ?? 0,
        crutchesPerMin: session.attempt2?.crutchesPerMin ?? session.attempt1?.crutchesPerMin ?? 0,
        freezeCount: session.attempt2?.freezeCount ?? session.attempt1?.freezeCount ?? 0,
        prismScore: session.attempt2?.prismScore ?? session.attempt1?.prismScore ?? 0,
        cleanedTranscript: session.tightenedScript || '',
      },
      anchorBeats: session.anchorBeats || [],
      tightenedScript: session.tightenedScript || '',
      dictateNotes: session.dictateNotes || '',
      dictateModel: session.dictateModel || '',
    });
    const updated = attachShareIdToSession(session.id, id);
    setSessions(updated);
    onNavigate(`/share/${id}`);
  };

  const handleCopySessionMarkdown = async (session) => {
    const md = buildSessionNotesMarkdown(session);
    try {
      await navigator.clipboard.writeText(md);
      setCopiedSessionId(session.id);
      setTimeout(() => setCopiedSessionId(''), 2000);
    } catch {
      setCopiedSessionId('');
    }
  };

  const handleExportProgress = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      streak,
      crutchMemory: memory,
      sessions,
    };
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = `fluency-mirror-progress-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="space-y-5 fade-in">
      <div className="fm-grain-stage rounded-2xl p-3 sm:p-5">
        <div className="card p-4 sm:p-6 grid gap-5 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-8 space-y-3 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="badge bg-slate-950 text-white inline-flex items-center gap-1.5">
                <SarvamLogomark tone="light" size={11} />
                <span>Upskill · Learn a New Skill</span>
              </span>
              <span className="badge bg-blue-50 text-blue-700 border border-blue-200/80">
                {idbActive ? 'Saved in browser (IndexedDB)' : 'Saved locally'}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-950 tracking-tight">
              Your practice history and habits
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              See how quickly you get to the point, which filler words keep showing up, and how your Sarvam Prism scores move day by day.
            </p>

            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              {sessions.length === 0 ? (
                <button type="button" onClick={handleSeedDemoHistory} className="btn btn-ghost btn-sm bg-white">
                  Load 3-Day Sample Trend
                </button>
              ) : (
                <button type="button" onClick={handleExportProgress} className="btn btn-ghost btn-sm bg-white">
                  Export JSON
                </button>
              )}
              <button type="button" onClick={() => onNavigate('/app?warmup=1')} className="btn btn-primary btn-sm">
                Start 60-Second Daily Warm-Up -&gt;
              </button>
              <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-slate-50 border border-slate-200 text-[11px]">
                <SarvamAttribution tone="dark" prefix="Scored by" size={11} prefixClassName="text-[11px] text-slate-600" />
              </span>
            </div>
          </div>

          <div className="lg:col-span-4 min-w-0">
            <div className="rounded-xl overflow-hidden bg-slate-50 border border-slate-200/90 p-2 shadow-sm">
              <img
                src="/assets/img/photo-desk.jpg"
                alt="Focused daylight laptop workspace for daily practice"
                width="960"
                height="640"
                className="w-full aspect-[3/2] object-cover rounded-lg"
                decoding="async"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Top Metrics + 7-Day Cadence */}
      <div className="grid gap-3.5 lg:grid-cols-12">
        <div className="metric-card lg:col-span-3">
          <div className="metric-label">Daily Practice Streak</div>
          <div className="metric-value text-slate-950">
            <RollingCounter value={streak.currentStreak} duration={560} />{' '}
            {streak.currentStreak === 1 ? 'day' : 'days'}
          </div>
          {streak.practicedToday ? (
            <span className="badge badge-success mt-2">Done Today</span>
          ) : (
            <span className="text-[11px] text-slate-500 mt-2 block">Complete 1 warm-up today</span>
          )}
        </div>
        <div className="metric-card lg:col-span-2">
          <div className="metric-label">Completed Drills</div>
          <div className="metric-value text-slate-950">
            <RollingCounter value={streak.totalSessions} duration={600} />
          </div>
        </div>
        <div className="metric-card lg:col-span-3">
          <div className="metric-label">Top Recurring Crutch</div>
          <div className="text-lg font-semibold text-slate-900 mt-1">
            {topCrutches[0] ? `"${topCrutches[0].word}" (${topCrutches[0].count}x)` : 'None logged yet'}
          </div>
        </div>
        <div className="metric-card lg:col-span-4 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="metric-label mb-0">7-Day Practice Cadence</span>
            <span className="text-[11px] text-slate-500">Last 7 days</span>
          </div>
          <div className="grid grid-cols-7 gap-1.5 mt-3">
            {last7Days.map((day) => (
              <div
                key={day.key}
                title={`${day.key}: ${day.count} ${day.count === 1 ? 'drill' : 'drills'}`}
                className="text-center space-y-1"
              >
                <div
                  className={`h-8 rounded-md flex items-center justify-center font-mono tabular-nums text-xs font-semibold border ${
                    day.count > 0
                      ? 'bg-emerald-500 text-white border-emerald-600'
                      : day.isToday
                        ? 'bg-blue-50 text-blue-700 border-blue-300 border-dashed'
                        : 'bg-slate-50 text-slate-500 border-slate-200'
                  }`}
                >
                  {day.count > 0 ? day.count : '-'}
                </div>
                <div className={`text-[11px] ${day.isToday ? 'font-bold text-blue-700' : 'text-slate-500'}`}>
                  {day.shortLabel}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Longitudinal Trend Charts */}
      <div className="grid gap-4 lg:grid-cols-3">
        <MiniTrendChart
          title="Time to Point (Final)"
          unit="s"
          points={timeToPointSeries}
          stroke="#2563eb"
          goalValue={5}
          goalLabel="5s goal"
          lowerIsBetter
        />
        <MiniTrendChart
          title="Crutches / Min"
          points={crutchesSeries}
          stroke="#d97706"
          goalValue={2}
          goalLabel="2/min target"
          lowerIsBetter
        />
        <MiniTrendChart
          title="Sarvam Prism Clarity"
          unit="/100"
          points={prismSeries}
          stroke="#059669"
          goalValue={80}
          goalLabel="80+ target"
          lowerIsBetter={false}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <div className="card p-5 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Top Crutch Heatmap</h2>
            {topCrutches.length > 0 && (
              <button
                type="button"
                onClick={() => setMemory(clearCrutchMemory())}
                className="text-xs text-slate-500 hover:text-red-600 font-medium"
              >
                Reset
              </button>
            )}
          </div>
          {topCrutches.length === 0 ? (
            <p className="mt-4 text-xs text-slate-500">Complete a drill or load sample data to inspect frequent verbal crutches.</p>
          ) : (
            <div className="mt-4 space-y-2.5">
              {topCrutches.map((item) => {
                const maxC = topCrutches[0].count || 1;
                const pct = Math.max(12, Math.round((item.count / maxC) * 100));
                return (
                  <div key={item.word}>
                    <div className="flex justify-between text-xs font-medium text-slate-700">
                      <span>&ldquo;{item.word}&rdquo;</span>
                      <span className="font-mono tabular-nums">{item.count}x</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 mt-1 overflow-hidden">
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
            <h2 className="text-sm font-semibold text-slate-900">Recent Sessions</h2>
            {sessions.length > 0 && (
              <button
                type="button"
                onClick={() => setSessions(clearSessions())}
                className="text-xs text-slate-500 hover:text-red-600 font-medium"
              >
                Clear
              </button>
            )}
          </div>
          {sessions.length === 0 ? (
            <p className="mt-4 text-xs text-slate-500">
              No drills logged yet. Complete a practice run in Studio or run the 60-Second Daily Warm-Up.
            </p>
          ) : (
            <div className="mt-3 divide-y divide-slate-100">
              {sessions.slice(0, 8).map((s) => (
                <div key={s.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => handleOpenShareCard(s)}
                      className="font-semibold text-slate-900 hover:text-blue-700 hover:underline text-left truncate max-w-full block"
                    >
                      {s.scenarioTitle}
                    </button>
                    <div className="text-slate-500">
                      {s.dayKey} · {s.category}
                      {s.dictateNotes ? ' · Dictate saved' : ''}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="badge badge-neutral">
                      TTP: {s.attempt1?.timeToPointSec}s -&gt; {s.attempt2?.timeToPointSec ?? s.attempt1?.timeToPointSec}s
                    </span>
                    <span className="badge badge-success">
                      Prism: {s.attempt1?.prismScore} -&gt; {s.attempt2?.prismScore ?? s.attempt1?.prismScore}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleOpenShareCard(s)}
                      className="text-[11px] font-semibold text-blue-600 hover:text-blue-800 px-1.5 py-0.5 rounded hover:bg-blue-50"
                    >
                      {s.shareId ? 'Share Card' : 'Open Card'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopySessionMarkdown(s)}
                      className="text-[11px] font-medium text-emerald-700 hover:text-emerald-900 px-1.5 py-0.5 rounded hover:bg-emerald-50"
                    >
                      {copiedSessionId === s.id ? 'Copied .md' : 'Copy .md'}
                    </button>
                    {s.scenarioId && (
                      <button
                        type="button"
                        onClick={() => onNavigate(`/app?scenario=${encodeURIComponent(s.scenarioId)}`)}
                        className="text-[11px] font-medium text-slate-600 hover:text-slate-950 px-1.5 py-0.5 rounded hover:bg-slate-100"
                      >
                        Re-drill -&gt;
                      </button>
                    )}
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
