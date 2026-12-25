import React, { useState } from 'react';
import { LANGUAGES, V4_SPEAKERS } from '../data/scenarios.js';
import { SarvamAttribution, SarvamLogomark } from './SarvamBrand.jsx';

export function ApiKeyPanel({
  isOpen,
  onClose,
  settings,
  onChange,
  envKeys,
  focusTarget = 'sarvam-key',
}) {
  const [showKey, setShowKey] = useState(false);

  if (!isOpen) return null;

  const browserKey = settings?.sarvamApiKey || '';
  const hasBrowserKey = Boolean(browserKey.trim());
  const hasEnvKey = Boolean(envKeys?.sarvam);
  const hasActiveKey = hasBrowserKey || hasEnvKey;

  return (
    <div id="fm-capture-settings" className="card p-5 mb-6 fade-in border-zinc-300 scroll-mt-6">
      <div className="flex items-start justify-between gap-3 pb-3 mb-4 border-b border-zinc-100">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-slate-50 border border-slate-200/90 flex items-center justify-center shrink-0 mt-0.5">
            <SarvamLogomark tone="dark" size={20} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-zinc-900">Sarvam Engine &amp; Capture Settings</h2>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide bg-blue-50 text-blue-700 border border-blue-200/80">
                Single Key · Full Stack
              </span>
              <SarvamAttribution tone="dark" prefix="" size={11} />
            </div>
            <p className="text-xs text-zinc-500 mt-1">
              One unified Sarvam AI (Indus) API key powers Saaras v4 STT, Instant Voice Cloning, Bulbul v4, Mayura Translate, Dictate, Sarvam 105B, Token Factory open-weight critiques, Sarvam Prism, and Document AI.
            </p>
          </div>
        </div>
        <button type="button" onClick={onClose} className="btn btn-ghost btn-sm shrink-0">
          Done
        </button>
      </div>

      {!hasActiveKey ? (
        <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-amber-50/75 border border-amber-200/90 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
          <div className="text-amber-950 leading-relaxed">
            <span className="font-semibold">Zero-key local mode active.</span>{' '}
            Deterministic scoring works immediately—paste your Indus API key below to enable live Sarvam models.
          </div>
          <a
            href="https://indus.sarvam.ai/key-management"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:text-blue-900 underline underline-offset-2 shrink-0"
          >
            Open Indus Key Portal
          </a>
        </div>
      ) : (
        <div className="mb-4 px-3.5 py-2 rounded-xl bg-emerald-50/60 border border-emerald-200/80 flex items-center justify-between gap-2 text-xs text-emerald-900">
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
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 text-sm">
        <div>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label htmlFor="fm-sarvam-key-input" className="block font-medium text-zinc-700">
              SARVAM_API_KEY (Indus Key)
            </label>
            <span
              className={`text-[10.5px] font-semibold px-2 py-0.5 rounded-full ${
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
                  ? 'Configured via server .env (paste to override)'
                  : 'sk_... (paste your Sarvam Indus key)'
              }
              className={`w-full bg-white border rounded-lg pl-3 pr-14 py-2 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 ${
                focusTarget === 'sarvam-key' && !hasActiveKey
                  ? 'border-blue-400 ring-2 ring-blue-600/15'
                  : 'border-zinc-200'
              }`}
            />
            <button
              type="button"
              onClick={() => setShowKey((v) => !v)}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[11px] font-medium text-zinc-500 hover:text-zinc-900 px-1.5 py-0.5 rounded"
            >
              {showKey ? 'Hide' : 'Show'}
            </button>
          </div>
        </div>

        <div>
          <label htmlFor="fm-lang-select" className="block font-medium text-zinc-700 mb-1.5">
            Speech &amp; Code-Mix Mode (Saaras v4)
          </label>
          <select
            id="fm-lang-select"
            value={settings.languageCode}
            onChange={(e) => onChange({ ...settings, languageCode: e.target.value })}
            className="w-full bg-white border border-zinc-200 rounded-lg px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
          >
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="fm-tts-model-select" className="block font-medium text-zinc-700 mb-1.5">
            Bulbul Voice Engine
          </label>
          <select
            id="fm-tts-model-select"
            value={settings.ttsModel}
            onChange={(e) => onChange({ ...settings, ttsModel: e.target.value })}
            className="w-full bg-white border border-zinc-200 rounded-lg px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
          >
            <option value="bulbul:v4-pro">Sarvam&apos;s Latest TTS Model (Expressive Beta)</option>
            <option value="bulbul:v4-flash">Bulbul v4 Flash (Low Latency)</option>
          </select>
        </div>

        <div>
          <label htmlFor="fm-speaker-select" className="block font-medium text-zinc-700 mb-1.5">
            Counterpart Speaker (v4 Persona)
          </label>
          <select
            id="fm-speaker-select"
            value={settings.speaker}
            onChange={(e) => onChange({ ...settings, speaker: e.target.value })}
            className="w-full bg-white border border-zinc-200 rounded-lg px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
          >
            {V4_SPEAKERS.map((sp) => (
              <option key={sp.id} value={sp.id}>
                {sp.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-4 pt-3.5 border-t border-zinc-100 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-4">
          <label className="inline-flex items-center gap-2 cursor-pointer text-zinc-700 font-medium">
            <input
              type="checkbox"
              checked={Boolean(settings.cutMeOff)}
              onChange={(e) => onChange({ ...settings, cutMeOff: e.target.checked })}
              className="accent-blue-600"
            />
            <span>Spoken &ldquo;Cut Me Off&rdquo; Interruption (15s preamble / 2.4s freeze)</span>
          </label>

          <label className="inline-flex items-center gap-2 cursor-pointer text-zinc-700 font-medium">
            <input
              type="checkbox"
              checked={Boolean(settings.whisperMode)}
              onChange={(e) => onChange({ ...settings, whisperMode: e.target.checked })}
              className="accent-blue-600"
            />
            <span>Hostel Whisper Mode (3.2x gain)</span>
          </label>
        </div>

        {hasBrowserKey && (
          <button
            type="button"
            onClick={() => onChange({ ...settings, sarvamApiKey: '' })}
            className="text-zinc-500 hover:text-red-600 font-medium"
          >
            Clear stored key
          </button>
        )}
      </div>
    </div>
  );
}
