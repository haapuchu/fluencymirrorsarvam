import React, { useEffect, useMemo, useRef, useState } from 'react';
import { SCENARIO_CATEGORIES } from '../data/scenarios.js';
import { DocumentContextDropzone } from '../components/DocumentContextDropzone.jsx';
import { SarvamAttribution, SarvamLogomark } from '../components/SarvamBrand.jsx';

export function ScenariosPage({
  scenarios = [],
  selectedScenarioId = '',
  hasSarvamKey = false,
  onOpenSettings,
  dictionaryContext = [],
  resumeText = '',
  onChangeResumeText,
  jobUrl = '',
  onChangeJobUrl,
  jobText = '',
  onChangeJobText,
  onFetchJobUrl,
  jobFetching = false,
  jobFetchError = '',
  jobFetchSuccess = '',
  onExtractContext,
  onLoadDemoProfile,
  contextLoading = false,
  contextSummary = '',
  docMeta = null,
  docError = '',
  onClearProfile,
  onLaunchScenario,
  onCreateCustomScenario,
  onDeleteCustomScenario,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [groupFilter, setGroupFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [customOpen, setCustomOpen] = useState(false);
  const [customPrompt, setCustomPrompt] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  const [customCategory, setCustomCategory] = useState('Tough Everyday Conversation');
  const [customTargetSec, setCustomTargetSec] = useState(45);
  const gridTopRef = useRef(null);
  const docSectionRef = useRef(null);

  const tailoredCount = useMemo(() => scenarios.filter((s) => s.isTailored).length, [scenarios]);
  const everydayCount = useMemo(() => scenarios.filter((s) => s.group === 'Everyday').length, [scenarios]);
  const careerCount = useMemo(() => scenarios.filter((s) => s.group === 'Career').length, [scenarios]);

  useEffect(() => {
    if (groupFilter === 'Tailored' && tailoredCount === 0) {
      setGroupFilter('All');
    }
  }, [groupFilter, tailoredCount]);

  const filterTabs = [
    { key: 'All', label: 'All Drills', count: scenarios.length },
    ...(tailoredCount > 0 ? [{ key: 'Tailored', label: 'Tailored (Document AI)', count: tailoredCount }] : []),
    { key: 'Everyday', label: 'Everyday Life', count: everydayCount },
    { key: 'Career', label: 'Career & Tech', count: careerCount },
  ];

  const filteredScenarios = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scenarios.filter((item) => {
      if (groupFilter === 'Tailored' && !item.isTailored) return false;
      if ((groupFilter === 'Everyday' || groupFilter === 'Career') && item.group !== groupFilter) {
        return false;
      }
      if (categoryFilter !== 'All' && item.category !== categoryFilter) return false;
      if (!q) return true;
      const haystack = [
        item.title,
        item.prompt,
        item.category,
        item.roleFocus,
        ...(item.tags || []),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [scenarios, groupFilter, categoryFilter, searchQuery]);

  const handleResetFilters = () => {
    setSearchQuery('');
    setGroupFilter('All');
    setCategoryFilter('All');
  };

  const handleViewTailored = () => {
    setSearchQuery('');
    setCategoryFilter('All');
    setGroupFilter('Tailored');
    gridTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSubmitCustom = (startImmediately = false) => {
    const cleanPrompt = customPrompt.trim();
    if (!cleanPrompt || !onCreateCustomScenario) return;
    onCreateCustomScenario({
      title: customTitle.trim(),
      prompt: cleanPrompt,
      category: customCategory,
      targetSec: customTargetSec,
      startImmediately,
    });
    setCustomPrompt('');
    setCustomTitle('');
    setCustomOpen(false);
  };

  return (
    <div className="space-y-6 fade-in">
      {/* Directory Header Banner */}
      <section className="fm-grain-stage rounded-2xl p-5 sm:p-7">
        <div className="grid gap-6 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7 space-y-3 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="badge bg-zinc-950 text-white inline-flex items-center gap-1.5">
                <SarvamLogomark tone="light" size={11} />
                <span>Scenario Directory</span>
              </span>
              <span className="badge bg-white/90 text-zinc-700 border border-zinc-200">
                {everydayCount} Everyday · {careerCount} Career
              </span>
              {tailoredCount > 0 && (
                <span className="badge badge-success">
                  +{tailoredCount} Document AI Tailored
                </span>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-zinc-950 tracking-tight">
              Everyday Conversations, Negotiations &amp; Career Drills
            </h1>
            <p className="text-sm text-zinc-700 leading-relaxed max-w-2xl">
              Train clarity in real moments that punish hesitation—salary anchors, 60-second pitches, pushbacks with landlords or managers, regional-to-English recaps, or your own uploaded PDF or scanned notes.
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              {onCreateCustomScenario && (
                <button
                  type="button"
                  onClick={() => setCustomOpen((v) => !v)}
                  className="btn btn-primary btn-sm"
                >
                  {customOpen ? 'Close Custom Topic' : '+ Practice Your Own Topic'}
                </button>
              )}
              <button
                type="button"
                onClick={() => docSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                className="btn btn-ghost btn-sm bg-white/90 border border-zinc-300"
              >
                Upload Any PDF or Note Photo
              </button>
              {tailoredCount > 0 && (
                <button
                  type="button"
                  onClick={handleViewTailored}
                  className="btn btn-ghost btn-sm bg-white/90 border border-zinc-300"
                >
                  Show {tailoredCount} Tailored Drills
                </button>
              )}
              <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-white/90 border border-slate-200/90 text-[11px]">
                <SarvamAttribution tone="dark" prefix="Engine" size={11} prefixClassName="text-[11px] text-slate-600" />
              </span>
            </div>
          </div>

          <div className="lg:col-span-5 min-w-0">
            <div className="rounded-2xl bg-white/95 p-2.5 border border-white/80 shadow-md">
              <img
                src="/assets/img/photo-d183-960.webp"
                alt="Open notebook and pencil prepared for speaking drills"
                width="960"
                height="640"
                className="w-full aspect-[3/2] object-cover rounded-xl"
                decoding="async"
              />
              <div className="mt-2 px-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-600">
                <span className="inline-flex items-center gap-1.5 font-medium text-zinc-800">
                  <img src="/assets/icons/saaras.svg" alt="" aria-hidden="true" width="13" height="13" />
                  Saaras v4 · 22 Languages
                </span>
                <span className="inline-flex items-center gap-1.5 font-medium text-zinc-800">
                  <img src="/assets/icons/doc-ai.svg" alt="" aria-hidden="true" width="13" height="13" />
                  Document AI (50 keyterms)
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {customOpen && (
        <section className="card p-5 border-blue-200 bg-white space-y-3 fade-in">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-zinc-950">Create a Custom 45-Second Drill</h2>
              <p className="text-xs text-zinc-500">
                Write any real conversation, standup update, negotiation, or exam answer to practice immediately.
              </p>
            </div>
          </div>
          <div>
            <label htmlFor="sc-dir-custom-prompt" className="sr-only">
              Custom scenario prompt
            </label>
            <textarea
              id="sc-dir-custom-prompt"
              name="dirCustomPrompt"
              rows={2}
              maxLength={280}
              placeholder="e.g., Convincing my team lead to move the database migration from Friday night to Tuesday morning"
              value={customPrompt}
              onChange={(e) => setCustomPrompt(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-zinc-200 text-xs text-zinc-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-12 items-end text-xs">
            <div className="sm:col-span-5">
              <label htmlFor="sc-dir-custom-title" className="block text-[11px] font-medium text-zinc-600 mb-1">
                Drill Title (optional)
              </label>
              <input
                id="sc-dir-custom-title"
                name="dirCustomTitle"
                type="text"
                maxLength={64}
                placeholder="e.g. Reschedule Migration Window"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-zinc-200 text-xs text-zinc-900"
              />
            </div>
            <div className="sm:col-span-4">
              <label htmlFor="sc-dir-custom-category" className="block text-[11px] font-medium text-zinc-600 mb-1">
                Category
              </label>
              <select
                id="sc-dir-custom-category"
                name="dirCustomCategory"
                value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-zinc-200 text-xs text-zinc-900"
              >
                {SCENARIO_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-3">
              <label htmlFor="sc-dir-custom-duration" className="block text-[11px] font-medium text-zinc-600 mb-1">
                Target Duration
              </label>
              <select
                id="sc-dir-custom-duration"
                name="dirCustomTargetSec"
                value={customTargetSec}
                onChange={(e) => setCustomTargetSec(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-zinc-200 text-xs text-zinc-900"
              >
                <option value={30}>30s Quick</option>
                <option value={45}>45s Standard</option>
                <option value={60}>60s Pitch</option>
              </select>
            </div>
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              disabled={!customPrompt.trim()}
              onClick={() => handleSubmitCustom(false)}
              className="btn btn-ghost btn-sm bg-white border border-zinc-200 disabled:opacity-40"
            >
              Add to Directory
            </button>
            <button
              type="button"
              disabled={!customPrompt.trim()}
              onClick={() => handleSubmitCustom(true)}
              className="btn btn-primary btn-sm disabled:opacity-40"
            >
              Create &amp; Practice in Studio -&gt;
            </button>
          </div>
        </section>
      )}

      {/* Toolbar: Search + Group Tabs + Category Filters */}
      <section ref={gridTopRef} className="card p-4 sm:p-5 space-y-3.5 scroll-mt-20">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter scenarios by group">
            {filterTabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={groupFilter === tab.key}
                onClick={() => setGroupFilter(tab.key)}
                className={`cat-pill inline-flex items-center gap-1.5 ${groupFilter === tab.key ? 'active' : ''}`}
              >
                <span>{tab.label}</span>
                <span
                  className={`text-[10px] font-semibold px-1.5 rounded-full tabular-nums ${
                    groupFilter === tab.key ? 'bg-white/20 text-white' : 'bg-zinc-100 text-zinc-700'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72 shrink-0">
            <label htmlFor="scenarios-search" className="sr-only">
              Search scenarios
            </label>
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              id="scenarios-search"
              name="scenariosSearch"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search salary, landlord, pitch, Hinglish…"
              aria-label="Search scenarios"
              className="w-full bg-white border border-zinc-200 rounded-lg pl-8 pr-3 py-2 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>
        </div>

        {/* Fine-grained Category Chips */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-zinc-100">
          <span className="text-[11px] font-medium text-zinc-500 mr-1">Track:</span>
          <button
            type="button"
            onClick={() => setCategoryFilter('All')}
            className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors ${
              categoryFilter === 'All'
                ? 'bg-zinc-900 text-white border-zinc-900'
                : 'bg-white text-zinc-600 border-zinc-200 hover:border-zinc-300'
            }`}
          >
            All Categories
          </button>
          {SCENARIO_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(categoryFilter === cat ? 'All' : cat)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                categoryFilter === cat
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-white text-zinc-600 border-zinc-200 hover:border-zinc-300'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </section>

      {/* Scenario Card Grid or Empty State */}
      {filteredScenarios.length === 0 ? (
        <section className="card p-8 text-center space-y-3">
          <h2 className="text-base font-semibold text-zinc-950">No matching scenarios found</h2>
          <p className="text-xs text-zinc-500 max-w-md mx-auto">
            Try clearing your search filter or upload a PDF, pitch deck, or handwritten note image below to synthesize 3 custom scenarios.
          </p>
          <div className="flex justify-center gap-2 pt-1">
            <button type="button" onClick={handleResetFilters} className="btn btn-primary btn-sm">
              Reset Search &amp; Filters
            </button>
          </div>
        </section>
      ) : (
        <section className="grid gap-4 md:grid-cols-2 lg:grid-cols-3" aria-label="Available speaking drills">
          {filteredScenarios.map((item) => {
            const isSelected = selectedScenarioId === item.id;
            return (
              <article
                key={item.id}
                className={`card p-4 sm:p-5 flex flex-col justify-between gap-4 transition-all ${
                  item.isTailored
                    ? 'border-blue-300 bg-gradient-to-b from-blue-50/40 to-white'
                    : isSelected
                      ? 'border-blue-500 ring-1 ring-blue-500/20'
                      : ''
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      <span
                        className="badge badge-neutral"
                        title={item.category}
                        style={{
                          display: 'inline-block',
                          maxWidth: '190px',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {item.category}
                      </span>
                      {item.isCustom ? (
                        <span className="badge bg-emerald-600 text-white whitespace-nowrap">Custom</span>
                      ) : item.isTailored ? (
                        <span className="badge bg-blue-600 text-white whitespace-nowrap">Document AI</span>
                      ) : item.group ? (
                        <span className="text-[11px] font-medium text-zinc-500 whitespace-nowrap">{item.group}</span>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {item.isCustom && onDeleteCustomScenario && (
                        <button
                          type="button"
                          aria-label={`Delete custom drill ${item.title}`}
                          onClick={() => onDeleteCustomScenario(item.id)}
                          className="text-xs font-bold text-zinc-400 hover:text-red-600 px-1"
                        >
                          ×
                        </button>
                      )}
                      <span className="text-xs font-mono font-medium text-zinc-500">
                        {item.targetSec || 45}s
                      </span>
                    </div>
                  </div>

                  <div>
                    <h2 className="text-base font-semibold text-zinc-950 leading-snug">
                      {item.title}
                    </h2>
                    <p className="mt-1.5 text-xs text-zinc-700 leading-relaxed bg-slate-50 border border-zinc-200/70 rounded-lg p-2.5">
                      &ldquo;{item.prompt}&rdquo;
                    </p>
                  </div>

                  <p className="text-xs text-zinc-500 leading-relaxed">
                    <strong className="text-zinc-700 font-medium">Focus:</strong> {item.roleFocus}
                  </p>

                  {Array.isArray(item.tags) && item.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {item.tags.slice(0, 4).map((tag) => (
                        <span
                          key={tag}
                          className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-zinc-100 text-zinc-600"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-zinc-100 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onLaunchScenario(item, { runSample: false })}
                    className="btn btn-primary btn-sm flex-1 justify-center"
                  >
                    Practice Drill -&gt;
                  </button>
                  <button
                    type="button"
                    onClick={() => onLaunchScenario(item, { runSample: true })}
                    className="btn btn-ghost btn-sm bg-white border border-zinc-200 justify-center shrink-0"
                    title="Inspect diagnostic mirror with pre-recorded sample telemetry"
                  >
                    Try Sample
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* Custom Drill Generator via Sarvam Document AI */}
      <section ref={docSectionRef} id="custom-doc" className="scroll-mt-20">
        <DocumentContextDropzone
          variant="directory"
          hasSarvamKey={hasSarvamKey}
          onOpenSettings={onOpenSettings}
          dictionaryContext={dictionaryContext}
          resumeText={resumeText}
          onChangeResumeText={onChangeResumeText}
          jobUrl={jobUrl}
          onChangeJobUrl={onChangeJobUrl}
          jobText={jobText}
          onChangeJobText={onChangeJobText}
          onFetchJobUrl={onFetchJobUrl}
          jobFetching={jobFetching}
          jobFetchError={jobFetchError}
          jobFetchSuccess={jobFetchSuccess}
          onExtractContext={onExtractContext}
          onLoadDemoProfile={onLoadDemoProfile}
          contextLoading={contextLoading}
          contextSummary={contextSummary}
          docMeta={docMeta}
          docError={docError}
          tailoredCount={tailoredCount}
          onClearProfile={onClearProfile}
          onViewTailored={handleViewTailored}
        />
      </section>
    </div>
  );
}
