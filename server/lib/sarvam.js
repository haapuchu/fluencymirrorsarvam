import { SarvamAIClient } from 'sarvamai';
import {
  buildLocalFluencyAnalysis,
  buildLocalPrismScores,
  extractLocalResumeContext,
} from './localAnalyzer.js';
import { concatWavBuffers, extractBestSpeechClip, splitWavIntoChunks } from './wavHelper.js';

export const SARVAM_API_BASE = 'https://api.sarvam.ai';

export const V4_SPEAKERS = [
  { id: 'simran_en_customer', label: 'Simran · Clear English Coach', language: 'en-IN' },
  { id: 'shubh_enhi_companion', label: 'Shubh · Bilingual Hinglish Coach', language: 'en-IN' },
  { id: 'dev_en_conversational', label: 'Dev · Direct Engineering Lead', language: 'en-IN' },
  { id: 'sanchita_hi_interview', label: 'Sanchita · Interviewer Persona', language: 'hi-IN' },
  { id: 'ishita_enhi_customer_expressive', label: 'Ishita · Expressive Hinglish Probe', language: 'en-IN' },
  { id: 'rohan_en_recovery', label: 'Rohan · Calm Negotiation Counterpart', language: 'en-IN' },
  { id: 'arnab_bn_conversation', label: 'Arnab · Bengali Conversational', language: 'bn-IN' },
  { id: 'gokul_ta_narration', label: 'Gokul · Tamil Clarity Coach', language: 'ta-IN' },
  { id: 'kavitha_te_conversation', label: 'Kavitha · Telugu Conversational', language: 'te-IN' },
  { id: 'chaitra_kn_conversation', label: 'Chaitra · Kannada Conversational', language: 'kn-IN' },
  { id: 'ishita_mr_conversational', label: 'Ishita · Marathi Conversational', language: 'mr-IN' },
  { id: 'pooja_gu_conversational', label: 'Pooja · Gujarati Conversational', language: 'gu-IN' },
  { id: 'anand_pa_conversation', label: 'Anand · Punjabi Conversational', language: 'pa-IN' },
];

const V4_SPEAKER_SET = new Set(V4_SPEAKERS.map((s) => s.id));
const V3_TO_V4_SPEAKER_FALLBACK = {
  shubh: 'shubh_enhi_companion',
  simran: 'simran_en_customer',
  dev: 'dev_en_conversational',
  rohan: 'rohan_en_recovery',
  ishita: 'ishita_enhi_customer_expressive',
};

const STT_LANGUAGE_MAP = {
  auto: 'unknown',
  unknown: 'unknown',
  en: 'en-IN',
  'en-IN': 'en-IN',
  codemix: 'hi-IN',
  hi: 'hi-IN',
  'hi-IN': 'hi-IN',
  ta: 'ta-IN',
  'ta-IN': 'ta-IN',
  te: 'te-IN',
  'te-IN': 'te-IN',
  kn: 'kn-IN',
  'kn-IN': 'kn-IN',
  bn: 'bn-IN',
  'bn-IN': 'bn-IN',
  mr: 'mr-IN',
  'mr-IN': 'mr-IN',
  gu: 'gu-IN',
  'gu-IN': 'gu-IN',
  ml: 'ml-IN',
  'ml-IN': 'ml-IN',
  pa: 'pa-IN',
  'pa-IN': 'pa-IN',
  od: 'od-IN',
  'od-IN': 'od-IN',
};

const TTS_LANGUAGE_SET = new Set([
  'bn-IN',
  'en-IN',
  'gu-IN',
  'hi-IN',
  'kn-IN',
  'ml-IN',
  'mr-IN',
  'od-IN',
  'pa-IN',
  'ta-IN',
  'te-IN',
]);

const VOICE_CLONING_LANG_SET = new Set([
  'as-IN',
  'bn-IN',
  'en-IN',
  'gu-IN',
  'hi-IN',
  'kn-IN',
  'ml-IN',
  'mr-IN',
  'od-IN',
  'pa-IN',
  'ta-IN',
  'te-IN',
]);

const MAYURA_LANGUAGE_SET = new Set([
  'bn-IN',
  'en-IN',
  'gu-IN',
  'hi-IN',
  'kn-IN',
  'ml-IN',
  'mr-IN',
  'od-IN',
  'pa-IN',
  'ta-IN',
  'te-IN',
]);

const SARVAM_TRANSLATE_LANGUAGE_SET = new Set([
  ...MAYURA_LANGUAGE_SET,
  'as-IN',
  'brx-IN',
  'doi-IN',
  'kok-IN',
  'ks-IN',
  'mai-IN',
  'mni-IN',
  'ne-IN',
  'sa-IN',
  'sat-IN',
  'sd-IN',
  'ur-IN',
]);

const REGIONAL_SPEAKER_BY_LANG = {
  'en-IN': 'simran_en_customer',
  'hi-IN': 'shubh_enhi_companion',
  'bn-IN': 'arnab_bn_conversation',
  'ta-IN': 'gokul_ta_narration',
  'te-IN': 'kavitha_te_conversation',
  'kn-IN': 'chaitra_kn_conversation',
  'mr-IN': 'ishita_mr_conversational',
  'gu-IN': 'pooja_gu_conversational',
  'pa-IN': 'anand_pa_conversation',
  'ml-IN': 'simran_en_customer',
  'od-IN': 'simran_en_customer',
};

export function pickRegionalSpeaker(languageCode = 'en-IN', fallbackSpeaker = 'simran_en_customer') {
  const norm = normalizeTtsLanguage(languageCode);
  return REGIONAL_SPEAKER_BY_LANG[norm] || normalizeV4Speaker(fallbackSpeaker);
}

export function resolveSarvamKey(req) {
  return (
    req?.headers?.['x-sarvam-key']?.toString().trim() ||
    req?.body?.sarvamApiKey?.trim() ||
    process.env.SARVAM_API_KEY?.trim() ||
    ''
  );
}

export function createSarvamClient(apiKey) {
  if (!apiKey) return null;
  return new SarvamAIClient({
    apiSubscriptionKey: apiKey,
    timeoutInSeconds: 90,
  });
}

export function normalizeSttLanguage(code = 'en-IN') {
  return STT_LANGUAGE_MAP[code] || (TTS_LANGUAGE_SET.has(code) ? code : 'unknown');
}

export function normalizeTtsLanguage(code = 'en-IN') {
  if (code === 'codemix' || code === 'auto' || code === 'unknown' || code === 'en') {
    return 'en-IN';
  }
  return TTS_LANGUAGE_SET.has(code) ? code : 'en-IN';
}

export function normalizeV4Speaker(speaker = 'simran_en_customer') {
  if (V4_SPEAKER_SET.has(speaker)) return speaker;
  if (V3_TO_V4_SPEAKER_FALLBACK[speaker]) return V3_TO_V4_SPEAKER_FALLBACK[speaker];
  return 'simran_en_customer';
}

export function isAuthOrQuotaError(err) {
  const status = err?.statusCode || err?.status;
  const msg = String(err?.message || '');
  return (
    status === 401 ||
    status === 402 ||
    status === 403 ||
    /\b(401|402|403|unauthorized|forbidden|insufficient|credit|quota|payment)\b/i.test(msg)
  );
}

export function sanitizeKeyterms(terms = []) {
  if (!Array.isArray(terms)) return [];
  const seen = new Set();
  const out = [];
  for (const t of terms) {
    const clean = String(t || '').trim().slice(0, 64);
    if (!clean) continue;
    const low = clean.toLowerCase();
    if (!seen.has(low)) {
      seen.add(low);
      out.push(clean);
    }
    if (out.length >= 50) break;
  }
  return out;
}

/**
 * 1. saaras:v4 Speech-to-Text (dual mode + word timestamps + up to 50 keyterms)
 */
export async function transcribeSpeechSarvam({
  apiKey,
  wavBuffer,
  languageCode = 'codemix',
  keyterms = [],
  clientOverride = null,
}) {
  const client = clientOverride || createSarvamClient(apiKey);
  if (!client) {
    return {
      fallback: true,
      model: 'local-fallback',
      mode: 'verbatim',
      rawTranscript: '',
      cleanedTranscript: '',
      words: [],
      notice: 'No SARVAM_API_KEY configured; browser speech capture / sample mode is active.',
    };
  }

  const normalizedLang = normalizeSttLanguage(languageCode);
  const terms = sanitizeKeyterms(keyterms);
  const chunks = splitWavIntoChunks(wavBuffer, 25);

  const verbatimParts = [];
  const cleanParts = [];
  const allWords = [];

  try {
    for (const chunk of chunks) {
      const upload = {
        data: chunk.buffer,
        filename: `speech_${Math.round(chunk.offsetSec)}.wav`,
        contentType: 'audio/wav',
      };

      const verbatimPromise = client.speechToText.transcribe({
        file: upload,
        model: 'saaras:v4',
        mode: 'verbatim',
        language_code: normalizedLang,
        timestamp_granularity: 'word',
        ...(terms.length ? { keyterms: terms } : {}),
      });

      const cleanMode = languageCode === 'codemix' || languageCode === 'hi-IN' ? 'codemix' : 'transcribe';
      const cleanPromise = client.speechToText
        .transcribe({
          file: upload,
          model: 'saaras:v4',
          mode: cleanMode,
          language_code: normalizedLang,
          timestamp_granularity: 'word',
          ...(terms.length ? { keyterms: terms } : {}),
        })
        .catch(() => null);

      const [verbRes, cleanRes] = await Promise.all([verbatimPromise, cleanPromise]);

      if (verbRes?.transcript) {
        verbatimParts.push(verbRes.transcript.trim());
      }
      if (cleanRes?.transcript) {
        cleanParts.push(cleanRes.transcript.trim());
      } else if (verbRes?.transcript) {
        cleanParts.push(verbRes.transcript.trim());
      }

      const wordsList = Array.isArray(verbRes?.words) && verbRes.words.length
        ? verbRes.words
        : Array.isArray(cleanRes?.words)
          ? cleanRes.words
          : Array.isArray(verbRes?.segments)
            ? verbRes.segments
            : [];
      for (const w of wordsList) {
        if (!w) continue;
        const wordText = String(w.text ?? w.word ?? '').trim();
        if (!wordText) continue;
        allWords.push({
          text: wordText,
          start: typeof w.start === 'number' ? Number((w.start + chunk.offsetSec).toFixed(2)) : null,
          end: typeof w.end === 'number' ? Number((w.end + chunk.offsetSec).toFixed(2)) : null,
        });
      }
    }

    return {
      fallback: false,
      model: 'saaras:v4',
      mode: 'verbatim',
      languageCode: normalizedLang,
      rawTranscript: verbatimParts.join(' ').trim(),
      cleanedTranscript: cleanParts.join(' ').trim(),
      words: allWords,
      keytermsUsed: terms.length,
    };
  } catch (err) {
    return {
      fallback: true,
      model: 'saaras:v4-fallback',
      mode: 'verbatim',
      rawTranscript: '',
      cleanedTranscript: '',
      words: [],
      notice: isAuthOrQuotaError(err)
        ? 'Sarvam API key was rejected or out of credits; falling back cleanly to local speech diagnostics.'
        : `Saaras v4 temporarily unavailable (${String(err?.message || '').slice(0, 120)}); using local backup.`,
    };
  }
}

/**
 * 2. bulbul:v4-pro / bulbul:v4-flash Text-to-Speech
 */
export async function synthesizeSpeechSarvam({
  apiKey,
  text,
  languageCode = 'en-IN',
  model = 'bulbul:v4-pro',
  speaker = 'simran_en_customer',
  pace = 1.0,
  pitch = 0.0,
  loudness = 1.0,
  dictId = '',
  clientOverride = null,
}) {
  const client = clientOverride || createSarvamClient(apiKey);
  if (!client) {
    return {
      audioBase64: null,
      mimeType: 'audio/wav',
      model: 'browser-speech',
      speaker,
      browserSpeechOnly: true,
      notice: 'Add SARVAM_API_KEY in Settings or .env for Bulbul v4 synthesis; using browser speech fallback.',
    };
  }

  const cleanText = String(text || '').replace(/[_`]+/g, ' ').trim().slice(0, 2400);
  if (!cleanText) {
    throw new Error('TTS text cannot be empty.');
  }

  const ttsLang = normalizeTtsLanguage(languageCode);
  const v4Speaker = normalizeV4Speaker(speaker);
  const safePace = Math.max(0.5, Math.min(2.0, Number(pace) || 1.0));
  const safePitch = Math.max(-0.5, Math.min(0.5, Number(pitch) || 0.0));
  const safeLoud = Math.max(0.1, Math.min(2.5, Number(loudness) || 1.0));

  const tryModels = model === 'bulbul:v4-pro' ? ['bulbul:v4-pro', 'bulbul:v4-flash'] : ['bulbul:v4-flash'];
  const validDictId = /^p_[a-f0-9]+$/i.test(String(dictId || '').trim()) ? String(dictId).trim() : '';
  let lastErr = null;

  for (const m of tryModels) {
    try {
      const chunks = m === 'bulbul:v4-pro' ? splitIntoSentenceChunks(cleanText, 450) : [cleanText];
      const wavParts = [];
      const warnings = [];
      let lastRequestId = null;

      for (const seg of chunks) {
        const basePayload = {
          text: seg,
          language_code: ttsLang,
          model: m,
          speaker: v4Speaker,
          pace: safePace,
          pitch: safePitch,
          loudness: safeLoud,
          speech_sample_rate: 22050,
          ...(m === 'bulbul:v4-flash' ? { enable_preprocessing: true } : {}),
        };
        let res;
        try {
          res = await client.textToSpeech.convert({
            ...basePayload,
            ...(validDictId ? { dict_id: validDictId } : {}),
          });
        } catch (segErr) {
          if (validDictId && (segErr?.statusCode === 404 || /dictionary|dict_id|not found/i.test(String(segErr?.message || '')))) {
            res = await client.textToSpeech.convert(basePayload);
          } else {
            throw segErr;
          }
        }
        if (Array.isArray(res?.warnings) && res.warnings.length) {
          warnings.push(...res.warnings);
        }
        if (res?.request_id) lastRequestId = res.request_id;
        const b64 = Array.isArray(res?.audios) ? res.audios[0] : null;
        if (b64) {
          wavParts.push(Buffer.from(b64, 'base64'));
        }
      }

      if (wavParts.length > 0) {
        const merged = wavParts.length === 1 ? wavParts[0] : concatWavBuffers(wavParts);
        return {
          audioBase64: merged.toString('base64'),
          mimeType: 'audio/wav',
          model: m,
          speaker: v4Speaker,
          requestId: lastRequestId,
          ...(warnings.length ? { warnings } : {}),
          fallbackFromPro: model === 'bulbul:v4-pro' && m !== 'bulbul:v4-pro',
        };
      }
    } catch (err) {
      lastErr = err;
      if (isAuthOrQuotaError(err)) break;
    }
  }

  return {
    audioBase64: null,
    mimeType: 'audio/wav',
    model: 'browser-speech',
    speaker: v4Speaker,
    browserSpeechOnly: true,
    notice: isAuthOrQuotaError(lastErr)
      ? 'Sarvam credits/auth unavailable for Bulbul TTS; using browser speech fallback.'
      : `Bulbul TTS fell back to browser speech (${String(lastErr?.message || '').slice(0, 100)}).`,
  };
}

export async function streamSpeechSarvam({
  apiKey,
  text,
  languageCode = 'en-IN',
  model = 'bulbul:v4-pro',
  speaker = 'simran_en_customer',
  pace = 1.05,
  pitch = 0.0,
  loudness = 1.05,
  dictId = '',
}) {
  const client = createSarvamClient(apiKey);
  if (!client) throw new Error('KEY_NOT_SET');

  const cleanStreamText = String(text || '').trim().slice(0, 3400);
  if (!cleanStreamText) {
    throw new Error('TTS stream text cannot be empty.');
  }

  const ttsLang = normalizeTtsLanguage(languageCode);
  const v4Speaker = normalizeV4Speaker(speaker);
  // bulbul:v4-pro rejects single requests > 500 characters; auto-select flash for longer stream scripts
  const canUsePro = model === 'bulbul:v4-pro' && cleanStreamText.length <= 490;
  const tryModels = canUsePro ? ['bulbul:v4-pro', 'bulbul:v4-flash'] : ['bulbul:v4-flash'];
  const validDictId = /^p_[a-f0-9]+$/i.test(String(dictId || '').trim()) ? String(dictId).trim() : '';
  let lastErr = null;

  for (const m of tryModels) {
    try {
      const response = await client.textToSpeech.convertStream({
        text: m === 'bulbul:v4-pro' ? cleanStreamText.slice(0, 490) : cleanStreamText,
        language_code: ttsLang,
        model: m,
        speaker: v4Speaker,
        pace: Math.max(0.5, Math.min(2.0, Number(pace) || 1.05)),
        pitch: Math.max(-0.5, Math.min(0.5, Number(pitch) || 0.0)),
        loudness: Math.max(0.1, Math.min(2.5, Number(loudness) || 1.05)),
        speech_sample_rate: 16000,
        output_audio_codec: 'mp3',
        ...(m === 'bulbul:v4-flash' ? { enable_preprocessing: true } : {}),
        ...(validDictId ? { dict_id: validDictId } : {}),
      });
      return { response, model: m, speaker: v4Speaker };
    } catch (err) {
      lastErr = err;
      if (isAuthOrQuotaError(err)) throw err;
    }
  }
  throw lastErr || new Error('Bulbul stream failed');
}

function splitIntoSentenceChunks(text = '', maxLen = 420) {
  const sentences = text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (sentences.length <= 1 && text.length <= maxLen) return [text];

  const chunks = [];
  let buf = '';
  for (const s of sentences) {
    if ((buf + ' ' + s).trim().length > maxLen && buf) {
      chunks.push(buf.trim());
      buf = s;
    } else {
      buf = (buf + ' ' + s).trim();
    }
  }
  if (buf.trim()) chunks.push(buf.trim());
  return chunks.length ? chunks : [text.slice(0, maxLen)];
}

/**
 * 3. Instant Voice Cloning Beta ("Hear Your Crisp Self") with automatic Bulbul v4 fallback
 */
export async function cloneAndSpeakSarvam({
  apiKey,
  wavBuffer,
  text,
  languageCode = 'en-IN',
  fallbackSpeaker = 'simran_en_customer',
  clientOverride = null,
}) {
  const cleanText = String(text || '').trim().slice(0, 980);
  if (!cleanText) {
    throw new Error('Tightened script is empty; nothing to synthesize.');
  }

  const client = clientOverride || createSarvamClient(apiKey);
  if (!client) {
    return {
      audioBase64: null,
      mimeType: 'audio/wav',
      model: 'browser-speech',
      cloned: false,
      fallbackUsed: true,
      browserSpeechOnly: true,
      notice: 'Add SARVAM_API_KEY in Settings or .env to clone your voice; playing tightened script via local speech.',
    };
  }

  const normalizedLang = normalizeTtsLanguage(languageCode);
  const cloneLang = VOICE_CLONING_LANG_SET.has(normalizedLang) ? normalizedLang : 'en-IN';

  if (!wavBuffer || wavBuffer.length < 16000 * 2 * 3) {
    const bulbulRes = await synthesizeSpeechSarvam({
      apiKey,
      text: cleanText,
      languageCode: normalizedLang,
      model: 'bulbul:v4-flash',
      speaker: fallbackSpeaker,
      clientOverride: client,
    });
    return {
      ...bulbulRes,
      cloned: false,
      fallbackUsed: true,
      notice: 'Mic clip was too short or unavailable to clone; playing with Sarvam Coach voice.',
    };
  }

  let clip;
  try {
    clip = extractBestSpeechClip(wavBuffer, 14);
  } catch {
    clip = { buffer: wavBuffer, durationSec: 0, hasEnoughSpeech: false };
  }

  if (!clip.hasEnoughSpeech) {
    const bulbulRes = await synthesizeSpeechSarvam({
      apiKey,
      text: cleanText,
      languageCode: normalizedLang,
      model: 'bulbul:v4-flash',
      speaker: fallbackSpeaker,
      clientOverride: client,
    });
    return {
      ...bulbulRes,
      cloned: false,
      fallbackUsed: true,
      notice: 'Mic clip was too short/noisy to clone; playing with Sarvam Coach voice.',
    };
  }

  let voiceId = null;
  try {
    const created = await client.voiceCloning.createVoice({
      file: {
        data: clip.buffer,
        filename: 'crisp_self_ref.wav',
        contentType: 'audio/wav',
      },
      name: `fm_crisp_${Date.now()}`,
      language: cloneLang,
      style: 'conversational',
      remove_background_noise: true,
    });

    voiceId = created?.data?.voice_id ?? created?.data?.voiceId;
    if (!voiceId) {
      throw new Error('Voice creation returned no voice_id');
    }

    const segments = splitIntoSentenceChunks(cleanText, 450);
    const wavParts = [];
    for (const seg of segments) {
      const convRes = await client.voiceCloning.convert({
        voice_id: voiceId,
        text: seg,
        language_code: cloneLang,
        output_audio_codec: 'wav',
        speech_sample_rate: 16000,
      });
      const b64 =
        convRes?.audio_b64 ??
        convRes?.audioB64 ??
        convRes?.audio ??
        (Array.isArray(convRes?.audios) ? convRes.audios[0] : null);
      if (b64) {
        wavParts.push(Buffer.from(b64, 'base64'));
      }
    }

    if (wavParts.length === 0) {
      throw new Error('No cloned audio segments returned');
    }

    const mergedWav = concatWavBuffers(wavParts);
    return {
      audioBase64: mergedWav.toString('base64'),
      mimeType: 'audio/wav',
      model: 'sarvam-voice-cloning',
      cloned: true,
      fallbackUsed: false,
      clipDurationSec: clip.durationSec,
      notice: 'Synthesized tightened 30-second answer using your own cloned voice.',
    };
  } catch (err) {
    const bulbulRes = await synthesizeSpeechSarvam({
      apiKey,
      text: cleanText,
      languageCode: normalizedLang,
      model: 'bulbul:v4-flash',
      speaker: fallbackSpeaker,
      clientOverride: client,
    });
    return {
      ...bulbulRes,
      cloned: false,
      fallbackUsed: true,
      notice: isAuthOrQuotaError(err)
        ? 'Sarvam Voice Cloning auth/credits unavailable; playing with fallback voice.'
        : 'Mic clip did not pass voice-cloning quality check; playing with Sarvam Coach voice.',
    };
  } finally {
    if (voiceId && client?.voiceCloning?.deleteVoice) {
      client.voiceCloning.deleteVoice(voiceId).catch(() => {});
    }
  }
}

/**
 * 4. sarvam-105b & sarvam-105b-conversations Chat Completions
 */
export async function chatSarvam({
  apiKey,
  model = 'sarvam-105b',
  systemPrompt,
  userPrompt,
  temperature = 0.3,
  maxTokens = 2048,
  jsonMode = true,
  clientOverride = null,
}) {
  const client = clientOverride || createSarvamClient(apiKey);
  if (!client) throw new Error('SARVAM_API_KEY missing');

  const payload = {
    model,
    temperature,
    max_tokens: maxTokens,
    ...(model === 'sarvam-105b' ? { reasoning_effort: null } : {}),
    ...(jsonMode ? { response_format: { type: 'json_object' } } : {}),
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
  };

  const res = await client.chat.completions(payload);
  const message = res?.choices?.[0]?.message;
  return message?.content ?? message?.reasoning_content ?? '';
}

/**
 * 5. Sarvam Prism (POST /v2/systemone -> client.decisions.create)
 */
export async function scoreWithSarvamPrism({
  apiKey,
  prompt,
  category,
  rawTranscript,
  cleanedTranscript,
  stats,
  clientOverride = null,
}) {
  const client = clientOverride || createSarvamClient(apiKey);
  const lowSubstance = (cleanedTranscript || rawTranscript || '').trim().split(/\s+/).filter(Boolean).length < 6;

  if (!client || lowSubstance) {
    return buildLocalPrismScores({ stats, lowSubstance });
  }

  try {
    const prismState = {
      prompt,
      scenario_category: category,
      duration_sec: stats.durationSec,
      estimated_time_to_point_sec: stats.timeToPointSec,
      crutch_count: stats.crutchCount,
      silence_freezes_over_1_2s: stats.freezeCount,
      raw_verbatim_transcript: String(rawTranscript || '').slice(0, 2500),
      cleaned_transcript: String(cleanedTranscript || '').slice(0, 2500),
    };

    const response = await client.decisions.create({
      model: 'sarvam-prism',
      state: prismState,
      questions: {
        directness: {
          type: 'score',
          instructions: 'Did the speaker deliver the core answer clearly within the first 5 seconds?',
          criteria: [
            '1 - Long rambling preamble or greetings; point delayed over 15s',
            '2 - Noticeable preamble before core answer (>8s)',
            '3 - Reached the main point within 5 to 8 seconds',
            '4 - Clear opening within 5 seconds with minor filler',
            '5 - Immediate direct opening (<3.5s) answering the prompt upfront',
          ],
        },
        structure: {
          type: 'score',
          instructions: 'How structured is the spoken answer (opening lead, concrete evidence, clear close)?',
          criteria: [
            '1 - Disjointed fragments with no coherent thread',
            '2 - Loosely connected thoughts without clear proof',
            '3 - Understandable flow but weak proof or abrupt ending',
            '4 - Clear beginning, factual evidence, and logical close',
            '5 - Tight executive sequence: direct lead, concrete metric/action, clean takeaway',
          ],
        },
        filler_control: {
          type: 'score',
          instructions: 'How clean is the speech delivery regarding fillers ("like", "basically", "uh") and code-mix crutches ("matlab", "toh", "yaar")?',
          criteria: [
            '1 - Heavy continuous fillers (>12 per minute)',
            '2 - Frequent crutch words disrupting clarity (7-12 per minute)',
            '3 - Moderate filler usage (4-6 per minute)',
            '4 - Mostly clean delivery with occasional minor crutches (1-3 per minute)',
            '5 - Virtually zero crutch words (<1 per minute)',
          ],
        },
        pressure_recovery: {
          type: 'noul',
          instructions: 'Did the speaker recover smoothly after any silence freeze or hesitation without losing their train of thought?',
        },
      },
    });

    const answers = response?.answers || {};
    const toOneToFive = (ans, fallbackScore) => {
      if (ans && typeof ans.score === 'number') {
        return Number(Math.max(1, Math.min(5, ans.score + 1)).toFixed(2));
      }
      return fallbackScore;
    };

    const fallback = buildLocalPrismScores({ stats, lowSubstance: false });
    const dirScore = toOneToFive(answers.directness, fallback.directness.score);
    const strScore = toOneToFive(answers.structure, fallback.structure.score);
    const filScore = toOneToFive(answers.filler_control, fallback.filler_control.score);
    const recProb =
      answers.pressure_recovery && typeof answers.pressure_recovery.noul === 'number'
        ? Number(answers.pressure_recovery.noul.toFixed(2))
        : fallback.pressure_recovery.probability;

    const clarityScore = Math.round(((dirScore + strScore + filScore) / 15) * 80 + recProb * 20);

    return {
      source: 'sarvam_prism',
      model: 'sarvam-prism',
      directness: {
        score: dirScore,
        confidence: Number((answers.directness?.confidence ?? 0.8).toFixed(2)),
        label: dirScore >= 4 ? 'Direct opening (<5s)' : dirScore >= 2.8 ? 'Moderate preamble' : 'Buried lead',
      },
      structure: {
        score: strScore,
        confidence: Number((answers.structure?.confidence ?? 0.8).toFixed(2)),
        label: strScore >= 4 ? 'Clear beats & close' : 'Loose structure',
      },
      filler_control: {
        score: filScore,
        confidence: Number((answers.filler_control?.confidence ?? 0.8).toFixed(2)),
        label: filScore >= 4 ? 'Crisp phrasing' : 'Frequent crutches',
      },
      pressure_recovery: {
        probability: recProb,
        recovered: recProb >= 0.55,
      },
      clarityScore: Math.max(0, Math.min(100, clarityScore)),
    };
  } catch (err) {
    const local = buildLocalFluencyAnalysis({
      prompt,
      category,
      rawTranscript,
      cleanedTranscript,
      durationSec: stats.durationSec,
      silenceFreezes: [],
    });
    return {
      ...local.prism,
      warning: isAuthOrQuotaError(err) ? 'Sarvam Prism credits/auth unavailable' : 'Sarvam Prism fallback used',
    };
  }
}

/**
 * 6. Document AI / Sarvam Vision (docAi.parse -> getStatus(job_id) -> getResults(job_id))
 */
export async function parseDocumentSarvam({
  apiKey,
  fileBuffer,
  filename = 'document.pdf',
  contentType = 'application/pdf',
  language = 'en-IN',
  clientOverride = null,
}) {
  const client = clientOverride || createSarvamClient(apiKey);
  if (!client || !fileBuffer) {
    return { ok: false, fallbackRequired: true, text: '', source: 'local' };
  }

  try {
    const startRes = await client.docAi.parse({
      file: [
        {
          data: fileBuffer,
          filename,
          contentType,
        },
      ],
      language,
      output_format: 'md',
      content_type: 'mixed',
      digital_text: true,
    });

    const jobId = startRes?.job_id;
    if (!jobId) {
      throw new Error('Document AI did not return a job_id.');
    }

    const terminalStatuses = new Set(['completed', 'partially_completed', 'failed', 'rejected']);
    let jobStatus = startRes.status || 'pending';
    let attempts = 0;

    while (!terminalStatuses.has(jobStatus) && attempts < 18) {
      await new Promise((r) => setTimeout(r, 900));
      const statusRes = await client.docAi.getStatus(jobId);
      jobStatus = statusRes?.status || 'failed';
      attempts += 1;
    }

    if (jobStatus === 'failed' || jobStatus === 'rejected') {
      throw new Error(`Document AI job ended with status: ${jobStatus}`);
    }

    // Leave `format` omitted: per Doc AI docs, passing format="json" when output_format="md" returns 400.
    const results = await client.docAi.getResults(jobId);
    const extractedParts = [];
    for (const doc of results?.documents || []) {
      for (const page of doc?.pages || []) {
        const blocks = [...(page?.blocks || [])].sort(
          (a, b) => (a?.reading_order ?? 0) - (b?.reading_order ?? 0)
        );
        for (const blk of blocks) {
          if (blk?.text) extractedParts.push(blk.text.trim());
        }
      }
    }

    const text = extractedParts.join('\n').replace(/\s+\n/g, '\n').trim();
    if (!text) {
      return { ok: false, fallbackRequired: true, text: '', source: 'sarvam-vision-empty' };
    }

    return {
      ok: true,
      fallbackRequired: false,
      jobId,
      pagesProcessed: results?.usage?.pages_processed || results?.documents?.[0]?.page_count || 1,
      text,
      source: 'sarvam-vision',
    };
  } catch (err) {
    return {
      ok: false,
      fallbackRequired: true,
      text: '',
      source: 'doc-ai-fallback',
      error: String(err?.message || 'Document AI parse failed').slice(0, 140),
    };
  }
}

export async function createPronunciationDictSarvam({
  apiKey,
  entries = {},
  languageCode = 'en-IN',
  fetchOverride = null,
}) {
  const normalizedLang = normalizeTtsLanguage(languageCode);
  const rawMap =
    entries && typeof entries === 'object' && entries.pronunciations
      ? entries.pronunciations[normalizedLang] || Object.values(entries.pronunciations)[0] || {}
      : entries || {};

  const cleanEntries = {};
  for (const [k, v] of Object.entries(rawMap || {})) {
    const term = String(k || '').trim().slice(0, 48);
    const spoken = String(v || '').trim().slice(0, 80);
    if (term && spoken) cleanEntries[term] = spoken;
    if (Object.keys(cleanEntries).length >= 40) break;
  }

  if (Object.keys(cleanEntries).length === 0) {
    throw new Error('Add at least one term and pronunciation mapping.');
  }

  const trimmedKey = String(apiKey || '').trim();
  if (!trimmedKey) {
    return {
      ok: true,
      fallbackUsed: true,
      dictionary_id: 'local_dict_preview',
      dictionaryId: 'local_dict_preview',
      languageCode: normalizedLang,
      entries: cleanEntries,
      count: Object.keys(cleanEntries).length,
      notice: 'Zero-key mode: jargon rules saved locally (add Sarvam API key to sync live pronunciation dictionary).',
    };
  }

  const payload =
    entries && typeof entries === 'object' && entries.pronunciations
      ? entries
      : {
          pronunciations: {
            [normalizedLang]: cleanEntries,
          },
        };

  // Official workaround: Node SDK currently omits application/json on the multipart file part.
  const form = new FormData();
  form.append(
    'file',
    new Blob([JSON.stringify(payload)], { type: 'application/json' }),
    'dict.json'
  );

  const fetcher = fetchOverride || fetch;
  try {
    const response = await fetcher(`${SARVAM_API_BASE}/text-to-speech/pronunciation-dictionary`, {
      method: 'POST',
      headers: { 'api-subscription-key': trimmedKey },
      body: form,
    });

    if (!response.ok) {
      const errBody = await response.text().catch(() => '');
      const statusErr = new Error(
        `Pronunciation dictionary error (${response.status}): ${errBody.slice(0, 160)}`
      );
      statusErr.status = response.status;
      throw statusErr;
    }

    const resJson = await response.json();
    const dictId = resJson?.dictionary_id || resJson?.dict_id || resJson?.id || '';
    return {
      ok: true,
      fallbackUsed: false,
      dictionary_id: dictId,
      dictionaryId: dictId,
      languageCode: normalizedLang,
      entries: cleanEntries,
      count: Object.keys(cleanEntries).length,
      notice: `Synced ${Object.keys(cleanEntries).length} pronunciation rules (${dictId}).`,
    };
  } catch (err) {
    return {
      ok: true,
      fallbackUsed: true,
      dictionary_id: 'local_dict_preview',
      dictionaryId: 'local_dict_preview',
      languageCode: normalizedLang,
      entries: cleanEntries,
      count: Object.keys(cleanEntries).length,
      notice: isAuthOrQuotaError(err)
        ? 'Sarvam key invalid or credits unavailable; pronunciation rules kept locally.'
        : `Pronunciation dictionary sync fallback (${String(err?.message || '').slice(0, 100)}).`,
    };
  }
}

function normalizeTranslateTarget(code = 'hi-IN') {
  const mapped = code === 'codemix' || code === 'hi' ? 'hi-IN' : code === 'en' ? 'en-IN' : code;
  return SARVAM_TRANSLATE_LANGUAGE_SET.has(mapped) ? mapped : 'hi-IN';
}

function normalizeTranslateSource(code = 'auto', model = 'mayura:v1') {
  if (!code || code === 'auto' || code === 'unknown' || code === 'codemix') {
    return model === 'mayura:v1' ? 'auto' : 'en-IN';
  }
  const mapped = STT_LANGUAGE_MAP[code] || code;
  if (SARVAM_TRANSLATE_LANGUAGE_SET.has(mapped)) return mapped;
  return model === 'mayura:v1' ? 'auto' : 'en-IN';
}

/**
 * 7. Mayura (mayura:v1) / Sarvam Translate (sarvam-translate:v1) for cross-lingual speech scripts
 */
export async function translateTextSarvam({
  apiKey,
  text = '',
  anchorBeats = [],
  sourceLanguageCode = 'auto',
  targetLanguageCode = 'hi-IN',
  mode = 'modern-colloquial',
  outputScript = null,
  model = 'mayura:v1',
  clientOverride = null,
}) {
  const cleanText = String(text || '').trim();
  const cleanBeats = Array.isArray(anchorBeats)
    ? anchorBeats.map((b) => String(b || '').trim()).filter(Boolean).slice(0, 3)
    : [];

  if (!cleanText && cleanBeats.length === 0) {
    throw new Error('Text or anchor beats are required for translation.');
  }

  const target = normalizeTranslateTarget(targetLanguageCode);
  const useSarvamTranslate =
    model === 'sarvam-translate:v1' ||
    !MAYURA_LANGUAGE_SET.has(target) ||
    cleanText.length > 950;
  const activeModel = useSarvamTranslate ? 'sarvam-translate:v1' : 'mayura:v1';
  const source = normalizeTranslateSource(sourceLanguageCode, activeModel);
  const safeMode =
    activeModel === 'mayura:v1' &&
    ['formal', 'classic-colloquial', 'modern-colloquial', 'code-mixed'].includes(mode)
      ? mode
      : 'formal';
  const safeScript =
    activeModel === 'mayura:v1' &&
    target !== 'en-IN' &&
    ['roman', 'fully-native', 'spoken-form-in-native'].includes(outputScript)
      ? outputScript
      : null;

  const recommendedSpeaker = pickRegionalSpeaker(target);
  const client = clientOverride || createSarvamClient(apiKey);
  if (!client) {
    return {
      ok: true,
      fallbackUsed: true,
      model: 'local-fallback',
      sourceLanguageCode: source,
      targetLanguageCode: target,
      mode: safeMode,
      outputScript: safeScript,
      translatedText: cleanText,
      nativeText: cleanText,
      translatedBeats: cleanBeats,
      recommendedSpeaker,
      notice: 'Add SARVAM_API_KEY in Settings or .env to translate live with Mayura / Sarvam Translate.',
    };
  }

  if (source !== 'auto' && source === target && !safeScript) {
    return {
      ok: true,
      fallbackUsed: false,
      model: activeModel,
      sourceLanguageCode: source,
      targetLanguageCode: target,
      mode: safeMode,
      outputScript: safeScript,
      translatedText: cleanText,
      nativeText: cleanText,
      translatedBeats: cleanBeats,
      recommendedSpeaker,
      notice: `Script already targets ${target}.`,
    };
  }

  const callTranslate = async (input, scriptOverride = safeScript) => {
    const snippet = activeModel === 'mayura:v1' ? input.slice(0, 980) : input.slice(0, 1950);
    const req = {
      input: snippet,
      source_language_code: source,
      target_language_code: target,
      model: activeModel,
      mode: safeMode,
      numerals_format: 'international',
      ...(scriptOverride ? { output_script: scriptOverride } : {}),
    };
    const res = await client.text.translate(req);
    return {
      translatedText: res?.translated_text || snippet,
      detectedSource: res?.source_language_code || source,
      requestId: res?.request_id || null,
    };
  };

  try {
    const mainTask = cleanText ? callTranslate(cleanText, safeScript) : Promise.resolve({ translatedText: '', detectedSource: source });
    const nativeTask =
      cleanText && safeScript === 'roman'
        ? callTranslate(cleanText, null).catch(() => null)
        : Promise.resolve(null);
    const beatTasks = cleanBeats.map((beat) =>
      callTranslate(beat, safeScript).catch(() => ({ translatedText: beat }))
    );

    const [mainRes, nativeRes, ...beatResults] = await Promise.all([
      mainTask,
      nativeTask,
      ...beatTasks,
    ]);

    return {
      ok: true,
      fallbackUsed: false,
      model: activeModel,
      sourceLanguageCode: mainRes.detectedSource || source,
      targetLanguageCode: target,
      mode: safeMode,
      outputScript: safeScript,
      translatedText: mainRes.translatedText,
      nativeText: nativeRes?.translatedText || mainRes.translatedText,
      translatedBeats: beatResults.map((b) => b.translatedText),
      recommendedSpeaker,
      requestId: mainRes.requestId || null,
    };
  } catch (err) {
    return {
      ok: true,
      fallbackUsed: true,
      model: 'local-fallback',
      sourceLanguageCode: source,
      targetLanguageCode: target,
      mode: safeMode,
      outputScript: safeScript,
      translatedText: cleanText,
      nativeText: cleanText,
      translatedBeats: cleanBeats,
      recommendedSpeaker,
      notice: isAuthOrQuotaError(err)
        ? 'Sarvam credits/auth unavailable for translation; showing original text.'
        : `Mayura translate fallback active (${String(err?.message || '').slice(0, 100)}).`,
    };
  }
}

const TOKEN_FACTORY_MODELS = new Set([
  'gemma4',
  'qwen38-27b',
  'glm5.3-flash',
  'deepseekv4.1-flash-1017',
]);

/**
 * 8. Sarvam Dictate (client.dictate.transcribe -> clean structured speaker bullet notes)
 */
export async function dictateCleanNotesSarvam({
  apiKey,
  wavBuffer,
  fallbackText = '',
  languageCode = 'codemix',
  keyterms = [],
  clientOverride = null,
}) {
  const client = clientOverride || createSarvamClient(apiKey);
  const terms = sanitizeKeyterms(keyterms);
  const fallbackNotes = String(fallbackText || '')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 4)
    .map((s) => `- ${s}`)
    .join('\n');

  if (!client || !wavBuffer || wavBuffer.length < 44) {
    return {
      ok: true,
      fallbackUsed: true,
      model: 'local-fallback',
      notesText: fallbackNotes || '- Record or load spoken audio to extract clean bullet notes.',
      transcript: String(fallbackText || '').trim(),
      notice: !apiKey
        ? 'Add SARVAM_API_KEY in Settings or .env to run live Sarvam Dictate cleanup.'
        : 'Using deterministic bullet summary fallback.',
    };
  }

  try {
    const chunks = splitWavIntoChunks(wavBuffer, 28);
    const noteParts = [];
    const transcriptParts = [];
    let resolvedModel = 'dictate-v1';

    const dictateLang = normalizeSttLanguage(languageCode);
    const safeLang = dictateLang === 'unknown' ? 'hi-IN' : dictateLang;
    const mode = languageCode === 'en-IN' ? 'transcribe' : 'codemix';

    for (const chunk of chunks.slice(0, 2)) {
      const res = await client.dictate.transcribe({
        file: {
          data: chunk.buffer,
          filename: `dictate_${Math.round(chunk.offsetSec)}.wav`,
          contentType: 'audio/wav',
        },
        language_code: safeLang,
        mode,
        style: {
          preset: 'clean',
          rules:
            'Convert the messy spoken attempt into concise bullet notes. Preserve every concrete number, technology, and claim verbatim while stripping spoken fillers.',
        },
        ...(terms.length
          ? {
              vocabulary: terms.slice(0, 30).map((word) => ({ word })),
            }
          : {}),
      });
      if (res?.model) resolvedModel = res.model;
      if (res?.text) noteParts.push(res.text.trim());
      if (res?.transcript) transcriptParts.push(res.transcript.trim());
    }

    const joined = noteParts.join('\n').trim();
    return {
      ok: true,
      fallbackUsed: false,
      model: resolvedModel,
      notesText: joined || fallbackNotes,
      transcript: transcriptParts.join(' ').trim() || String(fallbackText || '').trim(),
      notice: '',
    };
  } catch (err) {
    return {
      ok: true,
      fallbackUsed: true,
      model: 'local-fallback',
      notesText: fallbackNotes || String(fallbackText || '').trim(),
      transcript: String(fallbackText || '').trim(),
      notice: isAuthOrQuotaError(err)
        ? 'Sarvam credits/auth unavailable for Dictate; showing local structured notes.'
        : `Sarvam Dictate fallback active (${String(err?.message || '').slice(0, 100)}).`,
    };
  }
}

/**
 * 9. Sarvam Token Factory (/v2/chat/completions via completionsV2) Open-Weight Second Opinion
 */
export async function critiqueWithTokenFactorySarvam({
  apiKey,
  model = 'gemma4',
  prompt = '',
  category = '',
  rawTranscript = '',
  cleanedTranscript = '',
  clientOverride = null,
}) {
  const safeModel = TOKEN_FACTORY_MODELS.has(model) ? model : 'gemma4';
  const sourceText = (cleanedTranscript || rawTranscript || '').trim();
  const deterministicCritique = {
    ok: true,
    fallbackUsed: true,
    model: `${safeModel} (local-fallback)`,
    requestedModel: safeModel,
    strength: sourceText.length > 40
      ? 'Concrete domain context is present in your answer.'
      : 'Short, easy-to-follow spoken snippet.',
    weakness:
      'Tighten your first sentence to land the key outcome or number within the first 5 seconds.',
    openerRewrite:
      'Here is the bottom line first, backed by the specific outcome I delivered.',
    notice: 'Add SARVAM_API_KEY in Settings or .env to query live open-weight models on Sarvam Token Factory.',
  };

  const client = clientOverride || createSarvamClient(apiKey);
  if (!client || sourceText.length < 10) {
    return deterministicCritique;
  }

  try {
    const req = {
      model: safeModel,
      temperature: 0.3,
      max_tokens: safeModel === 'gemma4' ? 320 : 640,
      ...(safeModel === 'qwen38-27b' || safeModel === 'deepseekv4.1-flash-1017'
        ? { reasoning_effort: 'none' }
        : {}),
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content:
            'You are a blunt senior hiring manager / counterpart giving a quick second-opinion speech critique. Respond ONLY with strict JSON: {"strength": string, "weakness": string, "openerRewrite": string}. Use ONLY facts already spoken by the speaker; never invent numbers.',
        },
        {
          role: 'user',
          content: `Scenario (${category}): "${prompt}"\nSpoken transcript: "${sourceText.slice(0, 1800)}"\nGive 1 concrete strength, 1 sharpest gap, and 1 crisper opening sentence under 25 words.`,
        },
      ],
    };

    const res = await client.chat.completionsV2(req);
    const content = res?.choices?.[0]?.message?.content || '';
    const fenced = content.match(/```(?:json)?\s*([\s\S]*?)```/i);
    const rawJson = fenced ? fenced[1] : content;
    const i0 = rawJson.indexOf('{');
    const i1 = rawJson.lastIndexOf('}');
    const parsed = i0 !== -1 && i1 !== -1 ? JSON.parse(rawJson.slice(i0, i1 + 1)) : null;

    if (!parsed || (!parsed.strength && !parsed.openerRewrite)) {
      throw new Error('Malformed JSON from Token Factory model');
    }

    return {
      ok: true,
      fallbackUsed: false,
      model: res?.model || safeModel,
      requestedModel: safeModel,
      strength: String(parsed.strength || deterministicCritique.strength),
      weakness: String(parsed.weakness || deterministicCritique.weakness),
      openerRewrite: String(parsed.openerRewrite || deterministicCritique.openerRewrite),
      requestId: res?.id || null,
    };
  } catch (err) {
    return {
      ...deterministicCritique,
      notice: isAuthOrQuotaError(err)
        ? 'Sarvam credits/auth unavailable for Token Factory; showing local second opinion.'
        : `Token Factory (${safeModel}) fallback active (${String(err?.message || '').slice(0, 100)}).`,
    };
  }
}

/**
 * 10. Saaras v4 Streaming WebSocket Speech-to-Text helper (for live Voice Agent turns)
 */
export async function transcribeSpeechStreamingSarvam({
  apiKey,
  wavBuffer,
  languageCode = 'codemix',
  keyterms = [],
  clientOverride = null,
}) {
  const client = clientOverride || createSarvamClient(apiKey);
  if (!client || !client.speechToTextStreaming?.connect) {
    return {
      fallback: true,
      model: 'local-fallback',
      transcript: '',
      words: [],
    };
  }

  const normalizedLang = normalizeSttLanguage(languageCode);
  const terms = sanitizeKeyterms(keyterms);
  const streamMode = languageCode === 'codemix' || languageCode === 'hi-IN' ? 'codemix' : 'verbatim';

  let socket = null;
  try {
    socket = await client.speechToTextStreaming.connect({
      'language-code': normalizedLang,
      model: 'saaras:v4',
      mode: streamMode,
      input_audio_codec: 'wav',
      sample_rate: '16000',
      ...(terms.length ? { keyterms: JSON.stringify(terms) } : {}),
      vad_signals: 'true',
      flush_signal: 'true',
    });

    const parts = [];
    const words = [];

    const donePromise = new Promise((resolve) => {
      let settled = false;
      const finish = () => {
        if (!settled) {
          settled = true;
          resolve();
        }
      };

      const timer = setTimeout(finish, 8000);
      socket.on('message', (msg) => {
        const transcript = msg?.data?.transcript ?? msg?.transcript ?? '';
        if (transcript && String(transcript).trim()) {
          parts.push(String(transcript).trim());
        }
        const msgWords = msg?.data?.words ?? msg?.words ?? [];
        if (Array.isArray(msgWords)) {
          for (const w of msgWords) {
            if (!w) continue;
            const text = String(w.text ?? w.word ?? '').trim();
            if (text) {
              words.push({
                text,
                start: typeof w.start === 'number' ? Number(w.start.toFixed(2)) : null,
                end: typeof w.end === 'number' ? Number(w.end.toFixed(2)) : null,
              });
            }
          }
        }
        if (msg?.type === 'data' && transcript) {
          clearTimeout(timer);
          setTimeout(finish, 180);
        }
      });
      socket.on('error', () => {
        clearTimeout(timer);
        finish();
      });
      socket.on('close', () => {
        clearTimeout(timer);
        finish();
      });
    });

    if (typeof socket.waitForOpen === 'function') {
      await socket.waitForOpen();
    }

    const buf = Buffer.isBuffer(wavBuffer) ? wavBuffer : Buffer.from(wavBuffer || '');
    const sliceSize = 16000;
    for (let offset = 0; offset < buf.length; offset += sliceSize) {
      const chunk = buf.subarray(offset, offset + sliceSize);
      if (chunk.length > 0) {
        socket.transcribe({
          audio: chunk.toString('base64'),
          sample_rate: 16000,
          encoding: 'audio/wav',
        });
      }
    }
    if (typeof socket.flush === 'function') {
      socket.flush();
    }

    await donePromise;
    return {
      fallback: false,
      model: 'saaras:v4-streaming',
      mode: streamMode,
      languageCode: normalizedLang,
      transcript: parts.join(' ').trim(),
      words,
    };
  } catch (err) {
    return {
      fallback: true,
      model: 'saaras:v4-streaming-fallback',
      transcript: '',
      words: [],
      notice: String(err?.message || 'Streaming STT unavailable'),
    };
  } finally {
    try {
      socket?.close?.();
    } catch {
      // ignore close errors
    }
  }
}

/**
 * 11. Stateful Multi-Turn Chat Helper for Live Voice Agent Sparring (sarvam-105b-conversations)
 */
export async function chatMultiTurnSarvam({
  apiKey,
  model = 'sarvam-105b-conversations',
  systemPrompt,
  messages = [],
  temperature = 0.35,
  maxTokens = 900,
  jsonMode = true,
  clientOverride = null,
}) {
  const client = clientOverride || createSarvamClient(apiKey);
  if (!client) throw new Error('SARVAM_API_KEY missing');

  const normalized = [];
  for (const item of Array.isArray(messages) ? messages : []) {
    const content = String(item?.content || '').trim();
    if (!content) continue;
    const role = item?.role === 'assistant' ? 'assistant' : 'user';
    if (normalized.length === 0 && role === 'assistant') {
      normalized.push({
        role: 'user',
        content: 'Start the live sparring call with your counterpart opening question.',
      });
    }
    const prev = normalized[normalized.length - 1];
    if (prev && prev.role === role) {
      prev.content = `${prev.content}\n${content}`;
    } else {
      normalized.push({ role, content });
    }
  }

  if (normalized.length === 0) {
    normalized.push({ role: 'user', content: 'Ready for the first counterpart question.' });
  }

  const payload = {
    model,
    temperature,
    max_tokens: maxTokens,
    ...(model === 'sarvam-105b' ? { reasoning_effort: null } : {}),
    ...(jsonMode ? { response_format: { type: 'json_object' } } : {}),
    messages: [{ role: 'system', content: systemPrompt }, ...normalized],
  };

  const res = await client.chat.completions(payload);
  const message = res?.choices?.[0]?.message;
  return message?.content ?? message?.reasoning_content ?? '';
}

export { extractLocalResumeContext };
