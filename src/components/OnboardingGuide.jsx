import React, { useEffect, useState } from 'react';
import { SarvamAttribution, SarvamLogomark } from './SarvamBrand.jsx';
import { BouncingDotTabs } from './StudioPrimitives.jsx';

const DEMO_WAVE_BARS = [
  24, 42, 68, 84, 58, 76, 92, 64, 48,
  82,
  54, 38, 66, 44, 28,
  13, 11, 12, 11, 13,
  34, 62, 88, 94, 72, 80, 60, 86, 68, 50, 74, 90, 64, 52, 78, 66, 46, 58, 40, 32, 44, 30, 22, 18,
];

const SITE_DESTINATIONS = [
  {
    key: 'studio',
    num: '01',
    title: 'Practice Studio',
    route: '/app',
    actionType: 'route',
    matchPrefix: '/app',
    summary: 'Pick a prompt, record Blind Capture (45s), hear your cloned crisp self, or spar a 3-round Voice Agent.',
  },
  {
    key: 'scenarios',
    num: '02',
    title: 'Scenarios & PDF Drills',
    route: '/scenarios',
    actionType: 'route',
    matchPrefix: '/scenarios',
    summary: 'Filter Everyday vs Career scenarios or upload resumes/notes via Document AI to extract 50 keyterms.',
  },
  {
    key: 'progress',
    num: '03',
    title: 'Progress & History',
    route: '/dashboard',
    actionType: 'route',
    matchPrefix: '/dashboard',
    summary: 'Check your daily streak, Time-to-Point trend, crutch heatmap, Share Cards, and Copy .md notes.',
  },
  {
    key: 'share',
    num: '04',
    title: 'Share Card Studio',
    route: '/share/demo',
    actionType: 'route',
    matchPrefix: '/share',
    summary: 'Export Strava-style Wide (1200×630) or Story (1080×1350) PNG certificates and Markdown summaries.',
  },
  {
    key: 'settings',
    num: '05',
    title: 'Engine & Voice Settings',
    route: 'Top-right pill',
    actionType: 'settings',
    matchPrefix: '',
    summary: 'Add an Indus API key, pick among 12 languages, toggle WebSocket STT, and A/B test jargon rules.',
  },
];

function getRouteOrientation(pathname = '/app') {
  if (pathname.startsWith('/scenarios')) {
    return {
      label: 'You are in Scenarios',
      tip: 'Filter Everyday vs Career tracks or drop a PDF/note image to build 3 custom drills with 50 Document AI keyterms.',
      defaultTab: 'map',
    };
  }
  if (pathname.startsWith('/dashboard')) {
    return {
      label: 'You are in Progress',
      tip: 'Track your daily streak and trends. Click any recent drill title or Open Card to revisit its certificate, or click Copy .md.',
      defaultTab: 'map',
    };
  }
  if (pathname.startsWith('/share')) {
    return {
      label: 'You are in Share Card Studio',
      tip: 'Pick Wide or Story format, choose Noir, Ivory Paper, or Clear Overlay, then download PNG or copy Markdown notes.',
      defaultTab: 'map',
    };
  }
  return {
    label: 'You are in Practice Studio',
    tip: 'Start with the 1-Click Sample below, or pick a drill to speak or spar live.',
    defaultTab: 'loop',
  };
}

export function OnboardingGuide({
  isOpen,
  pathname = '/app',
  onDismiss,
  onNavigate,
  onOpenTour,
  onRunSampleDemo,
  onLoadDemoProfile,
  analyzing,
  contextLoading,
  hasRoleContext,
  hasSarvamKey = false,
  onOpenSettings,
}) {
  const orientation = getRouteOrientation(pathname);
  const [activeTab, setActiveTab] = useState(orientation.defaultTab);

  useEffect(() => {
    setActiveTab(orientation.defaultTab);
  }, [orientation.defaultTab]);

  if (!isOpen) return null;

  return (
    <section
      aria-label="Onboarding guide and site navigation"
      className="mb-6 rounded-2xl border border-slate-200/90 bg-white/95 backdrop-blur-sm shadow-sm overflow-hidden fade-in"
    >
      <div className="px-4 py-3.5 sm:px-6 bg-slate-50/75 border-b border-zinc-200/80 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-zinc-900 text-white text-[11px] font-medium tracking-tight shrink-0">
            <SarvamLogomark tone="light" size={12} />
            <span>{orientation.label}</span>
          </div>
          <p className="text-xs text-zinc-600 leading-snug max-w-xl">
            {orientation.tip}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onOpenTour && (
            <button
              type="button"
              onClick={onOpenTour}
              className="btn btn-ghost btn-sm bg-white border border-blue-200 text-blue-700 hover:bg-blue-50 hover:border-blue-300"
            >
              30s Quick Tour →
            </button>
          )}
          <button
            type="button"
            onClick={onDismiss}
            className="text-xs font-medium text-zinc-500 hover:text-zinc-900 px-2.5 py-1 rounded-lg hover:bg-zinc-200/60 transition-colors"
          >
            Hide guide
          </button>
        </div>
      </div>

      <div className="px-4 pt-3.5 sm:px-6 bg-white/90 border-b border-zinc-100">
        <BouncingDotTabs
          activeKey={activeTab}
          onChange={setActiveTab}
          ariaLabel="Onboarding guide views"
          tabs={[
            { key: 'loop', label: '90-Second Loop' },
            { key: 'map', label: 'Where Everything Lives', count: 5 },
          ]}
        />
      </div>

      {activeTab === 'loop' ? (
        <>
          <div className="p-4 sm:p-6 bg-white/80 border-b border-zinc-200/80">
            <div className="grid gap-5 sm:gap-6 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-6 min-w-0 space-y-3.5">
                <h2 className="text-lg sm:text-xl font-semibold text-zinc-950 tracking-tight leading-snug">
                  People rarely struggle from lack of knowledge—they stall or slip into filler crutches under pressure.
                </h2>

                <p className="text-[13px] sm:text-sm text-zinc-600 leading-relaxed">
                  Live caption apps let you read and fix wording mid-sentence.{' '}
                  <span className="font-semibold text-zinc-900">Fluency Mirror</span> hides live words during a 45-second{' '}
                  <span className="font-semibold text-zinc-900">Saaras v4</span> Blind Capture, maps every stumble on your waveform, and uses{' '}
                  <span className="font-semibold text-zinc-900">Instant Voice Cloning</span> so you hear your tightened 30s answer in your own voice.
                </p>

                <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={onRunSampleDemo}
                    disabled={analyzing || contextLoading}
                    className="btn btn-primary btn-sm w-full sm:w-auto justify-center"
                  >
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <polygon points="6 4 20 12 6 20 6 4" />
                    </svg>
                    {analyzing ? 'Analyzing Sample…' : 'Try 1-Click Sample Diagnostics'}
                  </button>

                  {!hasRoleContext && onLoadDemoProfile && (
                    <button
                      type="button"
                      onClick={onLoadDemoProfile}
                      disabled={analyzing || contextLoading}
                      className="btn btn-ghost btn-sm bg-white w-full sm:w-auto justify-center"
                    >
                      {contextLoading ? 'Loading Demo Profile…' : 'Load Sample Role & Keyterms'}
                    </button>
                  )}

                  {!hasSarvamKey && onOpenSettings && (
                    <button
                      type="button"
                      onClick={onOpenSettings}
                      className="text-xs font-medium text-blue-700 hover:text-blue-900 underline underline-offset-2 text-left sm:ml-1"
                    >
                      Add Indus API Key
                    </button>
                  )}
                </div>
              </div>

              <div className="lg:col-span-6 min-w-0">
                <div className="fm-grain-stage rounded-xl p-3 sm:p-4">
                  <div className="rounded-lg bg-white/95 border border-slate-200/90 shadow-sm overflow-hidden">
                    <div className="px-3 py-2 border-b border-zinc-100 bg-zinc-50/80 flex items-center justify-between gap-2 text-[11px]">
                      <div className="flex items-center gap-1.5 font-semibold text-zinc-900">
                        <SarvamLogomark tone="dark" size={12} />
                        <span>Diagnostic Mirror · Preview</span>
                      </div>
                      <SarvamAttribution
                        tone="dark"
                        prefix="Saaras v4 ·"
                        size={10}
                        className="flex-nowrap shrink-0"
                        prefixClassName="text-[10.5px] font-mono text-zinc-500 whitespace-nowrap"
                      />
                    </div>

                    <div className="p-3 space-y-2.5">
                      <div className="h-11 rounded-md bg-zinc-50 border border-zinc-200/80 px-2 flex items-center gap-[2px]">
                        {DEMO_WAVE_BARS.map((h, i) => {
                          const isCrutch = i === 9 || i === 29;
                          const isFreeze = i >= 15 && i <= 19;
                          return (
                            <span
                              key={i}
                              style={{ height: `${h}%` }}
                              className={`flex-1 rounded-full ${
                                isFreeze ? 'bg-rose-400' : isCrutch ? 'bg-amber-500' : 'bg-zinc-400/75'
                              }`}
                            />
                          );
                        })}
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-[11px]">
                        <div className="px-2 py-1.5 rounded bg-zinc-50 border border-zinc-200/70">
                          <span className="text-zinc-500 block">Time to Point</span>
                          <strong className="font-mono text-zinc-900">15.2s → 2.1s</strong>
                        </div>
                        <div className="px-2 py-1.5 rounded bg-zinc-50 border border-zinc-200/70">
                          <span className="text-zinc-500 block">Crisp Self</span>
                          <strong className="font-mono text-zinc-900">Cloned WAV</strong>
                        </div>
                        <div className="px-2 py-1.5 rounded bg-zinc-50 border border-zinc-200/70">
                          <span className="text-zinc-500 block">Sarvam Prism</span>
                          <strong className="font-mono text-emerald-700">46 → 91</strong>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-zinc-100 bg-slate-50/70 text-xs">
            <div className="p-3.5 sm:px-5 space-y-1">
              <div className="font-mono text-[11px] font-semibold text-blue-700">01 · BLIND CAPTURE (45s)</div>
              <p className="text-zinc-600 leading-relaxed">
                Speak freely with live text masked. Hostel Whisper (3.2x gain) and &gt;1.2s pause checks log honest habits.
              </p>
            </div>
            <div className="p-3.5 sm:px-5 space-y-1">
              <div className="font-mono text-[11px] font-semibold text-blue-700">02 · HEAR YOUR CRISP SELF</div>
              <p className="text-zinc-600 leading-relaxed">
                Replay 3-second stumble windows on your waveform, then hear Instant Voice Cloning speak your tightened script.
              </p>
            </div>
            <div className="p-3.5 sm:px-5 space-y-1">
              <div className="font-mono text-[11px] font-semibold text-blue-700">03 · RE-SPEAK &amp; VOICE AGENT</div>
              <p className="text-zinc-600 leading-relaxed">
                Re-speak from 3 Anchor Beats or enter a 3-round live Voice Agent call with calibrated Sarvam Prism progress.
              </p>
            </div>
          </div>
        </>
      ) : (
        <div className="p-4 sm:p-6 bg-slate-50/50">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {SITE_DESTINATIONS.map((dest) => {
              const isCurrent = Boolean(dest.matchPrefix && pathname.startsWith(dest.matchPrefix));
              return (
                <button
                  key={dest.key}
                  type="button"
                  onClick={() => {
                    if (dest.actionType === 'settings') {
                      onOpenSettings?.();
                    } else {
                      onNavigate?.(dest.route);
                    }
                  }}
                  className={`text-left rounded-xl p-3.5 border transition-all flex flex-col justify-between gap-2.5 ${
                    isCurrent
                      ? 'bg-zinc-950 text-white border-zinc-950 shadow-sm'
                      : 'bg-white text-zinc-900 border-zinc-200 hover:border-zinc-400 hover:shadow-sm'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`font-mono text-[10.5px] font-semibold ${
                          isCurrent ? 'text-blue-300' : 'text-blue-700'
                        }`}
                      >
                        {dest.num}
                      </span>
                      {isCurrent && (
                        <span className="px-1.5 py-0.5 rounded-full bg-white/15 text-[10px] font-medium text-white">
                          Here
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-semibold leading-snug">{dest.title}</div>
                    <p
                      className={`text-[11px] leading-relaxed ${
                        isCurrent ? 'text-zinc-300' : 'text-zinc-500'
                      }`}
                    >
                      {dest.summary}
                    </p>
                  </div>
                  <div
                    className={`font-mono text-[10.5px] ${
                      isCurrent ? 'text-zinc-300' : 'text-zinc-500'
                    }`}
                  >
                    {dest.route} {isCurrent ? '' : '→'}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}

