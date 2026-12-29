import React, { useMemo, useState } from 'react';
import {
  SarvamAttribution,
  SarvamLogomark,
  SarvamMotif,
  SarvamWordmark,
} from '../components/SarvamBrand.jsx';
import {
  clearAllLocalData,
  loadCrutchMemory,
  loadCustomScenarios,
  loadRoleProfile,
  loadSessions,
  loadSettings,
  loadSpeakerHandle,
} from '../lib/storage.js';

const DATA_FLOW_STEPS = [
  {
    step: '01',
    zone: 'On Your Device',
    badge: 'Local Only',
    badgeTone: 'emerald',
    title: 'Browser Memory & Mic Capture',
    body: '16 kHz PCM audio capture, session trends, crutch memory, uploaded text, and #d= link encoding stay inside your browser IndexedDB & localStorage.',
    footer: 'Zero Fluency Mirror database rows',
  },
  {
    step: '02',
    zone: 'Express Relay',
    badge: 'In-Memory Only',
    badgeTone: 'blue',
    title: 'Transient Server Proxy',
    body: 'Requests arrive over HTTPS solely to attach the server SARVAM_API_KEY (or forward your optional x-sarvam-key) and apply a temporary 45 req / 15m IP guard.',
    footer: '0 audio or document files written to disk',
  },
  {
    step: '03',
    zone: 'Sarvam AI Cloud',
    badge: 'Per-Request Inference',
    badgeTone: 'slate',
    title: 'Speech, Vision & Rubric Engines',
    body: 'Saaras v4, Instant Voice Cloning, Bulbul v4, Document AI, Sarvam 105B, and Sarvam Prism compute transcripts, audio, or clarity scores and return immediately.',
    footer: 'Scoped strictly to the active turn',
  },
];

const FEATURE_MATRIX = [
  {
    feature: 'Blind Capture & Attempt 2 Audio',
    payload: '16 kHz mono PCM WAV + language preset',
    processor: 'saaras:v4 / saaras:v4-streaming',
    deviceStorage: 'Metrics & transcript kept in IndexedDB',
    serverRetention: 'None (in-memory only)',
  },
  {
    feature: 'Hear Your Crisp Self (Voice Clone)',
    payload: 'Trimmed clean vocal segment + script text',
    processor: 'Instant Voice Cloning / bulbul:v4-flash',
    deviceStorage: 'Audio played in session · not saved on server',
    serverRetention: 'None (discarded after reply)',
  },
  {
    feature: 'Resume, Deck & Photo Context Sync',
    payload: 'Uploaded PDF/image bytes or pasted brief',
    processor: 'sarvam-doc-ai + sarvam-105b',
    deviceStorage: 'Keyterms & 3 drills cached in localStorage',
    serverRetention: 'None (no file storage)',
  },
  {
    feature: 'Live 3-Turn Voice Agent & Probes',
    payload: 'Turn speech WAV + active dict_id rules',
    processor: '105b-conversations + Bulbul TTS + Prism',
    deviceStorage: 'Round scores stored only if session saved',
    serverRetention: 'None (stateless relay)',
  },
  {
    feature: 'Optional BYOK Key & Handle',
    payload: 'API key via x-sarvam-key header on demand',
    processor: 'Validated per request by Express',
    deviceStorage: 'fm_sarvam_settings_v2 (localStorage)',
    serverRetention: 'Never logged or stored',
  },
  {
    feature: 'Sample Mode (/app?sample=1) & #d= Cards',
    payload: 'Static pre-generated MP3/JSON packs',
    processor: 'Local browser Canvas & hash decoder',
    deviceStorage: 'Zero storage until "Save Sample" clicked',
    serverRetention: 'Zero personal data sent',
  },
];

function readDeviceVaultSnapshot() {
  const profile = loadRoleProfile();
  const settings = loadSettings();
  const memory = loadCrutchMemory();
  const sessions = loadSessions();
  const customDrills = loadCustomScenarios();
  const speakerHandle = loadSpeakerHandle();
  const keytermsCount = Array.isArray(profile.dictionaryContext)
    ? profile.dictionaryContext.length
    : 0;
  const crutchWordTypes = Object.keys(memory?.topCrutches || {}).length;

  return {
    sessionsCount: sessions.length,
    customDrillsCount: customDrills.length,
    keytermsCount,
    crutchWordTypes,
    hasProfileContext: Boolean(
      profile.resumeText || profile.jobText || keytermsCount > 0 || profile.docMeta
    ),
    docFileName: profile.docMeta?.filename || '',
    hasBrowserKey: Boolean((settings.sarvamApiKey || '').trim()),
    hasSpeakerHandle: Boolean((speakerHandle || '').trim()),
    speakerHandle,
  };
}

export function PrivacyPage({
  onNavigate,
  onClearHistoryAndCards,
  onClearProfileContext,
  onClearBrowserApiKey,
  onClearEverything,
}) {
  const [statusNotice, setStatusNotice] = useState('');
  const [activeTab, setActiveTab] = useState('matrix'); // matrix | guarantees
  const [snapshot, setSnapshot] = useState(() => readDeviceVaultSnapshot());

  const refreshSnapshot = () => {
    setSnapshot(readDeviceVaultSnapshot());
  };

  const totalStoredItems = useMemo(
    () =>
      snapshot.sessionsCount +
      snapshot.customDrillsCount +
      (snapshot.hasProfileContext ? 1 : 0) +
      (snapshot.hasBrowserKey ? 1 : 0) +
      (snapshot.hasSpeakerHandle ? 1 : 0),
    [snapshot]
  );

  const handleClearHistory = () => {
    onClearHistoryAndCards?.();
    refreshSnapshot();
    setStatusNotice(
      'Cleared saved sessions, crutch heatmap counts, and local share cards from this browser.'
    );
  };

  const handleClearContext = () => {
    onClearProfileContext?.();
    refreshSnapshot();
    setStatusNotice('Cleared uploaded resume/job context, keyterms, and custom drills.');
  };

  const handleRemoveKey = () => {
    onClearBrowserApiKey?.();
    refreshSnapshot();
    setStatusNotice('Removed your personal browser-stored Sarvam API key.');
  };

  const handleResetAll = () => {
    if (onClearEverything) {
      onClearEverything();
    } else {
      clearAllLocalData({ includeApiKey: true });
    }
    refreshSnapshot();
    setStatusNotice(
      'All local sessions, uploaded documents, custom drills, handle, and browser API key have been wiped.'
    );
  };

  return (
    <div className="space-y-6 fade-in">
      {/* Editorial Grain Hero + Live Noir Browser Vault */}
      <section className="fm-grain-stage rounded-2xl p-5 sm:p-7">
        <div className="grid gap-6 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7 space-y-3 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="badge bg-slate-950 text-white inline-flex items-center gap-1.5">
                <SarvamLogomark tone="light" size={11} />
                <span>Privacy &amp; Data Architecture</span>
              </span>
              <span className="badge bg-white/90 text-slate-700 border border-slate-200 font-mono">
                Zero Backend Database
              </span>
              <span className="badge bg-emerald-50 text-emerald-800 border border-emerald-200">
                Effective Dec 29, 2026
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight leading-tight">
              Your voice, resumes, and drills stay local to you.
            </h1>

            <p className="text-sm text-slate-700 leading-relaxed max-w-2xl">
              Fluency Mirror runs without user accounts, analytics cookies, ad trackers, or server
              storage. Your microphone takes and PDFs are relayed over HTTPS solely to{' '}
              <strong>Sarvam AI</strong> for live analysis and voice synthesis, while history lives
              exclusively inside your own browser.
            </p>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('/app')}
                className="btn btn-primary btn-sm"
              >
                Open Practice Studio →
              </button>
              <a
                href="#data-controls"
                onClick={(e) => {
                  e.preventDefault();
                  document.getElementById('data-controls')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="btn btn-ghost btn-sm bg-white/90 border border-slate-300 text-slate-800 no-underline"
              >
                Manage Browser Data ({totalStoredItems}) ↓
              </a>
              <div className="ml-auto hidden sm:block">
                <SarvamAttribution tone="dark" prefix="Inference via" size={11} />
              </div>
            </div>
          </div>

          {/* Live Noir Browser Vault Telemetry Card */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl bg-slate-950 text-slate-50 border border-slate-800 shadow-xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-800/90">
                <div>
                  <div className="text-[10px] font-mono uppercase tracking-[0.16em] text-slate-400">
                    Your Browser Vault · Live Check
                  </div>
                  <div className="text-sm font-semibold text-white mt-0.5">
                    Server Storage: <span className="text-emerald-400">0 Bytes Retained</span>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-1 text-[10px] font-mono text-emerald-300 shrink-0 whitespace-nowrap">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  LOCAL ONLY
                </span>
              </div>

              <div className="space-y-2.5 text-xs font-mono">
                <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-900/90 border border-slate-800 px-3 py-2">
                  <span className="text-slate-400">IndexedDB Sessions</span>
                  <span className="text-white font-semibold tabular-nums shrink-0 whitespace-nowrap">
                    {snapshot.sessionsCount} {snapshot.sessionsCount === 1 ? 'drill' : 'drills'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-900/90 border border-slate-800 px-3 py-2">
                  <span className="text-slate-400">Doc Keyterms &amp; Drills</span>
                  <span
                    className={`font-semibold tabular-nums shrink-0 whitespace-nowrap ${
                      snapshot.hasProfileContext || snapshot.customDrillsCount > 0
                        ? 'text-blue-300'
                        : 'text-slate-300'
                    }`}
                  >
                    {snapshot.keytermsCount} terms · {snapshot.customDrillsCount} custom
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-900/90 border border-slate-800 px-3 py-2">
                  <span className="text-slate-400">Browser BYOK Key</span>
                  <span
                    className={`font-semibold shrink-0 whitespace-nowrap ${
                      snapshot.hasBrowserKey ? 'text-amber-300' : 'text-emerald-300'
                    }`}
                  >
                    {snapshot.hasBrowserKey ? 'Stored Locally' : 'None Stored'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-900/90 border border-slate-800 px-3 py-2">
                  <span className="text-slate-400">Ad / Analytics SDKs</span>
                  <span className="text-emerald-400 font-semibold shrink-0 whitespace-nowrap">0 Installed</span>
                </div>
              </div>

              <div className="pt-1 flex items-center justify-between gap-2 text-[10px] text-slate-400">
                <SarvamWordmark tone="light" size={11} />
                <SarvamMotif tone="light" width={86} />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3-Step Visual Data Lifecycle */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2 px-0.5">
          <div>
            <h2 className="text-base font-bold text-slate-950 tracking-tight">
              How Audio &amp; Documents Travel
            </h2>
            <p className="text-xs text-slate-600">
              Every spoken take moves through a strict 3-hop path with no server-side persistence.
            </p>
          </div>
          <span className="text-[11px] font-mono text-slate-500">HTTPS · No Tracking Cookies</span>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          {DATA_FLOW_STEPS.map((node) => (
            <article
              key={node.step}
              className="card p-5 flex flex-col justify-between gap-3 relative overflow-hidden"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono font-semibold text-slate-400">
                    {node.step} · {node.zone}
                  </span>
                  <span
                    className={`badge ${
                      node.badgeTone === 'emerald'
                        ? 'badge-success'
                        : node.badgeTone === 'blue'
                          ? 'badge-info'
                          : 'badge-neutral'
                    }`}
                  >
                    {node.badge}
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-slate-950">{node.title}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{node.body}</p>
              </div>
              <div className="pt-2.5 border-t border-slate-100 text-[11px] font-mono text-slate-500">
                {node.footer}
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Switchable Feature Retention Matrix vs. Core Guarantees */}
      <section className="card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
          <div>
            <h2 className="text-base font-bold text-slate-950 tracking-tight">
              Feature-by-Feature Data Transparency
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Exact payloads, Sarvam models, and retention behavior across every workflow.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Privacy detail view"
            className="inline-flex rounded-lg bg-slate-100 p-1 gap-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'matrix'}
              onClick={() => setActiveTab('matrix')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                activeTab === 'matrix'
                  ? 'bg-slate-950 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              Retention Table
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'guarantees'}
              onClick={() => setActiveTab('guarantees')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                activeTab === 'guarantees'
                  ? 'bg-slate-950 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              Policies &amp; Safeguards
            </button>
          </div>
        </div>

        {activeTab === 'matrix' ? (
          <>
            <div className="md:hidden space-y-2.5">
              {FEATURE_MATRIX.map((row) => (
                <div
                  key={row.feature}
                  className="rounded-xl border border-slate-200/90 bg-slate-50/70 p-3.5 space-y-1.5 text-xs"
                >
                  <div className="font-semibold text-slate-950">{row.feature}</div>
                  <div className="font-mono text-[11px] text-blue-700">{row.processor}</div>
                  <div className="text-slate-600">{row.payload}</div>
                  <div className="pt-1.5 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-1 text-[11px]">
                    <span className="text-slate-500">{row.deviceStorage}</span>
                    <span className="font-semibold text-emerald-700">{row.serverRetention}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="hidden md:block overflow-x-auto -mx-2 px-2">
              <table className="w-full text-left border-collapse text-xs min-w-[640px]">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-mono uppercase tracking-wider text-slate-500">
                    <th className="py-2.5 pr-4 font-semibold">Feature</th>
                    <th className="py-2.5 pr-4 font-semibold">Payload</th>
                    <th className="py-2.5 pr-4 font-semibold">Sarvam Model / Path</th>
                    <th className="py-2.5 pr-4 font-semibold">Browser Storage</th>
                    <th className="py-2.5 font-semibold">Server Retention</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {FEATURE_MATRIX.map((row) => (
                    <tr key={row.feature} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 pr-4 font-semibold text-slate-900">{row.feature}</td>
                      <td className="py-3 pr-4 text-slate-600">{row.payload}</td>
                      <td className="py-3 pr-4 font-mono text-[11px] text-blue-700">
                        {row.processor}
                      </td>
                      <td className="py-3 pr-4 text-slate-600">{row.deviceStorage}</td>
                      <td className="py-3 font-medium text-emerald-700">{row.serverRetention}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 text-xs text-slate-600 leading-relaxed">
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 space-y-2">
              <div className="font-semibold text-slate-950">Sarvam AI Inference Processing</div>
              <p>
                Live speech capture, voice cloning samples, resume parsing, translation, Dictate
                note synthesis, Token Factory V2 critiques, and Voice Agent rounds call{' '}
                <strong>Sarvam AI</strong> APIs cleanly per turn. Audio buffers and document uploads
                stay in Express request memory only until the response finishes.
              </p>
              <p>
                <strong>Sample Mode Guarantee:</strong> Launching{' '}
                <code className="text-[11px] bg-white px-1 py-0.5 rounded border border-slate-200">
                  /app?sample=1
                </code>{' '}
                loads pre-generated packs without requesting microphone permission or saving
                progress until you click <em>Save Sample to Progress</em>.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 space-y-2">
              <div className="font-semibold text-slate-950">
                Rate Guard, #d= Share Links &amp; Job URLs
              </div>
              <p>
                <strong>Demo Quota Protection:</strong> Anonymous calls using the hosted server key
                are checked against an in-memory IP counter (45 requests per 15 minutes) to prevent
                automated abuse. Counters reset cleanly in RAM and never build user profiles.
              </p>
              <p>
                <strong>Portable Share URLs:</strong> Copying a{' '}
                <code className="text-[11px] bg-white px-1 py-0.5 rounded border border-slate-200">
                  #d=...
                </code>{' '}
                link encodes card metrics in the URL hash client-side with zero database writes. Job
                URL fetching reads only the public page you explicitly submit.
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Interactive Browser Data Control Console */}
      <section
        id="data-controls"
        className="card p-5 sm:p-6 space-y-4 border-slate-300/80 scroll-mt-20"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-950 tracking-tight">
              Instant Browser Data Controls
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Inspect and delete any local records stored on this device in one click.
            </p>
          </div>
          <span className="badge badge-neutral font-mono">
            {totalStoredItems === 0 ? 'Browser Clean (0 items)' : `${totalStoredItems} local item(s)`}
          </span>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900">
                  Sessions &amp; Delta Cards
                </span>
                <span className="text-[11px] font-mono text-slate-500 shrink-0 whitespace-nowrap">
                  {snapshot.sessionsCount} saved
                </span>
              </div>
              <p className="text-[11px] text-slate-600 mt-1">
                Removes completed drills, streak history, crutch heatmap counts, and Share Card
                records.
              </p>
            </div>
            <button
              type="button"
              onClick={handleClearHistory}
              className="btn btn-ghost btn-sm w-full bg-white border border-slate-200 text-slate-800 hover:border-slate-400"
            >
              Clear Sessions, Crutches &amp; Cards
            </button>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900">
                  Context &amp; Custom Drills
                </span>
                <span className="text-[11px] font-mono text-slate-500 shrink-0 whitespace-nowrap">
                  {snapshot.keytermsCount} terms · {snapshot.customDrillsCount} custom
                </span>
              </div>
              <p className="text-[11px] text-slate-600 mt-1">
                {snapshot.docFileName
                  ? `Active document: ${snapshot.docFileName}. Clears extracted keyterms and tailored prompts.`
                  : 'Clears pasted job text, uploaded resume summary, keyterms, and custom scenarios.'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleClearContext}
              className="btn btn-ghost btn-sm w-full bg-white border border-slate-200 text-slate-800 hover:border-slate-400"
            >
              Clear Uploaded Context &amp; Custom Drills
            </button>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900">
                  Personal API Key &amp; Full Reset
                </span>
                <span className="text-[11px] font-mono text-slate-500 shrink-0 whitespace-nowrap">
                  {snapshot.hasBrowserKey ? 'Key set' : 'No key'}
                </span>
              </div>
              <p className="text-[11px] text-slate-600 mt-1">
                Removes any personal Sarvam Indus key saved in localStorage or wipes all local
                browser state at once.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {snapshot.hasBrowserKey && (
                <button
                  type="button"
                  onClick={handleRemoveKey}
                  className="btn btn-ghost btn-sm flex-1 bg-white border border-amber-200 text-amber-800 hover:bg-amber-50"
                >
                  Remove API Key
                </button>
              )}
              <button
                type="button"
                onClick={handleResetAll}
                className="btn btn-ghost btn-sm flex-1 bg-rose-50/80 border border-rose-200 text-rose-700 hover:bg-rose-100"
              >
                Wipe All Local Data
              </button>
            </div>
          </div>
        </div>

        {statusNotice && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 px-4 py-2.5 text-xs font-medium text-emerald-900 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
            <span>{statusNotice}</span>
          </div>
        )}

        <div className="pt-3 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-3 text-[11px] text-slate-500">
          <span>
            Privacy questions or removal requests: <strong className="text-slate-700">Yumnam Adit Singh</strong> · Fluency Mirror
          </span>
          <div className="flex items-center gap-4">
            <a
              href="/dashboard"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/dashboard');
              }}
              className="text-blue-700 hover:text-blue-900 font-medium no-underline hover:underline"
            >
              Progress Tracker →
            </a>
            <a
              href="/scenarios"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/scenarios');
              }}
              className="text-blue-700 hover:text-blue-900 font-medium no-underline hover:underline"
            >
              Scenarios &amp; Doc AI →
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
