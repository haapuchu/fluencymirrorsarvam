import React from 'react';

const DEMO_WAVE_BARS = [
  24, 42, 68, 84, 58, 76, 92, 64, 48,
  82,
  54, 38, 66, 44, 28,
  13, 11, 12, 11, 13,
  34, 62, 88, 94, 72, 80, 60, 86, 68, 50, 74, 90, 64, 52, 78, 66, 46, 58, 40, 32, 44, 30, 22, 18,
];

function SarvamMark({ size = 13 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" className="shrink-0">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 3a9 9 0 0 1 6.36 15.36" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

export function OnboardingGuide({
  isOpen,
  onDismiss,
  onRunSampleDemo,
  onLoadDemoProfile,
  analyzing,
  contextLoading,
  hasRoleContext,
  hasSarvamKey = false,
  onOpenSettings,
}) {
  if (!isOpen) return null;

  return (
    <section
      aria-label="Onboarding guide and problem overview"
      className="mb-6 rounded-2xl border border-slate-200/90 bg-white/95 backdrop-blur-sm shadow-sm overflow-hidden"
    >
      <div className="p-4 sm:p-6 bg-white/80 border-b border-zinc-200/80">
        <div className="flex flex-wrap items-center justify-between gap-2.5 mb-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-900 text-white text-[11px] sm:text-xs font-medium tracking-tight max-w-full">
            <SarvamMark size={12} />
            <span className="truncate">Sarvam AI · Resolution 04 Spoken Clarity Loop</span>
          </div>

          <button
            type="button"
            onClick={onDismiss}
            className="text-xs font-medium text-zinc-500 hover:text-zinc-900 px-2.5 py-1 rounded-lg hover:bg-zinc-200/60 transition-colors shrink-0"
          >
            Hide guide
          </button>
        </div>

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
                    <span className="w-2 h-2 rounded-full bg-blue-600" />
                    <span>Diagnostic Mirror · Preview</span>
                  </div>
                  <span className="font-mono text-zinc-500">Saaras v4 · 16 kHz PCM</span>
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
          <div className="font-mono text-[11px] font-semibold text-blue-700">03 · RE-SPEAK &amp; PRISM DELTA</div>
          <p className="text-zinc-600 leading-relaxed">
            Re-speak from 3 Anchor Beats with optional Bulbul v4 interruptions and verify calibrated Sarvam Prism progress.
          </p>
        </div>
      </div>
    </section>
  );
}
