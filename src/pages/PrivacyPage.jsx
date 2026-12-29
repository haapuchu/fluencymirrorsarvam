import React, { useState } from 'react';
import {
  clearAllLocalData,
  loadCustomScenarios,
  loadRoleProfile,
  loadSessions,
  loadSettings,
} from '../lib/storage.js';

const STORAGE_ITEMS = [
  {
    area: 'Practice History & Delta Cards',
    where: 'Browser IndexedDB (fluency_mirror_v2) + localStorage',
    detail:
      'Stores completed drill metrics, Time-to-Point, crutch counts, optional Dictate notes, and saved Share Card snapshots locally on your device.',
  },
  {
    area: 'Audio Capture & Voice Clips',
    where: 'In-memory per request · Not persisted on our server',
    detail:
      '16 kHz mono PCM microphone recordings and Attempt 1 frames used for Instant Voice Cloning are sent over HTTPS solely for real-time Sarvam AI inference and discarded after the response.',
  },
  {
    area: 'Resumes, Pitch Decks & Note Photos',
    where: 'Browser localStorage (text/keyterms) · Transient upload to Express',
    detail:
      'Uploaded files are forwarded to Sarvam Document AI to extract keyterms and 3 tailored drills. Raw document files are not stored in any Fluency Mirror backend database.',
  },
  {
    area: 'Sarvam API Key (Optional BYOK)',
    where: 'Browser localStorage (fm_sarvam_settings_v2)',
    detail:
      'If you paste your own Sarvam Indus key in Engine Settings, it stays inside your browser storage and is passed in the x-sarvam-key request header only when calling Sarvam routes.',
  },
];

export function PrivacyPage({
  onNavigate,
  onClearHistoryAndCards,
  onClearProfileContext,
  onClearBrowserApiKey,
  onClearEverything,
}) {
  const [statusNotice, setStatusNotice] = useState('');
  const [snapshot, setSnapshot] = useState(() => {
    const profile = loadRoleProfile();
    const settings = loadSettings();
    return {
      sessionsCount: loadSessions().length,
      customDrillsCount: loadCustomScenarios().length,
      hasProfileContext: Boolean(
        profile.resumeText || profile.jobText || (profile.dictionaryContext || []).length
      ),
      hasBrowserKey: Boolean((settings.sarvamApiKey || '').trim()),
    };
  });

  const refreshSnapshot = () => {
    const profile = loadRoleProfile();
    const settings = loadSettings();
    setSnapshot({
      sessionsCount: loadSessions().length,
      customDrillsCount: loadCustomScenarios().length,
      hasProfileContext: Boolean(
        profile.resumeText || profile.jobText || (profile.dictionaryContext || []).length
      ),
      hasBrowserKey: Boolean((settings.sarvamApiKey || '').trim()),
    });
  };

  const handleClearHistory = () => {
    onClearHistoryAndCards?.();
    refreshSnapshot();
    setStatusNotice('Cleared saved sessions, crutch heatmap, and local share cards from this browser.');
  };

  const handleClearContext = () => {
    onClearProfileContext?.();
    refreshSnapshot();
    setStatusNotice('Cleared uploaded resume/job context, keyterms, and custom scenarios.');
  };

  const handleRemoveKey = () => {
    onClearBrowserApiKey?.();
    refreshSnapshot();
    setStatusNotice('Removed your browser-stored Sarvam API key.');
  };

  const handleResetAll = () => {
    if (onClearEverything) {
      onClearEverything();
    } else {
      clearAllLocalData({ includeApiKey: true });
    }
    refreshSnapshot();
    setStatusNotice('All local sessions, uploaded context, custom drills, and saved API key have been wiped.');
  };

  return (
    <div className="space-y-6 fade-in">
      <div className="card p-6 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="badge badge-neutral">Privacy Policy</span>
              <span className="text-[11px] font-mono text-slate-500">
                Effective December 29, 2026 · Zero Server Database
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-950 tracking-tight">
              Your voice, resumes, and drills stay local to you.
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Fluency Mirror is built with a local-first browser architecture. There are no user
              accounts, tracking pixels, advertising SDKs, or central databases storing your practice
              audio or documents.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('/app')}
              className="btn btn-primary btn-sm"
            >
              Open Practice Studio →
            </button>
          </div>
        </div>
      </div>

      <section className="card p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="text-sm sm:text-base font-semibold text-slate-950">
            1. What Data Is Collected &amp; Where It Lives
          </h2>
          <p className="text-xs text-slate-600 mt-1">
            First-time visitors start completely blank (0 sessions, 0 stored recordings). Data is
            only created when you record, upload context, run a drill, or paste a personal API key.
          </p>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {STORAGE_ITEMS.map((item) => (
            <div
              key={item.area}
              className="rounded-xl border border-slate-200/90 bg-slate-50/70 p-4 space-y-1.5"
            >
              <div className="text-xs font-semibold text-slate-900">{item.area}</div>
              <div className="text-[11px] font-mono text-blue-700">{item.where}</div>
              <p className="text-xs text-slate-600 leading-relaxed">{item.detail}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="card p-5 sm:p-6 space-y-2.5">
          <h2 className="text-sm sm:text-base font-semibold text-slate-950">
            2. Third-Party AI Processing (Sarvam AI)
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            When you use live recording, document extraction, translation, Dictate, Token Factory,
            or the 3-turn Voice Agent, your audio frames, transcripts, or document payloads are
            transmitted securely through Fluency Mirror&apos;s Express server exclusively to{' '}
            <strong>Sarvam AI</strong> endpoints (<code className="text-[11px]">saaras:v4</code>,{' '}
            <code className="text-[11px]">bulbul</code>, Instant Voice Cloning, Document AI,{' '}
            <code className="text-[11px]">sarvam-105b</code>,{' '}
            <code className="text-[11px]">sarvam-prism</code>,{' '}
            <code className="text-[11px]">mayura:v1</code>,{' '}
            <code className="text-[11px]">dictate-v1</code>, and Token Factory V2).
          </p>
          <p className="text-xs text-slate-600 leading-relaxed">
            <strong>Sample Mode Packs:</strong> Testing via <code className="text-[11px]">/app?sample=1</code>{' '}
            plays pre-generated Sarvam AI audio and precomputed diagnostics without accessing your
            microphone or saving progress unless you click <em>Save Sample to Progress</em>.
          </p>
        </div>

        <div className="card p-5 sm:p-6 space-y-2.5">
          <h2 className="text-sm sm:text-base font-semibold text-slate-950">
            3. Quota Guard, Job URLs &amp; Share Links
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            <strong>Abuse Prevention:</strong> Anonymous requests hitting the hosted demo key are
            checked against an in-memory per-IP sliding counter (up to 45 AI requests per 15 minutes)
            to keep the shared service responsive. No permanent IP logs or profiles are built.
          </p>
          <p className="text-xs text-slate-600 leading-relaxed">
            <strong>Shareable Cards (<code className="text-[11px]">#d=</code> Links):</strong> When you
            copy a portable Delta Card link, summary text is encoded directly inside your browser into
            the URL fragment (<code className="text-[11px]">#d=...</code>) so anyone with the link
            renders the card client-side without uploading history to a server.
          </p>
          <p className="text-xs text-slate-600 leading-relaxed">
            <strong>Job Description URLs:</strong> If you submit a public role link, the server
            fetches only that URL&apos;s public text once per request to tailor practice prompts.
          </p>
        </div>
      </section>

      <section className="card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm sm:text-base font-semibold text-slate-950">
              4. Browser Data Controls &amp; Instant Deletion
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Currently stored in this browser: <strong>{snapshot.sessionsCount}</strong> saved{' '}
              {snapshot.sessionsCount === 1 ? 'session' : 'sessions'},{' '}
              <strong>{snapshot.customDrillsCount}</strong> custom{' '}
              {snapshot.customDrillsCount === 1 ? 'drill' : 'drills'},{' '}
              {snapshot.hasProfileContext ? 'uploaded resume/role context active' : 'no profile context'}, and{' '}
              {snapshot.hasBrowserKey ? 'a personal browser API key' : 'no browser API key'}.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleClearHistory}
            className="btn btn-ghost btn-sm bg-white border border-slate-200 text-slate-800 hover:border-slate-400"
          >
            Clear Sessions, Crutches &amp; Cards
          </button>
          <button
            type="button"
            onClick={handleClearContext}
            className="btn btn-ghost btn-sm bg-white border border-slate-200 text-slate-800 hover:border-slate-400"
          >
            Clear Uploaded Context &amp; Custom Drills
          </button>
          {snapshot.hasBrowserKey && (
            <button
              type="button"
              onClick={handleRemoveKey}
              className="btn btn-ghost btn-sm bg-white border border-amber-200 text-amber-800 hover:bg-amber-50"
            >
              Remove Saved Browser API Key
            </button>
          )}
          <button
            type="button"
            onClick={handleResetAll}
            className="btn btn-ghost btn-sm bg-rose-50/70 border border-rose-200 text-rose-700 hover:bg-rose-100"
          >
            Wipe All Local Browser Data
          </button>
        </div>

        {statusNotice && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-3.5 py-2 text-xs font-medium text-emerald-800">
            {statusNotice}
          </div>
        )}

        <div className="pt-3 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
          <span>Questions or deletion inquiries: Yumnam Adit Singh · Fluency Mirror</span>
          <a
            href="/dashboard"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/dashboard');
            }}
            className="text-blue-700 hover:text-blue-900 font-medium no-underline hover:underline"
          >
            View Progress Tracker →
          </a>
        </div>
      </section>
    </div>
  );
}
