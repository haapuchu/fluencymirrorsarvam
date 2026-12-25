import React, { useEffect, useState } from 'react';
import { LANGUAGES } from '../data/scenarios.js';

function SarvamMark({ size = 12 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" className="shrink-0">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 3a9 9 0 0 1 6.36 15.36" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

export function ScenarioSetup({
  scenarios,
  selectedScenario,
  onSelectScenario,
  activeFilter,
  onChangeFilter,
  whisperMode,
  onToggleWhisperMode,
  cutMeOff,
  onToggleCutMeOff,
  languageCode,
  onChangeLanguageCode,
  hasSarvamKey = false,
  onOpenSettings,
  dictionaryContext = [],
  resumeText,
  onChangeResumeText,
  jobUrl,
  onChangeJobUrl,
  jobText,
  onChangeJobText,
  onFetchJobUrl,
  jobFetching,
  jobFetchError,
  jobFetchSuccess,
  onExtractContext,
  onLoadDemoProfile,
  contextLoading,
  contextSummary,
  onClearProfile,
  analyzing,
  onStartSpeaking,
  onRunSampleDemo,
}) {
  const [termsExpanded, setTermsExpanded] = useState(false);

  const tailoredScenarios = scenarios.filter((s) => s.isTailored);
  const tailoredCount = tailoredScenarios.length;

  useEffect(() => {
    if (activeFilter === 'Tailored' && tailoredCount === 0) {
      onChangeFilter('All');
    }
  }, [activeFilter, onChangeFilter, tailoredCount]);

  const filterTabs = [
    { key: 'All', label: 'All Drills' },
    ...(tailoredCount > 0 ? [{ key: 'Tailored', label: 'Tailored', count: tailoredCount }] : []),
    { key: 'Everyday', label: 'Everyday Confidence', group: 'Everyday' },
    { key: 'Career', label: 'Career & Tech', group: 'Career' },
  ];

  const visibleScenarios = scenarios.filter((item) => {
    if (activeFilter === 'All') return true;
    if (activeFilter === 'Tailored') return Boolean(item.isTailored);
    const tab = filterTabs.find((t) => t.key === activeFilter);
    return tab?.group ? item.group === tab.group : true;
  });

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      onExtractContext({
        fileError: 'File exceeds 10 MB limit. Upload a smaller PDF/image or paste text.',
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = String(reader.result || '').split(',')[1] || '';
      onExtractContext({
        resumeText: '',
        fileBase64: base64,
        filename: file.name,
        contentType: file.type || 'application/pdf',
      });
    };
    reader.onerror = () => {
      onExtractContext({ fileError: 'Unable to read the selected file.' });
    };
    reader.readAsDataURL(file);
  };

  const hasContextInput = Boolean(resumeText.trim() || jobText.trim());
  const isSynced = Boolean(contextSummary || dictionaryContext.length > 0 || tailoredCount > 0);
  const hasSavedProfile = Boolean(jobUrl.trim() || hasContextInput || isSynced);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start fade-in">
      {/* Left Column (~60%): Unified Studio Practice Deck */}
      <section className="lg:col-span-7">
        <div className="card overflow-hidden">
          <div className="px-4 py-3.5 sm:px-5 sm:py-4 border-b border-slate-200/80 bg-gradient-to-r from-slate-50/90 via-white to-blue-50/40 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-semibold text-zinc-950 tracking-tight">
                    Choose a 45-Second Drill
                  </h2>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-blue-50 text-blue-700 border border-blue-200/80">
                    Blind Capture
                  </span>
                </div>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Speak cleanly under pressure across everyday conversations, negotiations, pitches, and interviews.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {filterTabs.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => onChangeFilter(tab.key)}
                  className={`cat-pill inline-flex items-center gap-1.5 ${activeFilter === tab.key ? 'active' : ''}`}
                >
                  <span>{tab.label}</span>
                  {tab.count ? (
                    <span
                      className={`text-[10px] font-semibold px-1.5 py-0.2 rounded-full tabular-nums ${
                        activeFilter === tab.key ? 'bg-white/20 text-white' : 'bg-zinc-100 text-zinc-700'
                      }`}
                    >
                      {tab.count}
                    </span>
                  ) : null}
                </button>
              ))}
            </div>
          </div>

          <div className="p-3.5 sm:px-5 sm:py-3.5 space-y-2 bg-white">
            {visibleScenarios.map((item) => {
              const isSelected = selectedScenario?.id === item.id;
              return (
                <div
                  key={item.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onSelectScenario(item)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectScenario(item);
                    }
                  }}
                  className={`rounded-xl px-3.5 py-3 border transition-all cursor-pointer ${
                    isSelected
                      ? 'border-blue-600 bg-blue-50/30 ring-1 ring-blue-600/15 shadow-sm'
                      : 'border-zinc-200 bg-white hover:border-zinc-300 hover:bg-zinc-50/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="badge badge-neutral">{item.category}</span>
                      {item.group && !item.isTailored && (
                        <span className="text-[10px] font-medium text-zinc-500">{item.group}</span>
                      )}
                      {item.isTailored && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide bg-blue-50 text-blue-700 border border-blue-200">
                          Document AI
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs text-zinc-500 font-medium tabular-nums">
                        {item.targetSec || 45}s
                      </span>
                      <span
                        aria-hidden="true"
                        className={`w-4 h-4 rounded-full flex items-center justify-center border transition-colors ${
                          isSelected
                            ? 'bg-blue-600 border-blue-600 text-white'
                            : 'border-zinc-300 bg-white'
                        }`}
                      >
                        {isSelected && (
                          <svg width="10" height="10" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.4">
                            <polyline points="3.5 8.5 6.5 11.5 12.5 5" />
                          </svg>
                        )}
                      </span>
                    </div>
                  </div>
                  <div className="font-semibold text-sm text-zinc-950">{item.title}</div>
                  <p className="text-xs text-zinc-600 mt-0.5 leading-snug line-clamp-2">{item.prompt}</p>
                </div>
              );
            })}
          </div>

          {/* Integrated Capture Controls */}
          <div className="border-t border-zinc-200 bg-zinc-50/80 px-4 py-3.5 sm:px-5 sm:py-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-2 text-zinc-700">
                <span className="inline-flex items-center justify-center w-5 h-5 rounded-md bg-zinc-900 text-white">
                  <SarvamMark size={11} />
                </span>
                <span>
                  <strong className="text-zinc-950">
                    {hasSarvamKey ? "Saaras v4 + Sarvam's Latest TTS" : 'Zero-Key Deterministic Mode'}
                  </strong>
                </span>
                <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  Ready
                </span>
              </div>
              <button
                type="button"
                onClick={onOpenSettings}
                className="text-zinc-600 hover:text-zinc-950 font-medium underline underline-offset-2"
              >
                {hasSarvamKey ? 'Engine Settings' : 'Add Indus Key'}
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 py-2.5 border-y border-zinc-200/80">
              <div className="flex flex-wrap items-center gap-5">
                <label className="flex items-center gap-2.5 cursor-pointer select-none">
                  <div
                    className={`toggle-track ${whisperMode ? 'on' : ''}`}
                    onClick={(e) => {
                      e.preventDefault();
                      onToggleWhisperMode(!whisperMode);
                    }}
                  >
                    <div className="toggle-thumb" />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-medium text-zinc-900">Whisper Mode</span>
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
                        3.2x
                      </span>
                    </div>
                  </div>
                </label>

                <label className="flex items-center gap-2.5 cursor-pointer select-none">
                  <div
                    className={`toggle-track ${cutMeOff ? 'on' : ''}`}
                    onClick={(e) => {
                      e.preventDefault();
                      onToggleCutMeOff(!cutMeOff);
                    }}
                  >
                    <div className="toggle-thumb" />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-medium text-zinc-900">&ldquo;Cut Me Off&rdquo; Live</span>
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                        Bulbul v4
                      </span>
                    </div>
                  </div>
                </label>
              </div>

              <div className="flex items-center gap-2">
                <label htmlFor="code-switch-select" className="text-xs font-medium text-zinc-600">
                  Language:
                </label>
                <select
                  id="code-switch-select"
                  value={languageCode}
                  onChange={(e) => onChangeLanguageCode(e.target.value)}
                  className="bg-white border border-zinc-200 rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                >
                  {LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
              <button
                type="button"
                onClick={onStartSpeaking}
                disabled={!selectedScenario || analyzing}
                className="btn btn-accent btn-lg w-full sm:flex-1 justify-center shadow-sm"
              >
                Start Blind Capture ({selectedScenario?.targetSec || 45}s) -&gt;
              </button>
              <button
                type="button"
                onClick={onRunSampleDemo}
                disabled={!selectedScenario || analyzing}
                aria-busy={Boolean(analyzing)}
                className="btn btn-ghost bg-white border border-zinc-200 hover:border-zinc-300 w-full sm:w-auto justify-center inline-flex items-center gap-2"
              >
                {analyzing ? 'Analyzing Sample…' : 'Try Sample Answer'}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Right Column (~40%): Document AI & Target Role Context */}
      <aside id="fm-role-profile" className="lg:col-span-5 scroll-mt-6">
        <div className="card p-4 sm:p-5 space-y-3.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-zinc-950 tracking-tight">
                Document AI &amp; Context Sync
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                Upload any PDF, deck, or scanned note image to extract up to 50 Saaras v4 keyterms and 3 tailored drills.
              </p>
            </div>
            {hasSavedProfile ? (
              <button
                type="button"
                onClick={onClearProfile}
                className="text-xs text-zinc-400 hover:text-red-600 font-medium shrink-0"
              >
                Clear
              </button>
            ) : (
              onLoadDemoProfile && (
                <button
                  type="button"
                  onClick={onLoadDemoProfile}
                  disabled={contextLoading}
                  className="text-xs font-medium text-blue-600 hover:text-blue-800 shrink-0"
                >
                  Load Demo
                </button>
              )
            )}
          </div>

          <div className="p-3 rounded-xl bg-zinc-50/70 border border-zinc-200/80 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="job-url-input" className="block text-[11px] font-semibold text-zinc-700 uppercase tracking-wide">
                Target Role / Counterpart Brief
              </label>
              {jobText.trim() && (
                <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> Ready
                </span>
              )}
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="job-url-input"
                type="url"
                value={jobUrl}
                onChange={(e) => onChangeJobUrl(e.target.value)}
                placeholder="https://... public JD or link"
                className="flex-1 min-w-0 bg-white border border-zinc-200 rounded-lg px-2.5 py-1.5 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
              <button
                type="button"
                onClick={onFetchJobUrl}
                disabled={jobFetching || !jobUrl.trim()}
                className="btn btn-ghost btn-sm bg-white border border-zinc-200 shrink-0 w-full sm:w-auto justify-center"
              >
                {jobFetching ? 'Fetching…' : 'Fetch URL'}
              </button>
            </div>

            {jobFetchError && (
              <p className="text-xs text-amber-700 leading-snug">
                Could not fetch URL automatically. Paste the text directly below.
              </p>
            )}
            {!jobFetchError && jobFetchSuccess && (
              <p className="text-xs text-emerald-700 leading-snug">{jobFetchSuccess}</p>
            )}

            <textarea
              rows={3}
              value={jobText}
              onChange={(e) => onChangeJobText(e.target.value)}
              placeholder="Paste target job description, negotiation anchor notes, or counterpart brief…"
              className="w-full bg-white border border-zinc-200 rounded-lg p-2.5 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 resize-y"
            />
          </div>

          <div className="p-3 rounded-xl bg-zinc-50/70 border border-zinc-200/80 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="block text-[11px] font-semibold text-zinc-700 uppercase tracking-wide">
                Resume, Pitch Notes, or Scan
              </label>
              <label className="btn btn-ghost btn-sm bg-white border border-zinc-200 cursor-pointer shrink-0">
                Upload PDF / Photo
                <input
                  type="file"
                  accept=".pdf,image/png,image/jpeg,image/webp"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>
            <textarea
              rows={3}
              value={resumeText}
              onChange={(e) => onChangeResumeText(e.target.value)}
              placeholder="Or paste your resume bullets, pitch metrics, or key facts…"
              className="w-full bg-white border border-zinc-200 rounded-lg p-2.5 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 resize-y"
            />
          </div>

          <button
            type="button"
            disabled={contextLoading || !hasContextInput}
            onClick={() => onExtractContext({ resumeText, jobText, jobUrl })}
            className={`btn w-full ${
              contextLoading || !hasContextInput
                ? 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
                : 'btn-primary'
            }`}
          >
            {contextLoading ? 'Syncing Context & Drills…' : 'Sync Keyterms & Generate Drills'}
          </button>

          {!hasSarvamKey && (
            <p className="text-[11px] text-zinc-500 text-center leading-snug">
              Running local PDF parser;{' '}
              <button
                type="button"
                onClick={onOpenSettings}
                className="text-blue-600 hover:text-blue-800 font-medium underline underline-offset-2"
              >
                add Indus API key
              </button>{' '}
              for Sarvam Document AI (OCR + Vision).
            </p>
          )}

          {isSynced && (
            <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-3 space-y-2 fade-in">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-800">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  Document Context Active
                </span>
              </div>

              {contextSummary && (
                <p className="text-xs text-zinc-800 leading-relaxed line-clamp-2" title={contextSummary}>
                  {contextSummary}
                </p>
              )}

              {dictionaryContext.length > 0 && (
                <div className="pt-1.5 border-t border-emerald-200/60">
                  <button
                    type="button"
                    onClick={() => setTermsExpanded((v) => !v)}
                    className="text-xs font-medium text-zinc-700 hover:text-zinc-950 flex items-center gap-1.5"
                  >
                    <SarvamMark size={11} />
                    <span>
                      {dictionaryContext.length}/50 keyterms loaded for Saaras v4 {termsExpanded ? '(hide)' : '(expand)'}
                    </span>
                  </button>
                  {termsExpanded && (
                    <div className="mt-2 flex flex-wrap gap-1 fade-in">
                      {dictionaryContext.map((term, i) => (
                        <span key={i} className="badge bg-white border border-zinc-200 text-zinc-700">
                          {term}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
