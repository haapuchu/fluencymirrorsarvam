import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { SCENARIOS } from './data/scenarios.js';
import { useVoiceSession } from './audio/useVoiceSession.js';
import { buildSampleCadenceWav, loadSpeechSampleAsWav } from './audio/wavUtils.js';
import { ApiKeyPanel } from './components/ApiKeyPanel.jsx';
import { ScenarioSetup } from './components/ScenarioSetup.jsx';
import { BlindCapture } from './components/BlindCapture.jsx';
import { FluencyMirror } from './components/FluencyMirror.jsx';
import { RespeakComparison } from './components/RespeakComparison.jsx';
import { CrutchMemoryBar } from './components/CrutchMemoryBar.jsx';
import { OnboardingGuide } from './components/OnboardingGuide.jsx';
import { SarvamAttribution, SarvamLogomark, SarvamMotif } from './components/SarvamBrand.jsx';
import { LandingPage } from './pages/LandingPage.jsx';
import { ScenariosPage } from './pages/ScenariosPage.jsx';
import { DashboardPage } from './pages/DashboardPage.jsx';
import { ShareCardPage } from './pages/ShareCardPage.jsx';
import {
  attachShareIdToSession,
  clearCrutchMemory,
  clearRoleProfile,
  getSarvamHeaders,
  hydrateStorageFromIndexedDb,
  loadCrutchMemory,
  loadOnboardingDismissed,
  loadRoleProfile,
  loadSettings,
  recordCrutchesToMemory,
  recordPracticeSession,
  saveOnboardingDismissed,
  saveRoleProfile,
  saveSettings,
  saveShareCard,
} from './lib/storage.js';

const DEMO_JOB_TEXT = `Full Stack & Voice AI Engineer
ClarionVoice Labs · Bengaluru, India
Responsibilities:
- Build low-latency 16 kHz PCM browser audio pipelines with AudioWorklet and silence freeze detection.
- Integrate Sarvam AI (Saaras v4 STT, Instant Voice Cloning, Bulbul v4 TTS, Sarvam 105B, and Sarvam Prism) with deterministic fallbacks.
- Lead concise <5s Time-to-Point technical standups, customer demos, and compensation discussions.`;

const DEMO_RESUME_TEXT = `Aarav Kulkarni — Software Engineer
Featured Work — Fluency Mirror (React, Node.js, Sarvam AI, Docker):
- Built a voice-first spoken clarity coach helping speakers eliminate >1.2s mid-sentence freezes and Hinglish crutches (matlab, toh, basically).
- Engineered 16 kHz mono PCM AudioWorklet recording with Hostel Whisper Mode (3.2x gain) and clickable 64-bar waveform scrubbing.
- Integrated Saaras v4 dual-mode transcription, Instant Voice Cloning playback, Bulbul v4 live interruptions, Document AI PDF extraction, and calibrated Sarvam Prism rubric scoring.`;

export default function App() {
  const [loc, setLoc] = useState(() => ({
    pathname: window.location.pathname || '/',
    search: window.location.search || '',
  }));

  const isWorkspaceRoute =
    loc.pathname.startsWith('/app') ||
    loc.pathname.startsWith('/scenarios') ||
    loc.pathname.startsWith('/dashboard') ||
    loc.pathname.startsWith('/share');

  useEffect(() => {
    const onPopState = () =>
      setLoc({ pathname: window.location.pathname || '/', search: window.location.search || '' });
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useLayoutEffect(() => {
    document.documentElement.dataset.route = isWorkspaceRoute ? 'app' : 'landing';
    if (isWorkspaceRoute) document.body.classList.remove('nav-locked');
    document.querySelectorAll('[data-landing-css]').forEach((el) => {
      el.disabled = isWorkspaceRoute;
    });
    document.querySelectorAll('link[rel="stylesheet"]:not([data-landing-css])').forEach((el) => {
      if (el.href && el.href.includes('fonts.googleapis.com')) return;
      el.disabled = !isWorkspaceRoute;
    });
  }, [isWorkspaceRoute]);

  const navigateTo = useCallback((target) => {
    const u = new URL(target, window.location.origin);
    const nextPath = u.pathname || '/';
    const nextSearch = u.search || '';
    if (window.location.pathname !== nextPath || window.location.search !== nextSearch) {
      window.history.pushState({}, '', `${nextPath}${nextSearch}`);
      setLoc({ pathname: nextPath, search: nextSearch });
      window.scrollTo(0, 0);
    }
  }, []);

  if (!isWorkspaceRoute) {
    return <LandingPage onNavigateApp={(p = '/app') => navigateTo(p)} />;
  }

  return (
    <ProductWorkspace
      pathname={loc.pathname}
      search={loc.search}
      onNavigate={navigateTo}
    />
  );
}

function ProductWorkspace({ pathname, search, onNavigate }) {
  const [settings, setSettings] = useState(() => loadSettings());
  const [crutchMemory, setCrutchMemory] = useState(() => loadCrutchMemory());

  const initialRoleProfile = loadRoleProfile();
  const initialTailored = Array.isArray(initialRoleProfile.customQuestions)
    ? initialRoleProfile.customQuestions.map((q) => ({ ...q, isTailored: true }))
    : [];

  const [envKeys, setEnvKeys] = useState({ sarvam: false });
  const [showKeyPanel, setShowKeyPanel] = useState(false);
  const [showGuide, setShowGuide] = useState(() => !loadOnboardingDismissed());

  const [scenarios, setScenarios] = useState(() => [...initialTailored, ...SCENARIOS]);
  const [selectedScenario, setSelectedScenario] = useState(
    () => initialTailored[0] || SCENARIOS[0]
  );
  const [activeFilter, setActiveFilter] = useState(() =>
    initialTailored.length > 0 ? 'Tailored' : 'All'
  );

  const [step, setStep] = useState('setup'); // setup | capture | mirror
  const [attemptNumber, setAttemptNumber] = useState(1);

  const [resumeText, setResumeText] = useState(initialRoleProfile.resumeText || '');
  const [jobUrl, setJobUrl] = useState(initialRoleProfile.jobUrl || '');
  const [jobText, setJobText] = useState(initialRoleProfile.jobText || '');
  const [jobFetching, setJobFetching] = useState(false);
  const [jobFetchError, setJobFetchError] = useState('');
  const [jobFetchSuccess, setJobFetchSuccess] = useState('');
  const [dictionaryContext, setDictionaryContext] = useState(
    initialRoleProfile.dictionaryContext || []
  );
  const [contextSummary, setContextSummary] = useState(
    initialRoleProfile.contextSummary || ''
  );
  const [docMeta, setDocMeta] = useState(initialRoleProfile.docMeta || null);
  const [docError, setDocError] = useState('');
  const [contextLoading, setContextLoading] = useState(false);

  const [attempt1Analysis, setAttempt1Analysis] = useState(null);
  const [attempt2Analysis, setAttempt2Analysis] = useState(null);
  const [sampleMedia, setSampleMedia] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [errorBanner, setErrorBanner] = useState('');
  const [isWarmupMode, setIsWarmupMode] = useState(false);
  const activeSessionIdRef = useRef('');

  const voice = useVoiceSession();

  useEffect(() => {
    hydrateStorageFromIndexedDb().catch(() => {});
    fetch('/api/health')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.envKeys) setEnvKeys(data.envKeys);
      })
      .catch(() => {});
  }, []);

  const handleUpdateSettings = (next) => {
    setSettings(next);
    saveSettings(next);
  };

  const hasSarvamKey = Boolean(settings.sarvamApiKey?.trim() || envKeys.sarvam);

  const runAnalysis = useCallback(
    async ({
      prompt,
      category,
      roleFocus,
      rawTranscript,
      cleanedTranscript,
      durationSec,
      silenceFreezes,
      wordTimestamps = [],
      attempt,
      isSample = false,
    }) => {
      setAnalyzing(true);
      setErrorBanner('');
      try {
        const res = await fetch('/api/analyze', {
          method: 'POST',
          headers: getSarvamHeaders(settings),
          body: JSON.stringify({
            prompt,
            category,
            roleFocus,
            rawTranscript,
            cleanedTranscript,
            durationSec,
            silenceFreezes,
            wordTimestamps,
            dictionaryContext,
            resumeContextText: resumeText,
            jobContextText: jobText,
            jobUrl,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Analysis failed.');

        const nextMem = recordCrutchesToMemory(data.events || []);
        setCrutchMemory(nextMem);

        if (attempt === 1) {
          setAttempt1Analysis(data);
          if (!isSample) {
            const nextSessId = `sess_${Date.now().toString(36)}`;
            activeSessionIdRef.current = nextSessId;
            recordPracticeSession({
              id: nextSessId,
              scenarioId: selectedScenario?.id,
              scenarioTitle: selectedScenario?.title || category,
              category,
              languageCode: settings.languageCode,
              attempt1: {
                timeToPointSec: data.timeToPointSec,
                crutchesPerMin: data.crutchesPerMin,
                freezeCount: data.freezeCount,
                prismScore: data.prism?.clarityScore || 0,
              },
            });
          } else {
            activeSessionIdRef.current = '';
          }
        } else {
          setAttempt2Analysis(data);
          const sessId = activeSessionIdRef.current || `sess_${Date.now().toString(36)}`;
          activeSessionIdRef.current = sessId;
          recordPracticeSession({
            id: sessId,
            scenarioId: selectedScenario?.id,
            scenarioTitle: selectedScenario?.title || category,
            category,
            languageCode: settings.languageCode,
            attempt1: {
              timeToPointSec: attempt1Analysis?.timeToPointSec || 0,
              crutchesPerMin: attempt1Analysis?.crutchesPerMin || 0,
              freezeCount: attempt1Analysis?.freezeCount || 0,
              prismScore: attempt1Analysis?.prism?.clarityScore || 0,
            },
            attempt2: {
              timeToPointSec: data.timeToPointSec,
              crutchesPerMin: data.crutchesPerMin,
              freezeCount: data.freezeCount,
              prismScore: data.prism?.clarityScore || 0,
            },
          });
        }
        setStep('mirror');
      } catch (err) {
        setErrorBanner(err.message || 'Could not run fluency analysis.');
      } finally {
        setAnalyzing(false);
      }
    },
    [attempt1Analysis, dictionaryContext, jobText, jobUrl, resumeText, selectedScenario, settings]
  );

  const handleRunSampleForScenario = useCallback(
    async (sc) => {
      const target = sc || selectedScenario || SCENARIOS[0];
      setSelectedScenario(target);
      setAttemptNumber(1);
      setAttempt2Analysis(null);
      const rawUrl = target.sampleRawAudioUrl || `/assets/samples/${target.id}-raw.mp3`;
      const targetFreezes = target.sampleFreezes || [{ startSec: 7.2, durationSec: 1.7 }];
      const media = await loadSpeechSampleAsWav(rawUrl, {
        durationSec: target.sampleDurationSec || 19,
        pauses: true,
        freezeWindows: targetFreezes,
      });
      const targetDur = media.durationSec || target.sampleDurationSec || 19;
      setSampleMedia(media);

      await runAnalysis({
        prompt: target.prompt,
        category: target.category,
        roleFocus: target.roleFocus,
        rawTranscript: target.sampleRaw,
        cleanedTranscript: target.sampleClean,
        durationSec: targetDur,
        silenceFreezes: targetFreezes,
        wordTimestamps: target.sampleWords || [],
        attempt: 1,
        isSample: true,
      });
    },
    [runAnalysis, selectedScenario]
  );

  useEffect(() => {
    const params = new URLSearchParams(search || '');
    const scId = params.get('scenario');
    const isSample = params.get('sample') === '1';
    const isWarmup = params.get('warmup') === '1';

    let target = null;
    if (scId) {
      setIsWarmupMode(false);
      target = scenarios.find((s) => s.id === scId) || SCENARIOS.find((s) => s.id === scId) || null;
    } else if (isWarmup) {
      setIsWarmupMode(true);
      const dayIdx = Math.floor(Date.now() / 86400000);
      const base = SCENARIOS[dayIdx % SCENARIOS.length];
      target = {
        ...base,
        targetSec: 30,
        title: `Daily Warm-Up: ${base.title}`,
      };
    } else {
      setIsWarmupMode(false);
    }

    if (target) {
      setSelectedScenario(target);
      setStep('setup');
      if (isSample) {
        handleRunSampleForScenario(target);
      }
    } else if (isSample && pathname.startsWith('/app')) {
      handleRunSampleForScenario(scenarios[0] || SCENARIOS[0]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, search]);

  const handleStopAndAnalyze = useCallback(async () => {
    const capture = await voice.stopRecording();
    if (!capture) return;
    setSampleMedia(null);
    await runAnalysis({
      prompt: selectedScenario?.prompt || 'Explain clearly',
      category: selectedScenario?.category || 'Campus Placement',
      roleFocus: selectedScenario?.roleFocus || '',
      rawTranscript: capture.rawTranscript,
      cleanedTranscript: capture.cleanedTranscript,
      durationSec: capture.durationSec,
      silenceFreezes: capture.silenceFreezes,
      wordTimestamps: capture.wordTimestamps,
      attempt: attemptNumber,
    });
  }, [attemptNumber, runAnalysis, selectedScenario, voice]);

  const beginCapture = async (nextAttempt = 1, scenarioOverride = null) => {
    const activeScenario = scenarioOverride || selectedScenario;
    setErrorBanner('');
    setSampleMedia(null);
    setAttemptNumber(nextAttempt);
    if (nextAttempt === 1) {
      setAttempt1Analysis(null);
      setAttempt2Analysis(null);
    }
    setStep('capture');

    await voice.startRecording({
      prompt: activeScenario?.prompt || '',
      category: activeScenario?.category || 'Campus Placement',
      whisperMode: settings.whisperMode,
      cutMeOff: settings.cutMeOff,
      ttsModel: settings.ttsModel,
      speaker: settings.speaker,
      targetSec: nextAttempt === 2 ? 30 : activeScenario?.targetSec || 45,
      languageCode: settings.languageCode,
      dictionaryContext,
      onAutoTimerEnd: handleStopAndAnalyze,
    });
  };

  const handleFetchJobUrl = async () => {
    if (!jobUrl.trim()) return;
    setJobFetching(true);
    setJobFetchError('');
    setJobFetchSuccess('');
    try {
      const res = await fetch('/api/job-context', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobUrl: jobUrl.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data.fetched) {
        setJobFetchError(data.message || 'Could not extract job text automatically.');
      } else {
        setJobText(data.jobText);
        setJobFetchSuccess(data.message);
      }
    } catch (err) {
      setJobFetchError(err.message);
    } finally {
      setJobFetching(false);
    }
  };

  const handleExtractContext = async ({
    resumeText: rt = resumeText,
    fileBase64 = '',
    filename = '',
    contentType = 'application/pdf',
    fileSize = 0,
    fileError = '',
  } = {}) => {
    if (fileError) {
      setDocError(fileError);
      setErrorBanner(fileError);
      return;
    }
    setContextLoading(true);
    setDocError('');
    setErrorBanner('');
    try {
      const res = await fetch('/api/resume-context', {
        method: 'POST',
        headers: getSarvamHeaders(settings),
        body: JSON.stringify({
          resumeText: rt,
          fileBase64,
          filename,
          contentType,
          jobText,
          jobUrl,
          languageCode: settings.languageCode,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Could not sync Document AI context.');

      const effectiveResume = data.extractedResumeText || rt;
      if (effectiveResume) setResumeText(effectiveResume);
      setDictionaryContext(data.dictionaryContext || []);
      setContextSummary(data.summary || '');

      const nextDocMeta = filename
        ? {
            filename,
            fileSize,
            extractionSource: data.extractionSource || 'text',
            pagesProcessed: data.pagesProcessed ?? null,
          }
        : docMeta && !fileBase64
          ? docMeta
          : {
              filename: 'Synced Role & Notes Context',
              fileSize: 0,
              extractionSource: data.extractionSource || 'text',
              pagesProcessed: null,
            };
      setDocMeta(nextDocMeta);

      const customQs = (data.customQuestions || []).map((q) => ({
        ...q,
        isTailored: true,
        group: 'Tailored',
        tags: ['Document AI', 'Custom Drill'],
      }));
      const nextScenarios = [...customQs, ...SCENARIOS];
      setScenarios(nextScenarios);
      if (customQs[0]) {
        setSelectedScenario(customQs[0]);
        setActiveFilter('Tailored');
      }

      saveRoleProfile({
        jobUrl,
        jobText,
        resumeText: effectiveResume,
        contextSummary: data.summary || '',
        dictionaryContext: data.dictionaryContext || [],
        customQuestions: customQs,
        docMeta: nextDocMeta,
      });
    } catch (err) {
      const msg = err.message || 'Document context failed.';
      setDocError(msg);
      setErrorBanner(msg);
    } finally {
      setContextLoading(false);
    }
  };

  const handleLoadDemoProfile = async () => {
    setJobText(DEMO_JOB_TEXT);
    setResumeText(DEMO_RESUME_TEXT);
    await handleExtractContext({
      resumeText: DEMO_RESUME_TEXT,
      filename: 'Aarav_Kulkarni_Demo_Profile.pdf',
      fileSize: 28400,
    });
  };

  const handleClearProfile = () => {
    setJobUrl('');
    setJobText('');
    setResumeText('');
    setDictionaryContext([]);
    setContextSummary('');
    setDocMeta(null);
    setDocError('');
    setScenarios(SCENARIOS);
    setSelectedScenario(SCENARIOS[0]);
    setActiveFilter('All');
    clearRoleProfile();
  };

  const handleLaunchScenario = (item, { runSample = false } = {}) => {
    if (!item) return;
    setSelectedScenario(item);
    const suffix = runSample ? '&sample=1' : '';
    onNavigate(`/app?scenario=${encodeURIComponent(item.id)}${suffix}`);
  };

  const handleCreateShareCard = () => {
    const streakInfo = computeDailyStreak();
    const id = saveShareCard({
      scenarioTitle: selectedScenario?.title || selectedScenario?.category,
      category: selectedScenario?.category || 'Daily Clarity',
      languageCode: settings.languageCode,
      streakDays: Math.max(1, streakInfo.currentStreak || 1),
      attempt1: {
        durationSec: attempt1Analysis?.durationSec || 0,
        timeToPointSec: attempt1Analysis?.timeToPointSec || 0,
        crutchesPerMin: attempt1Analysis?.crutchesPerMin || 0,
        freezeCount: attempt1Analysis?.freezeCount || 0,
        wordsPerMin: attempt1Analysis?.wordsPerMin || 0,
        prismScore: attempt1Analysis?.prism?.clarityScore || 0,
        prism: attempt1Analysis?.prism || null,
        events: (attempt1Analysis?.events || []).slice(0, 14),
        keytermCoverage: attempt1Analysis?.keytermCoverage || null,
        rawTranscript: voice.rawTranscript || selectedScenario?.sampleRaw || '',
      },
      attempt2: {
        durationSec: attempt2Analysis?.durationSec || 0,
        timeToPointSec: attempt2Analysis?.timeToPointSec || 0,
        crutchesPerMin: attempt2Analysis?.crutchesPerMin || 0,
        freezeCount: attempt2Analysis?.freezeCount || 0,
        wordsPerMin: attempt2Analysis?.wordsPerMin || 0,
        prismScore: attempt2Analysis?.prism?.clarityScore || 0,
        prism: attempt2Analysis?.prism || null,
        keytermCoverage: attempt2Analysis?.keytermCoverage || null,
        cleanedTranscript: voice.cleanedTranscript || voice.rawTranscript || '',
      },
      anchorBeats: attempt1Analysis?.anchorBeats || [],
    });
    if (activeSessionIdRef.current) {
      attachShareIdToSession(activeSessionIdRef.current, id);
    }
    onNavigate(`/share/${id}`);
  };

  const activeAnalysis = attemptNumber === 2 ? attempt2Analysis : attempt1Analysis;

  return (
    <div className="fm-app">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-wrap items-center justify-between gap-x-3 sm:flex-nowrap sm:h-14">
          <div className="h-12 sm:h-auto flex items-center justify-between w-full sm:w-auto sm:justify-start sm:gap-4">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/');
              }}
              className="inline-flex items-center gap-2 text-sm font-semibold text-zinc-950 no-underline shrink-0"
            >
              <span className="w-2.5 h-2.5 rounded-full border-2 border-blue-600" />
              <span>Fluency Mirror</span>
            </a>

            <SarvamAttribution
              tone="dark"
              prefix="Powered by"
              size={11}
              className="hidden md:inline-flex pl-3 border-l border-slate-200/90"
              prefixClassName="text-[11px] text-slate-500"
            />

            <div className="flex items-center gap-2 sm:hidden shrink-0">
              <button
                type="button"
                onClick={() => setShowKeyPanel((v) => !v)}
                className="status-pill"
                title="Configure Sarvam AI Indus Key & Voice Settings"
              >
                <SarvamLogomark tone="dark" size={12} />
                <span className={`status-dot ${hasSarvamKey ? 'active' : 'fallback'}`} />
                <span>{hasSarvamKey ? 'Sarvam Live' : 'Zero-Key Mode'}</span>
              </button>
            </div>
          </div>

          <nav className="order-3 w-full border-t border-slate-200/70 py-1.5 flex items-center justify-between sm:order-none sm:w-auto sm:border-t-0 sm:py-0 sm:justify-start sm:gap-1 sm:mr-auto text-xs font-medium">
            {[
              { path: '/app', label: 'Studio' },
              { path: '/scenarios', label: 'Scenarios' },
              { path: '/dashboard', label: 'Progress' },
              { path: '/share/demo', label: 'Sample Card' },
            ].map((nav) => {
              const active = pathname.startsWith(nav.path);
              return (
                <a
                  key={nav.path}
                  href={nav.path}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(nav.path);
                  }}
                  className={`px-2 sm:px-2.5 py-1.5 rounded-md no-underline whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-zinc-900 text-white'
                      : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950'
                  }`}
                >
                  {nav.label}
                </a>
              );
            })}
          </nav>

          <div className="hidden sm:flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setShowGuide(true);
                saveOnboardingDismissed(false);
              }}
              className="btn btn-ghost btn-sm bg-white"
            >
              Guide
            </button>

            <button
              type="button"
              onClick={() => setShowKeyPanel((v) => !v)}
              className="status-pill"
              title="Configure Sarvam AI Indus Key & Voice Settings"
            >
              <SarvamLogomark tone="dark" size={13} />
              <span className={`status-dot ${hasSarvamKey ? 'active' : 'fallback'}`} />
              <span>{hasSarvamKey ? 'Sarvam Live' : 'Zero-Key Mode'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-7">
        <ApiKeyPanel
          isOpen={showKeyPanel}
          onClose={() => setShowKeyPanel(false)}
          settings={settings}
          onChange={handleUpdateSettings}
          envKeys={envKeys}
        />

        {pathname.startsWith('/dashboard') ? (
          <DashboardPage onNavigate={onNavigate} />
        ) : pathname.startsWith('/share') ? (
          <ShareCardPage
            shareId={pathname.replace(/^\/share\/?/, '') || 'demo'}
            onNavigate={onNavigate}
          />
        ) : pathname.startsWith('/scenarios') ? (
          <ScenariosPage
            scenarios={scenarios}
            selectedScenarioId={selectedScenario?.id}
            hasSarvamKey={hasSarvamKey}
            onOpenSettings={() => setShowKeyPanel(true)}
            dictionaryContext={dictionaryContext}
            resumeText={resumeText}
            onChangeResumeText={setResumeText}
            jobUrl={jobUrl}
            onChangeJobUrl={setJobUrl}
            jobText={jobText}
            onChangeJobText={setJobText}
            onFetchJobUrl={handleFetchJobUrl}
            jobFetching={jobFetching}
            jobFetchError={jobFetchError}
            jobFetchSuccess={jobFetchSuccess}
            onExtractContext={handleExtractContext}
            onLoadDemoProfile={handleLoadDemoProfile}
            contextLoading={contextLoading}
            contextSummary={contextSummary}
            docMeta={docMeta}
            docError={docError}
            onClearProfile={handleClearProfile}
            onLaunchScenario={handleLaunchScenario}
          />
        ) : (
          <>
            <OnboardingGuide
              isOpen={showGuide && step === 'setup' && !analyzing}
              onDismiss={() => {
                setShowGuide(false);
                saveOnboardingDismissed(true);
              }}
              onRunSampleDemo={() => handleRunSampleForScenario(selectedScenario)}
              onLoadDemoProfile={handleLoadDemoProfile}
              analyzing={analyzing}
              contextLoading={contextLoading}
              hasRoleContext={Boolean(dictionaryContext.length || resumeText || jobText)}
              hasSarvamKey={hasSarvamKey}
              onOpenSettings={() => setShowKeyPanel(true)}
            />

            <CrutchMemoryBar
              memory={crutchMemory}
              onReset={() => setCrutchMemory(clearCrutchMemory())}
            />

            {isWarmupMode && step === 'setup' && !analyzing && (
              <div className="mb-5 rounded-xl border border-blue-200 bg-gradient-to-r from-blue-50/90 to-slate-50 p-4 flex flex-wrap items-center justify-between gap-3 fade-in">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="badge bg-blue-600 text-white">60-Second Daily Warm-Up</span>
                    <span className="text-xs font-mono text-blue-800">30s Blind + 30s Crisp Re-Speak</span>
                  </div>
                  <p className="text-xs text-zinc-700">
                    Today&apos;s quick drill is pre-loaded below ({selectedScenario?.category}).
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsWarmupMode(false);
                      setSelectedScenario(SCENARIOS[0]);
                      onNavigate('/app');
                    }}
                    className="btn btn-ghost btn-sm bg-white"
                  >
                    Exit Warm-Up
                  </button>
                  <button
                    type="button"
                    onClick={() => beginCapture(1)}
                    className="btn btn-primary btn-sm"
                  >
                    Begin 30s Warm-Up Now -&gt;
                  </button>
                </div>
              </div>
            )}

            {errorBanner && <div className="alert alert-error mb-5">{errorBanner}</div>}

            {analyzing && (
              <div className="max-w-2xl mx-auto card p-6 sm:p-8 text-center space-y-2">
                <div className="text-base font-semibold text-zinc-900">
                  Analyzing with Saaras v4, Sarvam 105B &amp; Sarvam Prism…
                </div>
                <p className="text-xs text-zinc-500">
                  Mapping crutches, silence freezes, Anchor Beats, and calibrated rubric scores.
                </p>
              </div>
            )}

            {!analyzing && step === 'setup' && (
              <ScenarioSetup
                scenarios={scenarios}
                selectedScenario={selectedScenario}
                onSelectScenario={setSelectedScenario}
                activeFilter={activeFilter}
                onChangeFilter={setActiveFilter}
                whisperMode={settings.whisperMode}
                onToggleWhisperMode={(v) => handleUpdateSettings({ ...settings, whisperMode: v })}
                cutMeOff={settings.cutMeOff}
                onToggleCutMeOff={(v) => handleUpdateSettings({ ...settings, cutMeOff: v })}
                languageCode={settings.languageCode}
                onChangeLanguageCode={(v) => handleUpdateSettings({ ...settings, languageCode: v })}
                hasSarvamKey={hasSarvamKey}
                onOpenSettings={() => setShowKeyPanel(true)}
                onOpenScenarios={() => onNavigate('/scenarios')}
                dictionaryContext={dictionaryContext}
                resumeText={resumeText}
                onChangeResumeText={setResumeText}
                jobUrl={jobUrl}
                onChangeJobUrl={setJobUrl}
                jobText={jobText}
                onChangeJobText={setJobText}
                onFetchJobUrl={handleFetchJobUrl}
                jobFetching={jobFetching}
                jobFetchError={jobFetchError}
                jobFetchSuccess={jobFetchSuccess}
                onExtractContext={handleExtractContext}
                onLoadDemoProfile={handleLoadDemoProfile}
                contextLoading={contextLoading}
                contextSummary={contextSummary}
                docMeta={docMeta}
                docError={docError}
                onClearProfile={handleClearProfile}
                analyzing={analyzing}
                onStartSpeaking={() => beginCapture(1)}
                onRunSampleDemo={() => handleRunSampleForScenario(selectedScenario)}
              />
            )}

            {!analyzing && step === 'capture' && (
              <BlindCapture
                scenario={selectedScenario}
                attemptNumber={attemptNumber}
                whisperMode={settings.whisperMode}
                cutMeOff={settings.cutMeOff}
                status={voice.status}
                analyzing={analyzing}
                elapsedSec={voice.elapsedSec}
                volumeLevel={voice.volumeLevel}
                noiseWarning={voice.noiseWarning}
                liveNudge={voice.liveNudge}
                interruptionEvent={voice.interruptionEvent}
                silenceFreezes={voice.silenceFreezes}
                anchorBeats={attemptNumber === 2 ? attempt1Analysis?.anchorBeats || [] : []}
                captureError={voice.captureError}
                onStopAndAnalyze={handleStopAndAnalyze}
                onCancel={async () => {
                  await voice.stopRecording();
                  setStep(attemptNumber === 2 ? 'mirror' : 'setup');
                }}
              />
            )}

            {!analyzing && step === 'mirror' && activeAnalysis && (
              <div>
                {attemptNumber === 2 && (
                  <RespeakComparison
                    attempt1={attempt1Analysis}
                    attempt2={attempt2Analysis}
                    onCreateShareCard={handleCreateShareCard}
                  />
                )}
                <FluencyMirror
                  scenario={selectedScenario}
                  attemptNumber={attemptNumber}
                  analysis={activeAnalysis}
                  rawTranscript={sampleMedia ? selectedScenario?.sampleRaw : voice.rawTranscript}
                  cleanedTranscript={sampleMedia ? selectedScenario?.sampleClean : voice.cleanedTranscript}
                  audioUrl={sampleMedia ? sampleMedia.audioUrl : voice.audioUrl}
                  audioBase64={sampleMedia ? sampleMedia.audioBase64 : voice.audioBase64}
                  isSample={Boolean(sampleMedia)}
                  settings={settings}
                  hasRoleContext={Boolean(dictionaryContext.length || resumeText || jobText)}
                  dictionaryContext={dictionaryContext}
                  onStartRespeak={() => beginCapture(2)}
                  onPracticeFollowUp={(probe) => {
                    const defenseScenario = {
                      ...selectedScenario,
                      id: `probe-${Date.now()}`,
                      title: `Live 20s Defense · ${probe.focus || 'Counterpart Probe'}`,
                      prompt: probe.question,
                      targetSec: 20,
                    };
                    setSampleMedia(null);
                    setSelectedScenario(defenseScenario);
                    beginCapture(1, defenseScenario);
                  }}
                  onRetrySameAttempt={() => beginCapture(attemptNumber)}
                  onBackToSetup={() => {
                    setSampleMedia(null);
                    setStep('setup');
                  }}
                  onOpenSettings={() => setShowKeyPanel(true)}
                />
              </div>
            )}
          </>
        )}
      </main>

      <footer className="max-w-6xl mx-auto px-4 sm:px-6 pb-8 pt-2 fm-no-print">
        <div className="pt-5 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-3">
            <SarvamAttribution
              tone="dark"
              prefix="Fluency Mirror · Powered by"
              size={12}
              prefixClassName="text-slate-600"
            />
            <span className="hidden sm:inline text-slate-300">|</span>
            <span className="hidden sm:inline text-[11px] text-slate-500">
              Saaras v4 · Instant Voice Cloning · Bulbul v4 · Mayura Translate · Dictate · Sarvam 105B · Token Factory · Sarvam Prism · Document AI
            </span>
          </div>
          <SarvamMotif tone="dark" width={92} />
        </div>
      </footer>
    </div>
  );
}
