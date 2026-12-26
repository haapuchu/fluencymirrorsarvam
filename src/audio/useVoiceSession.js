import { useCallback, useEffect, useRef, useState } from 'react';
import { base64ToBlobUrl, encodeWavBytes, mergeInt16Chunks, uint8ToBase64 } from './wavUtils.js';
import { startMediaElementEnvelope, startSyntheticSpeechEnvelope } from './audioEnvelope.js';
import { getSarvamHeaders, loadSettings } from '../lib/storage.js';

const DEFAULT_DICTIONARY = [
  'CGPA',
  'internship',
  'backend',
  'API',
  'deployment',
  'React',
  'Node.js',
  'PostgreSQL',
  'Docker',
  'microservices',
  'latency',
  'Sarvam AI',
];

function formatTtsModelBadge(modelId = '') {
  if (modelId === 'bulbul:v4-pro') return "Sarvam's Latest TTS";
  if (modelId === 'bulbul:v4-flash') return 'Bulbul v4 Flash';
  return modelId || 'Sarvam Voice';
}

export function useVoiceSession() {
  const [status, setStatus] = useState('idle'); // idle | connecting | recording | finalizing | error
  const [elapsedSec, setElapsedSec] = useState(0);
  const [volumeLevel, setVolumeLevel] = useState(0);
  const [noiseWarning, setNoiseWarning] = useState('');
  const [liveNudge, setLiveNudge] = useState('');
  const [interruptionEvent, setInterruptionEvent] = useState(null);
  const [silenceFreezes, setSilenceFreezes] = useState([]);
  const [isSilenceStalling, setIsSilenceStalling] = useState(false);
  const [isCutoffSpeaking, setIsCutoffSpeaking] = useState(false);
  const [cutoffOutputVolume, setCutoffOutputVolume] = useState(0);
  const [rawTranscript, setRawTranscript] = useState('');
  const [cleanedTranscript, setCleanedTranscript] = useState('');
  const [wordTimestamps, setWordTimestamps] = useState([]);
  const [audioUrl, setAudioUrl] = useState('');
  const [audioBase64, setAudioBase64] = useState('');
  const [captureError, setCaptureError] = useState('');

  const audioCtxRef = useRef(null);
  const streamRef = useRef(null);
  const workletRef = useRef(null);
  const recognitionRef = useRef(null);
  const timerRef = useRef(null);
  const activePlaybackRef = useRef(null);
  const envelopeStopRef = useRef(null);
  const audioUrlRef = useRef('');

  const pcmChunksRef = useRef([]);
  const rawTranscriptRef = useRef('');
  const freezesRef = useRef([]);
  const silenceStartRef = useRef(null);
  const speechStartedRef = useRef(false);
  const startTsRef = useRef(0);
  const ambientSamplesRef = useRef([]);
  const cutoffFiredRef = useRef(false);
  const muteFreezeUntilRef = useRef(0);
  const stopInFlightRef = useRef(false);

  const targetSecRef = useRef(45);
  const languageCodeRef = useRef('codemix');
  const dictionaryRef = useRef(DEFAULT_DICTIONARY);
  const promptRef = useRef('');
  const categoryRef = useRef('Campus Placement');
  const cutMeOffRef = useRef(true);
  const ttsModelRef = useRef('bulbul:v4-pro');
  const speakerRef = useRef('simran_en_customer');

  const cleanupMedia = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.stop();
      } catch {
        // ignore stop errors
      }
      recognitionRef.current = null;
    }
    if (workletRef.current) {
      try {
        workletRef.current.disconnect();
      } catch {
        // ignore
      }
      workletRef.current = null;
    }
    if (audioCtxRef.current) {
      try {
        audioCtxRef.current.close();
      } catch {
        // ignore
      }
      audioCtxRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    setIsSilenceStalling(false);
  }, []);

  useEffect(() => {
    return () => {
      cleanupMedia();
      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
        audioUrlRef.current = '';
      }
      envelopeStopRef.current?.();
      envelopeStopRef.current = null;
      if (activePlaybackRef.current) {
        try {
          activePlaybackRef.current.pause();
        } catch {
          // ignore
        }
      }
    };
  }, [cleanupMedia]);

  const speakBrowserFallback = useCallback((text) => {
    if (typeof window === 'undefined' || !window.speechSynthesis || !text) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = 1.04;
      utter.lang = 'en-IN';
      setIsCutoffSpeaking(true);
      envelopeStopRef.current?.();
      envelopeStopRef.current = startSyntheticSpeechEnvelope(setCutoffOutputVolume);
      const done = () => {
        envelopeStopRef.current?.();
        envelopeStopRef.current = null;
        setIsCutoffSpeaking(false);
        setCutoffOutputVolume(0);
      };
      utter.onend = done;
      utter.onerror = done;
      window.speechSynthesis.speak(utter);
    } catch {
      setIsCutoffSpeaking(false);
    }
  }, []);

  const triggerCutMeOff = useCallback(
    async (reason, atSec) => {
      if (cutoffFiredRef.current || !cutMeOffRef.current) return;
      cutoffFiredRef.current = true;
      muteFreezeUntilRef.current = Date.now() + 5500;
      silenceStartRef.current = null;

      try {
        const settings = loadSettings();
        const res = await fetch('/api/sarvam/interrupt', {
          method: 'POST',
          headers: getSarvamHeaders(settings),
          body: JSON.stringify({
            prompt: promptRef.current,
            category: categoryRef.current,
            partialTranscript: rawTranscriptRef.current.slice(-450),
            reason,
            speaker: speakerRef.current,
            model: ttsModelRef.current,
            languageCode: languageCodeRef.current,
            dictId: settings?.pronunciationDictId || '',
          }),
        });
        if (!res.ok) return;
        const data = await res.json();
        setLiveNudge(data.text || 'Hold on, give me your main outcome first.');
        setInterruptionEvent({
          reason,
          text: data.text,
          model: formatTtsModelBadge(data.model || ttsModelRef.current),
          speaker: data.speaker || speakerRef.current,
          atSec: Number(atSec.toFixed(1)),
        });

        if (data.audioBase64) {
          const url = base64ToBlobUrl(data.audioBase64, data.mimeType || 'audio/wav');
          const el = new Audio(url);
          activePlaybackRef.current = el;
          setIsCutoffSpeaking(true);
          envelopeStopRef.current?.();
          envelopeStopRef.current = startMediaElementEnvelope(el, setCutoffOutputVolume);
          const finishCutoffAudio = () => {
            envelopeStopRef.current?.();
            envelopeStopRef.current = null;
            setIsCutoffSpeaking(false);
            setCutoffOutputVolume(0);
            URL.revokeObjectURL(url);
          };
          el.onended = finishCutoffAudio;
          el.onerror = finishCutoffAudio;
          await el.play().catch(() => {
            finishCutoffAudio();
            speakBrowserFallback(data.text);
          });
        } else if (data.text) {
          speakBrowserFallback(data.text);
        }
      } catch {
        setLiveNudge('Hold on, lead with your direct point right now.');
      }
    },
    [speakBrowserFallback]
  );

  const stopRecording = useCallback(async () => {
    if (stopInFlightRef.current) return null;
    stopInFlightRef.current = true;
    setStatus('finalizing');

    const totalDuration = Math.max(1, Number(((Date.now() - startTsRef.current) / 1000).toFixed(1)));

    if (silenceStartRef.current !== null) {
      const freezeDur = (Date.now() - silenceStartRef.current) / 1000;
      if (freezeDur >= 1.2) {
        freezesRef.current = [
          ...freezesRef.current,
          {
            startSec: Number(((silenceStartRef.current - startTsRef.current) / 1000).toFixed(1)),
            durationSec: Number(freezeDur.toFixed(1)),
          },
        ];
      }
      silenceStartRef.current = null;
    }
    setSilenceFreezes(freezesRef.current);

    cleanupMedia();

    const merged = mergeInt16Chunks(pcmChunksRef.current);
    let wavB64 = '';
    let localUrl = '';
    if (merged.length > 0) {
      const wavBytes = encodeWavBytes(merged, 16000);
      localUrl = URL.createObjectURL(new Blob([wavBytes], { type: 'audio/wav' }));
      setAudioUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return localUrl;
      });
      audioUrlRef.current = localUrl;
      wavB64 = uint8ToBase64(wavBytes);
      setAudioBase64(wavB64);
    }

    const browserBackup = rawTranscriptRef.current.trim();
    let finalRaw = browserBackup;
    let finalClean = browserBackup;
    let sttWords = [];
    let sttNotice = '';
    let sttModel = 'browser-speech';

    if (wavB64) {
      try {
        const settings = loadSettings();
        const sttRes = await fetch('/api/sarvam/stt', {
          method: 'POST',
          headers: getSarvamHeaders(settings),
          body: JSON.stringify({
            audioBase64: wavB64,
            languageCode: languageCodeRef.current,
            keyterms: dictionaryRef.current,
          }),
        });
        if (sttRes.ok) {
          const data = await sttRes.json();
          if (data.rawTranscript) finalRaw = data.rawTranscript.trim();
          if (data.cleanedTranscript) finalClean = data.cleanedTranscript.trim();
          if (Array.isArray(data.words)) sttWords = data.words;
          sttNotice = data.notice || '';
          sttModel = data.model || 'saaras:v4';
        }
      } catch (err) {
        sttNotice = `Saaras v4 unavailable (${err.message}); using local transcript.`;
      }
    }

    if (!finalClean && finalRaw) finalClean = finalRaw;
    if (!finalRaw && finalClean) finalRaw = finalClean;

    setRawTranscript(finalRaw);
    setCleanedTranscript(finalClean);
    setWordTimestamps(sttWords);
    setStatus('idle');
    stopInFlightRef.current = false;

    return {
      rawTranscript: finalRaw,
      cleanedTranscript: finalClean,
      wordTimestamps: sttWords,
      durationSec: totalDuration,
      silenceFreezes: freezesRef.current,
      audioUrl: localUrl,
      audioBase64: wavB64,
      sttModel,
      sttNotice,
    };
  }, [cleanupMedia]);

  const startRecording = useCallback(
    async ({
      prompt = '',
      category = 'Campus Placement',
      whisperMode = true,
      cutMeOff = true,
      ttsModel = 'bulbul:v4-pro',
      speaker = 'simran_en_customer',
      targetSec = 45,
      languageCode = 'codemix',
      dictionaryContext = [],
      onAutoTimerEnd,
    }) => {
      setCaptureError('');
      setNoiseWarning('');
      setLiveNudge('');
      setInterruptionEvent(null);
      setSilenceFreezes([]);
      setIsSilenceStalling(false);
      setIsCutoffSpeaking(false);
      setCutoffOutputVolume(0);
      setRawTranscript('');
      setCleanedTranscript('');
      setWordTimestamps([]);
      setAudioBase64('');
      setElapsedSec(0);

      promptRef.current = prompt;
      categoryRef.current = category;
      cutMeOffRef.current = cutMeOff;
      ttsModelRef.current = ttsModel;
      speakerRef.current = speaker;
      targetSecRef.current = targetSec;
      languageCodeRef.current = languageCode;
      dictionaryRef.current = [...new Set([...DEFAULT_DICTIONARY, ...(dictionaryContext || [])])].slice(0, 50);

      pcmChunksRef.current = [];
      rawTranscriptRef.current = '';
      freezesRef.current = [];
      silenceStartRef.current = null;
      speechStartedRef.current = false;
      ambientSamplesRef.current = [];
      cutoffFiredRef.current = false;
      muteFreezeUntilRef.current = 0;
      stopInFlightRef.current = false;

      setStatus('connecting');

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            channelCount: 1,
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: !whisperMode,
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
        gainNode.gain.value = whisperMode ? 3.2 : 1.0;

        const workletNode = new AudioWorkletNode(audioCtx, 'pcm-16k-worklet');
        workletRef.current = workletNode;

        const silentSink = audioCtx.createGain();
        silentSink.gain.value = 0;

        source.connect(gainNode);
        gainNode.connect(workletNode);
        workletNode.connect(silentSink);
        silentSink.connect(audioCtx.destination);

        const rmsSpeechThreshold = whisperMode ? 0.01 : 0.015;
        startTsRef.current = Date.now();

        workletNode.port.onmessage = (event) => {
          const { type, rms, pcm } = event.data || {};
          const now = Date.now();
          const secElapsed = (now - startTsRef.current) / 1000;

          if (type === 'rms') {
            const mappedPct =
              rms <= 0.0025 ? 0 : Math.min(100, Math.round(Math.pow(rms * 8.0, 0.65) * 100));
            setVolumeLevel(mappedPct);

            if (secElapsed <= 2.0) {
              ambientSamplesRef.current.push(rms);
              if (ambientSamplesRef.current.length >= 10 && !whisperMode) {
                const avg =
                  ambientSamplesRef.current.reduce((a, b) => a + b, 0) / ambientSamplesRef.current.length;
                if (avg > 0.085) {
                  setNoiseWarning('High background noise detected: move closer or enable Whisper Mode.');
                }
              }
            }

            if (now < muteFreezeUntilRef.current) return;

            if (rms >= rmsSpeechThreshold) {
              speechStartedRef.current = true;
              setIsSilenceStalling(false);
              if (silenceStartRef.current !== null) {
                const freezeDur = (now - silenceStartRef.current) / 1000;
                if (freezeDur >= 1.2) {
                  const newFreeze = {
                    startSec: Number(((silenceStartRef.current - startTsRef.current) / 1000).toFixed(1)),
                    durationSec: Number(freezeDur.toFixed(1)),
                  };
                  freezesRef.current = [...freezesRef.current, newFreeze];
                  setSilenceFreezes(freezesRef.current);
                }
                silenceStartRef.current = null;
              }
            } else if (speechStartedRef.current) {
              if (silenceStartRef.current === null) {
                silenceStartRef.current = now;
              } else {
                const gap = (now - silenceStartRef.current) / 1000;
                if (gap >= 1.0) {
                  setIsSilenceStalling(true);
                }
                if (gap >= 2.4 && cutMeOffRef.current && !cutoffFiredRef.current) {
                  triggerCutMeOff('silence_freeze', secElapsed);
                }
              }
            }
          }

          if (type === 'chunk' && pcm) {
            pcmChunksRef.current.push(new Int16Array(pcm));
          }
        };

        // Silent background browser speech fallback (hidden during Blind Capture)
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (SpeechRecognition) {
          try {
            const rec = new SpeechRecognition();
            rec.continuous = true;
            rec.interimResults = true;
            rec.lang = languageCode === 'codemix' || languageCode === 'auto' ? 'en-IN' : languageCode;
            let committed = '';
            rec.onresult = (e) => {
              let interim = '';
              for (let i = e.resultIndex; i < e.results.length; i += 1) {
                const txt = e.results[i][0]?.transcript || '';
                if (e.results[i].isFinal) committed += `${txt} `;
                else interim += txt;
              }
              rawTranscriptRef.current = `${committed}${interim}`.trim();
            };
            rec.onerror = () => {};
            rec.start();
            recognitionRef.current = rec;
          } catch {
            // optional fallback
          }
        }

        setStatus('recording');

        timerRef.current = setInterval(() => {
          const sec = Math.floor((Date.now() - startTsRef.current) / 1000);
          setElapsedSec(sec);
          if (sec >= 15 && cutMeOffRef.current && !cutoffFiredRef.current) {
            triggerCutMeOff('long_preamble', sec);
          }
          if (sec >= targetSecRef.current) {
            if (typeof onAutoTimerEnd === 'function') {
              onAutoTimerEnd();
            }
          }
        }, 250);
      } catch (err) {
        cleanupMedia();
        setStatus('error');
        setCaptureError(
          err?.name === 'NotAllowedError'
            ? 'Microphone permission was blocked. Allow mic access or test immediately with Try Sample Answer.'
            : `Microphone unavailable (${err?.message || 'unknown'}). Use Try Sample Answer to test all diagnostics.`
        );
      }
    },
    [cleanupMedia, triggerCutMeOff]
  );

  return {
    status,
    elapsedSec,
    volumeLevel,
    noiseWarning,
    liveNudge,
    interruptionEvent,
    silenceFreezes,
    isSilenceStalling,
    isCutoffSpeaking,
    cutoffOutputVolume,
    rawTranscript,
    cleanedTranscript,
    wordTimestamps,
    audioUrl,
    audioBase64,
    captureError,
    startRecording,
    stopRecording,
  };
}
