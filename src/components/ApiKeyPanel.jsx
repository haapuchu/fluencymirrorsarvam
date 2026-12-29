import React, { useEffect, useRef, useState } from 'react';
import { base64ToBlobUrl } from '../audio/wavUtils.js';
import { LANGUAGES, V4_SPEAKERS } from '../data/scenarios.js';
import { getSarvamHeaders } from '../lib/storage.js';
import { SarvamAttribution, SarvamLogomark } from './SarvamBrand.jsx';

function formatTtsModelLabel(modelId = '') {
  if (modelId === 'bulbul:v4-pro') return "Sarvam's latest TTS model";
  return modelId || 'bulbul:v4-flash';
}

export function ApiKeyPanel({
  isOpen,
  highlighted = false,
  onClose,
  settings,
  onChange,
  envKeys,
  dictionaryContext = [],
  focusTarget = 'sarvam-key',
  onNavigate,
}) {
  const [showKey, setShowKey] = useState(false);
  const [dictOpen, setDictOpen] = useState(false);
  const [newTerm, setNewTerm] = useState('');
  const [newSpoken, setNewSpoken] = useState('');
  const [previewPhrase, setPreviewPhrase] = useState('');
  const [dictSyncState, setDictSyncState] = useState({ loading: false, notice: '', error: '' });
  const [dictTestState, setDictTestState] = useState({ loading: false, mode: '', status: '', error: '' });
  const testAudioRef = useRef(null);
  const testAudioUrlRef = useRef('');
  const previewRunIdRef = useRef(0);

  const stopPreviewPlayback = () => {
    previewRunIdRef.current += 1;
    if (testAudioRef.current) {
      try {
        testAudioRef.current.pause();
        testAudioRef.current.removeAttribute('src');
        testAudioRef.current.load();
      } catch {
        // ignore audio reset error
      }
    }
    if (testAudioUrlRef.current) {
      URL.revokeObjectURL(testAudioUrlRef.current);
      testAudioUrlRef.current = '';
    }
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    setDictTestState({ loading: false, mode: '', status: '', error: '' });
  };

  useEffect(() => {
    if (!isOpen) {
      stopPreviewPlayback();
    }
    return () => {
      previewRunIdRef.current += 1;
      if (testAudioUrlRef.current) {
        URL.revokeObjectURL(testAudioUrlRef.current);
        testAudioUrlRef.current = '';
      }
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const browserKey = settings?.sarvamApiKey || '';
  const hasBrowserKey = Boolean(browserKey.trim());
  const hasEnvKey = Boolean(envKeys?.sarvam);
  const hasActiveKey = hasBrowserKey || hasEnvKey;

  const rules = settings?.pronunciationRules || {};
  const ruleEntries = Object.entries(rules);
  const activeDictId = settings?.pronunciationDictId || '';
  const isLiveDictId = /^p_[a-f0-9]+$/i.test(activeDictId);
  const docTermsPreview = Array.isArray(dictionaryContext)
    ? dictionaryContext.filter(Boolean).slice(0, 6)
    : [];
  const defaultPreviewTerms =
    ruleEntries.slice(0, 3).map(([k]) => k).join(', ') ||
    docTermsPreview.slice(0, 3).join(', ') ||
    'Sarvam, Saaras, 24 LPA';
  const defaultPreviewPhrase = `Quick pronunciation check using ${defaultPreviewTerms}.`;

  const handleAddRule = () => {
    const term = newTerm.trim().slice(0, 48);
    const spoken = newSpoken.trim().slice(0, 80);
    if (!term || !spoken) return;
    onChange({
      ...settings,
      pronunciationRules: { ...rules, [term]: spoken },
      pronunciationDictId: '',
    });
    setNewTerm('');
    setNewSpoken('');
    setDictSyncState({ loading: false, notice: 'Rule added. Click Sync to Sarvam to apply in voices.', error: '' });
  };

  const handleRemoveRule = (term) => {
    const next = { ...rules };
    delete next[term];
    onChange({
      ...settings,
      pronunciationRules: next,
      pronunciationDictId: '',
    });
    setDictSyncState({ loading: false, notice: '', error: '' });
  };

  const handleSyncDict = async () => {
    if (ruleEntries.length === 0) {
      setDictSyncState({ loading: false, notice: '', error: 'Add at least one term before syncing.' });
      return;
    }
    setDictSyncState({ loading: true, notice: '', error: '' });
    try {
      const res = await fetch('/api/sarvam/pronunciation-dict', {
        method: 'POST',
        headers: getSarvamHeaders(settings),
        body: JSON.stringify({
          entries: rules,
          languageCode: settings?.languageCode || 'en-IN',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Pronunciation dictionary sync failed.');
      const nextId = data.dictionaryId || data.dictionary_id || '';
      onChange({
        ...settings,
        pronunciationRules: data.entries || rules,
        pronunciationDictId: nextId,
      });
      setDictSyncState({
        loading: false,
        notice: data.notice || `Synced (${nextId}).`,
        error: '',
      });
    } catch (err) {
      setDictSyncState({
        loading: false,
        notice: '',
        error: err?.message || 'Unable to sync dictionary.',
      });
    }
  };

  const playTtsPreviewOnce = async ({ text, dictId = '', runId }) => {
    const res = await fetch('/api/sarvam/tts', {
      method: 'POST',
      headers: getSarvamHeaders(settings),
      body: JSON.stringify({
        text,
        languageCode: settings?.languageCode || 'en-IN',
        model: settings?.ttsModel || 'bulbul:v4-pro',
        speaker: settings?.speaker || 'simran_en_customer',
        dictId,
        pace: 1.0,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'TTS preview failed.');
    if (previewRunIdRef.current !== runId) return { cancelled: true, model: '' };

    if (data.audioBase64 && testAudioRef.current) {
      if (testAudioUrlRef.current) {
        URL.revokeObjectURL(testAudioUrlRef.current);
        testAudioUrlRef.current = '';
      }
      const url = base64ToBlobUrl(data.audioBase64, data.mimeType || 'audio/wav');
      testAudioUrlRef.current = url;
      const el = testAudioRef.current;
      el.src = url;
      await new Promise((resolve) => {
        const done = () => {
          el.onended = null;
          el.onerror = null;
          if (testAudioUrlRef.current === url) {
            URL.revokeObjectURL(url);
            testAudioUrlRef.current = '';
          }
          resolve();
        };
        el.onended = done;
        el.onerror = done;
        el.play().catch(done);
      });
      return {
        cancelled: previewRunIdRef.current !== runId,
        model: formatTtsModelLabel(data.model || settings?.ttsModel),
        localFallback: false,
      };
    }

    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
      await new Promise((resolve) => {
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = settings?.languageCode === 'hi-IN' ? 'hi-IN' : 'en-IN';
        utter.onend = resolve;
        utter.onerror = resolve;
        window.speechSynthesis.speak(utter);
      });
    }
    return {
      cancelled: previewRunIdRef.current !== runId,
      model: 'Browser Speech (local preview)',
      localFallback: true,
    };
  };

  const applyLocalPhonetics = (inputText) => {
    let out = String(inputText || '');
    for (const [term, spoken] of ruleEntries) {
      if (!term || !spoken) continue;
      const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      out = out.replace(new RegExp(`\\b${escaped}\\b`, 'gi'), spoken);
    }
    return out;
  };

  const handlePreviewVoice = async (mode = 'dict', customText = '') => {
    const phrase = (customText || previewPhrase || defaultPreviewPhrase).trim().slice(0, 220);
    if (!phrase) return;

    stopPreviewPlayback();
    const runId = previewRunIdRef.current;
    setDictTestState({
      loading: true,
      mode,
      status:
        mode === 'ab'
          ? 'Playing baseline (no dictionary)...'
          : mode === 'baseline'
            ? 'Playing baseline (no dictionary)...'
            : `Playing ${mode === 'term' ? `"${phrase}"` : 'phrase'} with pronunciation rules...`,
      error: '',
    });

    try {
      if (mode === 'ab') {
        const baseRes = await playTtsPreviewOnce({ text: phrase, dictId: '', runId });
        if (baseRes.cancelled) return;
        await new Promise((r) => setTimeout(r, 350));
        if (previewRunIdRef.current !== runId) return;

        const useClientHint = !isLiveDictId && ruleEntries.length > 0;
        const dictText = useClientHint ? applyLocalPhonetics(phrase) : phrase;
        setDictTestState({
          loading: true,
          mode: 'ab',
          status: isLiveDictId
            ? `Now playing with dict_id (${activeDictId})...`
            : 'Now playing with local phonetic preview (sync for live dict_id)...',
          error: '',
        });
        const dictRes = await playTtsPreviewOnce({
          text: dictText,
          dictId: isLiveDictId ? activeDictId : '',
          runId,
        });
        if (dictRes.cancelled) return;
        setDictTestState({
          loading: false,
          mode: '',
          status: `A/B complete via ${dictRes.model}${isLiveDictId ? ` (${activeDictId})` : ' · Sync to apply live dict_id'}.`,
          error: '',
        });
        return;
      }

      const useDict = mode === 'dict' || mode === 'term';
      const useClientHint = useDict && !isLiveDictId && ruleEntries.length > 0;
      const effectiveText = useClientHint ? applyLocalPhonetics(phrase) : phrase;
      const res = await playTtsPreviewOnce({
        text: effectiveText,
        dictId: useDict && isLiveDictId ? activeDictId : '',
        runId,
      });
      if (res.cancelled) return;
      setDictTestState({
        loading: false,
        mode: '',
        status: useDict
          ? `Played via ${res.model}${isLiveDictId ? ` with dict_id ${activeDictId}` : ' (local phonetic preview)'}.`
          : `Played baseline (no dictionary) via ${res.model}.`,
        error: '',
      });
    } catch (err) {
      if (previewRunIdRef.current !== runId) return;
      setDictTestState({
        loading: false,
        mode: '',
        status: '',
        error: err?.message || 'Unable to preview pronunciation.',
      });
    }
  };

  return (
    <div
      id="fm-capture-settings"
      tabIndex={-1}
      className={`card p-5 mb-6 fade-in scroll-mt-28 sm:scroll-mt-24 outline-none transition-shadow duration-300 ${
        highlighted ? 'border-blue-400 ring-2 ring-blue-600/25' : 'border-slate-300'
      }`}
    >
      <div className="pb-3 mb-4 border-b border-slate-100">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-slate-50 border border-slate-200/90 flex items-center justify-center shrink-0">
              <SarvamLogomark tone="dark" size={20} />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-slate-900 leading-snug">Sarvam Engine &amp; Capture Settings</h2>
              <div className="flex flex-wrap items-center gap-2 mt-1">
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wide bg-blue-50 text-blue-700 border border-blue-200/80">
                  Single Key · Full Stack
                </span>
                <SarvamAttribution tone="dark" prefix="" size={11} />
              </div>
            </div>
          </div>
          <button type="button" onClick={onClose} className="btn btn-ghost btn-sm shrink-0">
            Done
          </button>
        </div>
        <p className="text-xs text-slate-500 mt-2.5 leading-relaxed">
          One unified Sarvam AI (Indus) API key powers Saaras v4 STT, Instant Voice Cloning, Bulbul v4, Mayura Translate, Dictate, Sarvam 105B, Token Factory open-weight critiques, Sarvam Prism, and Document AI.
        </p>
      </div>

      {!hasActiveKey ? (
        <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-amber-50/75 border border-amber-200/90 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
          <div className="text-amber-950 leading-relaxed">
            <span className="font-semibold">Connect your Sarvam Indus key.</span>{' '}
            Paste your key below to configure live models, voices, and Document AI limits.
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <a
              href="https://indus.sarvam.ai/key-management"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:text-blue-900 underline underline-offset-2"
            >
              Open Indus Key Portal
            </a>
            <a
              href="/privacy"
              onClick={(e) => {
                if (!onNavigate) return;
                e.preventDefault();
                onClose?.();
                onNavigate('/privacy');
              }}
              className="text-[11px] font-medium text-amber-900 hover:text-amber-950 underline underline-offset-2"
            >
              Privacy Policy →
            </a>
          </div>
        </div>
      ) : (
        <div className="mb-4 px-3.5 py-2 rounded-xl bg-emerald-50/60 border border-emerald-200/80 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-900">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
            <span>
              {hasBrowserKey ? (
                <>
                  <strong>Sarvam BYOK key active</strong> · Stored only in browser{' '}
                  <code className="text-[11px]">localStorage</code>.
                </>
              ) : (
                <>
                  <strong>Sarvam key configured via server <code className="text-[11px]">.env</code></strong> ·
                  Paste your own key below to override.
                </>
              )}
            </span>
          </div>
          <a
            href="/privacy"
            onClick={(e) => {
              if (!onNavigate) return;
              e.preventDefault();
              onClose?.();
              onNavigate('/privacy');
            }}
            className="text-[11px] font-medium text-emerald-800 hover:text-emerald-950 underline underline-offset-2 shrink-0"
          >
            Privacy Policy →
          </a>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 text-sm">
        <div>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label htmlFor="fm-sarvam-key-input" className="block font-medium text-slate-700">
              SARVAM_API_KEY (Indus Key)
            </label>
            <span
              className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                hasActiveKey
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/80'
                  : 'bg-amber-50 text-amber-800 border border-amber-200/80'
              }`}
            >
              {hasBrowserKey ? 'BYOK Active' : hasEnvKey ? '.env Active' : 'Not Set'}
            </span>
          </div>
          <div className="relative">
            <input
              id="fm-sarvam-key-input"
              name="sarvamApiKey"
              type={showKey ? 'text' : 'password'}
              value={browserKey}
              onChange={(e) => onChange({ ...settings, sarvamApiKey: e.target.value })}
              placeholder={
                hasEnvKey
                  ? 'Paste key to override server .env'
                  : 'sk_... (paste Sarvam Indus key)'
              }
              className={`w-full bg-white border rounded-lg pl-3 pr-16 py-2.5 sm:py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 ${
                focusTarget === 'sarvam-key' && !hasActiveKey
                  ? 'border-blue-400 ring-2 ring-blue-600/15'
                  : 'border-slate-200'
              }`}
            />
            <button
              type="button"
              onClick={() => setShowKey((v) => !v)}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[34px] text-[11px] font-medium text-slate-600 hover:text-slate-900 px-2.5 py-1 rounded"
            >
              {showKey ? 'Hide' : 'Show'}
            </button>
          </div>
        </div>

        <div>
          <label htmlFor="fm-lang-select" className="block font-medium text-slate-700 mb-1.5">
            Speech &amp; Code-Mix Mode (Saaras v4)
          </label>
          <select
            id="fm-lang-select"
            value={settings.languageCode}
            onChange={(e) => onChange({ ...settings, languageCode: e.target.value })}
            className="w-full bg-white border border-slate-200 rounded-lg pl-3 pr-9 py-2.5 sm:py-2 text-sm text-slate-900 truncate focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
          >
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="fm-tts-model-select" className="block font-medium text-slate-700 mb-1.5">
            Bulbul Voice Engine
          </label>
          <select
            id="fm-tts-model-select"
            value={settings.ttsModel}
            onChange={(e) => onChange({ ...settings, ttsModel: e.target.value })}
            className="w-full bg-white border border-slate-200 rounded-lg pl-3 pr-9 py-2.5 sm:py-2 text-sm text-slate-900 truncate focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
          >
            <option value="bulbul:v4-pro">Sarvam&apos;s Latest TTS Model (Beta)</option>
            <option value="bulbul:v4-flash">Bulbul v4 Flash (Low Latency)</option>
          </select>
        </div>

        <div>
          <label htmlFor="fm-speaker-select" className="block font-medium text-slate-700 mb-1.5">
            Counterpart Speaker (v4 Persona)
          </label>
          <select
            id="fm-speaker-select"
            value={settings.speaker}
            onChange={(e) => onChange({ ...settings, speaker: e.target.value })}
            className="w-full bg-white border border-slate-200 rounded-lg pl-3 pr-9 py-2.5 sm:py-2 text-sm text-slate-900 truncate focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
          >
            {V4_SPEAKERS.map((sp) => (
              <option key={sp.id} value={sp.id}>
                {sp.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-4 pt-3.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-4">
          <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700 font-medium">
            <input
              type="checkbox"
              checked={Boolean(settings.cutMeOff)}
              onChange={(e) => onChange({ ...settings, cutMeOff: e.target.checked })}
              className="accent-blue-600"
            />
            <span>Spoken &ldquo;Cut Me Off&rdquo; Interruption (15s preamble / 2.4s freeze)</span>
          </label>

          <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700 font-medium">
            <input
              type="checkbox"
              checked={Boolean(settings.whisperMode)}
              onChange={(e) => onChange({ ...settings, whisperMode: e.target.checked })}
              className="accent-blue-600"
            />
            <span>Hostel Whisper Mode (3.2x gain)</span>
          </label>

          <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700 font-medium">
            <input
              type="checkbox"
              checked={settings.streamingStt !== false}
              onChange={(e) => onChange({ ...settings, streamingStt: e.target.checked })}
              className="accent-emerald-600"
            />
            <span>Voice Agent WebSocket STT (saaras:v4-streaming)</span>
          </label>
        </div>

        {hasBrowserKey && (
          <button
            type="button"
            onClick={() => onChange({ ...settings, sarvamApiKey: '' })}
            className="text-slate-500 hover:text-red-600 font-medium"
          >
            Clear stored key
          </button>
        )}
      </div>

      <audio ref={testAudioRef} className="hidden" />

      {/* Collapsible Pronunciation Dictionary · Custom Jargon & Names */}
      <div className="mt-4 pt-3.5 border-t border-slate-100 space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <SarvamLogomark tone="dark" size={12} />
            <span className="font-semibold text-slate-900">
              Pronunciation Dictionary ({ruleEntries.length} custom {ruleEntries.length === 1 ? 'rule' : 'rules'})
            </span>
            {activeDictId && (
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-mono border ${
                  isLiveDictId
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-slate-100 text-slate-700 border-slate-200'
                }`}
              >
                {isLiveDictId ? `dict_id: ${activeDictId}` : 'Local Rules'}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setDictOpen((v) => !v)}
            className="text-blue-700 hover:text-blue-900 font-semibold"
          >
            {dictOpen ? 'Hide Jargon Rules' : 'Customize Jargon & Sync →'}
          </button>
        </div>

        {dictOpen && (
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3 fade-in">
            <p className="text-xs text-slate-600">
              Teach Bulbul voices exact pronunciations for Indian names, company acronyms, or technical jargon (applied to spoken follow-up probes and live interruptions).
            </p>

            {ruleEntries.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {ruleEntries.map(([term, spoken]) => (
                  <span
                    key={term}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[11px] text-slate-800"
                  >
                    <button
                      type="button"
                      title={`Preview "${term}" aloud`}
                      onClick={() => handlePreviewVoice('term', `${term}`)}
                      className="inline-flex items-center gap-1 font-semibold text-slate-950 hover:text-blue-700"
                    >
                      <span>{term}</span>
                    </button>
                    <span className="text-slate-500">→</span>
                    <span className="font-mono text-blue-700">{spoken}</span>
                    <button
                      type="button"
                      aria-label={`Remove pronunciation rule for ${term}`}
                      onClick={() => handleRemoveRule(term)}
                      className="text-slate-500 hover:text-red-600 ml-0.5 font-bold"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}

            {docTermsPreview.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <span className="text-[11px] font-medium text-slate-500">Loaded PDF/Resume terms:</span>
                {docTermsPreview.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => handlePreviewVoice('term', `In production, we rely on ${term}.`)}
                    className="px-2 py-0.5 rounded-full bg-blue-50/70 border border-blue-200/80 text-[11px] font-medium text-blue-800 hover:bg-blue-100"
                  >
                    Hear {term}
                  </button>
                ))}
              </div>
            )}

            <div className="grid gap-2 sm:grid-cols-12 items-end">
              <div className="sm:col-span-4">
                <label htmlFor="fm-dict-term" className="block text-[11px] font-medium text-slate-600 mb-1">
                  Word / Acronym
                </label>
                <input
                  id="fm-dict-term"
                  name="dictTerm"
                  type="text"
                  maxLength={48}
                  placeholder="e.g. Keka"
                  value={newTerm}
                  onChange={(e) => setNewTerm(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs text-slate-900"
                />
              </div>
              <div className="sm:col-span-5">
                <label htmlFor="fm-dict-phonetic" className="block text-[11px] font-medium text-slate-600 mb-1">
                  Spoken As
                </label>
                <input
                  id="fm-dict-phonetic"
                  name="dictPhonetic"
                  type="text"
                  maxLength={80}
                  placeholder="e.g. Kay-kuh"
                  value={newSpoken}
                  onChange={(e) => setNewSpoken(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs text-slate-900"
                />
              </div>
              <div className="sm:col-span-3">
                <button
                  type="button"
                  disabled={!newTerm.trim() || !newSpoken.trim()}
                  onClick={handleAddRule}
                  className="btn btn-ghost btn-sm w-full bg-white border border-slate-200 disabled:opacity-40"
                >
                  + Add Rule
                </button>
              </div>
            </div>

            <div className="pt-1 space-y-2 border-t border-slate-200/70">
              <div>
                <label htmlFor="fm-dict-preview-phrase" className="block text-[11px] font-medium text-slate-600 mb-1">
                  1-Click Audio Preview Phrase (Off vs On Comparison)
                </label>
                <input
                  id="fm-dict-preview-phrase"
                  name="dictPreviewPhrase"
                  type="text"
                  maxLength={220}
                  value={previewPhrase}
                  onChange={(e) => setPreviewPhrase(e.target.value)}
                  placeholder={defaultPreviewPhrase}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs text-slate-900"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={dictSyncState.loading || ruleEntries.length === 0}
                    onClick={handleSyncDict}
                    className="btn btn-primary btn-sm"
                  >
                    {dictSyncState.loading ? 'Syncing…' : 'Sync Pronunciation Dictionary'}
                  </button>
                  <button
                    type="button"
                    disabled={dictTestState.loading}
                    onClick={() => handlePreviewVoice('ab')}
                    className="btn btn-ghost btn-sm bg-blue-50 text-blue-800 border border-blue-200 hover:bg-blue-100"
                  >
                    {dictTestState.loading && dictTestState.mode === 'ab' ? 'Comparing…' : 'Compare A/B: Off → On'}
                  </button>
                  <button
                    type="button"
                    disabled={dictTestState.loading}
                    onClick={() => handlePreviewVoice('baseline')}
                    className="btn btn-ghost btn-sm bg-white border border-slate-200"
                  >
                    Baseline
                  </button>
                  <button
                    type="button"
                    disabled={dictTestState.loading}
                    onClick={() => handlePreviewVoice('dict')}
                    className="btn btn-ghost btn-sm bg-white border border-slate-200"
                  >
                    With Dict
                  </button>
                  {dictTestState.loading && (
                    <button
                      type="button"
                      onClick={stopPreviewPlayback}
                      className="text-[11px] font-medium text-rose-700 hover:text-rose-900 px-1.5 py-0.5"
                    >
                      Stop
                    </button>
                  )}
                </div>
                {dictSyncState.notice && (
                  <span className="text-[11px] font-medium text-emerald-700">{dictSyncState.notice}</span>
                )}
                {dictSyncState.error && (
                  <span className="text-[11px] font-medium text-rose-700">{dictSyncState.error}</span>
                )}
              </div>

              {dictTestState.status && (
                <div className="text-[11px] text-slate-600 font-medium">{dictTestState.status}</div>
              )}
              {dictTestState.error && (
                <div className="text-[11px] text-rose-700 font-medium">{dictTestState.error}</div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
