import React from 'react';

const DESTINATIONS = [
  { key: 'studio', label: 'Studio', route: '/app', prefix: '/app' },
  { key: 'scenarios', label: 'Scenarios', route: '/scenarios', prefix: '/scenarios' },
  { key: 'progress', label: 'Progress', route: '/dashboard', prefix: '/dashboard' },
  { key: 'share', label: 'Share Card', route: '/share/demo', prefix: '/share' },
  { key: 'settings', label: 'Settings', route: '', prefix: '', isSettings: true },
];

function getPageCopy(pathname = '/app') {
  if (pathname.startsWith('/scenarios')) {
    return {
      title: 'Scenarios',
      body: 'Filter everyday and career prompts, or upload a resume, job post, or note photo so Document AI can extract key terms and write three tailored drills.',
    };
  }
  if (pathname.startsWith('/dashboard')) {
    return {
      title: 'Progress',
      body: 'Your completed drills save locally in this browser. Click any session to reopen its share card, or use Copy .md to grab your notes and Anchor Beats.',
    };
  }
  if (pathname.startsWith('/share')) {
    return {
      title: 'Share Card',
      body: 'Switch between Wide (1200×630) and Story (1080×1350) layouts, pick a finish, and download a crisp PNG or copy Markdown notes.',
    };
  }
  return {
    title: 'Getting started',
    body: 'Pick a prompt below and press Start Speaking. Live text stays hidden while you talk so you catch real pauses and filler habits, then hear a tighter version in your own voice.',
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
  onOpenSettings,
}) {
  if (!isOpen) return null;

  const page = getPageCopy(pathname);
  const isStudio = pathname.startsWith('/app');

  return (
    <section
      aria-label="Page guide"
      className="mb-6 rounded-xl border border-slate-200/90 bg-white px-5 py-4 sm:px-6 sm:py-5 fade-in"
    >
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div className="max-w-[62ch] space-y-1">
          <h2 className="text-sm font-semibold text-slate-950 tracking-tight">
            {page.title}
          </h2>
          <p className="text-[13px] text-slate-600 leading-relaxed">
            {page.body}
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs shrink-0 pt-0.5">
          {onOpenTour && (
            <button
              type="button"
              onClick={onOpenTour}
              className="font-medium text-slate-900 hover:text-blue-700 underline decoration-slate-300 underline-offset-4 hover:decoration-blue-600 transition-colors"
            >
              Quick walkthrough
            </button>
          )}
          <button
            type="button"
            onClick={onDismiss}
            className="text-slate-500 hover:text-slate-900 transition-colors"
          >
            Dismiss
          </button>
        </div>
      </div>

      <div className="mt-4 pt-3.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
        <nav aria-label="Where to go" className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {DESTINATIONS.map((item) => {
            const active = Boolean(item.prefix && pathname.startsWith(item.prefix));
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  if (item.isSettings) {
                    onOpenSettings?.();
                  } else {
                    onNavigate?.(item.route);
                  }
                }}
                className={`pb-0.5 transition-colors border-b ${
                  active
                    ? 'font-semibold text-slate-950 border-slate-950'
                    : 'text-slate-500 border-transparent hover:text-slate-950 hover:border-slate-300'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {isStudio && (
          <div className="flex flex-wrap items-center gap-3">
            {!hasRoleContext && onLoadDemoProfile && (
              <button
                type="button"
                onClick={onLoadDemoProfile}
                disabled={analyzing || contextLoading}
                className="text-slate-500 hover:text-slate-900 transition-colors disabled:opacity-50"
              >
                {contextLoading ? 'Loading sample profile…' : 'Load sample resume'}
              </button>
            )}
            <button
              type="button"
              onClick={onRunSampleDemo}
              disabled={analyzing || contextLoading}
              className="font-medium text-blue-700 hover:text-blue-900 transition-colors disabled:opacity-50"
            >
              {analyzing ? 'Analyzing…' : 'Play sample run →'}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
