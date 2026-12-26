import 'dotenv/config';
import fs from 'node:fs';
import {
  chatSarvam,
  cloneAndSpeakSarvam,
  createPronunciationDictSarvam,
  parseDocumentSarvam,
  SARVAM_API_BASE,
  scoreWithSarvamPrism,
  synthesizeSpeechSarvam,
  transcribeSpeechSarvam,
} from './lib/sarvam.js';

const apiKey = process.env.SARVAM_API_KEY?.trim();

if (!apiKey) {
  console.error('SARVAM_API_KEY is not set. Add SARVAM_API_KEY=... to .env or your shell env first.');
  process.exit(1);
}

const results = {};

async function check(name, fn) {
  const start = Date.now();
  try {
    const detail = await fn();
    results[name] = { ok: true, ms: Date.now() - start, ...detail };
    console.log(`[PASS] ${name} (${results[name].ms} ms)`, detail);
  } catch (err) {
    results[name] = { ok: false, ms: Date.now() - start, error: err?.message || String(err) };
    console.error(`[FAIL] ${name} (${results[name].ms} ms):`, results[name].error);
  }
}

await check('sarvam-105b (JSON)', async () => {
  const raw = await chatSarvam({
    apiKey,
    model: 'sarvam-105b',
    systemPrompt: 'Respond with valid JSON only.',
    userPrompt: 'Return {"status":"ready","tip":"Lead with your conclusion in sentence one."}',
    maxTokens: 512,
    jsonMode: true,
  });
  const parsed = JSON.parse(raw);
  return { keys: Object.keys(parsed) };
});

await check('sarvam-105b-conversations', async () => {
  const text = await chatSarvam({
    apiKey,
    model: 'sarvam-105b-conversations',
    systemPrompt: 'Reply in one short sentence under 12 words.',
    userPrompt: 'Interrupt a rambling speaker politely.',
    maxTokens: 80,
    jsonMode: false,
  });
  return { sample: text.slice(0, 90) };
});

await check('sarvam-prism', async () => {
  const score = await scoreWithSarvamPrism({
    apiKey,
    prompt: 'Explain your impact clearly',
    category: 'Campus Placement',
    rawTranscript: 'I reduced API p95 latency from 420ms to 180ms using Redis read caching.',
    cleanedTranscript: 'I reduced API p95 latency from 420ms to 180ms using Redis read caching.',
    stats: { durationSec: 12, timeToPointSec: 1.8, crutchCount: 0, freezeCount: 0 },
  });
  if (score.source !== 'sarvam_prism') {
    throw new Error(score.warning || `Returned source=${score.source}`);
  }
  return { clarityScore: score.clarityScore, directness: score.directness.score };
});

let speechWavBuf = null;
await check('bulbul:v4-flash TTS', async () => {
  const tts = await synthesizeSpeechSarvam({
    apiKey,
    model: 'bulbul:v4-flash',
    speaker: 'simran_en_customer',
    languageCode: 'en-IN',
    text: 'I led the checkout migration to FastAPI and Redis, cutting p95 latency by 42 percent across 3 million daily requests while holding error rates flat.',
  });
  if (!tts.audioBase64) throw new Error(tts.notice || 'No audioBase64 returned');
  speechWavBuf = Buffer.from(tts.audioBase64, 'base64');
  return { model: tts.model, bytes: speechWavBuf.length };
});

await check('bulbul:v4-pro TTS', async () => {
  const tts = await synthesizeSpeechSarvam({
    apiKey,
    model: 'bulbul:v4-pro',
    speaker: 'simran_en_customer',
    languageCode: 'en-IN',
    text: '<happy>Great opening! Hold onto that exact metric in sentence two.',
  });
  if (!tts.audioBase64) throw new Error(tts.notice || 'No audioBase64 returned');
  return { model: tts.model, fallbackFromPro: Boolean(tts.fallbackFromPro), bytes: Buffer.from(tts.audioBase64, 'base64').length };
});

await check('saaras:v4 STT (verbatim + word timestamps + keyterms)', async () => {
  if (!speechWavBuf) throw new Error('Skipped: TTS clip not generated');
  const stt = await transcribeSpeechSarvam({
    apiKey,
    wavBuffer: speechWavBuf,
    languageCode: 'en-IN',
    keyterms: ['FastAPI', 'Redis', 'p95'],
  });
  if (stt.fallback) throw new Error(stt.notice || 'STT fell back');
  return { wordsCount: stt.words.length, transcript: stt.rawTranscript.slice(0, 100) };
});

await check('sarvam-voice-cloning', async () => {
  const refTts = await synthesizeSpeechSarvam({
    apiKey,
    model: 'bulbul:v4-flash',
    speaker: 'dev_en_conversational',
    languageCode: 'en-IN',
    text: 'Good morning everyone. Today I want to walk through how we reduced checkout tail latency by forty two percent using Redis read replicas, careful SQL indexing, and async queues in production.',
  });
  if (!refTts.audioBase64) throw new Error('Could not synthesize reference audio');
  const vc = await cloneAndSpeakSarvam({
    apiKey,
    wavBuffer: Buffer.from(refTts.audioBase64, 'base64'),
    languageCode: 'en-IN',
    text: 'We cut checkout p95 latency by 42 percent using Redis read replicas.',
  });
  return { model: vc.model, cloned: vc.cloned, fallbackUsed: vc.fallbackUsed, notice: vc.notice };
});

await check('pronunciation-dictionary (create + cleanup)', async () => {
  const created = await createPronunciationDictSarvam({
    apiKey,
    languageCode: 'en-IN',
    entries: { FastAPI: 'Fast A P I', p95: 'P ninety five' },
  });
  const dictId = created?.dictionary_id;
  if (!dictId) throw new Error('No dictionary_id returned');
  await fetch(`${SARVAM_API_BASE}/text-to-speech/pronunciation-dictionary?dict_id=${encodeURIComponent(dictId)}`, {
    method: 'DELETE',
    headers: { 'api-subscription-key': apiKey },
  }).catch(() => {});
  return { dictId };
});

await check('sarvam-doc-ai (Document AI on demo PDF)', async () => {
  const pdfBuf = fs.readFileSync(new URL('../demo/Aarav_Kulkarni_Resume.pdf', import.meta.url));
  const doc = await parseDocumentSarvam({
    apiKey,
    fileBuffer: pdfBuf,
    filename: 'Aarav_Kulkarni_Resume.pdf',
    contentType: 'application/pdf',
    language: 'en-IN',
  });
  if (!doc.ok) throw new Error(doc.error || 'Doc AI fell back');
  return { pagesProcessed: doc.pagesProcessed, textLen: doc.text.length, preview: doc.text.slice(0, 80) };
});

await check('voice-agents (bilingual turn + speaker routing)', async () => {
  const { runVoiceAgentTurn } = await import('./lib/voiceAgent.js');
  const turn = await runVoiceAgentTurn({
    apiKey,
    action: 'turn',
    turnIndex: 1,
    maxTurns: 3,
    scenario: {
      title: 'US Client Release Escalation',
      category: 'US Client Standup',
      prompt: 'Give a 30s status update on API latency.',
    },
    userText: 'We reduced checkout API p99 latency from 340ms to 78ms after adding Redis caching.',
    languageCode: 'hi-IN',
    speaker: 'simran_en_customer',
  });
  if (!turn.ok || !turn.agentReply) throw new Error('Voice agent turn failed');
  return {
    resolvedSpeaker: turn.resolvedSpeaker,
    llmModel: turn.llmModel,
    ttsModel: turn.model,
    hasAudio: Boolean(turn.audioBase64),
    replyPreview: turn.agentReply.slice(0, 80),
  };
});

const failed = Object.values(results).filter((r) => !r.ok).length;
console.log(`\nLive verification summary: ${Object.keys(results).length - failed}/${Object.keys(results).length} checks passed.`);
if (failed > 0) process.exit(1);
