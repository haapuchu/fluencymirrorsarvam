import React, { useEffect, useRef, useState } from 'react';
import { base64ToBlobUrl } from '../audio/wavUtils.js';
import { LANGUAGES, SCENARIO_CATEGORIES } from '../data/scenarios.js';
import { getSarvamHeaders, loadSettings } from '../lib/storage.js';
import { DocumentContextDropzone } from './DocumentContextDropzone.jsx';
import { SarvamAttribution, SarvamLogomark } from './SarvamBrand.jsx';

const PROMPT_TRANSLATE_TARGETS = LANGUAGES.filter(
  (l) => !['codemix', 'en-IN', 'auto'].includes(l.code)
);

export function ScenarioSetup({
  scenarios,
  selectedScenario,
  onSelectScenario,
  onCreateCustomScenario,
  onDeleteCustomScenario,
  activeFilter,
  onChangeFilter,
  whisperMode,
  onToggleWhisperMode,
  cutMeOff,
  onToggleCutMeOff,
  languageCode,
  onChangeLanguageCode,
  localizedPrompt = null,
  onLocalizePrompt,
  onClearLocalizedPrompt,
  hasSarvamKey = false,
  onOpenSettings,
  onOpenScenarios,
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
  docMeta = null,
  docError = '',
  onClearProfile,
  analyzing,
  onStartSpeaking,
  onRunSampleDemo,
  onStartVoiceAgent,
}) {
  const [composerOpen, setComposerOpen] = useState(false);
  const [customPrompt, setCustomPrompt] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  const [customCategory, setCustomCategory] = useState('Tough Everyday Conversation');
  const [customTargetSec, setCustomTargetSec] = useState(45);
  const [promptRoman, setPromptRoman] = useState(false);
  const [promptAudioLoading, setPromptAudioLoading] = useState(false);
  const promptAudioRef = useRef(null);

  const tailoredScenarios = scenarios.filter((s) => s.isTailored);
  const tailoredCount = tailoredScenarios.length;

  useEffect(() => {
    if (activeFilter === 'Tailored' && tailoredCount === 0) {
      onChangeFilter('All');
    }
  }, [activeFilter, onChangeFilter, tailoredCount]);

  const activePromptTargetLang = PROMPT_TRANSLATE_TARGETS.some((l) => l.code === languageCode)
    ? languageCode
    : localizedPrompt?.targetLang || 'hi-IN';
  const [promptTargetLang, setPromptTargetLang] = useState(activePromptTargetLang);

  useEffect(() => {
    if (PROMPT_TRANSLATE_TARGETS.some((l) => l.code === languageCode)) {
      setPromptTargetLang(languageCode);
    }
  }, [languageCode]);

  const handleSaveCustom = (startImmediately = false) => {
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
    setComposerOpen(false);
  };

  const handleHearPrompt = async () => {
    const textToSpeak =
      localizedPrompt?.translatedPrompt && localizedPrompt?.scenarioId === selectedScenario?.id
        ? localizedPrompt.translatedPrompt
        : selectedScenario?.prompt;
    if (!textToSpeak || promptAudioLoading) return;
    setPromptAudioLoading(true);
    try {
      const settings = loadSettings();
      const ttsLang =
        localizedPrompt?.translatedPrompt && localizedPrompt?.scenarioId === selectedScenario?.id
          ? localizedPrompt.targetLang
          : languageCode === 'codemix' || languageCode === 'auto'
            ? 'en-IN'
            : languageCode;
      const res = await fetch('/api/sarvam/tts', {
        method: 'POST',
        headers: getSarvamHeaders(settings),
        body: JSON.stringify({
          text: textToSpeak,
          languageCode: ttsLang,
          model: settings.ttsModel || 'bulbul:v4-pro',
          speaker: settings.speaker || 'simran_en_customer',
          dictId: settings.pronunciationDictId || '',
          pace: 1.0,
        }),
      });
      const data = await res.json();
      if (data.audioBase64 && promptAudioRef.current) {
        const url = base64ToBlobUrl(data.audioBase64, data.mimeType || 'audio/wav');
        promptAudioRef.current.src = url;
        promptAudioRef.current.onended = () => URL.revokeObjectURL(url);
        await promptAudioRef.current.play().catch(() => {});
      } else if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(new SpeechSynthesisUtterance(textToSpeak));
      }
    } catch {
      // ignore local audio playback failure
    } finally {
      setPromptAudioLoading(false);
    }
  };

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
              <div className="flex items-center gap-2 shrink-0">
                {onCreateCustomScenario && (
                  <button
                    type="button"
                    onClick={() => setComposerOpen((v) => !v)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors ${
                      composerOpen
                        ? 'bg-zinc-900 text-white border-zinc-900'
                        : 'bg-white text-zinc-800 border-zinc-200 hover:border-zinc-900'
                    }`}
                  >
                    {composerOpen ? 'Close Composer' : '+ Custom Topic'}
                  </button>
                )}
                {onOpenScenarios && (
                  <button
                    type="button"
                    onClick={onOpenScenarios}
                    className="text-xs font-medium text-blue-600 hover:text-blue-800 shrink-0 underline underline-offset-2"
                  >
                    Full Directory -&gt;
                  </button>
                )}
              </div>
            </div>

            {composerOpen && (
              <div className="p-3.5 rounded-xl bg-white border border-blue-200/90 shadow-sm space-y-2.5 fade-in">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-zinc-950">Practice Your Own Topic</span>
                  <span className="text-[11px] text-zinc-500">Saved locally in your scenario deck</span>
                </div>
                <div>
                  <label htmlFor="fm-custom-prompt" className="sr-only">
                    Custom speaking prompt or scenario
                  </label>
                  <textarea
                    id="fm-custom-prompt"
                    name="customPrompt"
                    rows={2}
                    maxLength={280}
                    placeholder="Type the question or conversation (e.g., Asking my manager for remote work Friday, or 45s standup on auth migration)"
                    value={customPrompt}
                    onChange={(e) => setCustomPrompt(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-zinc-200 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>
                <div className="grid gap-2 sm:grid-cols-12 items-end text-xs">
                  <div className="sm:col-span-5">
                    <label htmlFor="fm-custom-title" className="block text-[10.5px] font-medium text-zinc-600 mb-1">
                      Short Label (optional)
                    </label>
                    <input
                      id="fm-custom-title"
                      name="customTitle"
                      type="text"
                      maxLength={64}
                      placeholder="e.g. Friday WFH Request"
                      value={customTitle}
                      onChange={(e) => setCustomTitle(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-zinc-200 text-xs text-zinc-900"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label htmlFor="fm-custom-category" className="block text-[10.5px] font-medium text-zinc-600 mb-1">
                      Category
                    </label>
                    <select
                      id="fm-custom-category"
                      name="customCategory"
                      value={customCategory}
                      onChange={(e) => setCustomCategory(e.target.value)}
                      className="w-full px-2 py-1.5 rounded-lg bg-white border border-zinc-200 text-xs text-zinc-900"
                    >
                      {SCENARIO_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-3">
                    <label htmlFor="fm-custom-duration" className="block text-[10.5px] font-medium text-zinc-600 mb-1">
                      Target Timer
                    </label>
                    <select
                      id="fm-custom-duration"
                      name="customTargetSec"
                      value={customTargetSec}
                      onChange={(e) => setCustomTargetSec(Number(e.target.value))}
                      className="w-full px-2 py-1.5 rounded-lg bg-white border border-zinc-200 text-xs text-zinc-900"
                    >
                      <option value={30}>30s Quick</option>
                      <option value={45}>45s Standard</option>
                      <option value={60}>60s Pitch</option>
                    </select>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2 pt-0.5">
                  <button
                    type="button"
                    disabled={!customPrompt.trim()}
                    onClick={() => handleSaveCustom(false)}
                    className="btn btn-ghost btn-sm bg-white border border-zinc-200 disabled:opacity-40"
                  >
                    Save &amp; Select
                  </button>
                  <button
                    type="button"
                    disabled={!customPrompt.trim()}
                    onClick={() => handleSaveCustom(true)}
                    className="btn btn-primary btn-sm disabled:opacity-40"
                  >
                    Add &amp; Start Speaking -&gt;
                  </button>
                </div>
              </div>
            )}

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
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      <span className="badge badge-neutral max-w-full truncate">
                        {String(item.category || '').split('|')[0].trim()}
                      </span>
                      {item.group && !item.isTailored && (
                        <span className="text-[10px] font-medium text-zinc-500">{item.group}</span>
                      )}
                      {item.isCustom && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide bg-emerald-50 text-emerald-800 border border-emerald-200">
                          Custom
                        </span>
                      )}
                      {item.isTailored && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide bg-blue-50 text-blue-700 border border-blue-200">
                          Document AI
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {item.isCustom && onDeleteCustomScenario && (
                        <button
                          type="button"
                          aria-label={`Remove custom drill ${item.title}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteCustomScenario(item.id);
                          }}
                          className="text-[11px] font-bold text-zinc-400 hover:text-red-600 px-1"
                        >
                          ×
                        </button>
                      )}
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
                <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-zinc-900 text-white shadow-sm">
                  <SarvamLogomark tone="light" size={14} />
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
                <SarvamAttribution
                  tone="dark"
                  prefix="·"
                  size={10}
                  className="hidden sm:inline-flex"
                  prefixClassName="text-zinc-400"
                />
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
                <button
                  type="button"
                  role="switch"
                  aria-checked={whisperMode}
                  onClick={() => onToggleWhisperMode(!whisperMode)}
                  className="flex items-center gap-2.5 cursor-pointer select-none text-left bg-transparent border-0 p-0"
                >
                  <span className={`toggle-track ${whisperMode ? 'on' : ''}`} aria-hidden="true">
                    <span className="toggle-thumb" />
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="text-xs font-medium text-zinc-900">Whisper Mode</span>
                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
                      3.2x
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  role="switch"
                  aria-checked={cutMeOff}
                  onClick={() => onToggleCutMeOff(!cutMeOff)}
                  className="flex items-center gap-2.5 cursor-pointer select-none text-left bg-transparent border-0 p-0"
                >
                  <span className={`toggle-track ${cutMeOff ? 'on' : ''}`} aria-hidden="true">
                    <span className="toggle-thumb" />
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="text-xs font-medium text-zinc-900">&ldquo;Cut Me Off&rdquo; Live</span>
                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                      Bulbul v4
                    </span>
                  </span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <label htmlFor="code-switch-select" className="text-xs font-medium text-zinc-600">
                  Language:
                </label>
                <select
                  id="code-switch-select"
                  name="languageCode"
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

            {/* Localized Prompt Pre-Capture Bar (Mayura) */}
            {selectedScenario && onLocalizePrompt && (
              <div className="p-3 rounded-xl bg-white border border-zinc-200/90 space-y-2 text-xs">
                <audio ref={promptAudioRef} className="hidden" />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                    <SarvamLogomark tone="dark" size={12} />
                    <span className="font-semibold text-zinc-900">
                      Pre-Capture Prompt · Mayura
                    </span>
                    <span className="text-zinc-500 hidden sm:inline">
                      Translate prompt before recording
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <label htmlFor="fm-localize-lang" className="sr-only">
                      Prompt translation target language
                    </label>
                    <select
                      id="fm-localize-lang"
                      name="promptTargetLang"
                      value={promptTargetLang}
                      onChange={(e) => setPromptTargetLang(e.target.value)}
                      className="bg-slate-50 border border-zinc-200 rounded-md px-2 py-1 text-[11px] font-medium text-zinc-900"
                    >
                      {PROMPT_TRANSLATE_TARGETS.map((l) => (
                        <option key={l.code} value={l.code}>
                          {l.label.replace(/\s*\+\s*English/i, '')}
                        </option>
                      ))}
                    </select>
                    <label className="inline-flex items-center gap-1 px-1.5 py-1 rounded bg-slate-50 border border-zinc-200 text-[11px] text-zinc-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={promptRoman}
                        onChange={(e) => setPromptRoman(e.target.checked)}
                        className="accent-blue-600"
                      />
                      <span>Roman</span>
                    </label>
                    <button
                      type="button"
                      disabled={Boolean(localizedPrompt?.loading)}
                      onClick={() => onLocalizePrompt(promptTargetLang, promptRoman)}
                      className="btn btn-ghost btn-sm bg-white border border-zinc-200 hover:border-zinc-900 !py-1 !px-2.5 text-[11px]"
                    >
                      {localizedPrompt?.loading ? 'Translating…' : 'Localize Prompt'}
                    </button>
                    <button
                      type="button"
                      disabled={promptAudioLoading}
                      onClick={handleHearPrompt}
                      className="btn btn-ghost btn-sm bg-white border border-zinc-200 !py-1 !px-2 text-[11px]"
                      title="Hear this prompt spoken aloud"
                    >
                      {promptAudioLoading ? 'Playing…' : 'Hear'}
                    </button>
                  </div>
                </div>

                {localizedPrompt?.scenarioId === selectedScenario?.id && localizedPrompt?.translatedPrompt && (
                  <div className="p-2.5 rounded-lg bg-blue-50/50 border border-blue-200/80 space-y-1 fade-in">
                    <div className="flex items-center justify-between gap-2 text-[10.5px]">
                      <span className="font-mono font-semibold text-blue-800">
                        {localizedPrompt.model || 'mayura:v1'} · {localizedPrompt.targetLang}
                        {localizedPrompt.roman ? ' (Roman)' : ''}
                      </span>
                      {onClearLocalizedPrompt && (
                        <button
                          type="button"
                          onClick={onClearLocalizedPrompt}
                          className="text-zinc-500 hover:text-zinc-900 font-medium"
                        >
                          Use English
                        </button>
                      )}
                    </div>
                    <p className="text-xs font-medium text-zinc-900 leading-relaxed">
                      {localizedPrompt.translatedPrompt}
                    </p>
                    {localizedPrompt.notice && (
                      <p className="text-[10.5px] text-zinc-500">{localizedPrompt.notice}</p>
                    )}
                  </div>
                )}
                {localizedPrompt?.error && (
                  <p className="text-[11px] text-rose-700">{localizedPrompt.error}</p>
                )}
              </div>
            )}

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

            {onStartVoiceAgent && (
              <button
                type="button"
                onClick={onStartVoiceAgent}
                disabled={!selectedScenario || analyzing}
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 text-white hover:bg-zinc-900 transition-colors flex flex-wrap items-center justify-between gap-2 text-xs font-medium"
              >
                <span className="flex items-center gap-2">
                  <SarvamLogomark tone="light" size={12} />
                  <span>Or spar 3 live rounds directly with Sarvam Voice Agent</span>
                </span>
                <span className="text-emerald-300 font-semibold shrink-0">Start Voice Agent -&gt;</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Right Column (~40%): Document AI & Target Role Context */}
      <aside id="fm-role-profile" className="lg:col-span-5 scroll-mt-6">
        <DocumentContextDropzone
          variant="compact"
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
        />
      </aside>
    </div>
  );
}
