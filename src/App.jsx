import React, { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { SCENARIOS } from './data/scenarios.js';
import { DEMO_PACKS } from './data/demoPacks.js';
import { useVoiceSession } from './audio/useVoiceSession.js';
import { buildSampleCadenceWav, loadSpeechSampleAsWav } from './audio/wavUtils.js';
import { ApiKeyPanel } from './components/ApiKeyPanel.jsx';
import { ScenarioSetup } from './components/ScenarioSetup.jsx';
import { BlindCapture } from './components/BlindCapture.jsx';
import { FluencyMirror } from './components/FluencyMirror.jsx';
import { RespeakComparison } from './components/RespeakComparison.jsx';
import { CrutchMemoryBar } from './components/CrutchMemoryBar.jsx';
import { OnboardingGuide } from './components/OnboardingGuide.jsx';
import { QuickTourModal } from './components/QuickTourModal.jsx';
import { AudioAnalysisProgress } from './components/AudioAnalysisProgress.jsx';
import { DocumentSyncProgress } from './components/DocumentSyncProgress.jsx';
import { SarvamAttribution, SarvamLogomark, SarvamMotif } from './components/SarvamBrand.jsx';

const loadLandingPage = () => import('./pages/LandingPage.jsx').then((m) => ({ default: m.LandingPage }));
const loadScenariosPage = () => import('./pages/ScenariosPage.jsx').then((m) => ({ default: m.ScenariosPage }));
const loadDashboardPage = () => import('./pages/DashboardPage.jsx').then((m) => ({ default: m.DashboardPage }));
const loadShareCardPage = () => import('./pages/ShareCardPage.jsx').then((m) => ({ default: m.ShareCardPage }));
const loadPrivacyPage = () => import('./pages/PrivacyPage.jsx').then((m) => ({ default: m.PrivacyPage }));
const loadVoiceAgentSparring = () =>
  import('./components/VoiceAgentSparring.jsx').then((m) => ({ default: m.VoiceAgentSparring }));

const LandingPage = lazy(loadLandingPage);
const ScenariosPage = lazy(loadScenariosPage);
const DashboardPage = lazy(loadDashboardPage);
const ShareCardPage = lazy(loadShareCardPage);
const PrivacyPage = lazy(loadPrivacyPage);
const VoiceAgentSparring = lazy(loadVoiceAgentSparring);

function preloadAllRouteChunks() {
  loadLandingPage().catch(() => {});
  loadScenariosPage().catch(() => {});
  loadDashboardPage().catch(() => {});
  loadShareCardPage().catch(() => {});
  loadPrivacyPage().catch(() => {});
  loadVoiceAgentSparring().catch(() => {});
}

function preloadRouteByPath(path = '') {
  if (path.startsWith('/scenarios')) loadScenariosPage().catch(() => {});
  else if (path.startsWith('/dashboard')) loadDashboardPage().catch(() => {});
  else if (path.startsWith('/share')) loadShareCardPage().catch(() => {});
  else if (path.startsWith('/privacy')) loadPrivacyPage().catch(() => {});
  else if (path === '/' || !path) loadLandingPage().catch(() => {});
}

function RouteLoadingCard({ label = 'Loading view…' }) {
  return (
    <div className="max-w-3xl mx-auto my-8 card p-6 text-center text-xs text-slate-500 fade-in">
      {label}
    </div>
  );
}
import {
  attachShareIdToSession,
  clearAllLocalData,
  clearCrutchMemory,
  clearRoleProfile,
  clearSessions,
  clearShareCards,
  computeDailyStreak,
  getSarvamHeaders,
  hydrateStorageFromIndexedDb,
  loadCrutchMemory,
  loadCustomScenarios,
  loadOnboardingDismissed,
  loadRoleProfile,
  loadSettings,
  recordCrutchesToMemory,
  recordPracticeSession,
  saveCustomScenarios,
  saveOnboardingDismissed,
  saveRoleProfile,
  saveSettings,
  saveShareCard,
  updateSessionNotes,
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
  const [showQuickTour, setShowQuickTour] = useState(false);
  const [openSettingsTick, setOpenSettingsTick] = useState(0);

  const isWorkspaceRoute =
    loc.pathname.startsWith('/app') ||
    loc.pathname.startsWith('/scenarios') ||
    loc.pathname.startsWith('/dashboard') ||
    loc.pathname.startsWith('/share') ||
    loc.pathname.startsWith('/privacy');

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

  useEffect(() => {
    const timer =
      typeof window.requestIdleCallback === 'function'
        ? window.requestIdleCallback(() => preloadAllRouteChunks(), { timeout: 1400 })
        : setTimeout(preloadAllRouteChunks, 700);
    return () => {
      if (typeof window.cancelIdleCallback === 'function' && typeof timer === 'number') {
        window.cancelIdleCallback(timer);
      } else {
        clearTimeout(timer);
      }
    };
  }, []);

  const navigateTo = useCallback((target) => {
    const u = new URL(target, window.location.origin);
    const nextPath = u.pathname || '/';
    const nextSearch = u.search || '';
    if (window.location.pathname === nextPath && window.location.search === nextSearch) {
      return;
    }

    const prefersReduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const applyRouteChange = () => {
      window.history.pushState({}, '', `${nextPath}${nextSearch}`);
      setLoc({ pathname: nextPath, search: nextSearch });
      window.scrollTo(0, 0);
    };

    if (typeof document.startViewTransition === 'function' && !prefersReduced) {
      try {
        preloadRouteByPath(nextPath);
        document.startViewTransition(() => {
          flushSync(applyRouteChange);
        });
        return;
      } catch {
        // Fallback smoothly below
      }
    }
    applyRouteChange();
  }, []);

  const handleOpenTourSettings = useCallback(() => {
    if (!isWorkspaceRoute) {
      navigateTo('/app?settings=1');
      return;
    }
    setOpenSettingsTick((n) => n + 1);
  }, [isWorkspaceRoute, navigateTo]);

  if (!isWorkspaceRoute) {
    return (
      <>
        <Suspense fallback={<div className="min-h-screen bg-slate-50" />}>
          <LandingPage
            onNavigateApp={(p = '/app') => navigateTo(p)}
            onOpenTour={() => setShowQuickTour(true)}
          />
        </Suspense>
        <QuickTourModal
          isOpen={showQuickTour}
          onClose={() => setShowQuickTour(false)}
          onNavigate={navigateTo}
          onOpenSettings={handleOpenTourSettings}
        />
      </>
    );
  }

  return (
    <>
      <ProductWorkspace
        pathname={loc.pathname}
        search={loc.search}
        onNavigate={navigateTo}
        onOpenTour={() => setShowQuickTour(true)}
        openSettingsTick={openSettingsTick}
      />
      <QuickTourModal
        isOpen={showQuickTour}
        onClose={() => setShowQuickTour(false)}
        onNavigate={navigateTo}
        onOpenSettings={handleOpenTourSettings}
      />
    </>
  );
}

function ProductWorkspace({ pathname, search, onNavigate, onOpenTour, openSettingsTick = 0 }) {
  const [settings, setSettings] = useState(() => loadSettings());
  const [crutchMemory, setCrutchMemory] = useState(() => loadCrutchMemory());

  const initialRoleProfile = loadRoleProfile();
  const initialTailored = Array.isArray(initialRoleProfile.customQuestions)
    ? initialRoleProfile.customQuestions.map((q) => ({ ...q, isTailored: true }))
    : [];

  const [envKeys, setEnvKeys] = useState({ sarvam: false });
  const [showKeyPanel, setShowKeyPanel] = useState(false);
  const [settingsScrollTick, setSettingsScrollTick] = useState(0);
  const [settingsHighlighted, setSettingsHighlighted] = useState(false);
  const [showGuide, setShowGuide] = useState(() => !loadOnboardingDismissed());
  const [guideOpenOverride, setGuideOpenOverride] = useState(null); // null follows setup default; boolean overrides anywhere

  const [customScenarios, setCustomScenarios] = useState(() => loadCustomScenarios());
  const [tailoredScenarios, setTailoredScenarios] = useState(initialTailored);
  const scenarios = useMemo(
    () => [...customScenarios, ...tailoredScenarios, ...SCENARIOS],
    [customScenarios, tailoredScenarios]
  );
  const [selectedScenario, setSelectedScenario] = useState(
    () => customScenarios[0] || initialTailored[0] || SCENARIOS[0]
  );
  const [activeFilter, setActiveFilter] = useState(() =>
    initialTailored.length > 0 ? 'Tailored' : 'All'
  );
  const [localizedPrompt, setLocalizedPrompt] = useState(null);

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
  const [contextStage, setContextStage] = useState('document');
  const [contextOverlayOpen, setContextOverlayOpen] = useState(false);
  const [contextOverlayMeta, setContextOverlayMeta] = useState({
    filename: '',
    fileSize: 0,
    hasFile: false,
    startedAtMs: 0,
  });
  const [contextOverlayResult, setContextOverlayResult] = useState(null);
  const contextTimersRef = useRef([]);
  const contextCloseTimerRef = useRef(null);

  const [attempt1Analysis, setAttempt1Analysis] = useState(null);
  const [attempt2Analysis, setAttempt2Analysis] = useState(null);
  const [attempt1Transcripts, setAttempt1Transcripts] = useState({ raw: '', clean: '' });
  const [attempt2Transcripts, setAttempt2Transcripts] = useState({ raw: '', clean: '' });
  const [dictateNotesState, setDictateNotesState] = useState({ notesText: '', model: '' });
  const [defenseState, setDefenseState] = useState(null);
  const [inDefenseMode, setInDefenseMode] = useState(false);
  const [inVoiceAgentMode, setInVoiceAgentMode] = useState(false);
  const [voiceAgentOriginStep, setVoiceAgentOriginStep] = useState('mirror');
  const [sampleMedia, setSampleMedia] = useState(null);
  const [isSampleRun, setIsSampleRun] = useState(false);
  const [sampleSaved, setSampleSaved] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisStage, setAnalysisStage] = useState('stt');
  const [analysisMeta, setAnalysisMeta] = useState({
    startedAtMs: 0,
    audioDurationSec: 0,
    attemptLabel: 'Attempt 1',
    isSample: false,
  });
  const prismStageTimerRef = useRef(null);
  const [errorBanner, setErrorBanner] = useState('');
  const [isWarmupMode, setIsWarmupMode] = useState(false);
  const activeSessionIdRef = useRef('');
  const activeShareIdRef = useRef('');
  const sampleRunSeqRef = useRef(0);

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

  const openSettingsAndScroll = useCallback(() => {
    setShowKeyPanel(true);
    setSettingsScrollTick((n) => n + 1);
  }, []);

  useEffect(() => {
    if (openSettingsTick > 0) {
      openSettingsAndScroll();
    }
  }, [openSettingsTick, openSettingsAndScroll]);

  useEffect(() => {
    if (!search) return;
    const params = new URLSearchParams(search);
    if (params.get('settings') === '1') {
      openSettingsAndScroll();
    }
  }, [search, openSettingsAndScroll]);

  useEffect(() => {
    if (settingsScrollTick === 0 || !showKeyPanel) return;
    let rafId = 0;
    let clearTimer = 0;
    rafId = window.requestAnimationFrame(() => {
      const panel = document.getElementById('fm-capture-settings');
      if (!panel) return;
      const prefersReduced =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      panel.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'start' });
      try {
        panel.focus({ preventScroll: true });
      } catch {
        // Ignore non-focusable environments
      }
      setSettingsHighlighted(true);
      clearTimer = window.setTimeout(() => setSettingsHighlighted(false), 1200);
    });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      if (clearTimer) window.clearTimeout(clearTimer);
    };
  }, [settingsScrollTick, showKeyPanel]);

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
      isDefense = false,
      defenseMeta = null,
      defenseAudio = null,
    }) => {
      setAnalyzing(true);
      setErrorBanner('');
      const stageStart = Date.now();
      setAnalysisMeta((prev) => ({
        startedAtMs: !isSample && prev.startedAtMs > 0 ? prev.startedAtMs : stageStart,
        audioDurationSec: Number(durationSec) || prev.audioDurationSec || 0,
        attemptLabel: isDefense
          ? '20s Defense'
          : attempt === 2
            ? 'Attempt 2'
            : 'Attempt 1',
        isSample: Boolean(isSample),
      }));
      setAnalysisStage('llm');
      if (prismStageTimerRef.current) clearTimeout(prismStageTimerRef.current);
      prismStageTimerRef.current = setTimeout(() => {
        setAnalysisStage((cur) => (cur === 'llm' ? 'prism' : cur));
      }, 1300);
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

        if (!isSample) {
          const nextMem = recordCrutchesToMemory(data.events || []);
          setCrutchMemory(nextMem);
        }

        if (isDefense) {
          setDefenseState((prev) => ({
            ...(prev || {}),
            ...(defenseMeta || {}),
            analysis: data,
            rawTranscript,
            cleanedTranscript,
            audioUrl: defenseAudio?.audioUrl || '',
            audioBase64: defenseAudio?.audioBase64 || '',
            isSample,
          }));
          setInDefenseMode(true);
          setStep('mirror');
          return;
        }

        if (attempt === 1) {
          setAttempt1Analysis(data);
          setAttempt1Transcripts({ raw: rawTranscript, clean: cleanedTranscript });
          setDictateNotesState({ notesText: '', model: '' });
          activeShareIdRef.current = '';
          if (!isSample) {
            setIsSampleRun(false);
            setSampleSaved(false);
            const nextSessId = `sess_${Date.now().toString(36)}`;
            activeSessionIdRef.current = nextSessId;
            recordPracticeSession({
              id: nextSessId,
              scenarioId: selectedScenario?.id,
              scenarioTitle: selectedScenario?.title || category,
              category,
              languageCode: settings.languageCode,
              anchorBeats: data.anchorBeats || [],
              tightenedScript: data.tightenedScript || '',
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
          setAttempt2Transcripts({ raw: rawTranscript, clean: cleanedTranscript });
          if (!isSample) {
            setIsSampleRun(false);
            setSampleSaved(false);
            const sessId = activeSessionIdRef.current || `sess_${Date.now().toString(36)}`;
            activeSessionIdRef.current = sessId;
            const beats = attempt1Analysis?.anchorBeats || data.anchorBeats || [];
            const script = attempt1Analysis?.tightenedScript || data.tightenedScript || '';
            const streakInfo = computeDailyStreak();
            const autoShareId = saveShareCard({
              id: activeShareIdRef.current || undefined,
              scenarioTitle: selectedScenario?.title || category,
              category: category || 'Daily Clarity',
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
                rawTranscript: attempt1Transcripts.raw || selectedScenario?.sampleRaw || '',
              },
              attempt2: {
                durationSec: data.durationSec || 0,
                timeToPointSec: data.timeToPointSec || 0,
                crutchesPerMin: data.crutchesPerMin || 0,
                freezeCount: data.freezeCount || 0,
                wordsPerMin: data.wordsPerMin || 0,
                prismScore: data.prism?.clarityScore || 0,
                prism: data.prism || null,
                keytermCoverage: data.keytermCoverage || null,
                cleanedTranscript: cleanedTranscript || rawTranscript || '',
              },
              anchorBeats: beats,
              tightenedScript: script,
              dictateNotes: dictateNotesState.notesText || '',
              dictateModel: dictateNotesState.model || '',
            });
            activeShareIdRef.current = autoShareId;
            recordPracticeSession({
              id: sessId,
              scenarioId: selectedScenario?.id,
              scenarioTitle: selectedScenario?.title || category,
              category,
              languageCode: settings.languageCode,
              shareId: autoShareId,
              anchorBeats: beats,
              tightenedScript: script,
              dictateNotes: dictateNotesState.notesText || '',
              dictateModel: dictateNotesState.model || '',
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
        }
        if (prismStageTimerRef.current) {
          clearTimeout(prismStageTimerRef.current);
          prismStageTimerRef.current = null;
        }
        setAnalysisStage('complete');
        await new Promise((r) => setTimeout(r, 220));
        setStep('mirror');
      } catch (err) {
        if (prismStageTimerRef.current) {
          clearTimeout(prismStageTimerRef.current);
          prismStageTimerRef.current = null;
        }
        setErrorBanner(err.message || 'Could not run fluency analysis.');
      } finally {
        if (prismStageTimerRef.current) {
          clearTimeout(prismStageTimerRef.current);
          prismStageTimerRef.current = null;
        }
        setAnalyzing(false);
        setAnalysisMeta((prev) => ({ ...prev, startedAtMs: 0 }));
      }
    },
    [
      attempt1Analysis,
      attempt1Transcripts.raw,
      dictateNotesState.model,
      dictateNotesState.notesText,
      dictionaryContext,
      jobText,
      jobUrl,
      resumeText,
      selectedScenario,
      settings,
    ]
  );

  const runSampleProgressSequence = useCallback(async (runId, { audioDurationSec = 0, attemptLabel = 'Attempt 1' } = {}) => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const isStale = () => sampleRunSeqRef.current !== runId;

    setAnalysisMeta({
      startedAtMs: Date.now(),
      audioDurationSec: Number(audioDurationSec) || 0,
      attemptLabel,
      isSample: true,
    });
    setAnalyzing(true);
    setAnalysisStage('stt');
    await wait(prefersReduced ? 100 : 600);
    if (isStale()) return false;

    setAnalysisStage('llm');
    await wait(prefersReduced ? 100 : 750);
    if (isStale()) return false;

    setAnalysisStage('prism');
    await wait(prefersReduced ? 100 : 700);
    if (isStale()) return false;

    setAnalysisStage('complete');
    await wait(prefersReduced ? 80 : 300);
    return !isStale();
  }, []);

  const handleRunSampleForScenario = useCallback(
    async (sc, { attempt = 1 } = {}) => {
      const target = sc || selectedScenario || SCENARIOS[0];
      const pack = DEMO_PACKS[target.id] || null;
      const runId = ++sampleRunSeqRef.current;
      setGuideOpenOverride(false);
      setInDefenseMode(false);
      setDefenseState(null);
      setSelectedScenario(target);
      setIsSampleRun(true);
      setSampleSaved(false);
      if (!pathname.startsWith('/app')) {
        onNavigate('/app');
      }

      if (attempt === 2) {
        setErrorBanner('');
        setAttemptNumber(2);
        const crispUrl =
          target.sampleCrispAudioUrl ||
          (SCENARIOS.some((s) => s.id === target.id)
            ? `/assets/samples/${target.id}-crisp.mp3`
            : '');

        if (pack?.attempt2Analysis) {
          try {
            const mediaPromise = loadSpeechSampleAsWav(crispUrl, {
              durationSec: pack.attempt2Analysis.durationSec || 12.5,
              pauses: false,
              freezeWindows: [],
            });
            const [media, ok] = await Promise.all([
              mediaPromise,
              runSampleProgressSequence(runId, {
                audioDurationSec: pack.attempt2Analysis.durationSec || 12.5,
                attemptLabel: 'Sample Attempt 2',
              }),
            ]);
            if (!ok || sampleRunSeqRef.current !== runId) return;
            setSampleMedia(media);
            setAttempt2Analysis(pack.attempt2Analysis);
            setAttempt2Transcripts({
              raw: target.sampleClean || '',
              clean: target.sampleClean || '',
            });
            setStep('mirror');
          } catch (err) {
            if (sampleRunSeqRef.current === runId) {
              setErrorBanner(err.message || 'Could not load sample Attempt 2.');
            }
          } finally {
            if (sampleRunSeqRef.current === runId) {
              setAnalyzing(false);
              setAnalysisMeta((prev) => ({ ...prev, startedAtMs: 0 }));
            }
          }
          return;
        }

        setAnalyzing(true);
        try {
          const media = await loadSpeechSampleAsWav(crispUrl, {
            durationSec: 12.5,
            pauses: false,
            freezeWindows: [],
          });
          const targetDur = media.durationSec || 12.5;
          setSampleMedia(media);

          let rawText = target.sampleClean || '';
          let cleanText = target.sampleClean || '';
          let sttWords = [];

          if (media.isRealSpeech && media.audioBase64) {
            try {
              const sttRes = await fetch('/api/sarvam/stt', {
                method: 'POST',
                headers: getSarvamHeaders(settings),
                body: JSON.stringify({
                  audioBase64: media.audioBase64,
                  languageCode: settings.languageCode,
                  keyterms: dictionaryContext,
                }),
              });
              if (sttRes.ok) {
                const sttData = await sttRes.json();
                if (sttData.rawTranscript?.trim()) rawText = sttData.rawTranscript.trim();
                if (sttData.cleanedTranscript?.trim()) cleanText = sttData.cleanedTranscript.trim();
                if (Array.isArray(sttData.words)) sttWords = sttData.words;
              }
            } catch {
              // Keep deterministic sampleClean when STT is unavailable offline.
            }
          }

          await runAnalysis({
            prompt: target.prompt,
            category: target.category,
            roleFocus: target.roleFocus,
            rawTranscript: rawText,
            cleanedTranscript: cleanText || rawText,
            durationSec: targetDur,
            silenceFreezes: [],
            wordTimestamps: sttWords,
            attempt: 2,
            isSample: true,
          });
        } catch (err) {
          setErrorBanner(err.message || 'Could not simulate Attempt 2 re-speak.');
          setAnalyzing(false);
        }
        return;
      }

      setAttemptNumber(1);
      setAttempt2Analysis(null);
      setAttempt2Transcripts({ raw: '', clean: '' });
      setDictateNotesState({ notesText: '', model: '' });
      activeSessionIdRef.current = '';
      activeShareIdRef.current = '';
      const rawUrl =
        target.sampleRawAudioUrl ||
        (SCENARIOS.some((s) => s.id === target.id)
          ? `/assets/samples/${target.id}-raw.mp3`
          : '');
      const targetFreezes = target.sampleFreezes || [{ startSec: 7.2, durationSec: 1.7 }];

      if (pack?.attempt1Analysis) {
        try {
          const mediaPromise = loadSpeechSampleAsWav(rawUrl, {
            durationSec: target.sampleDurationSec || 19,
            pauses: true,
            freezeWindows: targetFreezes,
          });
          const [media, ok] = await Promise.all([
            mediaPromise,
            runSampleProgressSequence(runId, {
              audioDurationSec: target.sampleDurationSec || 19,
              attemptLabel: 'Sample Attempt 1',
            }),
          ]);
          if (!ok || sampleRunSeqRef.current !== runId) return;
          setSampleMedia(media);
          setAttempt1Analysis(pack.attempt1Analysis);
          setAttempt1Transcripts({ raw: target.sampleRaw, clean: target.sampleClean });
          setStep('mirror');
        } catch (err) {
          if (sampleRunSeqRef.current === runId) {
            setErrorBanner(err.message || 'Could not load sample Attempt 1.');
          }
        } finally {
          if (sampleRunSeqRef.current === runId) {
            setAnalyzing(false);
            setAnalysisMeta((prev) => ({ ...prev, startedAtMs: 0 }));
          }
        }
        return;
      }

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
    [dictionaryContext, onNavigate, pathname, runAnalysis, runSampleProgressSequence, selectedScenario, settings]
  );

  const handleSaveSampleToProgress = useCallback(() => {
    if (!attempt1Analysis) return;
    const nextMem = recordCrutchesToMemory(attempt1Analysis.events || []);
    setCrutchMemory(nextMem);

    const category = selectedScenario?.category || 'Daily Clarity';
    const sessId = activeSessionIdRef.current || `sess_${Date.now().toString(36)}`;
    activeSessionIdRef.current = sessId;
    const beats = attempt1Analysis?.anchorBeats || attempt2Analysis?.anchorBeats || [];
    const script = attempt1Analysis?.tightenedScript || attempt2Analysis?.tightenedScript || '';

    let autoShareId = activeShareIdRef.current || '';
    if (attempt2Analysis) {
      const streakInfo = computeDailyStreak();
      autoShareId = saveShareCard({
        id: autoShareId || undefined,
        scenarioTitle: selectedScenario?.title || category,
        category,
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
          rawTranscript: attempt1Transcripts.raw || selectedScenario?.sampleRaw || '',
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
          cleanedTranscript: attempt2Transcripts.clean || selectedScenario?.sampleClean || '',
        },
        anchorBeats: beats,
        tightenedScript: script,
        dictateNotes: dictateNotesState.notesText || '',
        dictateModel: dictateNotesState.model || '',
      });
      activeShareIdRef.current = autoShareId;
    }

    recordPracticeSession({
      id: sessId,
      scenarioId: selectedScenario?.id,
      scenarioTitle: selectedScenario?.title || category,
      category,
      languageCode: settings.languageCode,
      shareId: autoShareId || undefined,
      anchorBeats: beats,
      tightenedScript: script,
      dictateNotes: dictateNotesState.notesText || '',
      dictateModel: dictateNotesState.model || '',
      attempt1: {
        timeToPointSec: attempt1Analysis?.timeToPointSec || 0,
        crutchesPerMin: attempt1Analysis?.crutchesPerMin || 0,
        freezeCount: attempt1Analysis?.freezeCount || 0,
        prismScore: attempt1Analysis?.prism?.clarityScore || 0,
      },
      ...(attempt2Analysis
        ? {
            attempt2: {
              timeToPointSec: attempt2Analysis?.timeToPointSec || 0,
              crutchesPerMin: attempt2Analysis?.crutchesPerMin || 0,
              freezeCount: attempt2Analysis?.freezeCount || 0,
              prismScore: attempt2Analysis?.prism?.clarityScore || 0,
            },
          }
        : {}),
    });
    setSampleSaved(true);
  }, [
    attempt1Analysis,
    attempt1Transcripts.raw,
    attempt2Analysis,
    attempt2Transcripts.clean,
    dictateNotesState.model,
    dictateNotesState.notesText,
    selectedScenario,
    settings.languageCode,
  ]);

  useEffect(() => {
    const params = new URLSearchParams(search || '');
    const scId = params.get('scenario');
    const isSample = params.get('sample') === '1';
    const isWarmup = params.get('warmup') === '1';
    const wantSettings = params.get('settings') === '1';

    if (wantSettings) {
      setShowKeyPanel(true);
    }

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
      const flagshipSample =
        scenarios.find((s) => s.id === 'placement-project') ||
        scenarios.find((s) => Boolean(s.sampleRawAudioUrl)) ||
        SCENARIOS[0];
      handleRunSampleForScenario(flagshipSample);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, search]);

  const handleStopAndAnalyze = useCallback(async () => {
    setAnalysisMeta({
      startedAtMs: Date.now(),
      audioDurationSec: Number(voice.elapsedSec) || 0,
      attemptLabel: inDefenseMode ? '20s Defense' : attemptNumber === 2 ? 'Attempt 2' : 'Attempt 1',
      isSample: false,
    });
    setAnalysisStage('stt');
    const capture = await voice.stopRecording();
    if (!capture) {
      setAnalysisMeta((prev) => ({ ...prev, startedAtMs: 0 }));
      return;
    }
    if (inDefenseMode && defenseState?.scenario) {
      await runAnalysis({
        prompt: defenseState.scenario.prompt,
        category: defenseState.scenario.category,
        roleFocus: 'Answer the counterpart follow-up directly in under 20 seconds with one concrete number or proof.',
        rawTranscript: capture.rawTranscript,
        cleanedTranscript: capture.cleanedTranscript,
        durationSec: capture.durationSec,
        silenceFreezes: capture.silenceFreezes,
        wordTimestamps: capture.wordTimestamps,
        attempt: 1,
        isDefense: true,
        defenseMeta: { scenario: defenseState.scenario, focus: defenseState.focus, question: defenseState.question },
        defenseAudio: { audioUrl: capture.audioUrl, audioBase64: capture.audioBase64 },
      });
      return;
    }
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
  }, [attemptNumber, defenseState, inDefenseMode, runAnalysis, selectedScenario, voice]);

  const beginCapture = async (nextAttempt = 1, scenarioOverride = null, { isDefense = false, defenseFocus = '' } = {}) => {
    const activeScenario = scenarioOverride || selectedScenario;
    setErrorBanner('');

    if (isDefense) {
      setDefenseState({
        focus: defenseFocus || 'Counterpart Probe',
        question: activeScenario?.prompt || '',
        scenario: activeScenario,
        analysis: null,
        rawTranscript: '',
        cleanedTranscript: '',
        audioUrl: '',
        audioBase64: '',
      });
      setInDefenseMode(true);
    } else {
      setInDefenseMode(false);
      setDefenseState(null);
      setSampleMedia(null);
      setIsSampleRun(false);
      setSampleSaved(false);
      setAttemptNumber(nextAttempt);
      if (nextAttempt === 1) {
        setAttempt1Analysis(null);
        setAttempt2Analysis(null);
        setAttempt1Transcripts({ raw: '', clean: '' });
        setAttempt2Transcripts({ raw: '', clean: '' });
      }
    }
    setStep('capture');

    await voice.startRecording({
      prompt: activeScenario?.prompt || '',
      category: activeScenario?.category || 'Campus Placement',
      whisperMode: settings.whisperMode,
      cutMeOff: settings.cutMeOff,
      ttsModel: settings.ttsModel,
      speaker: settings.speaker,
      targetSec: isDefense ? 20 : nextAttempt === 2 ? 30 : activeScenario?.targetSec || 45,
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
    contextTimersRef.current.forEach((t) => clearTimeout(t));
    contextTimersRef.current = [];
    if (contextCloseTimerRef.current) {
      clearTimeout(contextCloseTimerRef.current);
      contextCloseTimerRef.current = null;
    }
    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    setContextOverlayResult(null);
    setContextOverlayMeta({
      filename: filename || 'Role & Notes Context',
      fileSize: Number(fileSize) || 0,
      hasFile: Boolean(fileBase64 || filename),
      startedAtMs: Date.now(),
    });
    setContextStage('document');
    setContextOverlayOpen(true);

    const tKeyterms = setTimeout(() => {
      setContextStage((prev) => (prev === 'document' ? 'keyterms' : prev));
    }, prefersReduced ? 120 : 850);
    const tScenarios = setTimeout(() => {
      setContextStage((prev) => (prev === 'complete' ? prev : 'scenarios'));
    }, prefersReduced ? 240 : 1850);
    contextTimersRef.current = [tKeyterms, tScenarios];

    let succeeded = false;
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
      setTailoredScenarios(customQs);
      if (customQs[0]) {
        setSelectedScenario(customQs[0]);
        setLocalizedPrompt(null);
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

      succeeded = true;
      contextTimersRef.current.forEach((t) => clearTimeout(t));
      contextTimersRef.current = [];
      setContextOverlayResult({
        keyterms: data.dictionaryContext || [],
        drillCount: customQs.length,
        drillTitles: customQs.map((q) => q.title),
      });
      setContextStage('complete');
      contextCloseTimerRef.current = setTimeout(() => {
        setContextOverlayOpen(false);
        contextCloseTimerRef.current = null;
      }, prefersReduced ? 500 : 1450);
    } catch (err) {
      contextTimersRef.current.forEach((t) => clearTimeout(t));
      contextTimersRef.current = [];
      setContextOverlayOpen(false);
      const msg = err.message || 'Document context failed.';
      setDocError(msg);
      setErrorBanner(msg);
    } finally {
      if (!succeeded) {
        contextTimersRef.current.forEach((t) => clearTimeout(t));
        contextTimersRef.current = [];
      }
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
    setTailoredScenarios([]);
    setSelectedScenario(customScenarios[0] || SCENARIOS[0]);
    setLocalizedPrompt(null);
    setActiveFilter('All');
    clearRoleProfile();
  };

  const handleSelectScenario = (item) => {
    setSelectedScenario(item);
    if (localizedPrompt?.scenarioId !== item?.id) {
      setLocalizedPrompt(null);
    }
  };

  const handleCreateCustomScenario = ({
    title = '',
    prompt = '',
    category = 'Tough Everyday Conversation',
    targetSec = 45,
    startImmediately = false,
  }) => {
    const cleanPrompt = String(prompt || '').trim();
    if (!cleanPrompt) return;
    const words = cleanPrompt.split(/\s+/).filter(Boolean);
    const derivedTitle =
      String(title || '').trim() ||
      `${words.slice(0, 5).join(' ')}${words.length > 5 ? '…' : ''}`;
    const isCareer = ['Campus Placement', 'US Client Standup', 'HR Behavioral'].includes(category);
    const created = {
      id: `custom_${Date.now().toString(36)}`,
      isCustom: true,
      category,
      group: isCareer ? 'Career' : 'Everyday',
      targetSec: Number(targetSec) || 45,
      tags: ['Custom', category],
      title: derivedTitle,
      prompt: cleanPrompt,
      roleFocus: 'State your direct point in sentence one, then back it up with one concrete detail or next step.',
    };
    const nextList = [created, ...customScenarios].slice(0, 12);
    setCustomScenarios(nextList);
    saveCustomScenarios(nextList);
    setSelectedScenario(created);
    setLocalizedPrompt(null);
    setActiveFilter('All');

    if (startImmediately) {
      if (!pathname.startsWith('/app')) onNavigate('/app');
      beginCapture(1, created);
    }
  };

  const handleDeleteCustomScenario = (id) => {
    const nextList = customScenarios.filter((c) => c.id !== id);
    setCustomScenarios(nextList);
    saveCustomScenarios(nextList);
    if (selectedScenario?.id === id) {
      setSelectedScenario(nextList[0] || tailoredScenarios[0] || SCENARIOS[0]);
      setLocalizedPrompt(null);
    }
  };

  const handleLocalizePrompt = async (targetLang = 'hi-IN', roman = false) => {
    const target = selectedScenario;
    if (!target?.prompt) return;
    setLocalizedPrompt({
      scenarioId: target.id,
      targetLang,
      roman,
      loading: true,
      translatedPrompt: '',
      model: '',
      notice: '',
      error: '',
    });
    try {
      const res = await fetch('/api/sarvam/translate', {
        method: 'POST',
        headers: getSarvamHeaders(settings),
        body: JSON.stringify({
          text: target.prompt,
          anchorBeats: target.roleFocus ? [target.roleFocus] : [],
          sourceLanguageCode: 'en-IN',
          targetLanguageCode: targetLang,
          mode: 'modern-colloquial',
          outputScript: roman ? 'roman' : null,
          model: 'mayura:v1',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Could not translate prompt.');
      setLocalizedPrompt({
        scenarioId: target.id,
        targetLang,
        roman,
        loading: false,
        translatedPrompt: data.translatedText || target.prompt,
        translatedRoleFocus: data.translatedBeats?.[0] || '',
        model: data.model || 'mayura:v1',
        notice: data.notice || '',
        error: '',
      });
    } catch (err) {
      setLocalizedPrompt({
        scenarioId: target.id,
        targetLang,
        roman,
        loading: false,
        translatedPrompt: '',
        error: err?.message || 'Unable to translate prompt right now.',
      });
    }
  };

  const handleLaunchScenario = (item, { runSample = false } = {}) => {
    if (!item) return;
    setSelectedScenario(item);
    setLocalizedPrompt(null);
    const suffix = runSample ? '&sample=1' : '';
    onNavigate(`/app?scenario=${encodeURIComponent(item.id)}${suffix}`);
  };

  const handleCreateShareCard = () => {
    const streakInfo = computeDailyStreak();
    const id = saveShareCard({
      id: activeShareIdRef.current || undefined,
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
        rawTranscript: attempt1Transcripts.raw || selectedScenario?.sampleRaw || '',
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
        cleanedTranscript:
          attempt2Transcripts.clean ||
          attempt2Transcripts.raw ||
          voice.cleanedTranscript ||
          voice.rawTranscript ||
          selectedScenario?.sampleClean ||
          '',
      },
      anchorBeats: attempt1Analysis?.anchorBeats || [],
      tightenedScript: attempt1Analysis?.tightenedScript || '',
      dictateNotes: dictateNotesState.notesText || '',
      dictateModel: dictateNotesState.model || '',
    });
    activeShareIdRef.current = id;
    if (activeSessionIdRef.current) {
      attachShareIdToSession(activeSessionIdRef.current, id);
    }
    onNavigate(`/share/${id}`);
  };

  const activeAnalysis =
    inDefenseMode && defenseState?.analysis
      ? defenseState.analysis
      : attemptNumber === 2
        ? attempt2Analysis
        : attempt1Analysis;

  const activeMirrorRaw =
    inDefenseMode && defenseState?.analysis
      ? defenseState.rawTranscript
      : attemptNumber === 2
        ? attempt2Transcripts.raw || (sampleMedia ? selectedScenario?.sampleClean : voice.rawTranscript)
        : attempt1Transcripts.raw || (sampleMedia ? selectedScenario?.sampleRaw : voice.rawTranscript);

  const activeMirrorClean =
    inDefenseMode && defenseState?.analysis
      ? defenseState.cleanedTranscript
      : attemptNumber === 2
        ? attempt2Transcripts.clean || (sampleMedia ? selectedScenario?.sampleClean : voice.cleanedTranscript)
        : attempt1Transcripts.clean || (sampleMedia ? selectedScenario?.sampleClean : voice.cleanedTranscript);

  const activeMirrorAudioUrl =
    inDefenseMode && defenseState?.analysis
      ? defenseState.audioUrl
      : sampleMedia
        ? sampleMedia.audioUrl
        : voice.audioUrl;

  const isOnAppStudio = pathname.startsWith('/app');
  const isGuideVisible =
    !analyzing &&
    (guideOpenOverride !== null ? guideOpenOverride : isOnAppStudio && step === 'setup' && showGuide);

  const handleReturnToPracticeDrills = async () => {
    if (step === 'capture') {
      await voice.stopRecording();
    }
    setInDefenseMode(false);
    setInVoiceAgentMode(false);
    setSampleMedia(null);
    setStep('setup');
    if (!pathname.startsWith('/app') || search) {
      onNavigate('/app');
    }
  };

  const handleToggleHowItWorks = () => {
    const next = !isGuideVisible;
    setGuideOpenOverride(next);
    if (!next && isOnAppStudio && step === 'setup') {
      setShowGuide(false);
      saveOnboardingDismissed(true);
    } else if (next) {
      setShowGuide(true);
      saveOnboardingDismissed(false);
    }
  };

  const currentCrumbLabel = pathname.startsWith('/scenarios')
    ? 'Scenarios'
    : pathname.startsWith('/dashboard')
      ? 'Progress'
      : pathname.startsWith('/share')
        ? 'Share Card'
        : pathname.startsWith('/privacy')
          ? 'Privacy Policy'
          : inVoiceAgentMode
          ? 'Live Voice Agent'
          : inDefenseMode
            ? '20s Live Defense'
            : step === 'capture'
            ? `Blind Capture · Attempt ${attemptNumber}`
            : step === 'mirror'
              ? `Attempt ${attemptNumber} Mirror`
              : null;

  const activeMirrorAudioBase64 =
    inDefenseMode && defenseState?.analysis
      ? defenseState.audioBase64
      : sampleMedia
        ? sampleMedia.audioBase64
        : voice.audioBase64;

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
              className="inline-flex items-center gap-2 text-sm font-semibold text-slate-950 no-underline shrink-0"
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
                onClick={() => {
                  if (showKeyPanel) {
                    setShowKeyPanel(false);
                  } else {
                    openSettingsAndScroll();
                  }
                }}
                className="status-pill"
                title="Configure Sarvam AI Indus Key & Voice Settings"
              >
                <SarvamLogomark tone="dark" size={12} />
                <span className={`status-dot ${hasSarvamKey ? 'active' : 'fallback'}`} />
                <span>{hasSarvamKey ? 'Sarvam Live' : 'Settings'}</span>
              </button>
            </div>
          </div>

          <nav className="order-3 w-full border-t border-slate-200/70 py-1.5 flex items-center justify-between gap-1 sm:order-none sm:w-auto sm:border-t-0 sm:py-0 sm:justify-start sm:gap-1 sm:ml-3 sm:mr-auto text-xs font-medium">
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
                  onMouseEnter={() => preloadRouteByPath(nav.path)}
                  onFocus={() => preloadRouteByPath(nav.path)}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(nav.path);
                  }}
                  className={`flex-1 sm:flex-none inline-flex items-center justify-center min-h-[38px] sm:min-h-0 px-2 sm:px-2.5 py-1.5 rounded-md no-underline whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950'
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
              onClick={() => onOpenTour?.()}
              className="btn btn-ghost btn-sm bg-white"
              title="Open 30-second interactive site walkthrough"
            >
              Quick Tour
            </button>

            <button
              type="button"
              onClick={() => {
                if (showKeyPanel) {
                  setShowKeyPanel(false);
                } else {
                  openSettingsAndScroll();
                }
              }}
              className="status-pill"
              title="Configure Sarvam AI Indus Key & Voice Settings"
            >
              <SarvamLogomark tone="dark" size={13} />
              <span className={`status-dot ${hasSarvamKey ? 'active' : 'fallback'}`} />
              <span>{hasSarvamKey ? 'Sarvam Live' : 'Engine Settings'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-7">
        {/* Top Workspace Redirection & Quick-Help Bar */}
        <div className="mb-5 pb-3.5 border-b border-slate-200/80 fm-no-print">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <nav
              aria-label="Workspace breadcrumb navigation"
              className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-[13px] min-w-0"
            >
              <button
                type="button"
                onClick={handleReturnToPracticeDrills}
                className="inline-flex items-center gap-1 font-medium text-slate-700 hover:text-slate-950 transition-colors"
              >
                <span aria-hidden="true">&larr;</span>
                <span>Back to Practice Drills</span>
              </button>
              <span className="text-slate-300 select-none" aria-hidden="true">/</span>
              <a
                href="/"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/');
                }}
                className="font-medium text-slate-600 hover:text-slate-950 no-underline transition-colors"
              >
                Overview
              </a>
              {currentCrumbLabel && (
                <>
                  <span className="text-slate-300 select-none" aria-hidden="true">/</span>
                  <span className="font-medium text-slate-600 truncate max-w-[200px] sm:max-w-none">
                    {currentCrumbLabel}
                  </span>
                </>
              )}
            </nav>

            <button
              type="button"
              aria-expanded={isGuideVisible}
              onClick={handleToggleHowItWorks}
              className={`inline-flex items-center gap-1.5 rounded-full min-h-[36px] sm:min-h-0 px-3.5 py-1.5 text-xs font-medium border shadow-sm transition-all shrink-0 ml-auto sm:ml-0 ${
                isGuideVisible
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200/90 hover:border-slate-300 hover:text-slate-950'
              }`}
            >
              <span className="font-semibold" aria-hidden="true">?</span>
              <span>Page Guide</span>
            </button>
          </div>

          {isOnAppStudio && (
            <div className="mt-2.5">
              <h1 className="text-2xl sm:text-[28px] font-bold text-slate-950 tracking-tight leading-tight">
                Fluency Mirror
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                Think clearly. Speak precisely.
              </p>
            </div>
          )}
        </div>

        <OnboardingGuide
          isOpen={isGuideVisible}
          pathname={pathname}
          onNavigate={onNavigate}
          onOpenTour={onOpenTour}
          onDismiss={() => {
            setGuideOpenOverride(false);
            setShowGuide(false);
            saveOnboardingDismissed(true);
          }}
          onRunSampleDemo={() => handleRunSampleForScenario(selectedScenario)}
          onLoadDemoProfile={handleLoadDemoProfile}
          analyzing={analyzing}
          contextLoading={contextLoading}
          hasRoleContext={Boolean(dictionaryContext.length || resumeText || jobText)}
          hasSarvamKey={hasSarvamKey}
          onOpenSettings={openSettingsAndScroll}
        />

        <ApiKeyPanel
          isOpen={showKeyPanel}
          highlighted={settingsHighlighted}
          onClose={() => setShowKeyPanel(false)}
          settings={settings}
          onChange={handleUpdateSettings}
          envKeys={envKeys}
          dictionaryContext={dictionaryContext}
          onNavigate={onNavigate}
        />

        <div
          key={
            pathname.startsWith('/dashboard')
              ? 'route-dashboard'
              : pathname.startsWith('/share')
                ? 'route-share'
                : pathname.startsWith('/scenarios')
                  ? 'route-scenarios'
                  : pathname.startsWith('/privacy')
                    ? 'route-privacy'
                    : `studio-${inVoiceAgentMode ? 'agent' : analyzing || (step === 'capture' && voice.status === 'finalizing') ? 'analyzing' : step}`
          }
          className="fm-route-fade"
        >
        {pathname.startsWith('/dashboard') ? (
          <Suspense fallback={<RouteLoadingCard label="Loading Spoken Clarity Progress…" />}>
            <DashboardPage onNavigate={onNavigate} />
          </Suspense>
        ) : pathname.startsWith('/privacy') ? (
          <Suspense fallback={<RouteLoadingCard label="Loading Privacy Policy…" />}>
            <PrivacyPage
              onNavigate={onNavigate}
              onClearHistoryAndCards={() => {
                clearSessions();
                clearShareCards();
                setCrutchMemory(clearCrutchMemory());
              }}
              onClearProfileContext={() => {
                handleClearProfile();
                setCustomScenarios([]);
                saveCustomScenarios([]);
              }}
              onClearBrowserApiKey={() => {
                handleUpdateSettings({ ...settings, sarvamApiKey: '' });
              }}
              onClearEverything={() => {
                clearAllLocalData({ includeApiKey: true });
                handleClearProfile();
                setCustomScenarios([]);
                setCrutchMemory({ sessionsCompleted: 0, topCrutches: {} });
                setSettings((prev) => ({ ...prev, sarvamApiKey: '' }));
                setShowGuide(true);
              }}
            />
          </Suspense>
        ) : pathname.startsWith('/share') ? (
          <Suspense fallback={<RouteLoadingCard label="Rendering Shareable Artifact…" />}>
            <ShareCardPage
              shareId={pathname.replace(/^\/share\/?/, '') || 'demo'}
              onNavigate={onNavigate}
            />
          </Suspense>
        ) : pathname.startsWith('/scenarios') ? (
          <Suspense fallback={<RouteLoadingCard label="Loading Scenario Directory…" />}>
            <ScenariosPage
              scenarios={scenarios}
              selectedScenarioId={selectedScenario?.id}
              hasSarvamKey={hasSarvamKey}
              onOpenSettings={openSettingsAndScroll}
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
              onCreateCustomScenario={handleCreateCustomScenario}
              onDeleteCustomScenario={handleDeleteCustomScenario}
            />
          </Suspense>
        ) : (
          <>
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
                  <p className="text-xs text-slate-700">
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
                    Begin 30s Warm-Up Now →
                  </button>
                </div>
              </div>
            )}

            {errorBanner && <div className="alert alert-error mb-5">{errorBanner}</div>}

            {(analyzing || (step === 'capture' && voice.status === 'finalizing')) && (
              <AudioAnalysisProgress
                stage={analyzing ? analysisStage : 'stt'}
                attemptLabel={analysisMeta.attemptLabel}
                audioDurationSec={analysisMeta.audioDurationSec || Number(voice.elapsedSec) || 0}
                languageCode={settings.languageCode}
                keytermsCount={dictionaryContext.length}
                startedAtMs={analysisMeta.startedAtMs}
                isSample={analysisMeta.isSample}
              />
            )}

            {!analyzing && !(step === 'capture' && voice.status === 'finalizing') && inVoiceAgentMode && (
              <Suspense fallback={<RouteLoadingCard label="Connecting Live Voice Agent…" />}>
                <VoiceAgentSparring
                  scenario={selectedScenario}
                  settings={settings}
                  dictionaryContext={dictionaryContext}
                  originStep={voiceAgentOriginStep}
                  onBack={() => {
                    setInVoiceAgentMode(false);
                    setStep(voiceAgentOriginStep);
                  }}
                  onOpenSettings={openSettingsAndScroll}
                  onUpdateSettings={handleUpdateSettings}
                />
              </Suspense>
            )}

            {!analyzing && !inVoiceAgentMode && step === 'setup' && (
              <ScenarioSetup
                scenarios={scenarios}
                selectedScenario={selectedScenario}
                onSelectScenario={handleSelectScenario}
                onCreateCustomScenario={handleCreateCustomScenario}
                onDeleteCustomScenario={handleDeleteCustomScenario}
                activeFilter={activeFilter}
                onChangeFilter={setActiveFilter}
                whisperMode={settings.whisperMode}
                onToggleWhisperMode={(v) => handleUpdateSettings({ ...settings, whisperMode: v })}
                cutMeOff={settings.cutMeOff}
                onToggleCutMeOff={(v) => handleUpdateSettings({ ...settings, cutMeOff: v })}
                languageCode={settings.languageCode}
                onChangeLanguageCode={(v) => handleUpdateSettings({ ...settings, languageCode: v })}
                localizedPrompt={localizedPrompt}
                onLocalizePrompt={handleLocalizePrompt}
                onClearLocalizedPrompt={() => setLocalizedPrompt(null)}
                hasSarvamKey={hasSarvamKey}
                onOpenSettings={openSettingsAndScroll}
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
                onStartVoiceAgent={() => {
                  setInDefenseMode(false);
                  setVoiceAgentOriginStep('setup');
                  setInVoiceAgentMode(true);
                }}
              />
            )}

            {!analyzing && !(step === 'capture' && voice.status === 'finalizing') && !inVoiceAgentMode && step === 'capture' && (
              <BlindCapture
                scenario={inDefenseMode && defenseState?.scenario ? defenseState.scenario : selectedScenario}
                attemptNumber={inDefenseMode ? 'Defense' : attemptNumber}
                isDefense={inDefenseMode}
                defenseFocus={defenseState?.focus || ''}
                parentTitle={selectedScenario?.title || ''}
                localizedPrompt={localizedPrompt}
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
                isStalling={voice.isSilenceStalling}
                isCutoffSpeaking={voice.isCutoffSpeaking}
                cutoffOutputVolume={voice.cutoffOutputVolume}
                anchorBeats={
                  inDefenseMode
                    ? []
                    : attemptNumber === 2
                      ? attempt1Analysis?.anchorBeats || []
                      : []
                }
                captureError={voice.captureError}
                onStopAndAnalyze={handleStopAndAnalyze}
                onCancel={async () => {
                  await voice.stopRecording();
                  if (inDefenseMode) {
                    setInDefenseMode(false);
                    setStep('mirror');
                  } else {
                    setStep(attemptNumber === 2 ? 'mirror' : 'setup');
                  }
                }}
              />
            )}

            {!analyzing && !inVoiceAgentMode && step === 'mirror' && activeAnalysis && (
              <div>
                {!inDefenseMode && isSampleRun && (
                  <div className="mb-4 rounded-xl border border-slate-200/90 bg-white/95 px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-sm fade-in">
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="badge bg-slate-900 text-white">Sample Preview</span>
                        <span className="text-[11px] font-medium text-emerald-700">
                          {DEMO_PACKS[selectedScenario?.id] ? 'Instant Sarvam AI pack' : 'Pre-recorded audio'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600">
                        {DEMO_PACKS[selectedScenario?.id]
                          ? 'Pre-generated with Sarvam AI so you can test every feature without a mic. Not saved to Progress unless you save it.'
                          : 'Try every feature with pre-recorded audio. Not saved to Progress unless you save it.'}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {sampleSaved ? (
                        <>
                          <span className="badge badge-success">Saved to Progress</span>
                          <button
                            type="button"
                            onClick={() => onNavigate('/dashboard')}
                            className="btn btn-ghost btn-sm bg-white"
                          >
                            View Progress →
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={handleSaveSampleToProgress}
                          className="btn btn-primary btn-sm"
                        >
                          Save Sample to Progress
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {inDefenseMode ? (
                  <div className="mb-4 rounded-xl border border-blue-200 bg-blue-50/75 px-4 py-3 flex flex-wrap items-center justify-between gap-3 fade-in">
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="badge bg-slate-950 text-white">20s Counterpart Defense</span>
                        {defenseState?.focus && (
                          <span className="badge bg-white border border-blue-200 text-blue-800">{defenseState.focus}</span>
                        )}
                      </div>
                      <p className="text-xs text-slate-700 truncate">
                        Original drill ({selectedScenario?.title} · Attempt {attemptNumber}) is safely preserved.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setInDefenseMode(false)}
                      className="btn btn-primary btn-sm shrink-0"
                    >
                      ← Return to Original Drill Mirror
                    </button>
                  </div>
                ) : (
                  attemptNumber === 2 && (
                    <RespeakComparison
                      attempt1={attempt1Analysis}
                      attempt2={attempt2Analysis}
                      onCreateShareCard={handleCreateShareCard}
                    />
                  )
                )}
                <FluencyMirror
                  key={`${selectedScenario?.id || 'sc'}-${inDefenseMode ? 'def' : attemptNumber}-${isSampleRun ? 'sample' : 'live'}`}
                  scenario={inDefenseMode && defenseState?.scenario ? defenseState.scenario : selectedScenario}
                  attemptNumber={inDefenseMode ? 'Defense' : attemptNumber}
                  defenseMode={inDefenseMode}
                  analysis={activeAnalysis}
                  rawTranscript={activeMirrorRaw}
                  cleanedTranscript={activeMirrorClean}
                  audioUrl={activeMirrorAudioUrl}
                  audioBase64={activeMirrorAudioBase64}
                  isSample={inDefenseMode ? Boolean(defenseState?.isSample) : Boolean(sampleMedia)}
                  demoPack={inDefenseMode || !isSampleRun ? null : DEMO_PACKS[selectedScenario?.id] || null}
                  settings={settings}
                  hasRoleContext={Boolean(dictionaryContext.length || resumeText || jobText)}
                  dictionaryContext={dictionaryContext}
                  onStartRespeak={() => beginCapture(2)}
                  onRunSampleRespeak={
                    selectedScenario?.sampleClean || selectedScenario?.sampleCrispAudioUrl
                      ? () => handleRunSampleForScenario(selectedScenario, { attempt: 2 })
                      : null
                  }
                  onReturnFromDefense={() => setInDefenseMode(false)}
                  onOpenVoiceAgent={() => {
                    setInDefenseMode(false);
                    setVoiceAgentOriginStep('mirror');
                    setInVoiceAgentMode(true);
                  }}
                  onPracticeFollowUp={(probe) => {
                    const defenseScenario = {
                      ...(selectedScenario || {}),
                      id: `probe-${Date.now()}`,
                      title: `Live 20s Defense · ${probe.focus || 'Counterpart Probe'}`,
                      prompt: probe.question,
                      targetSec: 20,
                    };
                    beginCapture(1, defenseScenario, {
                      isDefense: true,
                      defenseFocus: probe.focus || 'Counterpart Probe',
                    });
                  }}
                  onRetrySameAttempt={() => {
                    if (inDefenseMode && defenseState?.scenario) {
                      beginCapture(1, defenseState.scenario, {
                        isDefense: true,
                        defenseFocus: defenseState.focus || 'Counterpart Probe',
                      });
                    } else {
                      beginCapture(attemptNumber);
                    }
                  }}
                  onBackToSetup={() => {
                    setInDefenseMode(false);
                    setSampleMedia(null);
                    setIsSampleRun(false);
                    setSampleSaved(false);
                    setStep('setup');
                  }}
                  onOpenSettings={openSettingsAndScroll}
                  onDictateNotesReady={({ notesText, model }) => {
                    setDictateNotesState({ notesText, model });
                    if (activeSessionIdRef.current) {
                      updateSessionNotes(activeSessionIdRef.current, {
                        dictateNotes: notesText,
                        dictateModel: model,
                      });
                    }
                  }}
                />
              </div>
            )}
          </>
        )}
        </div>
      </main>

      <footer className="max-w-6xl mx-auto px-4 sm:px-6 pb-[max(2rem,env(safe-area-inset-bottom))] pt-2 fm-no-print">
        <div className="pt-5 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-2.5">
            <SarvamAttribution
              tone="dark"
              prefix="Fluency Mirror · Powered by"
              size={12}
              prefixClassName="text-slate-600"
            />
            <span className="hidden lg:inline text-slate-300">|</span>
            <span className="hidden lg:inline text-[11px] text-slate-500">
              Saaras v4 · Instant Voice Cloning · Bulbul v4 · Mayura · Dictate · Sarvam 105B · Prism · Doc AI
            </span>
            <span className="text-slate-300">|</span>
            <a
              href="/privacy"
              onMouseEnter={() => preloadRouteByPath('/privacy')}
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/privacy');
              }}
              className="text-[11px] font-medium text-slate-600 hover:text-slate-950 no-underline hover:underline"
            >
              Privacy Policy
            </a>
          </div>
          <SarvamMotif tone="dark" width={92} className="shrink-0" />
        </div>
      </footer>

      <DocumentSyncProgress
        isOpen={contextOverlayOpen}
        stage={contextStage}
        filename={contextOverlayMeta.filename}
        fileSize={contextOverlayMeta.fileSize}
        hasFile={contextOverlayMeta.hasFile}
        startedAtMs={contextOverlayMeta.startedAtMs}
        resultSummary={contextOverlayResult}
        onContinue={() => {
          if (contextCloseTimerRef.current) {
            clearTimeout(contextCloseTimerRef.current);
            contextCloseTimerRef.current = null;
          }
          setContextOverlayOpen(false);
        }}
      />
    </div>
  );
}
