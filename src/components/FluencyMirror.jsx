import React, { useEffect, useMemo, useRef, useState } from 'react';
import { base64ToBlobUrl } from '../audio/wavUtils.js';
import { getSarvamHeaders, buildSessionNotesMarkdown } from '../lib/storage.js';
import { LANGUAGES, TOKEN_FACTORY_MODELS } from '../data/scenarios.js';
import { SarvamAttribution, SarvamLogomark } from './SarvamBrand.jsx';
import { LabelSlideButton, RollingCounter } from './StudioPrimitives.jsx';

const TRANSLATE_TARGETS = LANGUAGES.filter((l) => l.code !== 'codemix').map((l) => ({
  code: l.code,
  label: `${l.label.replace(/\s*\+\s*English/i, '')} (${l.code})`,
}));

function formatClock(sec) {
  const safe = Math.max(0, Math.round(Number(sec) || 0));
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${mins}:${String(rem).padStart(2, '0')}`;
}

function formatModeLabel(mode) {
  if (!mode) return 'Diagnostics';
  const m = String(mode).toLowerCase();
  if (m.includes('sarvam')) return 'Sarvam 105B + Prism';
  return 'Local Engine';
}

function formatVoiceEngineLabel(modelId, cloned = false) {
  if (cloned) return 'Sarvam Instant Voice Clone';
  if (modelId === 'bulbul:v4-pro') return "Sarvam's Latest TTS";
  if (modelId === 'bulbul:v4-flash') return 'Bulbul v4 Flash';
  if (modelId === 'browser-speech') return 'Browser Speech Backup';
  return modelId || 'Sarvam Coach Voice';
}

function SpeakerIcon({ size = 13 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
      <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
      <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
    </svg>
  );
}

function buildFallbackBars(events, totalDurationSec, count = 64) {
  const safeDur = Math.max(totalDurationSec || 26, 5);
  return Array.from({ length: count }, (_, idx) => {
    const t = ((idx + 0.5) / count) * safeDur;
    const inFreeze = (events || []).some(
      (ev) =>
        ev.kind === 'freeze' &&
        t >= Number(ev.timestampSec || 0) - 0.15 &&
        t <= Number(ev.timestampSec || 0) + (Number(ev.durationSec) || 1.3)
    );
    if (inFreeze) return 0.12;
    const wave = 0.42 + 0.28 * Math.sin(idx * 0.72) + 0.18 * Math.cos(idx * 1.47);
    return Math.min(0.95, Math.max(0.18, Number(wave.toFixed(2))));
  });
}

function buildCrispBars(tightenedScript = '', count = 48) {
  const words = String(tightenedScript || '').trim().split(/\s+/).filter(Boolean);
  return Array.from({ length: count }, (_, idx) => {
    const charSeed = words.length ? words[idx % words.length].charCodeAt(0) : 65 + idx;
    const wave = 0.48 + 0.24 * Math.sin(idx * 0.55 + (charSeed % 5)) + 0.16 * Math.cos(idx * 1.15);
    return Math.min(0.94, Math.max(0.32, Number(wave.toFixed(2))));
  });
}

function normalizeBareWord(token = '') {
  return String(token || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');
}

function annotateVerbatimTokens(rawText = '', events = []) {
  const tokens = String(rawText || '').trim().split(/\s+/).filter(Boolean);
  if (!tokens.length) return [];

  const crutchEvents = (events || []).filter((e) => e && e.kind !== 'freeze');
  const queueByWord = new Map();
  for (const ev of crutchEvents) {
    const key = normalizeBareWord(ev.word);
    if (!key) continue;
    if (!queueByWord.has(key)) queueByWord.set(key, []);
    queueByWord.get(key).push(ev);
  }

  return tokens.map((tok, idx) => {
    const key = normalizeBareWord(tok);
    const list = key ? queueByWord.get(key) : null;
    const matchedEvent = list && list.length > 0 ? list.shift() : null;
    return {
      key: `${idx}-${key || 'tok'}`,
      text: tok,
      event: matchedEvent,
    };
  });
}

const BEAT_STAGES = ['LEAD', 'PROOF', 'IMPACT'];

export function FluencyMirror({
  scenario,
  attemptNumber,
  defenseMode = false,
  analysis,
  rawTranscript,
  cleanedTranscript,
  audioUrl,
  audioBase64,
  isSample = false,
  demoPack = null,
  settings,
  hasRoleContext,
  dictionaryContext = [],
  onStartRespeak,
  onRunSampleRespeak,
  onReturnFromDefense,
  onPracticeFollowUp,
  onOpenVoiceAgent,
  onBackToSetup,
  onRetrySameAttempt,
  onOpenSettings,
  onDictateNotesReady,
}) {
  const audioRef = useRef(null);
  const track1StageRef = useRef(null);
  const highlightTimerRef = useRef(null);
  const stumbleTimerRef = useRef(null);
  const clonedAudioRef = useRef(null);
  const cloneUrlRef = useRef('');
  const probeAudioRef = useRef(null);
  const probeUrlRef = useRef('');

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [activeEventId, setActiveEventId] = useState(null);
  const [hoverTime, setHoverTime] = useState(null);
  const [hoveredEventId, setHoveredEventId] = useState(null);
  const [stumbleNotice, setStumbleNotice] = useState('');
  const [waveformHighlighted, setWaveformHighlighted] = useState(false);
  const [waveBars, setWaveBars] = useState(() =>
    buildFallbackBars(analysis?.events, Number(analysis?.durationSec) || 26)
  );
  const [showFullScript, setShowFullScript] = useState(false);
  const [showTranscripts, setShowTranscripts] = useState(false);
  const [showAllMissedTerms, setShowAllMissedTerms] = useState(false);

  const [cloneState, setCloneState] = useState({
    loading: false,
    audioUrl: '',
    cloned: false,
    model: '',
    notice: '',
  });
  const [clonePlaying, setClonePlaying] = useState(false);
  const [cloneTime, setCloneTime] = useState(0);
  const [cloneDuration, setCloneDuration] = useState(0);
  const [abState, setAbState] = useState({ active: false, preparing: false, phase: '', notice: '' });
  const abPhaseRef = useRef('');
  const abSwitchAtRef = useRef(7.5);

  const [probeState, setProbeState] = useState({
    loadingIdx: -1,
    activeIdx: -1,
    playing: false,
    notice: '',
  });

  const defaultTranslateTarget =
    settings?.languageCode &&
    settings.languageCode !== 'codemix' &&
    settings.languageCode !== 'auto'
      ? settings.languageCode
      : 'hi-IN';
  const [translateTarget, setTranslateTarget] = useState(defaultTranslateTarget);
  const [translateMode, setTranslateMode] = useState('modern-colloquial');
  const [romanScript, setRomanScript] = useState(false);
  const [translationState, setTranslationState] = useState({
    loading: false,
    error: '',
    result: null,
    audioLoading: false,
    audioUrl: '',
    cloned: false,
    model: '',
    notice: '',
    playing: false,
  });
  const translatedAudioRef = useRef(null);
  const translatedUrlRef = useRef('');

  const [dictateState, setDictateState] = useState({
    loading: false,
    notesText: '',
    model: '',
    notice: '',
    error: '',
  });
  const [dictateCopied, setDictateCopied] = useState(false);
  const [tokenFactoryModel, setTokenFactoryModel] = useState('gemma4');
  const [secondOpinionState, setSecondOpinionState] = useState({
    loading: false,
    result: null,
    error: '',
  });

  const rawTrimmed = (rawTranscript || '').trim();
  const cleanTrimmed = (cleanedTranscript || '').trim();
  const totalDurationSec = Math.max(audioDuration || Number(analysis?.durationSec) || 26, 5);
  const progressPct = Math.min(100, Math.max(0, (currentTime / totalDurationSec) * 100));

  const scriptWords = String(analysis.tightenedScript || '').split(/\s+/).filter(Boolean).length;
  const estimatedCrispSec = Math.max(
    8,
    Math.min(30, Math.round((scriptWords || 60) / 2.6))
  );
  const activeCrispDuration = cloneDuration || estimatedCrispSec;
  const crispWidthPct = Math.min(100, Math.max(46, Math.round((activeCrispDuration / totalDurationSec) * 100)));
  const crispProgressPct = cloneState.audioUrl
    ? Math.min(100, Math.max(0, (cloneTime / Math.max(activeCrispDuration, 1)) * 100))
    : 0;
  const timeSavedSec = Math.max(0, Math.round(totalDurationSec - activeCrispDuration));

  const crispBars = useMemo(
    () => buildCrispBars(analysis?.tightenedScript, 48),
    [analysis?.tightenedScript]
  );

  const annotatedTokens = useMemo(
    () => annotateVerbatimTokens(rawTrimmed, analysis?.events),
    [rawTrimmed, analysis?.events]
  );

  const freezeEvents = useMemo(
    () => (analysis?.events || []).filter((ev) => ev.kind === 'freeze'),
    [analysis?.events]
  );

  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setAudioDuration(0);
    setActiveEventId(null);
    setHoverTime(null);
    setHoveredEventId(null);
    setStumbleNotice('');
    setClonePlaying(false);
    setCloneTime(0);
    setCloneDuration(0);
    if (cloneUrlRef.current) {
      URL.revokeObjectURL(cloneUrlRef.current);
      cloneUrlRef.current = '';
    }
    setCloneState({ loading: false, audioUrl: '', cloned: false, model: '', notice: '' });
    abPhaseRef.current = '';
    setAbState({ active: false, preparing: false, phase: '', notice: '' });
    if (translatedUrlRef.current && translatedUrlRef.current.startsWith('blob:')) {
      URL.revokeObjectURL(translatedUrlRef.current);
    }
    translatedUrlRef.current = '';
    setTranslationState({
      loading: false,
      error: '',
      result: null,
      audioLoading: false,
      audioUrl: '',
      cloned: false,
      model: '',
      notice: '',
      playing: false,
    });
    setDictateState({
      loading: false,
      notesText: '',
      model: '',
      notice: '',
      error: '',
    });
    setSecondOpinionState({
      loading: false,
      result: null,
      error: '',
    });
  }, [audioUrl, analysis]);

  useEffect(() => {
    return () => {
      if (stumbleTimerRef.current) clearTimeout(stumbleTimerRef.current);
      if (cloneUrlRef.current) {
        URL.revokeObjectURL(cloneUrlRef.current);
        cloneUrlRef.current = '';
      }
      if (probeUrlRef.current) {
        URL.revokeObjectURL(probeUrlRef.current);
        probeUrlRef.current = '';
      }
      if (translatedUrlRef.current) {
        URL.revokeObjectURL(translatedUrlRef.current);
        translatedUrlRef.current = '';
      }
      if (window.speechSynthesis) window.speechSynthesis.cancel();
    };
  }, []);

  useEffect(() => {
    const fallback = buildFallbackBars(analysis?.events, Number(analysis?.durationSec) || 26, 64);
    setWaveBars(fallback);
    if (!audioUrl) return;

    let cancelled = false;
    let ctx = null;
    async function extractWaveform() {
      try {
        const res = await fetch(audioUrl);
        const buf = await res.arrayBuffer();
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        ctx = new AudioCtx();
        const decoded = await ctx.decodeAudioData(buf);
        const channel = decoded.getChannelData(0);
        const barCount = 64;
        const step = Math.max(1, Math.floor(channel.length / barCount));
        const peaks = [];
        let maxPeak = 0.001;
        for (let i = 0; i < barCount; i++) {
          const start = i * step;
          const end = Math.min(channel.length, start + step);
          let sumSq = 0;
          for (let j = start; j < end; j++) sumSq += channel[j] * channel[j];
          const rms = Math.sqrt(sumSq / Math.max(1, end - start));
          peaks.push(rms);
          if (rms > maxPeak) maxPeak = rms;
        }
        const normalized = peaks.map((p) =>
          Math.min(1, Math.max(0.12, Number(Math.pow(p / maxPeak, 0.72).toFixed(2))))
        );
        if (!cancelled) setWaveBars(normalized);
      } catch {
        // retain deterministic fallback bars
      } finally {
        if (ctx && ctx.state !== 'closed') ctx.close().catch(() => {});
      }
    }
    extractWaveform();
    return () => {
      cancelled = true;
      if (ctx && ctx.state !== 'closed') ctx.close().catch(() => {});
    };
  }, [audioUrl, analysis]);

  const pauseCrispAudio = () => {
    if (clonedAudioRef.current && !clonedAudioRef.current.paused) {
      clonedAudioRef.current.pause();
      setClonePlaying(false);
    }
  };

  const stopAbCompare = () => {
    abPhaseRef.current = '';
    setAbState({ active: false, preparing: false, phase: '', notice: '' });
  };

  const handleScrub = (sec, eventId = null, window3Sec = false, opts = {}) => {
    stopAbCompare();
    const rawTs = Number(sec) || 0;
    const startSec = window3Sec ? Math.max(0, rawTs - 1.5) : Math.max(0, rawTs);
    const targetSec = Math.min(totalDurationSec, startSec);

    pauseCrispAudio();
    if (eventId !== null) setActiveEventId(eventId);
    setCurrentTime(targetSec);
    if (stumbleTimerRef.current) clearTimeout(stumbleTimerRef.current);

    if (window3Sec) {
      const endSec = Math.min(totalDurationSec, startSec + 3.0);
      setStumbleNotice(
        `3-second stumble replay window [${startSec.toFixed(1)}s - ${endSec.toFixed(1)}s]`
      );
    } else {
      setStumbleNotice('');
    }

    if (opts?.scrollToTrack && track1StageRef.current) {
      const prefersReduced =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      track1StageRef.current.scrollIntoView({
        behavior: prefersReduced ? 'auto' : 'smooth',
        block: 'start',
      });
      setWaveformHighlighted(true);
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
      highlightTimerRef.current = setTimeout(() => {
        setWaveformHighlighted(false);
      }, 1250);
    }

    if (audioRef.current && audioUrl) {
      audioRef.current.currentTime = targetSec;
      audioRef.current.playbackRate = playbackRate;
      audioRef.current
        .play()
        .then(() => {
          setIsPlaying(true);
          if (window3Sec) {
            stumbleTimerRef.current = setTimeout(() => {
              if (audioRef.current) {
                audioRef.current.pause();
                setIsPlaying(false);
              }
            }, 3000);
          }
        })
        .catch(() => {});
    }
  };

  const skipBy = (deltaSec) => {
    if (!audioRef.current || !audioUrl) return;
    const next = Math.max(0, Math.min(totalDurationSec, audioRef.current.currentTime + deltaSec));
    audioRef.current.currentTime = next;
    setCurrentTime(next);
  };

  const togglePlayPause = () => {
    if (!audioRef.current || !audioUrl) return;
    stopAbCompare();
    if (stumbleTimerRef.current) clearTimeout(stumbleTimerRef.current);
    pauseCrispAudio();
    if (audioRef.current.paused) {
      audioRef.current.playbackRate = playbackRate;
      audioRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
      audioRef.current.pause();
      setIsPlaying(false);
    }
  };

  const toggleSpeed = () => {
    const next = playbackRate === 1 ? 1.25 : playbackRate === 1.25 ? 0.85 : 1;
    setPlaybackRate(next);
    if (audioRef.current) audioRef.current.playbackRate = next;
  };

  const handleTrackClick = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width) return;
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    handleScrub(Number((ratio * totalDurationSec).toFixed(1)), null, false);
  };

  const handleTrackKeyDown = (e) => {
    if (!audioUrl) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      skipBy(2);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      skipBy(-2);
    } else if (e.key === 'Home') {
      e.preventDefault();
      handleScrub(0, null, false);
    } else if (e.key === 'End') {
      e.preventDefault();
      handleScrub(totalDurationSec, null, false);
    } else if (e.key === ' ') {
      e.preventDefault();
      togglePlayPause();
    }
  };

  const handleTrackMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width) return;
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    setHoverTime(Number((ratio * totalDurationSec).toFixed(1)));
  };

  const handleCrispTrackClick = (e) => {
    if (!cloneState.audioUrl || !clonedAudioRef.current) return;
    stopAbCompare();
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width) return;
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const target = Number((ratio * activeCrispDuration).toFixed(1));
    if (audioRef.current && !audioRef.current.paused) {
      audioRef.current.pause();
      setIsPlaying(false);
    }
    clonedAudioRef.current.currentTime = target;
    setCloneTime(target);
    clonedAudioRef.current.play().then(() => setClonePlaying(true)).catch(() => {});
  };

  const speakBrowser = (text) => {
    if (!window.speechSynthesis || !text) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-IN';
    u.rate = 1.0;
    window.speechSynthesis.speak(u);
  };

  const ensureCrispCloneAudio = async () => {
    if (cloneState.audioUrl) return { url: cloneState.audioUrl, browserOnly: false };

    setCloneState((prev) => ({ ...prev, loading: true, notice: '' }));
    try {
      const res = await fetch('/api/sarvam/voice-clone', {
        method: 'POST',
        headers: getSarvamHeaders(settings),
        body: JSON.stringify({
          audioBase64: audioBase64 || '',
          text: analysis?.tightenedScript || cleanTrimmed || rawTrimmed,
          languageCode: settings?.languageCode || 'en-IN',
          speaker: settings?.speaker || 'simran_en_customer',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Voice cloning unavailable');

      if (data.audioBase64) {
        const url = base64ToBlobUrl(data.audioBase64, data.mimeType || 'audio/wav');
        if (cloneUrlRef.current) URL.revokeObjectURL(cloneUrlRef.current);
        cloneUrlRef.current = url;
        setCloneState({
          loading: false,
          audioUrl: url,
          cloned: Boolean(data.cloned),
          model: data.model || 'sarvam-voice-cloning',
          notice: data.notice || '',
        });
        return { url, browserOnly: false };
      }
      if (isSample && scenario?.sampleCrispAudioUrl) {
        if (cloneUrlRef.current) {
          URL.revokeObjectURL(cloneUrlRef.current);
          cloneUrlRef.current = '';
        }
        setCloneState({
          loading: false,
          audioUrl: scenario.sampleCrispAudioUrl,
          cloned: false,
          model: 'bulbul:v4-flash',
          notice:
            data.notice ||
            'Playing pre-rendered Sarvam speech sample (configure your Indus key in Settings for live Voice Cloning).',
        });
        return { url: scenario.sampleCrispAudioUrl, browserOnly: false };
      }
      setCloneState({
        loading: false,
        audioUrl: '',
        cloned: false,
        model: 'browser-speech',
        notice: data.notice || 'Local speech playing your tightened 30s version.',
      });
      return { url: '', browserOnly: true };
    } catch (err) {
      setCloneState({
        loading: false,
        audioUrl: '',
        cloned: false,
        model: 'browser-speech',
        notice: `Local speech fallback (${err.message}).`,
      });
      return { url: '', browserOnly: true };
    }
  };

  const handleHearCrispSelf = async () => {
    if (cloneState.loading) return;
    stopAbCompare();
    if (audioRef.current && !audioRef.current.paused) {
      audioRef.current.pause();
      setIsPlaying(false);
    }

    if (cloneState.audioUrl && clonedAudioRef.current) {
      if (clonedAudioRef.current.paused) {
        if (clonedAudioRef.current.currentTime >= Math.max(0, activeCrispDuration - 0.3)) {
          clonedAudioRef.current.currentTime = 0;
        }
        clonedAudioRef.current.play().then(() => setClonePlaying(true)).catch(() => {});
      } else {
        clonedAudioRef.current.pause();
        setClonePlaying(false);
      }
      return;
    }

    const ready = await ensureCrispCloneAudio();
    if (ready.url) {
      setTimeout(() => {
        clonedAudioRef.current
          ?.play()
          .then(() => setClonePlaying(true))
          .catch(() => {});
      }, 60);
    } else if (ready.browserOnly) {
      speakBrowser(analysis?.tightenedScript);
    }
  };

  const triggerAbPhaseCrisp = () => {
    if (abPhaseRef.current !== 'raw') return;
    if (audioRef.current && !audioRef.current.paused) {
      audioRef.current.pause();
      setIsPlaying(false);
    }
    abPhaseRef.current = 'crisp';
    setAbState({
      active: true,
      preparing: false,
      phase: 'crisp',
      notice: 'Phase B · Playing your tightened crisp version',
    });
    if (clonedAudioRef.current && clonedAudioRef.current.getAttribute('src')) {
      clonedAudioRef.current.currentTime = 0;
      clonedAudioRef.current.play().then(() => setClonePlaying(true)).catch(() => stopAbCompare());
    } else {
      speakBrowser(analysis?.tightenedScript);
    }
  };

  const handleToggleAbCompare = async () => {
    if (!audioUrl || abState.preparing) return;
    if (abState.active) {
      stopAbCompare();
      if (audioRef.current && !audioRef.current.paused) {
        audioRef.current.pause();
        setIsPlaying(false);
      }
      if (clonedAudioRef.current && !clonedAudioRef.current.paused) {
        clonedAudioRef.current.pause();
        setClonePlaying(false);
      }
      return;
    }

    if (stumbleTimerRef.current) clearTimeout(stumbleTimerRef.current);
    pauseCrispAudio();
    setAbState({ active: false, preparing: true, phase: '', notice: 'Preparing cloned self track…' });

    const ready = await ensureCrispCloneAudio();
    const switchAt = Number(Math.min(7.5, Math.max(3.2, totalDurationSec * 0.45)).toFixed(1));
    abSwitchAtRef.current = switchAt;
    abPhaseRef.current = 'raw';
    setAbState({
      active: true,
      preparing: false,
      phase: 'raw',
      notice: `Phase A · Raw attempt (switching at ${switchAt}s → Cloned Self)`,
    });

    if (audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.playbackRate = playbackRate;
      audioRef.current
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => {
          if (ready.url || ready.browserOnly) triggerAbPhaseCrisp();
          else stopAbCompare();
        });
    }
  };

  const handlePlayProbe = async (qText, idx) => {
    if (probeState.activeIdx === idx && probeState.playing && probeAudioRef.current) {
      probeAudioRef.current.pause();
      setProbeState((prev) => ({ ...prev, playing: false }));
      return;
    }

    if (isSample && demoPack?.probeAudioUrls?.[idx] && probeAudioRef.current) {
      const staticUrl = demoPack.probeAudioUrls[idx];
      if (probeUrlRef.current && probeUrlRef.current.startsWith('blob:')) {
        URL.revokeObjectURL(probeUrlRef.current);
      }
      probeUrlRef.current = staticUrl;
      probeAudioRef.current.src = staticUrl;
      probeAudioRef.current
        .play()
        .then(() =>
          setProbeState({
            loadingIdx: -1,
            activeIdx: idx,
            playing: true,
            notice: 'Sample preview · Pre-generated with Sarvam TTS.',
          })
        )
        .catch(() => {
          setProbeState({ loadingIdx: -1, activeIdx: idx, playing: false, notice: '' });
          speakBrowser(qText);
        });
      return;
    }

    setProbeState({ loadingIdx: idx, activeIdx: -1, playing: false, notice: '' });
    try {
      const res = await fetch('/api/sarvam/tts', {
        method: 'POST',
        headers: getSarvamHeaders(settings),
        body: JSON.stringify({
          text: qText,
          languageCode: settings?.languageCode || 'en-IN',
          model: settings?.ttsModel || 'bulbul:v4-pro',
          speaker: settings?.speaker || 'simran_en_customer',
          dictId: settings?.pronunciationDictId || '',
          pace: 1.04,
        }),
      });
      const data = await res.json();
      if (data.audioBase64 && probeAudioRef.current) {
        const url = base64ToBlobUrl(data.audioBase64, data.mimeType || 'audio/wav');
        if (probeUrlRef.current) URL.revokeObjectURL(probeUrlRef.current);
        probeUrlRef.current = url;
        probeAudioRef.current.src = url;
        probeAudioRef.current
          .play()
          .then(() => setProbeState({ loadingIdx: -1, activeIdx: idx, playing: true, notice: '' }))
          .catch(() => {
            setProbeState({ loadingIdx: -1, activeIdx: idx, playing: false, notice: '' });
            speakBrowser(qText);
          });
      } else {
        setProbeState({
          loadingIdx: -1,
          activeIdx: idx,
          playing: false,
          notice: data.notice || 'Browser voice speaking follow-up probe.',
        });
        speakBrowser(qText);
      }
    } catch {
      setProbeState({ loadingIdx: -1, activeIdx: idx, playing: false, notice: '' });
      speakBrowser(qText);
    }
  };

  const handleTranslateScript = async () => {
    const sourceScript = analysis?.tightenedScript || cleanTrimmed || rawTrimmed;
    if (!sourceScript) return;
    if (translatedAudioRef.current && !translatedAudioRef.current.paused) {
      translatedAudioRef.current.pause();
    }
    if (translatedUrlRef.current && translatedUrlRef.current.startsWith('blob:')) {
      URL.revokeObjectURL(translatedUrlRef.current);
    }
    translatedUrlRef.current = '';

    if (
      isSample &&
      demoPack?.translationHi &&
      translateTarget === 'hi-IN' &&
      translateMode === 'modern-colloquial' &&
      !romanScript
    ) {
      const hiAudioUrl = demoPack.translationHiAudioUrl || '';
      if (hiAudioUrl) translatedUrlRef.current = hiAudioUrl;
      setTranslationState({
        loading: false,
        error: '',
        result: demoPack.translationHi,
        audioLoading: false,
        audioUrl: hiAudioUrl,
        cloned: false,
        model: hiAudioUrl ? 'bulbul:v4-flash' : '',
        notice: demoPack.translationHi.notice || 'Sample preview · Pre-generated with Mayura Translate.',
        playing: false,
      });
      return;
    }

    setTranslationState({
      loading: true,
      error: '',
      result: null,
      audioLoading: false,
      audioUrl: '',
      cloned: false,
      model: '',
      notice: '',
      playing: false,
    });

    try {
      const res = await fetch('/api/sarvam/translate', {
        method: 'POST',
        headers: getSarvamHeaders(settings),
        body: JSON.stringify({
          text: sourceScript,
          anchorBeats: analysis?.anchorBeats || [],
          sourceLanguageCode: 'auto',
          targetLanguageCode: translateTarget,
          mode: translateMode,
          outputScript: romanScript && translateTarget !== 'en-IN' ? 'roman' : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.message || 'Translation failed');
      setTranslationState((prev) => ({
        ...prev,
        loading: false,
        result: data,
        notice: data.notice || '',
      }));
    } catch (err) {
      setTranslationState((prev) => ({
        ...prev,
        loading: false,
        error: err.message || 'Could not translate script.',
      }));
    }
  };

  const handlePlayTranslatedVoice = async () => {
    const resData = translationState.result;
    if (!resData || translationState.audioLoading) return;

    if (audioRef.current && !audioRef.current.paused) {
      audioRef.current.pause();
      setIsPlaying(false);
    }
    if (clonedAudioRef.current && !clonedAudioRef.current.paused) {
      clonedAudioRef.current.pause();
      setClonePlaying(false);
    }

    if (translationState.audioUrl && translatedAudioRef.current) {
      if (translatedAudioRef.current.paused) {
        if (
          Number.isFinite(translatedAudioRef.current.duration) &&
          translatedAudioRef.current.currentTime >= translatedAudioRef.current.duration - 0.2
        ) {
          translatedAudioRef.current.currentTime = 0;
        }
        translatedAudioRef.current
          .play()
          .then(() => setTranslationState((prev) => ({ ...prev, playing: true })))
          .catch(() => {});
      } else {
        translatedAudioRef.current.pause();
        setTranslationState((prev) => ({ ...prev, playing: false }));
      }
      return;
    }

    const spokenText = resData.nativeText || resData.translatedText;
    if (!spokenText) return;

    setTranslationState((prev) => ({ ...prev, audioLoading: true, notice: '' }));
    try {
      const endpoint = audioBase64 ? '/api/sarvam/voice-clone' : '/api/sarvam/tts';
      const payload = audioBase64
        ? {
            audioBase64,
            text: spokenText,
            languageCode: resData.targetLanguageCode || translateTarget,
            speaker: resData.recommendedSpeaker || settings?.speaker || 'simran_en_customer',
          }
        : {
            text: spokenText,
            languageCode: resData.targetLanguageCode || translateTarget,
            model: settings?.ttsModel || 'bulbul:v4-flash',
            speaker: resData.recommendedSpeaker || settings?.speaker || 'simran_en_customer',
            pace: 1.0,
          };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: getSarvamHeaders(settings),
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.audioBase64) {
        const url = base64ToBlobUrl(data.audioBase64, data.mimeType || 'audio/wav');
        if (translatedUrlRef.current) URL.revokeObjectURL(translatedUrlRef.current);
        translatedUrlRef.current = url;
        setTranslationState((prev) => ({
          ...prev,
          audioLoading: false,
          audioUrl: url,
          cloned: Boolean(data.cloned),
          model: data.model || '',
          notice: data.notice || '',
        }));
        setTimeout(() => {
          translatedAudioRef.current
            ?.play()
            .then(() => setTranslationState((prev) => ({ ...prev, playing: true })))
            .catch(() => {});
        }, 60);
      } else {
        setTranslationState((prev) => ({
          ...prev,
          audioLoading: false,
          model: 'browser-speech',
          notice: data.notice || 'Playing translated script via local browser speech.',
        }));
        if (window.speechSynthesis) {
          window.speechSynthesis.cancel();
          const u = new SpeechSynthesisUtterance(spokenText);
          u.lang = resData.targetLanguageCode || translateTarget || 'en-IN';
          window.speechSynthesis.speak(u);
        }
      }
    } catch (err) {
      setTranslationState((prev) => ({
        ...prev,
        audioLoading: false,
        error: err.message || 'Could not synthesize translated voice.',
      }));
    }
  };

  const handleExtractDictateNotes = async () => {
    if (dictateState.loading) return;
    if (isSample && demoPack?.dictate?.notesText) {
      setDictateState({
        loading: false,
        notesText: demoPack.dictate.notesText,
        model: demoPack.dictate.model || 'dictate-v1',
        notice: demoPack.dictate.notice || 'Sample preview · Pre-generated with Sarvam Dictate.',
        error: '',
      });
      onDictateNotesReady?.({
        notesText: demoPack.dictate.notesText,
        model: demoPack.dictate.model || 'dictate-v1',
      });
      return;
    }
    setDictateState({ loading: true, notesText: '', model: '', notice: '', error: '' });
    try {
      const res = await fetch('/api/sarvam/dictate', {
        method: 'POST',
        headers: getSarvamHeaders(settings),
        body: JSON.stringify({
          audioBase64: audioBase64 || '',
          fallbackText: rawTrimmed || cleanTrimmed,
          languageCode: settings?.languageCode || 'codemix',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.message || 'Dictate cleanup failed');
      setDictateState({
        loading: false,
        notesText: data.notesText || '',
        model: data.model || 'dictate-v1',
        notice: data.notice || '',
        error: '',
      });
      if (data.notesText) {
        onDictateNotesReady?.({
          notesText: data.notesText,
          model: data.model || 'dictate-v1',
        });
      }
    } catch (err) {
      setDictateState({
        loading: false,
        notesText: '',
        model: '',
        notice: '',
        error: err.message || 'Unable to run Sarvam Dictate cleanup.',
      });
    }
  };

  const handleRunSecondOpinion = async () => {
    if (secondOpinionState.loading) return;
    if (
      isSample &&
      demoPack?.secondOpinion &&
      tokenFactoryModel === (demoPack.secondOpinion.model || 'gemma4')
    ) {
      setSecondOpinionState({
        loading: false,
        result: demoPack.secondOpinion,
        error: '',
      });
      return;
    }
    setSecondOpinionState({ loading: true, result: null, error: '' });
    try {
      const res = await fetch('/api/sarvam/second-opinion', {
        method: 'POST',
        headers: getSarvamHeaders(settings),
        body: JSON.stringify({
          model: tokenFactoryModel,
          prompt: scenario?.prompt || '',
          category: scenario?.category || '',
          rawTranscript: rawTrimmed,
          cleanedTranscript: cleanTrimmed || analysis?.tightenedScript || '',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.message || 'Token Factory critique failed');
      setSecondOpinionState({ loading: false, result: data, error: '' });
    } catch (err) {
      setSecondOpinionState({
        loading: false,
        result: null,
        error: err.message || 'Unable to fetch Token Factory critique.',
      });
    }
  };

  const transcriptsIdentical = Boolean(rawTrimmed && rawTrimmed === cleanTrimmed);
  const wordCount = (cleanTrimmed || rawTrimmed).split(/\s+/).filter(Boolean).length;
  const onTimeTarget = Number(analysis.timeToPointSec) <= 5;
  const prism = analysis?.prism || {};

  const followUpList = (Array.isArray(analysis.tailoredQuestions) && analysis.tailoredQuestions.length > 0
    ? analysis.tailoredQuestions
    : [analysis.followUpQuestion]
  )
    .filter(Boolean)
    .map((q, idx) =>
      typeof q === 'string'
        ? { question: q, focus: `Probe ${idx + 1}` }
        : { question: q.question, focus: q.focus || `Probe ${idx + 1}`, whyAsked: q.whyAsked }
    );

  const inspectedEvent =
    (analysis.events || []).find((ev) => ev.id === (hoveredEventId || activeEventId)) || null;

  return (
    <div className="space-y-4 sm:space-y-5 fade-in min-w-0">
      <audio
        ref={probeAudioRef}
        onEnded={() => setProbeState((prev) => ({ ...prev, playing: false }))}
        className="hidden"
      />
      <audio
        ref={translatedAudioRef}
        src={translationState.audioUrl || undefined}
        onPlay={() => setTranslationState((prev) => ({ ...prev, playing: true }))}
        onPause={() => setTranslationState((prev) => ({ ...prev, playing: false }))}
        onEnded={() => setTranslationState((prev) => ({ ...prev, playing: false }))}
        className="hidden"
      />

      {/* Top Diagnostic Header Card */}
      <div className="card p-3.5 sm:px-5 sm:py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4 min-w-0">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <span className="badge bg-slate-900 text-white">
              {defenseMode ? '20s Defense' : `Attempt ${attemptNumber}`}
            </span>
            {scenario?.category && <span className="badge badge-neutral">{scenario.category}</span>}
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-blue-50 text-blue-700 border border-blue-200/80">
              <SarvamLogomark tone="dark" size={12} />
              {formatModeLabel(analysis.mode)}
            </span>
            {analysis.mode === 'local-fallback' && onOpenSettings && (
              <button
                type="button"
                onClick={onOpenSettings}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200/90 hover:bg-amber-100 transition-colors"
              >
                + Add Indus Key for Live Sarvam AI
              </button>
            )}
            <span className="text-[11px] sm:text-xs text-slate-500 tabular-nums">
              {wordCount} words · {analysis.wordsPerMin || 0} WPM
            </span>
          </div>
          {scenario?.title && (
            <h2 className="text-[15px] sm:text-lg font-semibold text-slate-900 tracking-tight break-words sm:truncate">
              {scenario.title}
            </h2>
          )}
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full sm:w-auto sm:shrink-0">
          <button type="button" onClick={onBackToSetup} className="btn btn-ghost btn-sm justify-center min-h-[38px] sm:min-h-0">
            ← Back to Drills
          </button>
          <button type="button" onClick={onRetrySameAttempt} className="btn btn-ghost btn-sm justify-center min-h-[38px] sm:min-h-0">
            Re-record
          </button>
          {defenseMode && onReturnFromDefense && (
            <button type="button" onClick={onReturnFromDefense} className="btn btn-primary btn-sm col-span-2 sm:col-span-1 w-full sm:w-auto justify-center min-h-[40px] sm:min-h-0">
              ← Back to Drill Mirror
            </button>
          )}
          {!defenseMode && attemptNumber === 1 && onRunSampleRespeak && (
            <button type="button" onClick={onRunSampleRespeak} className="btn btn-accent btn-sm col-span-2 sm:col-span-1 w-full sm:w-auto justify-center min-h-[40px] sm:min-h-0">
              Preview Sample Attempt 2
            </button>
          )}
          {!defenseMode && attemptNumber === 1 && (
            <button type="button" onClick={onStartRespeak} className="btn btn-primary btn-sm col-span-2 sm:col-span-1 w-full sm:w-auto justify-center min-h-[40px] sm:min-h-0">
              Practice Tightened Version →
            </button>
          )}
        </div>
      </div>

      {analysis.llmWarning && (
        <div className="alert alert-warning">
          <span className="min-w-0 break-words">{analysis.llmWarning}</span>
        </div>
      )}

      {/* Stacked Mirror Diff Waveform inside Sky-Grain Studio Frame */}
      <div
        ref={track1StageRef}
        className={`fm-grain-stage rounded-xl sm:rounded-2xl p-2 sm:p-4 min-w-0 scroll-mt-28 sm:scroll-mt-24 transition-shadow duration-300 ${
          waveformHighlighted ? 'ring-2 ring-blue-500/55 shadow-lg' : ''
        }`}
      >
        <div className="card overflow-hidden shadow-md min-w-0">
          <audio
            ref={audioRef}
            src={audioUrl || undefined}
            onTimeUpdate={(e) => {
              const t = e.currentTarget.currentTime;
              setCurrentTime(t);
              if (abPhaseRef.current === 'raw' && t >= abSwitchAtRef.current) {
                triggerAbPhaseCrisp();
              }
            }}
            onLoadedMetadata={(e) => {
              if (Number.isFinite(e.currentTarget.duration) && e.currentTarget.duration > 0) {
                setAudioDuration(e.currentTarget.duration);
              }
            }}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onEnded={() => {
              setIsPlaying(false);
              if (abPhaseRef.current === 'raw') {
                triggerAbPhaseCrisp();
              }
            }}
            className="hidden"
          />

          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:px-5 sm:py-3 border-b border-slate-100 bg-slate-50/70">
            <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
              <button
                type="button"
                onClick={togglePlayPause}
                disabled={!audioUrl}
                aria-label={isPlaying ? 'Pause recording' : 'Play recording'}
                className="inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-slate-900 text-white hover:bg-slate-800 active:scale-95 transition-all disabled:opacity-40 disabled:cursor-not-allowed shadow-sm shrink-0"
              >
                {isPlaying ? (
                  <svg className="w-3.5 h-3.5 sm:w-4 sm:h-4" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                    <rect x="4" y="3" width="2.8" height="10" rx="0.8" />
                    <rect x="9.2" y="3" width="2.8" height="10" rx="0.8" />
                  </svg>
                ) : (
                  <svg className="w-3.5 h-3.5 sm:w-4 sm:h-4 translate-x-[1px]" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                    <path d="M4.5 2.8a.6.6 0 0 1 .9-.52l8.2 5.2a.6.6 0 0 1 0 1.04l-8.2 5.2a.6.6 0 0 1-.9-.52V2.8z" />
                  </svg>
                )}
              </button>

              <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
                <button type="button" onClick={() => skipBy(-5)} disabled={!audioUrl} className="min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 inline-flex items-center justify-center px-2 py-1 rounded-md text-xs font-medium tabular-nums text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 disabled:opacity-40">
                  -5s
                </button>
                <button type="button" onClick={() => skipBy(5)} disabled={!audioUrl} className="min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 inline-flex items-center justify-center px-2 py-1 rounded-md text-xs font-medium tabular-nums text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 disabled:opacity-40">
                  +5s
                </button>
              </div>

              <div className="h-4 w-px bg-slate-200 hidden sm:block" />

              <div className="text-[11px] sm:text-xs tabular-nums flex items-baseline gap-1 shrink-0">
                <span className="font-semibold text-slate-900">{formatClock(currentTime)}</span>
                <span className="text-slate-500">/ {formatClock(totalDurationSec)}</span>
              </div>

              {(stumbleNotice || inspectedEvent) && (
                <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium border bg-blue-50 text-blue-800 border-blue-200">
                  {stumbleNotice || `${inspectedEvent.timestampSec}s · ${inspectedEvent.word}`}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={toggleSpeed}
                disabled={!audioUrl}
                className="px-2 sm:px-2.5 py-1 rounded-md border border-slate-200 bg-white text-[11px] sm:text-xs font-medium tabular-nums text-slate-700 hover:border-slate-300 disabled:opacity-40"
              >
                {playbackRate}x
              </button>
              <span className="inline-flex items-center px-2 sm:px-2.5 py-1 rounded-md bg-white border border-slate-200 text-[11px] sm:text-xs font-medium text-slate-700 tabular-nums">
                {analysis.wordsPerMin || 0} WPM
              </span>
            </div>

            {(stumbleNotice || inspectedEvent) && (
              <div className="w-full md:hidden pt-1">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border bg-blue-50 text-blue-800 border-blue-200">
                  {stumbleNotice || `${inspectedEvent.timestampSec}s · ${inspectedEvent.word}`}
                </span>
              </div>
            )}
          </div>

          <div className="p-3 sm:px-5 sm:py-4 space-y-3 bg-white">
            {/* TRACK 1: VERBATIM CAPTURE */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="font-semibold uppercase tracking-wide text-slate-600">
                  Track 1 · Verbatim Speech ({Math.round(totalDurationSec)}s captured)
                </span>
                <div className="flex flex-wrap items-center gap-3 text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-amber-500" /> Crutch / Filler
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-violet-500" /> Code-Mix
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2 rounded-sm bg-rose-500/80" /> Freeze &gt;1.2s
                  </span>
                </div>
              </div>

              <div
                role="slider"
                tabIndex={0}
                aria-label="Verbatim diagnostic waveform timeline (left/right arrows scrub 2 seconds)"
                aria-valuemin={0}
                aria-valuemax={Math.round(totalDurationSec)}
                aria-valuenow={Math.round(currentTime)}
                onClick={handleTrackClick}
                onKeyDown={handleTrackKeyDown}
                onMouseMove={handleTrackMove}
                onMouseLeave={() => setHoverTime(null)}
                className="relative h-16 sm:h-20 rounded-xl bg-slate-50 border border-slate-200/90 px-2.5 sm:px-3 py-2 sm:py-2.5 cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                {freezeEvents.map((ev) => {
                  const startPct = Math.min(96, Math.max(0, (Number(ev.timestampSec || 0) / totalDurationSec) * 100));
                  const durPct = Math.min(100 - startPct, Math.max(2.5, ((Number(ev.durationSec) || 1.3) / totalDurationSec) * 100));
                  const isSelected = activeEventId === ev.id || hoveredEventId === ev.id;
                  return (
                    <div
                      key={`zone-${ev.id}`}
                      style={{ left: `${startPct}%`, width: `${durPct}%` }}
                      className={`absolute inset-y-1 rounded-md pointer-events-none transition-colors ${
                        isSelected ? 'bg-rose-500/20 border-x border-rose-500/70' : 'bg-rose-500/10 border-x border-rose-300/70'
                      }`}
                    />
                  );
                })}

                <div className="relative z-10 h-full flex items-center justify-between gap-[2px] sm:gap-[3px] pointer-events-none">
                  {waveBars.map((amp, idx) => {
                    const barPct = ((idx + 0.5) / waveBars.length) * 100;
                    const barSec = (barPct / 100) * totalDurationSec;
                    const played = barPct <= progressPct;
                    const nearCrutch = (analysis.events || []).find(
                      (ev) => ev.kind !== 'freeze' && Math.abs(Number(ev.timestampSec || 0) - barSec) <= totalDurationSec / 56
                    );
                    const inFreeze = freezeEvents.some(
                      (ev) =>
                        barSec >= Number(ev.timestampSec || 0) - 0.15 &&
                        barSec <= Number(ev.timestampSec || 0) + (Number(ev.durationSec) || 1.3)
                    );

                    let barColor = played ? 'bg-blue-600' : 'bg-slate-300/85';
                    if (inFreeze) barColor = played ? 'bg-rose-500' : 'bg-rose-300/85';
                    else if (nearCrutch) {
                      barColor =
                        nearCrutch.kind === 'hinglish'
                          ? played
                            ? 'bg-violet-500'
                            : 'bg-violet-400/90'
                          : played
                            ? 'bg-amber-500'
                            : 'bg-amber-400/90';
                    }

                    return (
                      <span
                        key={idx}
                        style={{ height: `${Math.round(amp * 100)}%` }}
                        className={`flex-1 max-w-[4px] rounded-full transition-colors duration-100 ${barColor}`}
                      />
                    );
                  })}
                </div>

                <div style={{ left: `${progressPct}%` }} className="absolute inset-y-1 w-[2px] -translate-x-1/2 bg-slate-900 pointer-events-none z-20 transition-[left] duration-75">
                  <span className="absolute -top-0.5 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-slate-900 shadow-sm" />
                </div>

                {hoverTime !== null && (
                  <div style={{ left: `${Math.min(97, Math.max(3, (hoverTime / totalDurationSec) * 100))}%` }} className="hidden sm:block absolute inset-y-1 w-px bg-slate-400/80 pointer-events-none z-10">
                    <span className="absolute -top-6 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded bg-slate-900 text-white text-[11px] font-medium tabular-nums shadow">
                      {hoverTime}s
                    </span>
                  </div>
                )}

                {(analysis.events || []).map((ev) => {
                  const pct = Math.min(97, Math.max(3, (Number(ev.timestampSec || 0) / totalDurationSec) * 100));
                  const isFreeze = ev.kind === 'freeze';
                  const pinColor = isFreeze
                    ? 'bg-rose-500'
                    : ev.kind === 'hinglish'
                      ? 'bg-violet-500'
                      : 'bg-amber-500';
                  const isActive = activeEventId === ev.id || hoveredEventId === ev.id;
                  return (
                    <button
                      key={ev.id}
                      type="button"
                      onMouseEnter={() => setHoveredEventId(ev.id)}
                      onMouseLeave={() => setHoveredEventId(null)}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleScrub(ev.timestampSec, ev.id, true);
                      }}
                      title={`Replay 3s stumble window around ${ev.timestampSec}s (${ev.word})`}
                      style={{ left: `${pct}%` }}
                      className={`absolute -bottom-1.5 -translate-x-1/2 z-30 flex items-center justify-center w-5 h-5 rounded-full transition-transform ${
                        isActive ? 'scale-125' : 'hover:scale-125'
                      }`}
                    >
                      <span className={`block w-2.5 h-2.5 rounded-full border border-white shadow-sm ${pinColor}`} />
                    </button>
                  );
                })}
              </div>

              {/* Inline Clickable Verbatim Diff Tokens (Click any crutch or freeze for 3s Stumble Replay) */}
              {annotatedTokens.length > 0 && (
                <div className="rounded-lg bg-slate-50/90 border border-slate-200/80 px-3 py-2 text-xs leading-relaxed">
                  <div className="flex flex-wrap items-center gap-x-1 gap-y-1">
                    {annotatedTokens.map((tok) => {
                      if (!tok.event) {
                        return (
                          <span key={tok.key} className="text-slate-700">
                            {tok.text}
                          </span>
                        );
                      }
                      const ev = tok.event;
                      const isActive = activeEventId === ev.id;
                      const pillCls =
                        ev.kind === 'hinglish'
                          ? 'bg-violet-100 text-violet-900 border-violet-300'
                          : 'bg-amber-100 text-amber-900 border-amber-300';
                      return (
                        <button
                          key={tok.key}
                          type="button"
                          onClick={() => handleScrub(ev.timestampSec, ev.id, true)}
                          title={`Click to replay 3s window around ${ev.timestampSec}s`}
                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border font-medium transition-all ${pillCls} ${
                            isActive ? 'ring-2 ring-slate-900/30 scale-[1.03]' : 'hover:brightness-95'
                          }`}
                        >
                          <span className="line-through decoration-slate-500/60">{tok.text}</span>
                          <span className="text-[11px] font-mono opacity-80">{ev.timestampSec}s</span>
                        </button>
                      );
                    })}
                    {freezeEvents.map((ev) => (
                      <button
                        key={`inline-${ev.id}`}
                        type="button"
                        onClick={() => handleScrub(ev.timestampSec, ev.id, true)}
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[11px] font-medium bg-rose-50 text-rose-800 border-rose-200 ${
                          activeEventId === ev.id ? 'ring-2 ring-rose-500/40' : 'hover:bg-rose-100'
                        }`}
                      >
                        <span>[{ev.durationSec || 1.3}s pause at {ev.timestampSec}s]</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* TRACK 2: STACKED TIGHTENED 30s "CRISP SELF" TRACK */}
            <div className="pt-2.5 border-t border-slate-200/80 space-y-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <img src="/assets/icons/voice-clone.svg" alt="" aria-hidden="true" width="14" height="14" className="shrink-0" />
                  <span className="font-semibold uppercase tracking-wide text-emerald-800">
                    Track 2 · Tightened Crisp Self (~{Math.round(activeCrispDuration)}s)
                  </span>
                  {timeSavedSec > 0 && (
                    <span className="badge badge-success">{timeSavedSec}s fluff removed</span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {audioUrl && (
                    <button
                      type="button"
                      disabled={cloneState.loading || abState.preparing}
                      onClick={handleToggleAbCompare}
                      className={`btn btn-sm shrink-0 ${
                        abState.active
                          ? 'bg-slate-900 text-white hover:bg-slate-800'
                          : 'btn-ghost bg-white border border-slate-200 hover:border-slate-900'
                      }`}
                    >
                      {abState.preparing
                        ? 'Preparing A/B…'
                        : abState.active
                          ? `Stop A/B (${abState.phase === 'raw' ? 'Raw' : 'Crisp'})`
                          : 'Compare: Raw → Cloned'}
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={cloneState.loading}
                    onClick={handleHearCrispSelf}
                    className="btn btn-accent btn-sm shrink-0"
                  >
                    <SpeakerIcon size={13} />
                    <span>
                      {cloneState.loading
                        ? 'Cloning Your Voice…'
                        : cloneState.audioUrl
                          ? clonePlaying
                            ? 'Pause Crisp Self'
                            : 'Replay Your Crisp Self'
                          : 'Hear Your Crisp Self (Voice Clone)'}
                    </span>
                  </button>
                </div>
              </div>

              {abState.notice && (
                <div
                  className={`px-3 py-1.5 rounded-lg border text-[11px] font-medium flex items-center justify-between gap-2 fade-in ${
                    abState.phase === 'crisp'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-blue-50 border-blue-200 text-blue-900'
                  }`}
                >
                  <span>{abState.notice}</span>
                  {abState.active && (
                    <span className="font-mono uppercase text-[11px]">
                      {abState.phase === 'raw' ? 'A: RAW' : 'B: CLONED CRISP'}
                    </span>
                  )}
                </div>
              )}

              {/* Proportionally scaled green waveform aligned edge-to-edge beneath Track 1 */}
              <div className={`w-full rounded-xl bg-emerald-50/40 border p-2 sm:p-2.5 transition-all ${
                abState.phase === 'crisp' ? 'border-emerald-500 ring-2 ring-emerald-500/20' : 'border-emerald-200/80'
              }`}>
                {(() => {
                  const showSavedTail = timeSavedSec > 0 && crispWidthPct <= 88;
                  return (
                    <div className="w-full flex items-center gap-2">
                      <div
                        role={cloneState.audioUrl ? 'slider' : undefined}
                        tabIndex={cloneState.audioUrl ? 0 : undefined}
                        aria-label="Tightened crisp self playback timeline"
                        onClick={handleCrispTrackClick}
                        style={{ width: showSavedTail ? `${crispWidthPct}%` : '100%' }}
                        className={`relative min-w-0 h-11 rounded-lg bg-white border border-emerald-200 px-2.5 py-1.5 flex items-center justify-between gap-[2px] ${
                          cloneState.audioUrl ? 'cursor-pointer' : ''
                        }`}
                      >
                        {crispBars.map((amp, idx) => {
                          const pct = ((idx + 0.5) / crispBars.length) * 100;
                          const played = cloneState.audioUrl && pct <= crispProgressPct;
                          return (
                            <span
                              key={idx}
                              style={{ height: `${Math.round(amp * 100)}%` }}
                              className={`flex-1 max-w-[4px] rounded-full transition-colors ${
                                played ? 'bg-emerald-600' : 'bg-emerald-400/75'
                              }`}
                            />
                          );
                        })}

                        {cloneState.audioUrl && (
                          <div
                            style={{ left: `${crispProgressPct}%` }}
                            className="absolute inset-y-1 w-[2px] -translate-x-1/2 bg-emerald-950 pointer-events-none"
                          />
                        )}
                      </div>

                      {showSavedTail && (
                        <div
                          aria-label={`${timeSavedSec} seconds cut from Track 1`}
                          style={{
                            backgroundImage:
                              'repeating-linear-gradient(-45deg, rgba(16,185,129,0.06), rgba(16,185,129,0.06) 6px, transparent 6px, transparent 12px)',
                          }}
                          className="flex-1 min-w-[46px] sm:min-w-[82px] h-11 rounded-lg border border-dashed border-emerald-300/90 flex items-center justify-center px-1.5 sm:px-2"
                        >
                          <span className="text-[11px] font-medium tabular-nums text-emerald-800 whitespace-nowrap">
                            −{timeSavedSec}s<span className="hidden sm:inline"> saved</span>
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })()}

                <p className="mt-2 text-[17px] text-slate-900 fm-quote-serif line-clamp-2">
                  &ldquo;{analysis.tightenedScript}&rdquo;
                </p>
                <div className="mt-2 pt-2 border-t border-emerald-200/60 flex items-center justify-between gap-2 text-[11px] text-emerald-800">
                  <SarvamAttribution
                    tone="dark"
                    prefix="Instant Voice Cloning ·"
                    size={10}
                    prefixClassName="text-[11px] text-emerald-800"
                  />
                  <span className="font-mono text-emerald-700">16 kHz Mirror</span>
                </div>
              </div>

              {(cloneState.audioUrl || cloneState.notice) && (
                <div className="p-2.5 rounded-lg bg-emerald-50/60 border border-emerald-200/80 space-y-2 fade-in">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-medium text-emerald-900">
                    <span>{cloneState.notice || 'Tightened 30-second answer ready'}</span>
                    {cloneState.model && (
                      <span className="font-mono text-emerald-700">
                        {formatVoiceEngineLabel(cloneState.model, cloneState.cloned)}
                      </span>
                    )}
                  </div>
                  <audio
                    ref={clonedAudioRef}
                    controls
                    src={cloneState.audioUrl || undefined}
                    onTimeUpdate={(e) => setCloneTime(e.currentTarget.currentTime)}
                    onLoadedMetadata={(e) => {
                      if (Number.isFinite(e.currentTarget.duration) && e.currentTarget.duration > 0) {
                        setCloneDuration(e.currentTarget.duration);
                      }
                    }}
                    onPlay={() => setClonePlaying(true)}
                    onPause={() => setClonePlaying(false)}
                    onEnded={() => {
                      setClonePlaying(false);
                      if (abPhaseRef.current === 'crisp') stopAbCompare();
                    }}
                    className={cloneState.audioUrl ? '' : 'hidden'}
                  />
                </div>
              )}

              {/* Cross-Lingual Practice Panel (Mayura / Sarvam Translate) */}
              <div className="pt-3 border-t border-slate-200/80 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <SarvamLogomark tone="dark" size={13} />
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-900">
                      Cross-Lingual Practice · Mayura / Sarvam Translate
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-500">
                    11+ Indian languages &amp; Roman pronunciation
                  </span>
                </div>

                <div className="flex flex-wrap items-end gap-2 text-xs">
                  <div className="min-w-[165px] flex-1 sm:flex-none">
                    <label htmlFor="fm-translate-lang" className="block text-[11px] font-medium text-slate-600 mb-1">
                      Target Language
                    </label>
                    <select
                      id="fm-translate-lang"
                      name="translateTarget"
                      value={translateTarget}
                      onChange={(e) => {
                        setTranslateTarget(e.target.value);
                        setTranslationState((prev) => ({ ...prev, result: null, error: '' }));
                      }}
                      className="w-full bg-white border border-slate-200 rounded-lg pl-3 pr-9 py-2 sm:py-1.5 text-xs text-slate-900 truncate focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                    >
                      {TRANSLATE_TARGETS.map((lang) => (
                        <option key={lang.code} value={lang.code}>
                          {lang.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="min-w-full sm:min-w-[165px] flex-1 sm:flex-none">
                    <label htmlFor="fm-translate-mode" className="block text-[11px] font-medium text-slate-600 mb-1">
                      Speaking Tone
                    </label>
                    <select
                      id="fm-translate-mode"
                      name="translateMode"
                      value={translateMode}
                      onChange={(e) => setTranslateMode(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-lg pl-3 pr-9 py-2 sm:py-1.5 text-xs text-slate-900 truncate focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                    >
                      <option value="modern-colloquial">Modern Colloquial</option>
                      <option value="code-mixed">Code-Mixed (Natural)</option>
                      <option value="formal">Formal Executive</option>
                    </select>
                  </div>

                  {translateTarget !== 'en-IN' && (
                    <label
                      htmlFor="fm-translate-roman"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-700 cursor-pointer h-[30px]"
                    >
                      <input
                        id="fm-translate-roman"
                        type="checkbox"
                        checked={romanScript}
                        onChange={(e) => setRomanScript(e.target.checked)}
                        className="accent-blue-600"
                      />
                      <span>Roman script</span>
                    </label>
                  )}

                  <button
                    type="button"
                    disabled={translationState.loading}
                    onClick={handleTranslateScript}
                    className="btn btn-primary btn-sm h-[30px] shrink-0"
                  >
                    {translationState.loading ? 'Translating…' : 'Translate Script & Beats'}
                  </button>
                </div>

                {translationState.error && (
                  <div className="alert alert-warning text-xs">{translationState.error}</div>
                )}

                {translationState.result && (
                  <div className="p-3 rounded-xl bg-blue-50/40 border border-blue-200/80 space-y-2.5 fade-in">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="badge bg-slate-900 text-white">
                          {translationState.result.model}
                        </span>
                        <span className="text-slate-600 font-mono">
                          {translationState.result.sourceLanguageCode} → {translationState.result.targetLanguageCode}
                        </span>
                        {translationState.model && (
                          <span className="badge badge-success">
                            {formatVoiceEngineLabel(translationState.model, translationState.cloned)}
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={translationState.audioLoading}
                        onClick={handlePlayTranslatedVoice}
                        className="btn btn-accent btn-sm shrink-0"
                      >
                        <SpeakerIcon size={12} />
                        <span>
                          {translationState.audioLoading
                            ? 'Synthesizing…'
                            : translationState.audioUrl
                              ? translationState.playing
                                ? 'Pause Translated'
                                : 'Replay Translated'
                              : audioBase64
                                ? 'Hear in My Cloned Voice'
                                : 'Hear Regional Voice'}
                        </span>
                      </button>
                    </div>

                    <p className="text-xs font-medium text-slate-900 leading-relaxed bg-white rounded-lg p-2.5 border border-blue-100">
                      {translationState.result.translatedText}
                    </p>

                    {Array.isArray(translationState.result.translatedBeats) &&
                      translationState.result.translatedBeats.length > 0 && (
                        <div className="grid gap-1.5 sm:grid-cols-3 text-[11px]">
                          {translationState.result.translatedBeats.map((b, i) => (
                            <div
                              key={i}
                              className="p-2 rounded-lg bg-white border border-blue-100 text-slate-800 leading-snug"
                            >
                              <span className="block text-[11px] font-semibold uppercase tracking-wider text-blue-700 mb-0.5">
                                {BEAT_STAGES[i] || `BEAT ${i + 1}`}
                              </span>
                              {b}
                            </div>
                          ))}
                        </div>
                      )}

                    {translationState.notice && (
                      <p className="text-[11px] text-slate-600">{translationState.notice}</p>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Balanced 3-Column Diagnostic Core Row */}
      <div className="grid grid-cols-1 gap-3.5 sm:gap-4 lg:grid-cols-12 items-stretch min-w-0">
        {/* Card 1: Time-to-Point & Calibrated Sarvam Prism Rubric */}
        <div className="lg:col-span-4 metric-card flex flex-col justify-between gap-4 min-w-0">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="section-number">1</span>
                <span className="metric-label mb-0">Time-to-Point &amp; Prism</span>
              </div>
              <span className={`badge ${onTimeTarget ? 'badge-success' : 'badge-warning'}`}>
                {onTimeTarget ? 'On Target (<5s)' : '<5s Target'}
              </span>
            </div>

            <div className="flex items-baseline justify-between gap-2">
              <div className="metric-value text-slate-900 tabular-nums">
                <RollingCounter value={analysis.timeToPointSec} decimals={1} suffix="s" duration={600} />
              </div>
              <div className="text-right">
                <span className="text-xs font-semibold text-slate-500 block">
                  Sarvam Prism
                </span>
                <span className="font-mono tabular-nums text-lg font-bold text-blue-700">
                  <RollingCounter value={prism.clarityScore ?? 0} suffix="/100" duration={680} />
                </span>
              </div>
            </div>
            <p className="text-[13px] text-slate-700 leading-relaxed">{analysis.timeToPointVerdict}</p>

            {/* Calibrated Prism Sub-scores */}
            <div className="pt-2 border-t border-slate-100 space-y-2 text-[11px]">
              {[
                { label: 'Directness', val: Number(prism?.directness?.score || 0) },
                { label: 'Structure', val: Number(prism?.structure?.score || 0) },
                { label: 'Filler Control', val: Number(prism?.filler_control?.score || 0) },
              ].map((row) => (
                <div key={row.label}>
                  <div className="flex justify-between font-medium text-slate-700 mb-0.5">
                    <span>{row.label}</span>
                    <span className="font-mono tabular-nums text-slate-900">{row.val.toFixed(1)}/5</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        row.val >= 3.8 ? 'bg-emerald-500' : row.val >= 2.7 ? 'bg-amber-500' : 'bg-rose-500'
                      }`}
                      style={{ width: `${Math.min(100, Math.round((row.val / 5) * 100))}%` }}
                    />
                  </div>
                </div>
              ))}
              <div className="flex items-center justify-between pt-1 text-slate-600">
                <span>Pressure Recovery</span>
                <span className={`font-semibold ${prism?.pressure_recovery?.recovered ? 'text-emerald-700' : 'text-amber-700'}`}>
                  {prism?.pressure_recovery?.recovered ? 'Yes' : 'Needs Cue'}
                </span>
              </div>
            </div>
          </div>

          {analysis.roleFeedback && (
            <div className="p-3 rounded-lg bg-slate-50/90 border border-slate-200 border-l-2 border-l-blue-600 text-xs text-slate-700 leading-relaxed">
              <div className="font-semibold text-slate-900 text-xs mb-1">
                Role Calibration
              </div>
              {analysis.roleFeedback}
            </div>
          )}
        </div>

        {/* Card 2: Crutch & Pause Map */}
        <div className="lg:col-span-4 metric-card flex flex-col justify-between gap-3 min-w-0">
          <div className="space-y-3 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="section-number">2</span>
                <span className="metric-label mb-0">Crutch &amp; Pause Map</span>
              </div>
              <span className="text-xs text-slate-500 tabular-nums">
                <strong className="text-slate-900">{analysis.crutchCount}</strong> crutches ·{' '}
                <strong className="text-slate-900">{analysis.freezeCount}</strong> freezes
              </span>
            </div>

            <div className="metric-value text-slate-900 tabular-nums">
              {analysis.crutchesPerMin}
              <span className="text-base font-medium text-slate-500 ml-0.5">/min</span>
            </div>

            {analysis.events?.length > 0 ? (
              <div className="space-y-1.5 max-h-[300px] overflow-y-auto pr-0.5">
                {analysis.events.map((ev) => {
                  const isActive = activeEventId === ev.id;
                  const dotColor =
                    ev.kind === 'freeze'
                      ? 'bg-rose-500'
                      : ev.kind === 'hinglish'
                        ? 'bg-violet-500'
                        : 'bg-amber-500';
                  const rowBg = isActive
                    ? 'border-slate-900 bg-slate-50 ring-1 ring-slate-900/15'
                    : 'border-slate-200/90 bg-white hover:border-slate-300 hover:bg-slate-50/80';

                  return (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => handleScrub(ev.timestampSec, ev.id, true, { scrollToTrack: true })}
                      title={`Jump to audio and replay 3s window around ${ev.timestampSec}s`}
                      className={`w-full text-left px-2.5 py-2 rounded-lg border transition-all flex items-center justify-between gap-2 ${rowBg}`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`w-2 h-2 rounded-full shrink-0 ${dotColor}`} />
                        <span className="text-[11px] font-semibold tabular-nums text-slate-500 shrink-0 w-9">
                          {ev.timestampSec}s
                        </span>
                        <span className="text-xs font-medium text-slate-900 truncate">
                          {ev.word}
                          {ev.suggestion && <span className="text-slate-500 font-normal"> → {ev.suggestion}</span>}
                        </span>
                      </div>
                      <span className="text-[11px] font-medium text-blue-600 shrink-0">Replay 3s</span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="alert alert-success">Zero fillers, crutches, or freezes detected.</div>
            )}
          </div>

          <p className="text-[11px] text-slate-500">
            Click any marker to jump to that part of the audio and replay 3 seconds.
          </p>
        </div>

        {/* Card 3: 3 Anchor Beats & Tightened 30s Script */}
        <div className="lg:col-span-4 card p-4 sm:p-5 flex flex-col justify-between gap-3.5 min-w-0">
          <div className="space-y-3 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="section-number">3</span>
                <span className="section-heading">3 Anchor Beats</span>
              </div>
              <button
                type="button"
                onClick={() => setShowFullScript((v) => !v)}
                className="btn btn-ghost btn-sm"
              >
                {showFullScript ? 'Hide Script' : 'Full 30s Script'}
              </button>
            </div>

            <div className="space-y-2">
              {(analysis.anchorBeats || []).map((beat, i) => (
                <div key={i} className="p-2.5 rounded-lg bg-slate-50/90 border border-slate-200/80 space-y-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200/70">
                      {BEAT_STAGES[i] || `BEAT ${i + 1}`}
                    </span>
                  </div>
                  <p className="text-[13px] font-medium text-slate-900 leading-snug">{beat}</p>
                </div>
              ))}
            </div>

            {showFullScript && (
              <div className="p-3 bg-blue-50/40 rounded-lg text-xs text-slate-800 leading-relaxed border border-blue-200/70 fade-in">
                <div className="flex items-center justify-between text-xs font-semibold text-blue-700 mb-1.5">
                  <span>Tightened 30s Target</span>
                  <span className="tabular-nums">{scriptWords} words</span>
                </div>
                <p className="text-[18px] text-slate-900 fm-quote-serif">
                  &ldquo;{analysis.tightenedScript}&rdquo;
                </p>
              </div>
            )}
          </div>

          <p className="text-[11px] text-slate-500">
            Speak from these 3 beats on Attempt 2 instead of memorizing word for word.
          </p>
        </div>
      </div>

      {/* Document AI Keyterms Hit Tracker */}
      {(() => {
        const cov = analysis?.keytermCoverage;
        const fallbackTerms = Array.isArray(dictionaryContext) ? dictionaryContext : [];
        let resolved = cov && cov.total > 0 ? cov : null;
        if (!resolved && fallbackTerms.length > 0) {
          const hay = `${rawTranscript || ''}\n${cleanedTranscript || ''}`.toLowerCase();
          const hitTerms = fallbackTerms.filter((t) => hay.includes(String(t || '').toLowerCase()));
          const missedTerms = fallbackTerms.filter((t) => !hitTerms.includes(t));
          resolved = {
            total: fallbackTerms.length,
            hitCount: hitTerms.length,
            hitRatePct: Math.round((hitTerms.length / fallbackTerms.length) * 100),
            hitTerms,
            missedTerms,
          };
        }
        if (!resolved || resolved.total === 0) return null;

        const visibleMissed = showAllMissedTerms
          ? resolved.missedTerms
          : resolved.missedTerms.slice(0, 10);
        const hiddenMissedCount = Math.max(0, resolved.missedTerms.length - visibleMissed.length);

        return (
          <div className="card p-4 sm:p-5 space-y-3 min-w-0 fade-in">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <SarvamLogomark tone="dark" size={14} />
                <div className="min-w-0">
                  <h3 className="section-heading">Document AI Keyterms Hit Tracker</h3>
                  <p className="text-xs text-slate-500">
                    Compares your uploaded PDF / note keyterms against what you actually said aloud via Saaras v4.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="badge bg-slate-900 text-white font-mono">
                  {resolved.hitCount}/{resolved.total} Spoken ({resolved.hitRatePct}%)
                </span>
              </div>
            </div>

            <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  resolved.hitRatePct >= 40 ? 'bg-emerald-500' : resolved.hitRatePct > 0 ? 'bg-blue-600' : 'bg-amber-500'
                }`}
                style={{ width: `${Math.max(4, Math.min(100, resolved.hitRatePct))}%` }}
              />
            </div>

            <div className="grid gap-3 md:grid-cols-2 text-xs">
              <div className="p-3 rounded-xl bg-emerald-50/50 border border-emerald-200/80 space-y-2">
                <div className="text-xs font-semibold text-emerald-800">
                  Spoken Aloud ({resolved.hitTerms.length})
                </div>
                {resolved.hitTerms.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {resolved.hitTerms.map((term) => (
                      <span
                        key={term}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-emerald-200 text-emerald-900 font-medium text-[11px]"
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        {term}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-500">
                    None of your uploaded Document AI terms were spoken yet—hit 2–3 in Attempt 2 for stronger role calibration.
                  </p>
                )}
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700">
                    Ready to Pull Into Attempt 2 ({resolved.missedTerms.length})
                  </span>
                  {resolved.missedTerms.length > 10 && (
                    <button
                      type="button"
                      onClick={() => setShowAllMissedTerms((v) => !v)}
                      className="text-[11px] font-medium text-blue-700 hover:underline"
                    >
                      {showAllMissedTerms ? 'Show fewer' : `+${resolved.missedTerms.length - 10} more`}
                    </button>
                  )}
                </div>
                {visibleMissed.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {visibleMissed.map((term) => (
                      <span
                        key={term}
                        className="inline-flex items-center px-2 py-0.5 rounded-md bg-white border border-dashed border-slate-300 text-slate-700 text-[11px]"
                      >
                        {term}
                      </span>
                    ))}
                    {hiddenMissedCount > 0 && (
                      <span className="text-[11px] text-slate-500 self-center">+{hiddenMissedCount} more</span>
                    )}
                  </div>
                ) : (
                  <p className="text-[11px] text-emerald-700 font-medium">
                    Every extracted Document AI term appeared in your spoken answer.
                  </p>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Dictate Structured Notes + Token Factory Open-Weight Second Opinion */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 min-w-0">
        <div className="lg:col-span-6 card p-4 sm:p-5 space-y-3 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <SarvamLogomark tone="dark" size={14} />
              <div className="min-w-0">
                <h3 className="section-heading">Clean Bullet Notes · Sarvam Dictate</h3>
                <p className="text-xs text-slate-500">
                  Converts raw filler-heavy speech directly into clean summary notes keeping exact numbers.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={dictateState.loading}
              onClick={handleExtractDictateNotes}
              className="btn btn-ghost btn-sm bg-white border border-slate-200 hover:border-slate-900 shrink-0"
            >
              {dictateState.loading ? 'Formatting…' : dictateState.notesText ? 'Re-run Dictate' : 'Extract Clean Notes'}
            </button>
          </div>

          {dictateState.error && <div className="alert alert-warning text-xs">{dictateState.error}</div>}

          {dictateState.notesText ? (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/90 space-y-2 fade-in">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="badge bg-slate-900 text-white">{dictateState.model || 'dictate-v1'}</span>
                <div className="flex items-center gap-2">
                  <span className="text-slate-500">Structured Output</span>
                  <button
                    type="button"
                    onClick={async () => {
                      const md = buildSessionNotesMarkdown({
                        scenarioTitle: scenario?.title || scenario?.category,
                        category: scenario?.category || 'Daily Clarity',
                        attempt1: {
                          timeToPointSec: analysis?.timeToPointSec,
                          crutchesPerMin: analysis?.crutchesPerMin,
                          prismScore: analysis?.prism?.clarityScore,
                        },
                        dictateNotes: dictateState.notesText,
                        dictateModel: dictateState.model || 'dictate-v1',
                        tightenedScript: analysis?.tightenedScript || '',
                        anchorBeats: analysis?.anchorBeats || [],
                      });
                      try {
                        await navigator.clipboard.writeText(md);
                        setDictateCopied(true);
                        setTimeout(() => setDictateCopied(false), 2000);
                      } catch {
                        // ignore clipboard errors
                      }
                    }}
                    className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700 hover:border-slate-900 font-medium"
                  >
                    {dictateCopied ? 'Copied .md' : 'Copy Notes (.md)'}
                  </button>
                </div>
              </div>
              <pre className="text-xs text-slate-800 whitespace-pre-wrap font-sans leading-relaxed m-0">
                {dictateState.notesText}
              </pre>
              {dictateState.notice && <p className="text-[11px] text-slate-500">{dictateState.notice}</p>}
            </div>
          ) : (
            <div className="px-3 py-2.5 rounded-lg bg-slate-50/70 border border-dashed border-slate-200 text-xs text-slate-500">
              Click Extract Clean Notes to synthesize your spoken attempt with <span className="font-mono text-slate-700">dictate-v1</span>.
            </div>
          )}
        </div>

        <div className="lg:col-span-6 card p-4 sm:p-5 space-y-3 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <SarvamLogomark tone="dark" size={14} />
              <div className="min-w-0">
                <h3 className="section-heading">Second Opinion · Token Factory</h3>
                <p className="text-xs text-slate-500">
                  Cross-check Sarvam 105B coaching with an open-weight model on Sarvam&apos;s V2 API.
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-2 text-xs">
            <div className="flex-1 min-w-[180px]">
              <label htmlFor="fm-token-factory-select" className="block text-[11px] font-medium text-slate-600 mb-1">
                Open-Weight Model
              </label>
              <select
                id="fm-token-factory-select"
                name="tokenFactoryModel"
                value={tokenFactoryModel}
                onChange={(e) => setTokenFactoryModel(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              >
                {TOKEN_FACTORY_MODELS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              disabled={secondOpinionState.loading}
              onClick={handleRunSecondOpinion}
              className="btn btn-primary btn-sm h-[30px] shrink-0"
            >
              {secondOpinionState.loading ? 'Evaluating…' : 'Get Open-Weight Critique'}
            </button>
          </div>

          {secondOpinionState.error && <div className="alert alert-warning text-xs">{secondOpinionState.error}</div>}

          {secondOpinionState.result ? (
            <div className="p-3 rounded-xl bg-blue-50/40 border border-blue-200/80 space-y-2 text-xs fade-in">
              <div className="flex items-center justify-between gap-2">
                <span className="badge bg-slate-900 text-white">{secondOpinionState.result.model}</span>
                <span className="text-[11px] font-medium text-blue-800">Token Factory V2</span>
              </div>
              <div className="grid gap-1.5">
                <p className="text-slate-800"><strong className="text-emerald-800">Strength:</strong> {secondOpinionState.result.strength}</p>
                <p className="text-slate-800"><strong className="text-amber-800">Sharpen:</strong> {secondOpinionState.result.weakness}</p>
                <p className="px-3 py-2.5 rounded-lg bg-white border border-blue-100 border-l-2 border-l-blue-500 text-slate-950 text-[19px] sm:text-[20px] fm-quote-serif">
                  &ldquo;{secondOpinionState.result.openerRewrite}&rdquo;
                </p>
              </div>
              {secondOpinionState.result.notice && (
                <p className="text-[11px] text-slate-500">{secondOpinionState.result.notice}</p>
              )}
            </div>
          ) : (
            <div className="px-3 py-2.5 rounded-lg bg-slate-50/70 border border-dashed border-slate-200 text-xs text-slate-500">
              Compare a second blunt hiring-manager critique from Gemma 4, Qwen 3.8 27B, or GLM 5.3 Flash.
            </div>
          )}
        </div>
      </div>

      {/* Card 4: Counterpart Follow-Up Probes */}
      {followUpList.length > 0 && (
        <div className="card p-4 sm:p-5 space-y-3.5 sm:space-y-4 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-start sm:items-center gap-2.5 min-w-0">
              <span className="section-number mt-0.5 sm:mt-0">4</span>
              <div className="min-w-0">
                <h3 className="section-heading">Counterpart Follow-Up Probes (Spoken Audio)</h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  {hasRoleContext
                    ? 'Grounded in what you spoke alongside your uploaded Document AI context'
                    : 'Generated by Sarvam 105B from your spoken answer — hear it aloud or launch a 20s live defense'}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {onOpenVoiceAgent && (
                <LabelSlideButton
                  variant="primary"
                  size="sm"
                  arrow="->"
                  onClick={onOpenVoiceAgent}
                >
                  Start 3-Turn Voice Agent
                </LabelSlideButton>
              )}
              {onOpenSettings && (
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="text-[11px] font-medium text-slate-600 hover:text-slate-950 px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200/70 transition-colors shrink-0"
                >
                  {settings?.pronunciationDictId
                    ? `Jargon Dict: ${settings.pronunciationDictId}`
                    : `Jargon Rules (${Object.keys(settings?.pronunciationRules || {}).length})`}
                </button>
              )}
            </div>
          </div>

          {probeState.notice && <p className="text-xs text-slate-500">{probeState.notice}</p>}

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3 min-w-0">
            {followUpList.map((item, idx) => {
              const isProbePlaying = probeState.activeIdx === idx && probeState.playing;
              return (
                <div
                  key={idx}
                  className="p-3.5 sm:p-4 rounded-xl bg-slate-50/70 border border-slate-200/90 flex flex-col justify-between gap-3 hover:border-slate-300 hover:bg-white transition-colors min-w-0"
                >
                  <div className="space-y-2 min-w-0">
                    <div className="flex items-start sm:items-center justify-between gap-2">
                      <span className="badge badge-neutral max-w-full whitespace-normal text-left">{item.focus}</span>
                      <button
                        type="button"
                        disabled={probeState.loadingIdx === idx}
                        onClick={() => handlePlayProbe(item.question, idx)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
                      >
                        <SpeakerIcon size={12} />
                        <span>
                          {probeState.loadingIdx === idx
                            ? 'Loading'
                            : isProbePlaying
                              ? 'Pause'
                              : probeState.activeIdx === idx
                                ? 'Replay'
                                : 'Hear'}
                        </span>
                      </button>
                    </div>

                    <p className="text-[13px] font-semibold text-slate-900 leading-snug">{item.question}</p>
                  </div>

                  {onPracticeFollowUp && (
                    <button
                      type="button"
                      onClick={() => onPracticeFollowUp(item)}
                      className="btn btn-ghost btn-sm w-full justify-between bg-white border border-slate-200 hover:border-slate-900 hover:text-slate-900"
                    >
                      <span>20s Live Defense</span>
                      <span>→</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Collapsible Verbatim vs Cleaned Transcript */}
      <div className="space-y-3 min-w-0">
        <div className="card p-3.5 sm:p-4 min-w-0">
          <button
            type="button"
            onClick={() => setShowTranscripts((v) => !v)}
            className="w-full flex flex-wrap items-center justify-between gap-1.5 text-left text-xs font-semibold text-slate-700 hover:text-slate-900"
          >
            <span>{showTranscripts ? 'Hide Verbatim vs. Cleaned Transcript' : 'Show Verbatim vs. Cleaned Transcript'}</span>
            {transcriptsIdentical && <span className="font-normal text-slate-500">Single stream captured</span>}
          </button>

          {showTranscripts && (
            <div className="mt-3.5 sm:mt-4 pt-3.5 sm:pt-4 border-t border-slate-100 grid grid-cols-1 gap-4 sm:grid-cols-2 fade-in">
              <div>
                <div className="text-xs font-semibold text-slate-500 mb-1.5">Raw Verbatim (Saaras v4)</div>
                <p className={`whitespace-pre-wrap break-words ${rawTrimmed ? 'text-[18px] text-slate-800 fm-quote-serif' : 'text-sm text-slate-600'}`}>
                  {rawTrimmed ? `“${rawTrimmed}”` : '-'}
                </p>
              </div>
              <div>
                <div className="text-xs font-semibold text-slate-500 mb-1.5">Cleaned / Code-Mix Output</div>
                <p className={`whitespace-pre-wrap break-words ${cleanTrimmed ? 'text-[18px] text-slate-900 fm-quote-serif' : 'text-sm text-slate-600'}`}>
                  {cleanTrimmed ? `“${cleanTrimmed}”` : '-'}
                </p>
              </div>
            </div>
          )}
        </div>

        {defenseMode ? (
          <div className="card px-4 py-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="text-xs sm:text-sm text-slate-600">
              Finished sparring this counterpart follow-up? Return cleanly to your saved Attempt 1/2 diagnostics.
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button type="button" onClick={onRetrySameAttempt} className="btn btn-ghost btn-sm">
                Re-record 20s Defense
              </button>
              {onReturnFromDefense && (
                <button type="button" onClick={onReturnFromDefense} className="btn btn-primary btn-sm">
                  ← Return to Original Drill Mirror
                </button>
              )}
            </div>
          </div>
        ) : attemptNumber === 1 ? (
          <div className="rounded-xl bg-slate-900 text-white px-4 py-4 sm:px-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4 shadow-sm">
            <div className="space-y-0.5">
              <div className="text-sm font-semibold">Ready to prove your Attempt 2 improvement?</div>
              <p className="text-xs text-slate-300">
                Re-speak in 30s from your 3 Anchor Beats to beat {analysis.timeToPointSec}s Time-to-Point and {prism.clarityScore ?? 0}/100 Sarvam Prism score, or preview the crisp Attempt 2 delta without a mic.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onBackToSetup}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-slate-800 text-slate-200 text-xs sm:text-sm font-medium hover:bg-slate-700 hover:text-white transition-colors"
              >
                ← Back to Drills
              </button>
              {onRunSampleRespeak && (
                <button
                  type="button"
                  onClick={onRunSampleRespeak}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-emerald-500 text-slate-950 text-xs sm:text-sm font-semibold hover:bg-emerald-400 active:scale-[0.98] transition-all"
                >
                  Preview Sample Attempt 2
                </button>
              )}
              <LabelSlideButton
                variant="white"
                arrow="->"
                onClick={onStartRespeak}
              >
                Practice Tightened Version
              </LabelSlideButton>
            </div>
          </div>
        ) : (
          <div className="card px-4 py-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="text-xs sm:text-sm text-slate-600">
              Done reviewing Attempt 2? Pick another drill or generate your Shareable Delta Card.
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button type="button" onClick={onRetrySameAttempt} className="btn btn-ghost btn-sm">
                Re-record Attempt 2
              </button>
              <button type="button" onClick={onBackToSetup} className="btn btn-primary btn-sm">
                ← Back to Practice Drills
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
