import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  base64ToBlobUrl,
  encodeWavBytes,
  mergeInt16Chunks,
  uint8ToBase64,
} from '../audio/wavUtils.js';
import { startMediaElementEnvelope, startSyntheticSpeechEnvelope } from '../audio/audioEnvelope.js';
import { getSarvamHeaders } from '../lib/storage.js';
import { LANGUAGES } from '../data/scenarios.js';
import { MirrorOrb } from './MirrorOrb.jsx';
import { SarvamAttribution, SarvamLogomark } from './SarvamBrand.jsx';
import { LabelSlideButton, PersonaAuraBadge, RollingCounter } from './StudioPrimitives.jsx';

function formatClock(sec) {
  const s = Math.max(0, Math.floor(sec));
  const mins = String(Math.floor(s / 60)).padStart(2, '0');
  const rem = String(s % 60).padStart(2, '0');
  return `${mins}:${rem}`;
}

function formatTtsBadgeLabel(modelId = '') {
  if (modelId === 'bulbul:v4-pro') return "Sarvam's latest TTS model";
  return modelId || 'bulbul:v4-flash';
}

export function VoiceAgentSparring({
  scenario,
  settings,
  dictionaryContext = [],
  originStep = 'mirror',
  onBack,
  onOpenSettings,
  onUpdateSettings,
}) {
  const maxTurns = 3;
  const [localStreamingStt, setLocalStreamingStt] = useState(
    () => settings?.streamingStt !== false
  );
  const streamingSttEnabled = onUpdateSettings
    ? settings?.streamingStt !== false
    : localStreamingStt;
  const [personaTitle, setPersonaTitle] = useState('Live Counterpart');
  const [turnIndex, setTurnIndex] = useState(0);
  const [history, setHistory] = useState([]);
  const [starting, setStarting] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [verdict, setVerdict] = useState(null);
  const [textDraft, setTextDraft] = useState('');

  // Mic capture state (16 kHz AudioWorklet + parallel SpeechRecognition backup)
  const [recording, setRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [volumeLevel, setVolumeLevel] = useState(0);
  const [micStalling, setMicStalling] = useState(false);

  // Playback tracking
  const [playingMsgId, setPlayingMsgId] = useState(null);
  const [agentOutputVolume, setAgentOutputVolume] = useState(0);

  const audioRef = useRef(null);
  const activeBlobUrlRef = useRef('');
  const envelopeStopRef = useRef(null);
  const threadEndRef = useRef(null);

  const streamRef = useRef(null);
  const audioCtxRef = useRef(null);
  const workletRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);
  const startedAtRef = useRef(0);
  const freezesRef = useRef([]);
  const speechStartRef = useRef(0);
  const recognitionRef = useRef(null);
  const speechTranscriptRef = useRef('');

  const cleanupAudioStreams = useCallback(async () => {
    clearInterval(timerRef.current);
    timerRef.current = null;
    try {
      recognitionRef.current?.stop?.();
    } catch {
      // ignore recognition stop errors
    }
    recognitionRef.current = null;
    try {
      workletRef.current?.disconnect?.();
    } catch {
      // ignore worklet cleanup
    }
    workletRef.current = null;
    try {
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        await audioCtxRef.current.close();
      }
    } catch {
      // ignore context cleanup
    }
    audioCtxRef.current = null;
    try {
      streamRef.current?.getTracks?.().forEach((t) => t.stop());
    } catch {
      // ignore media track cleanup
    }
    streamRef.current = null;
    setRecording(false);
    setVolumeLevel(0);
    setMicStalling(false);
  }, []);

  const stopAudioPlayback = useCallback(() => {
    envelopeStopRef.current?.();
    envelopeStopRef.current = null;
    setAgentOutputVolume(0);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (activeBlobUrlRef.current) {
      URL.revokeObjectURL(activeBlobUrlRef.current);
      activeBlobUrlRef.current = '';
    }
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    setPlayingMsgId(null);
  }, []);

  const playMessageAudio = useCallback(
    async (msg, { userInitiated = false } = {}) => {
      if (!msg) return;
      if (playingMsgId === msg.id) {
        stopAudioPlayback();
        return;
      }
      stopAudioPlayback();

      if (msg.audioBase64) {
        try {
          const url = base64ToBlobUrl(msg.audioBase64, msg.mimeType || 'audio/wav');
          activeBlobUrlRef.current = url;
          const audio = new Audio(url);
          audioRef.current = audio;
          envelopeStopRef.current = startMediaElementEnvelope(audio, setAgentOutputVolume);
          const handleDone = () => {
            envelopeStopRef.current?.();
            envelopeStopRef.current = null;
            setAgentOutputVolume(0);
            setPlayingMsgId(null);
            if (activeBlobUrlRef.current === url) {
              URL.revokeObjectURL(url);
              activeBlobUrlRef.current = '';
            }
          };
          audio.onended = handleDone;
          audio.onerror = handleDone;
          setPlayingMsgId(msg.id);
          await audio.play();
          return;
        } catch {
          envelopeStopRef.current?.();
          envelopeStopRef.current = null;
          setAgentOutputVolume(0);
          setPlayingMsgId(null);
          if (activeBlobUrlRef.current) {
            URL.revokeObjectURL(activeBlobUrlRef.current);
            activeBlobUrlRef.current = '';
          }
          if (!userInitiated) {
            return;
          }
        }
      }

      if (
        userInitiated &&
        typeof window !== 'undefined' &&
        window.speechSynthesis &&
        typeof SpeechSynthesisUtterance !== 'undefined' &&
        msg.text
      ) {
        const utter = new SpeechSynthesisUtterance(msg.text);
        utter.lang = settings?.languageCode === 'hi-IN' ? 'hi-IN' : 'en-IN';
        utter.rate = 1.03;
        envelopeStopRef.current = startSyntheticSpeechEnvelope(setAgentOutputVolume);
        const handleDone = () => {
          envelopeStopRef.current?.();
          envelopeStopRef.current = null;
          setAgentOutputVolume(0);
          setPlayingMsgId(null);
        };
        utter.onend = handleDone;
        utter.onerror = handleDone;
        setPlayingMsgId(msg.id);
        window.speechSynthesis.speak(utter);
      }
    },
    [playingMsgId, settings?.languageCode, stopAudioPlayback]
  );

  const startCallSession = useCallback(async () => {
    stopAudioPlayback();
    await cleanupAudioStreams();
    setStarting(true);
    setError('');
    setNotice('');
    setVerdict(null);
    setTurnIndex(0);
    setHistory([]);

    try {
      const res = await fetch('/api/sarvam/voice-agent/turn', {
        method: 'POST',
        headers: getSarvamHeaders(settings),
        body: JSON.stringify({
          action: 'start',
          turnIndex: 0,
          maxTurns,
          scenario: {
            title: scenario?.title,
            category: String(scenario?.category || 'Practice Drill').split('|')[0].trim(),
            prompt: scenario?.prompt,
          },
          languageCode: settings?.languageCode || 'en-IN',
          keyterms: dictionaryContext.slice(0, 20),
          ttsModel: settings?.ttsModel || 'bulbul:v4-pro',
          speaker: settings?.speaker || 'simran_en_customer',
          dictId: settings?.pronunciationDictId || '',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Could not initialize Voice Agent call.');
      }

      setPersonaTitle(data.agentPersona || 'Live Counterpart');
      if (data.notice) setNotice(data.notice);

      const openingMsg = {
        id: `agent-0-${Date.now()}`,
        role: 'agent',
        text: data.agentReply,
        coachingTip: data.coachingTip,
        audioBase64: data.audioBase64 || null,
        mimeType: data.mimeType || 'audio/wav',
        ttsModel: data.model || settings?.ttsModel,
        llmModel: data.llmModel,
        browserSpeechOnly: Boolean(data.browserSpeechOnly),
      };
      setHistory([openingMsg]);
      setStarting(false);

      if (data.audioBase64) {
        playMessageAudio(openingMsg, { userInitiated: false });
      }
    } catch (err) {
      setError(err.message || 'Failed to start Voice Agent session.');
      setStarting(false);
    }
  }, [cleanupAudioStreams, dictionaryContext, playMessageAudio, scenario, settings, stopAudioPlayback]);

  useEffect(() => {
    startCallSession();
    return () => {
      stopAudioPlayback();
      cleanupAudioStreams();
    };
    // Run intentionally once per scenario/session mount or explicit restart
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scenario?.id]);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
  }, [history.length, verdict]);

  const submitTurnPayload = useCallback(
    async ({
      audioBase64 = '',
      durationSec = 12,
      silenceFreezes = [],
      userText = '',
      fallbackTranscript = '',
      sampleTurnIdx = null,
    }) => {
      const nextTurn = Math.min(maxTurns, turnIndex + 1);
      setSubmitting(true);
      setError('');

      try {
        const compactHistory = history.map((m) => ({
          role: m.role,
          text: m.text,
        }));

        const res = await fetch('/api/sarvam/voice-agent/turn', {
          method: 'POST',
          headers: getSarvamHeaders(settings),
          body: JSON.stringify({
            action: 'turn',
            turnIndex: nextTurn,
            maxTurns,
            scenario: {
              title: scenario?.title,
              category: String(scenario?.category || 'Practice Drill').split('|')[0].trim(),
              prompt: scenario?.prompt,
            },
            history: compactHistory,
            audioBase64,
            durationSec,
            silenceFreezes,
            userText,
            fallbackTranscript,
            sampleTurnIdx,
            languageCode: settings?.languageCode || 'codemix',
            keyterms: dictionaryContext.slice(0, 30),
            useStreamingStt: Boolean(streamingSttEnabled),
            ttsModel: settings?.ttsModel || 'bulbul:v4-pro',
            speaker: settings?.speaker || 'simran_en_customer',
            dictId: settings?.pronunciationDictId || '',
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.message || 'Voice Agent turn failed.');
        }

        if (data.agentPersona) setPersonaTitle(data.agentPersona);
        if (data.notice) setNotice(data.notice);

        const userMsg = {
          id: `user-${nextTurn}-${Date.now()}`,
          role: 'user',
          turnNumber: nextTurn,
          text: data.userCleanedTranscript || data.userTranscript,
          turnScore: data.turnScore,
          directnessScore: data.directnessScore,
          crutchesPerMin: data.crutchesPerMin,
          timeToPointSec: data.timeToPointSec,
          keytermHits: data.keytermHits || [],
          sttModel: data.sttModel,
        };

        const agentMsg = {
          id: `agent-${nextTurn}-${Date.now() + 1}`,
          role: 'agent',
          turnNumber: nextTurn,
          text: data.agentReply,
          coachingTip: data.coachingTip,
          audioBase64: data.audioBase64 || null,
          mimeType: data.mimeType || 'audio/wav',
          ttsModel: data.model || settings?.ttsModel,
          llmModel: data.llmModel,
          browserSpeechOnly: Boolean(data.browserSpeechOnly),
        };

        setHistory((prev) => [...prev, userMsg, agentMsg]);
        setTurnIndex(nextTurn);
        if (data.shouldEnd && data.verdict) {
          setVerdict(data.verdict);
        }
        setSubmitting(false);

        if (data.audioBase64 || data.browserSpeechOnly) {
          playMessageAudio(agentMsg, { userInitiated: true });
        }
      } catch (err) {
        setError(err.message || 'Could not process Voice Agent turn.');
        setSubmitting(false);
      }
    },
    [dictionaryContext, history, playMessageAudio, scenario, settings, streamingSttEnabled, turnIndex]
  );

  const handleStartMicTurn = async () => {
    if (recording || submitting || starting || verdict) return;
    stopAudioPlayback();
    setError('');
    chunksRef.current = [];
    freezesRef.current = [];
    speechTranscriptRef.current = '';
    setElapsedSec(0);

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Microphone capture is unavailable in this browser. Use Sample Turn or quick text below.');
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;

      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const audioCtx = new AudioCtx();
      audioCtxRef.current = audioCtx;
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume();
      }
      await audioCtx.audioWorklet.addModule('/pcm-worklet.js');

      const source = audioCtx.createMediaStreamSource(stream);
      const gainNode = audioCtx.createGain();
      gainNode.gain.value = settings?.whisperMode ? 3.2 : 1.0;

      const workletNode = new AudioWorkletNode(audioCtx, 'pcm-16k-worklet');
      workletRef.current = workletNode;

      const silentSink = audioCtx.createGain();
      silentSink.gain.value = 0;

      let lowRunStart = null;
      workletNode.port.onmessage = (event) => {
        const msg = event.data;
        if (msg?.type === 'rms') {
          const mappedVol =
            msg.rms <= 0.0025 ? 0 : Math.min(1, Math.pow(msg.rms * 8.0, 0.65));
          setVolumeLevel(mappedVol);
          const nowSec = (Date.now() - startedAtRef.current) / 1000;
          if (msg.rms < 0.008) {
            if (lowRunStart === null) lowRunStart = nowSec;
            if (speechStartRef.current > 0 && nowSec - lowRunStart >= 1.0) {
              setMicStalling(true);
            }
          } else {
            setMicStalling(false);
            if (lowRunStart !== null && nowSec - lowRunStart >= 1.25) {
              freezesRef.current.push({
                startSec: Number(lowRunStart.toFixed(1)),
                durationSec: Number((nowSec - lowRunStart).toFixed(1)),
              });
            }
            lowRunStart = null;
            speechStartRef.current = nowSec;
          }
        } else if (msg?.type === 'chunk' && msg.pcm) {
          chunksRef.current.push(new Int16Array(msg.pcm));
        }
      };

      source.connect(gainNode);
      gainNode.connect(workletNode);
      workletNode.connect(silentSink);
      silentSink.connect(audioCtx.destination);

      const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SpeechRec) {
        try {
          const rec = new SpeechRec();
          rec.continuous = true;
          rec.interimResults = true;
          rec.lang = settings?.languageCode === 'hi-IN' ? 'hi-IN' : 'en-IN';
          let finalTxt = '';
          rec.onresult = (ev) => {
            let interim = '';
            for (let i = ev.resultIndex; i < ev.results.length; i += 1) {
              const seg = ev.results[i][0]?.transcript || '';
              if (ev.results[i].isFinal) {
                finalTxt += `${seg} `;
              } else {
                interim += seg;
              }
            }
            speechTranscriptRef.current = `${finalTxt}${interim}`.trim();
          };
          rec.start();
          recognitionRef.current = rec;
        } catch {
          // Safe to proceed with WAV-only Sarvam Saaras v4
        }
      }

      startedAtRef.current = Date.now();
      setRecording(true);
      timerRef.current = setInterval(() => {
        setElapsedSec((Date.now() - startedAtRef.current) / 1000);
      }, 200);
    } catch (err) {
      await cleanupAudioStreams();
      setError(err.message || 'Microphone permission denied. Use 1-Click Sample Turn or type below.');
    }
  };

  const handleStopAndSendMicTurn = async () => {
    const durationSec = Math.max(2, Number(((Date.now() - startedAtRef.current) / 1000).toFixed(1)));
    const freezes = [...freezesRef.current];
    const fallbackTranscript = speechTranscriptRef.current.trim();
    const mergedPcm = mergeInt16Chunks(chunksRef.current);
    await cleanupAudioStreams();

    const wavBytes = mergedPcm.length > 0 ? encodeWavBytes(mergedPcm, 16000) : null;
    const audioBase64 = wavBytes ? uint8ToBase64(wavBytes) : '';

    await submitTurnPayload({
      audioBase64,
      durationSec,
      silenceFreezes: freezes,
      fallbackTranscript,
    });
  };

  const handleUseSampleTurn = async () => {
    if (recording || submitting || starting || verdict) return;
    stopAudioPlayback();
    await submitTurnPayload({
      sampleTurnIdx: turnIndex,
      durationSec: 11,
    });
  };

  const handleSendTextTurn = async (e) => {
    e.preventDefault();
    const clean = textDraft.trim();
    if (!clean || recording || submitting || starting || verdict) return;
    stopAudioPlayback();
    setTextDraft('');
    await submitTurnPayload({
      userText: clean,
      durationSec: Math.max(5, Math.round(clean.split(/\s+/).length / 2.2)),
    });
  };

  const userTurns = history.filter((m) => m.role === 'user');
  const nextTurnNumber = Math.min(maxTurns, turnIndex + 1);
  const completed = Boolean(verdict);
  const prismObj = verdict?.prism || null;
  const cleanCategoryHeader = String(scenario?.category || 'Practice Drill').split('|')[0].trim();

  const agentOrbState = playingMsgId
    ? 'speaking'
    : starting
      ? 'connecting'
      : submitting
        ? 'thinking'
        : recording
          ? 'listening'
          : 'idle';

  const agentOrbLabel = playingMsgId
    ? 'Counterpart Speaking · Bulbul'
    : starting
      ? 'Connecting Call'
      : submitting
        ? 'Evaluating Turn · Sarvam 105B'
        : recording
          ? micStalling
            ? 'Silence Stall (>1.0s)'
            : 'Listening · 16 kHz PCM'
          : completed
            ? 'Sparring Complete'
            : 'Ready for Your Turn';

  return (
    <div className="max-w-4xl mx-auto space-y-4 sm:space-y-5 fade-in">
      {/* Live Voice Call Header Card */}
      <div className="card p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <MirrorOrb
              mode="agent"
              size={76}
              state={agentOrbState}
              inputVolume={volumeLevel}
              outputVolume={agentOutputVolume}
              freezeAlert={Boolean(recording && micStalling)}
              label={agentOrbLabel}
              className="shrink-0"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <SarvamLogomark tone="dark" size={13} />
                <span className="text-[11px] font-semibold uppercase tracking-wider text-blue-700">
                  Live Voice Agent Sparring
                </span>
                <span className="badge bg-zinc-950 text-white font-mono">
                  Round {completed ? maxTurns : nextTurnNumber}/{maxTurns}
                </span>
              </div>
              <h2 className="text-base sm:text-lg font-semibold text-zinc-950 leading-snug truncate mt-0.5">
                {personaTitle} · {cleanCategoryHeader}
              </h2>
              <p className="text-[11.5px] text-zinc-500 mt-0.5 truncate">{agentOrbLabel}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onOpenSettings && (
              <button
                type="button"
                onClick={onOpenSettings}
                className="btn btn-ghost btn-sm bg-white border border-zinc-200 hover:border-zinc-400"
              >
                {settings?.pronunciationDictId ? `Jargon Dict: ${settings.pronunciationDictId}` : 'Voice & Jargon'}
              </button>
            )}
            <button
              type="button"
              onClick={async () => {
                stopAudioPlayback();
                await cleanupAudioStreams();
                onBack?.();
              }}
              className="btn btn-ghost btn-sm bg-white border border-zinc-200 hover:border-zinc-900"
            >
              &lt;- Return to {originStep === 'setup' ? 'Practice Drills' : 'Diagnostic Mirror'}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-500">
          <button
            type="button"
            aria-pressed={streamingSttEnabled}
            title="Toggle WebSocket streaming STT (saaras:v4-streaming) vs REST upload (saaras:v4)"
            onClick={() => {
              const nextVal = !streamingSttEnabled;
              setLocalStreamingStt(nextVal);
              if (onUpdateSettings) {
                onUpdateSettings({ ...settings, streamingStt: nextVal });
              }
            }}
            className={`badge font-mono cursor-pointer transition-colors ${
              streamingSttEnabled
                ? 'bg-emerald-50 border border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                : 'badge-neutral hover:border-zinc-400'
            }`}
          >
            {streamingSttEnabled ? 'saaras:v4-streaming · WS ON' : 'saaras:v4 · REST'}
          </button>
          <span className="badge badge-neutral font-mono">sarvam-105b-conversations</span>
          <span className="badge badge-neutral font-mono">{formatTtsBadgeLabel(settings?.ttsModel)}</span>
          <span className="badge badge-neutral font-mono">sarvam-prism</span>
          <span className="badge bg-slate-100 border border-slate-200 text-zinc-700">
            {LANGUAGES.find((l) => l.code === settings?.languageCode)?.label ||
              settings?.languageCode ||
              'EN + Hinglish'}
          </span>
          {dictionaryContext.length > 0 && (
            <span className="badge bg-blue-50 border border-blue-200 text-blue-800">
              {dictionaryContext.length} Keyterms Armed
            </span>
          )}
        </div>

        <div className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-200/80 text-xs text-zinc-700">
          <strong className="text-zinc-900">Drill Topic:</strong> {scenario?.prompt}
        </div>
      </div>

      {notice && (
        <div className="alert bg-slate-50 border border-slate-200 text-xs text-zinc-600">{notice}</div>
      )}
      {error && <div className="alert alert-error text-xs">{error}</div>}

      {/* Conversation Thread */}
      <div className="card p-4 sm:p-5 space-y-3.5 min-h-[260px]">
        {starting ? (
          <div className="py-10 text-center space-y-1.5">
            <div className="text-sm font-medium text-zinc-900">Connecting counterpart voice agent…</div>
            <p className="text-xs text-zinc-500">Preparing Turn 1 audio challenge via Sarvam Conversations + Bulbul.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {history.map((msg) => {
              if (msg.role === 'agent') {
                const isPlaying = playingMsgId === msg.id;
                return (
                  <div key={msg.id} className="flex flex-col items-start gap-1.5">
                    <div className="max-w-[92%] sm:max-w-[82%] rounded-2xl rounded-tl-sm bg-slate-50 border border-slate-200/90 px-4 py-3 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-zinc-700">
                          <PersonaAuraBadge name={personaTitle} size={20} />
                          <span>
                            {personaTitle} {msg.turnNumber ? `· Round ${msg.turnNumber}` : '· Opening'}
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => playMessageAudio(msg, { userInitiated: true })}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium border transition-colors ${
                            isPlaying
                              ? 'bg-zinc-950 text-white border-zinc-950'
                              : 'bg-white text-zinc-700 border-zinc-200 hover:border-zinc-900'
                          }`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${isPlaying ? 'bg-emerald-400 animate-pulse' : 'bg-blue-600'}`} />
                          <span>{isPlaying ? 'Pause' : msg.audioBase64 ? 'Hear Reply' : 'Speak (Local)'}</span>
                        </button>
                      </div>

                      <p className="text-sm font-medium text-zinc-950 leading-relaxed">{msg.text}</p>

                      {msg.coachingTip && (
                        <div className="pt-1.5 border-t border-slate-200/80 text-[11.5px] text-blue-800">
                          <strong>Coach Cue:</strong> {msg.coachingTip}
                        </div>
                      )}
                    </div>
                  </div>
                );
              }

              return (
                <div key={msg.id} className="flex flex-col items-end gap-1">
                  <div className="max-w-[92%] sm:max-w-[82%] rounded-2xl rounded-tr-sm bg-zinc-900 text-white px-4 py-3 space-y-2 shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-300">
                      <span className="font-semibold text-white">Your Spoken Turn {msg.turnNumber}</span>
                      <div className="flex flex-wrap items-center gap-1.5 font-mono">
                        <span className="px-1.5 py-0.5 rounded bg-zinc-800 text-emerald-300">
                          Score {msg.turnScore}/100
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-zinc-800">
                          Direct {msg.directnessScore}/5
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-zinc-800">
                          {msg.timeToPointSec}s start
                        </span>
                      </div>
                    </div>

                    <p className="text-sm text-zinc-100 leading-relaxed">{msg.text}</p>

                    <div className="flex flex-wrap items-center gap-2 text-[10.5px] text-zinc-400">
                      <span>{msg.crutchesPerMin ?? 0} crutches/min</span>
                      <span>·</span>
                      <span className="font-mono">{msg.sttModel}</span>
                      {Array.isArray(msg.keytermHits) && msg.keytermHits.length > 0 && (
                        <>
                          <span>·</span>
                          <span className="text-emerald-300">Hit: {msg.keytermHits.slice(0, 3).join(', ')}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
            <div ref={threadEndRef} />
          </div>
        )}
      </div>

      {/* Interactive Turn Controls OR Final Verdict Scorecard */}
      {!completed ? (
        <div className="card p-4 sm:p-5 space-y-3.5">
          {recording && (
            <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-600 animate-pulse shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-zinc-900">
                    Recording Round {nextTurnNumber}/3 · <span className="font-mono">{formatClock(elapsedSec)}</span>
                  </div>
                  <div className="text-[11px] text-zinc-600">
                    {settings?.whisperMode ? 'Hostel Whisper Mode (3.2x gain active)' : 'Standard 16 kHz PCM capture'}
                  </div>
                </div>
              </div>
              <div className="w-24 sm:w-32 h-2 rounded-full bg-blue-100 overflow-hidden shrink-0">
                <div
                  className="h-full bg-blue-600 transition-all duration-100"
                  style={{ width: `${Math.max(8, Math.round(volumeLevel * 100))}%` }}
                />
              </div>
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            {!recording ? (
              <LabelSlideButton
                variant="accent"
                size="lg"
                disabled={starting || submitting}
                onClick={handleStartMicTurn}
                className="w-full sm:flex-1"
              >
                {submitting ? 'Counterpart Thinking…' : `Speak Reply · Round ${nextTurnNumber}/${maxTurns}`}
              </LabelSlideButton>
            ) : (
              <>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleStopAndSendMicTurn}
                  className="btn btn-primary btn-lg w-full sm:flex-1 justify-center"
                >
                  Stop &amp; Send Turn -&gt;
                </button>
                <button
                  type="button"
                  onClick={cleanupAudioStreams}
                  className="btn btn-ghost bg-white border border-zinc-200 w-full sm:w-auto justify-center"
                >
                  Cancel
                </button>
              </>
            )}

            <button
              type="button"
              disabled={starting || submitting || recording}
              onClick={handleUseSampleTurn}
              className="btn btn-ghost bg-white border border-zinc-200 hover:border-zinc-900 w-full sm:w-auto justify-center shrink-0"
            >
              {submitting ? 'Running Turn…' : `Use Sample Reply (${nextTurnNumber}/${maxTurns})`}
            </button>
          </div>

          <form onSubmit={handleSendTextTurn} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
            <label htmlFor="fm-voice-agent-text-input" className="sr-only">
              Type a quick rebuttal
            </label>
            <input
              id="fm-voice-agent-text-input"
              name="voiceAgentTextReply"
              type="text"
              value={textDraft}
              onChange={(e) => setTextDraft(e.target.value)}
              disabled={starting || submitting || recording}
              placeholder="No mic right now? Type your quick spoken rebuttal and press Send..."
              className="flex-1 bg-slate-50 border border-zinc-200 rounded-lg px-3 py-2 text-xs text-zinc-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
            <button
              type="submit"
              disabled={!textDraft.trim() || starting || submitting || recording}
              className="btn btn-ghost btn-sm bg-white border border-zinc-200 hover:border-zinc-900 shrink-0"
            >
              Send Text Turn -&gt;
            </button>
          </form>
        </div>
      ) : (
        <div className="rounded-2xl bg-zinc-950 text-white p-5 sm:p-6 space-y-4 shadow-md fade-in">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="badge bg-emerald-500/20 border border-emerald-400/40 text-emerald-300">
                  3-Turn Sparring Complete
                </span>
                {userTurns.length > 0 && (
                  <span className="text-xs font-mono text-zinc-400">
                    Turns: {userTurns.map((u) => `${u.turnScore}`).join(' -> ')}
                  </span>
                )}
              </div>
              <h3 className="text-lg sm:text-xl font-semibold tracking-tight">
                Counterpart Pressure Scorecard
              </h3>
            </div>

            <div className="text-left sm:text-right">
              <div className="text-[11px] uppercase tracking-wider text-zinc-400">Overall Score</div>
              <div className="text-3xl font-bold tabular-nums text-emerald-400">
                <RollingCounter value={verdict.overallScore} duration={760} />
                <span className="text-sm font-normal text-zinc-400">/100</span>
              </div>
            </div>
          </div>

          {prismObj && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {[
                { label: 'Directness', val: `${prismObj.directness?.score ?? '-'} / 5` },
                { label: 'Structure', val: `${prismObj.structure?.score ?? '-'} / 5` },
                { label: 'Filler Control', val: `${prismObj.filler_control?.score ?? '-'} / 5` },
                {
                  label: 'Recovery',
                  val: prismObj.pressure_recovery?.recovered ? 'Yes' : 'Needs focus',
                },
              ].map((d) => (
                <div key={d.label} className="p-2.5 rounded-xl bg-white/5 border border-white/10">
                  <div className="text-[10px] uppercase tracking-wider text-zinc-400">{d.label}</div>
                  <div className="text-sm font-semibold text-white mt-0.5">{d.val}</div>
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-white/5 border border-white/10 space-y-1">
              <div className="text-[10.5px] uppercase tracking-wider text-zinc-400">Pressure Handling</div>
              <p className="text-zinc-100 leading-relaxed">{verdict.pressureHandling}</p>
            </div>
            <div className="p-3 rounded-xl bg-white/5 border border-white/10 space-y-1">
              <div className="text-[10.5px] uppercase tracking-wider text-emerald-300">Strongest Point</div>
              <p className="text-zinc-100 leading-relaxed">{verdict.strongestPoint}</p>
            </div>
            <div className="p-3 rounded-xl bg-white/5 border border-white/10 space-y-1">
              <div className="text-[10.5px] uppercase tracking-wider text-amber-300">Next Drill Focus</div>
              <p className="text-zinc-100 leading-relaxed">{verdict.nextDrillFocus}</p>
            </div>
          </div>

          <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
            <SarvamAttribution
              tone="light"
              prefix="Voice Agent powered by"
              size={11}
              prefixClassName="text-zinc-400"
            />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={startCallSession}
                className="btn btn-sm bg-white/10 text-white border border-white/20 hover:bg-white/20"
              >
                Restart 3-Turn Call
              </button>
              <LabelSlideButton
                variant="custom"
                arrow="<-"
                onClick={() => {
                  stopAudioPlayback();
                  onBack?.();
                }}
                className="btn btn-sm bg-white text-zinc-950 hover:bg-blue-50"
              >
                Return to {originStep === 'setup' ? 'Practice Drills' : 'Diagnostic Mirror'}
              </LabelSlideButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
