import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import { createApp } from './index.js';
import { fetchJobPostingFromUrl } from './lib/jobFetcher.js';
import { detectCrutchesAndTimestamps, evaluateKeytermCoverage } from './lib/localAnalyzer.js';
import {
  cloneAndSpeakSarvam,
  createPronunciationDictSarvam,
  critiqueWithTokenFactorySarvam,
  dictateCleanNotesSarvam,
  parseDocumentSarvam,
  scoreWithSarvamPrism,
  synthesizeSpeechSarvam,
  transcribeSpeechStreamingSarvam,
  translateTextSarvam,
} from './lib/sarvam.js';
import { resolveVoiceAgentSpeaker, runVoiceAgentTurn } from './lib/voiceAgent.js';
import { buildSyntheticSilenceWav, splitWavIntoChunks } from './lib/wavHelper.js';

const app = createApp();
const savedSarvamKey = process.env.SARVAM_API_KEY;
// Force zero-key mode so offline smoke tests never spend live quota or depend on external network.
process.env.SARVAM_API_KEY = '';
const server = http.createServer(app);

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const baseUrl = `http://127.0.0.1:${port}`;

try {
  // 1. Health endpoint reflects Sarvam AI stack and works with zero keys
  const healthRes = await fetch(`${baseUrl}/api/health`);
  assert.equal(healthRes.status, 200);
  const health = await healthRes.json();
  assert.equal(health.ok, true);
  assert.equal(health.engine, 'sarvam-ai');
  assert.equal(healthRes.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(healthRes.headers.get('x-frame-options'), 'SAMEORIGIN');
  assert.ok(Array.isArray(health.products) && health.products.includes('saaras:v4'));
  assert.ok(health.products.includes('voice-agents'));
  assert.ok(health.products.length >= 14);
  assert.ok(health.products.includes('sarvam-prism'));
  assert.ok(health.products.includes('mayura:v1'));
  assert.ok(health.products.includes('sarvam-translate:v1'));
  assert.ok(health.products.includes('dictate-v1'));
  assert.ok(health.products.includes('token-factory:gemma4'));
  assert.ok(health.products.includes('pronunciation-dictionary'));
  assert.ok(Array.isArray(health.speakers) && health.speakers.length >= 10);

  // 2. Analyze returns deterministic diagnostics + valid Sarvam Prism schema without keys
  const analyzeRes = await fetch(`${baseUrl}/api/analyze`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prompt: 'Anchor your compensation cleanly',
      category: 'Salary & Rate Negotiation',
      rawTranscript:
        'So basically matlab I want 24 LPA because actually my backend work reduced latency by 40 percent.',
      cleanedTranscript: 'I am targeting 24 LPA because my backend work reduced latency by 40 percent.',
      durationSec: 26,
      silenceFreezes: [{ startSec: 11.2, durationSec: 1.8 }],
      wordTimestamps: [
        { text: 'So', start: 0.3, end: 0.6 },
        { text: 'basically', start: 0.8, end: 1.4 },
        { text: 'matlab', start: 2.1, end: 2.7 },
      ],
      dictionaryContext: ['Redis', 'PostgreSQL', '24 LPA', 'Kubernetes'],
      resumeContextText: 'Backend Engineer working with Node.js, Redis, PostgreSQL, Docker.',
      jobContextText: 'Senior Platform Engineer scaling API latency.',
    }),
  });
  assert.equal(analyzeRes.status, 200);
  const analysis = await analyzeRes.json();
  assert.ok(typeof analysis.timeToPointSec === 'number');
  assert.ok(Array.isArray(analysis.events) && analysis.events.length >= 3);
  assert.ok(Array.isArray(analysis.anchorBeats) && analysis.anchorBeats.length === 3);
  assert.ok(analysis.tightenedScript.length > 10);
  assert.ok(analysis.keytermCoverage && analysis.keytermCoverage.total === 4);
  assert.equal(analysis.keytermCoverage.hitCount, 1);
  assert.deepEqual(analysis.keytermCoverage.hitTerms, ['24 LPA']);
  assert.ok(analysis.keytermCoverage.missedTerms.includes('Redis'));
  assert.ok(analysis.prism && typeof analysis.prism.clarityScore === 'number');
  assert.ok(analysis.prism.directness.score >= 1 && analysis.prism.directness.score <= 5);
  assert.ok(analysis.prism.structure.score >= 1 && analysis.prism.structure.score <= 5);
  assert.ok(analysis.prism.filler_control.score >= 1 && analysis.prism.filler_control.score <= 5);
  assert.equal(typeof analysis.prism.pressure_recovery.recovered, 'boolean');

  // 3. Mocked Sarvam Prism adapter test (verifies 0-4 index -> 1-5 score mapping)
  const prismMockRes = await scoreWithSarvamPrism({
    apiKey: 'mock_key',
    prompt: 'Explain project impact',
    category: 'Campus Placement',
    rawTranscript: 'I built an intelligent queue system reducing patient waits by 60 percent in React and Node.',
    cleanedTranscript: 'I built an intelligent queue system reducing patient waits by 60 percent in React and Node.',
    stats: { durationSec: 20, timeToPointSec: 2.2, crutchCount: 0, freezeCount: 0 },
    clientOverride: {
      decisions: {
        create: async (payload) => {
          assert.equal(payload.model, 'sarvam-prism');
          assert.equal(typeof payload.state, 'object');
          assert.ok(payload.questions.directness?.instructions && !payload.questions.directness?.instruction);
          assert.ok(payload.questions.structure?.instructions && !payload.questions.structure?.instruction);
          assert.ok(payload.questions.filler_control?.instructions && !payload.questions.filler_control?.instruction);
          assert.ok(payload.questions.pressure_recovery?.instructions && !payload.questions.pressure_recovery?.instruction);
          return {
            model: 'sarvam-prism',
            answers: {
              directness: { score: 3.6, confidence: 0.91 },
              structure: { score: 3.2, confidence: 0.87 },
              filler_control: { score: 3.8, confidence: 0.95 },
              pressure_recovery: { noul: 0.92 },
            },
          };
        },
      },
    },
  });
  assert.equal(prismMockRes.source, 'sarvam_prism');
  assert.equal(prismMockRes.directness.score, 4.6);
  assert.equal(prismMockRes.pressure_recovery.recovered, true);

  // 4. Document AI mock polling adapter test (positional getStatus(job_id) + list file[])
  let polledId = null;
  const docRes = await parseDocumentSarvam({
    apiKey: 'mock_key',
    fileBuffer: Buffer.from('%PDF-1.4\nMock bytes'),
    filename: 'notes.pdf',
    clientOverride: {
      docAi: {
        parse: async (reqObj) => {
          assert.ok(Array.isArray(reqObj.file) && reqObj.file.length === 1);
          assert.equal(reqObj.output_format, 'md');
          return { job_id: 'job_doc_123', status: 'pending' };
        },
        getStatus: async (jobId) => {
          polledId = jobId;
          return { job_id: jobId, status: 'completed' };
        },
        getResults: async (jobId, opts) => {
          assert.equal(jobId, 'job_doc_123');
          assert.equal(opts, undefined);
          return {
            usage: { pages_processed: 1 },
            documents: [
              {
                page_count: 1,
                pages: [
                  {
                    page_num: 1,
                    blocks: [
                      { reading_order: 2, text: 'Reduced checkout p95 latency by 45 percent.' },
                      { reading_order: 1, text: 'Built Node.js microservice architecture with Redis.' },
                    ],
                  },
                ],
              },
            ],
          };
        },
      },
    },
  });
  assert.equal(docRes.ok, true);
  assert.equal(polledId, 'job_doc_123');
  assert.ok(docRes.text.startsWith('Built Node.js microservice architecture'));

  // 5. Voice Cloning fallback + mocked createVoice/convert/deleteVoice cleanup
  const zeroKeyCloneRes = await fetch(`${baseUrl}/api/sarvam/voice-clone`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text: 'Thank you for sending the offer. I am targeting 24 LPA based on my distributed systems work.',
      languageCode: 'en-IN',
    }),
  });
  assert.equal(zeroKeyCloneRes.status, 200);
  const zeroKeyClone = await zeroKeyCloneRes.json();
  assert.equal(zeroKeyClone.fallbackUsed, true);
  assert.equal(zeroKeyClone.cloned, false);
  assert.ok(zeroKeyClone.notice.length > 10);

  let voiceDeleted = false;
  const loudWav = buildSyntheticSilenceWav(4, 16000);
  const mockClone = await cloneAndSpeakSarvam({
    apiKey: 'mock_key',
    wavBuffer: loudWav,
    text: 'This is a clear 30 second version.',
    languageCode: 'en-IN',
    clientOverride: {
      voiceCloning: {
        createVoice: async () => ({ status: 'success', data: { voice_id: 'vc_test_99', status: 'saved' } }),
        convert: async ({ voice_id }) => {
          assert.equal(voice_id, 'vc_test_99');
          return { audio_b64: loudWav.toString('base64'), audio: loudWav.toString('base64'), request_id: 'req_vc_1' };
        },
        deleteVoice: async (id) => {
          assert.equal(id, 'vc_test_99');
          voiceDeleted = true;
        },
      },
    },
  });
  assert.equal(mockClone.cloned, true);
  assert.equal(voiceDeleted, true);

  // 5b. Bulbul v4 Pro >500 char chunking test (splits cleanly across sentence boundaries)
  const proCalls = [];
  const longProScript = `${'We cut API p95 latency cleanly by 42 percent across checkout nodes. '.repeat(9)}`;
  assert.ok(longProScript.length > 500);
  const proChunkRes = await synthesizeSpeechSarvam({
    apiKey: 'mock_key',
    text: longProScript,
    languageCode: 'en-IN',
    model: 'bulbul:v4-pro',
    speaker: 'aparna_en_companion',
    clientOverride: {
      textToSpeech: {
        convert: async (req) => {
          proCalls.push(req);
          assert.equal(req.model, 'bulbul:v4-pro');
          assert.ok(req.text.length <= 500, `Chunk exceeded 500 chars: ${req.text.length}`);
          return { request_id: `req_${proCalls.length}`, audios: [loudWav.toString('base64')] };
        },
      },
    },
  });
  assert.ok(proCalls.length >= 2);
  assert.equal(proChunkRes.model, 'bulbul:v4-pro');
  assert.ok(proChunkRes.audioBase64.length > 50);

  // 6. WAV 25s splitting works cleanly for >30s recordings
  const longWav = buildSyntheticSilenceWav(34, 16000);
  const chunks = splitWavIntoChunks(longWav, 25);
  assert.equal(chunks.length, 2);
  assert.equal(chunks[0].offsetSec, 0);
  assert.equal(chunks[1].offsetSec, 25);

  // 7. Job URL SSRF guard rejects private/loopback URLs
  const ssrfRes = await fetch(`${baseUrl}/api/job-context`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jobUrl: 'http://127.0.0.1:3000/' }),
  });
  assert.equal(ssrfRes.status, 400);

  // 8. PDF extraction overrides pasted text cleanly + invalid PDFs return 400
  const demoPdfBase64 = fs
    .readFileSync(new URL('../demo/Aarav_Kulkarni_Resume.pdf', import.meta.url))
    .toString('base64');
  const pdfRes = await fetch(`${baseUrl}/api/resume-context`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      resumeText: 'Old text to replace',
      fileBase64: demoPdfBase64,
      filename: 'Aarav_Kulkarni_Resume.pdf',
      contentType: 'application/pdf',
    }),
  });
  assert.equal(pdfRes.status, 200);
  const pdfData = await pdfRes.json();
  assert.match(pdfData.extractedResumeText, /Aarav|MediQueue|Keka/i);
  assert.equal(typeof pdfData.extractionSource, 'string');
  assert.ok(pdfData.pagesProcessed === null || typeof pdfData.pagesProcessed === 'number');
  assert.ok(Array.isArray(pdfData.dictionaryContext) && pdfData.dictionaryContext.length >= 3);

  const badPdfRes = await fetch(`${baseUrl}/api/resume-context`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fileBase64: Buffer.from('not-a-pdf').toString('base64'),
      filename: 'broken.pdf',
      contentType: 'application/pdf',
    }),
  });
  assert.equal(badPdfRes.status, 400);

  // 9. Evidence grounding: filler-only transcript does not fabricate answers
  const fillerRes = await fetch(`${baseUrl}/api/analyze`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prompt: 'Explain your pricing tradeoff',
      category: 'Salary & Rate Negotiation',
      rawTranscript: 'um matlab hello check',
      cleanedTranscript: 'hello check',
      durationSec: 8,
    }),
  });
  assert.equal(fillerRes.status, 200);
  const fillerData = await fillerRes.json();
  assert.match(fillerData.anchorBeats[0], /No core answer|No substantive/i);

  // 10. Interruption endpoint returns crisp deterministic nudge even without API key
  const intrRes = await fetch(`${baseUrl}/api/sarvam/interrupt`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prompt: 'Pitch your product in 45s',
      category: '60-Second Pitch / Explain Your Idea',
      reason: 'silence_freeze',
    }),
  });
  assert.equal(intrRes.status, 200);
  const intrData = await intrRes.json();
  assert.ok(intrData.text.length > 5);

  // 10b. Sparse word-timestamp matching maps each crutch without tail clamping
  const sparseStats = detectCrutchesAndTimestamps(
    'Uh hi, actually thank you, matlab team. Bas checking market bands, yaar could we like move?',
    38,
    [],
    [
      { text: 'Uh', start: 0.4, end: 0.8 },
      { text: 'actually', start: 1.5, end: 2.2 },
      { text: 'matlab', start: 7.4, end: 8.1 },
      { text: 'Bas', start: 14.2, end: 14.8 },
      { text: 'yaar', start: 17.5, end: 18.2 },
      { text: 'like', start: 21.3, end: 21.9 },
    ]
  );
  const byWord = Object.fromEntries(sparseStats.events.map((e) => [e.word.toLowerCase(), e.timestampSec]));
  assert.equal(byWord.matlab, 7.4);
  assert.equal(byWord.bas, 14.2);
  assert.equal(byWord.yaar, 17.5);
  assert.equal(byWord.like, 21.3);

  // 10c. Devanagari + code-mix Hinglish crutches from Saaras v4 verbatim mode match with Unicode boundaries
  const hindiStats = detectCrutchesAndTimestamps(
    'अरे यार मतलब बेसिकली माय बैक एंड ए पी आई कट लेटेंसी तो एक्चुअली टीम खुश थी',
    12,
    [],
    [
      { text: 'अरे', start: 0.01, end: 0.31 },
      { text: 'यार', start: 0.31, end: 0.78 },
      { text: 'मतलब', start: 0.81, end: 1.35 },
      { text: 'बेसिकली', start: 1.37, end: 2.04 },
    ]
  );
  const devanagariWords = hindiStats.events.map((e) => e.word);
  assert.ok(devanagariWords.includes('यार'));
  assert.ok(devanagariWords.includes('मतलब'));
  assert.ok(devanagariWords.includes('बेसिकली'));
  assert.ok(devanagariWords.includes('एक्चुअली'));

  // 11. Mayura / Sarvam Translate endpoint (zero-key fallback + mocked mayura:v1 + sarvam-translate:v1 routing)
  const zeroKeyTransRes = await fetch(`${baseUrl}/api/sarvam/translate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text: 'Thank you for extending the offer. I am targeting 24 LPA base.',
      anchorBeats: ['Lead: Target 24 LPA base', 'Proof: Cut latency 38%', 'Impact: Ready this week'],
      targetLanguageCode: 'hi-IN',
      mode: 'modern-colloquial',
    }),
  });
  assert.equal(zeroKeyTransRes.status, 200);
  const zeroKeyTrans = await zeroKeyTransRes.json();
  assert.equal(zeroKeyTrans.ok, true);
  assert.equal(zeroKeyTrans.fallbackUsed, true);
  assert.equal(zeroKeyTrans.translatedBeats.length, 3);

  const mayuraCalls = [];
  const mockMayura = await translateTextSarvam({
    apiKey: 'mock_key',
    text: 'Thank you for extending the offer.',
    anchorBeats: ['Target 24 LPA base'],
    sourceLanguageCode: 'auto',
    targetLanguageCode: 'ta-IN',
    mode: 'modern-colloquial',
    outputScript: 'roman',
    clientOverride: {
      text: {
        translate: async (req) => {
          mayuraCalls.push(req);
          if (req.output_script === 'roman') {
            return { translated_text: 'Salukai mikka nandri.', source_language_code: 'en-IN', request_id: 'tr_1' };
          }
          return { translated_text: 'சலுகைக்கு நன்றி.', source_language_code: 'en-IN', request_id: 'tr_2' };
        },
      },
    },
  });
  assert.equal(mockMayura.model, 'mayura:v1');
  assert.equal(mockMayura.translatedText, 'Salukai mikka nandri.');
  assert.equal(mockMayura.nativeText, 'சலுகைக்கு நன்றி.');
  assert.equal(mockMayura.recommendedSpeaker, 'gokul_ta_narration');
  assert.ok(mayuraCalls.some((c) => c.output_script === 'roman'));

  const mockSarvamTranslate = await translateTextSarvam({
    apiKey: 'mock_key',
    text: 'Hello team, ready to ship today.',
    targetLanguageCode: 'as-IN',
    clientOverride: {
      text: {
        translate: async (req) => {
          assert.equal(req.model, 'sarvam-translate:v1');
          assert.equal(req.source_language_code, 'en-IN');
          return { translated_text: 'নমস্কাৰ দল', request_id: 'tr_as_1' };
        },
      },
    },
  });
  assert.equal(mockSarvamTranslate.model, 'sarvam-translate:v1');

  // 12. Sarvam Dictate + Token Factory endpoints & mocked SDK adapters
  const zeroDictateRes = await fetch(`${baseUrl}/api/sarvam/dictate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fallbackText: 'Uh hi thank you for the offer. Based on backend latency work, targeting 24 LPA.',
      languageCode: 'en-IN',
    }),
  });
  assert.equal(zeroDictateRes.status, 200);
  const zeroDictate = await zeroDictateRes.json();
  assert.equal(zeroDictate.ok, true);
  assert.equal(zeroDictate.fallbackUsed, true);
  assert.ok(zeroDictate.notesText.includes('- '));

  const mockDictate = await dictateCleanNotesSarvam({
    apiKey: 'mock_key',
    wavBuffer: loudWav,
    languageCode: 'codemix',
    keyterms: ['PostgreSQL', 'LPA'],
    clientOverride: {
      dictate: {
        transcribe: async (req) => {
          assert.equal(req.language_code, 'hi-IN');
          assert.equal(req.mode, 'codemix');
          return { model: 'dictate-v1-2026-11-11', text: '- Targeting 24 LPA base.', transcript: 'Targeting 24 LPA base.' };
        },
      },
    },
  });
  assert.equal(mockDictate.fallbackUsed, false);
  assert.equal(mockDictate.model, 'dictate-v1-2026-11-11');
  assert.ok(mockDictate.notesText.includes('24 LPA'));

  const zeroOpinionRes = await fetch(`${baseUrl}/api/sarvam/second-opinion`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'gemma4',
      prompt: 'Anchor your compensation cleanly',
      category: 'Salary & Rate Negotiation',
      cleanedTranscript: 'I am targeting 24 LPA base based on payments scale.',
    }),
  });
  assert.equal(zeroOpinionRes.status, 200);
  const zeroOpinion = await zeroOpinionRes.json();
  assert.equal(zeroOpinion.fallbackUsed, true);
  assert.ok(zeroOpinion.openerRewrite.length > 5);

  const mockTokenFactory = await critiqueWithTokenFactorySarvam({
    apiKey: 'mock_key',
    model: 'qwen38-27b',
    prompt: 'Anchor compensation cleanly',
    category: 'Salary & Rate Negotiation',
    cleanedTranscript: 'Targeting 24 LPA base because I cut p95 latency 38 percent.',
    clientOverride: {
      chat: {
        completionsV2: async (req) => {
          assert.equal(req.model, 'qwen38-27b');
          assert.equal(req.reasoning_effort, 'none');
          return {
            id: 'tf_1',
            model: 'qwen38-27b',
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    strength: 'Cites concrete 38% latency reduction.',
                    weakness: 'Open directly with 24 LPA before context.',
                    openerRewrite: 'I am targeting 24 LPA base backed by cutting checkout latency 38%.',
                  }),
                },
              },
            ],
          };
        },
      },
    },
  });
  assert.equal(mockTokenFactory.fallbackUsed, false);
  assert.equal(mockTokenFactory.model, 'qwen38-27b');
  assert.ok(mockTokenFactory.strength.includes('38%'));

  // 13. PDF Keyterms Hit Tracker unit validation + OG metadata HTML check
  const cov = evaluateKeytermCoverage(
    ['Node.js', 'Redis', 'AudioWorklet', 'Node.js'],
    'I built the service with Node js and PostgreSQL.',
    'Built with Node.js and AudioWorklet capture.'
  );
  assert.equal(cov.total, 3);
  assert.equal(cov.hitCount, 2);
  assert.ok(cov.hitTerms.includes('Node.js') && cov.hitTerms.includes('AudioWorklet'));
  assert.deepEqual(cov.missedTerms, ['Redis']);
  const indexHtml = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(indexHtml.includes('og:image:width') && indexHtml.includes('twitter:image:alt'));
  assert.ok(indexHtml.includes('https://fluencymirrorsarvam.onrender.com/assets/share.jpg'));
  assert.ok(indexHtml.includes('property="og:url" content="https://fluencymirrorsarvam.onrender.com/"'));
  const privacyRes = await fetch(`${baseUrl}/privacy`);
  assert.equal(privacyRes.status, 200);
  const privacyHtml = await privacyRes.text();
  assert.ok(
    privacyHtml.includes('Privacy Policy · Fluency Mirror') ||
      privacyHtml.includes('Run "npm run build"'),
    'expected /privacy route to serve route metadata or API build notice'
  );

  // 14. Pronunciation Dictionary zero-key route + live mock sync + dict_id pass-through
  const zeroDictRes = await fetch(`${baseUrl}/api/sarvam/pronunciation-dict`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      entries: { Sarvam: 'Sahr-vuhm', Saaras: 'Sah-rus' },
      languageCode: 'en-IN',
    }),
  });
  assert.equal(zeroDictRes.status, 200);
  const zeroDict = await zeroDictRes.json();
  assert.equal(zeroDict.fallbackUsed, true);
  assert.equal(zeroDict.dictionaryId, 'local_dict_preview');
  assert.equal(zeroDict.count, 2);

  const mockDict = await createPronunciationDictSarvam({
    apiKey: 'mock_key',
    entries: { Keka: 'Kay-kuh', LPA: 'L P A' },
    languageCode: 'en-IN',
    fetchOverride: async (_url, opts) => {
      assert.equal(opts.headers['api-subscription-key'], 'mock_key');
      return {
        ok: true,
        json: async () => ({ dictionary_id: 'p_1234abcd' }),
      };
    },
  });
  assert.equal(mockDict.fallbackUsed, false);
  assert.equal(mockDict.dictionaryId, 'p_1234abcd');

  const ttsWithDict = await synthesizeSpeechSarvam({
    apiKey: 'mock_key',
    text: 'Test Keka pronunciation.',
    languageCode: 'en-IN',
    model: 'bulbul:v4-flash',
    speaker: 'simran_en_customer',
    dictId: 'p_1234abcd',
    clientOverride: {
      textToSpeech: {
        convert: async (req) => {
          assert.equal(req.dict_id, 'p_1234abcd');
          return { audios: [loudWav.toString('base64')] };
        },
      },
    },
  });
  assert.ok(ttsWithDict.audioBase64.length > 50);

  // 15. Multi-Turn Live Voice Agent Sparring (zero-key HTTP rounds 0..3 + live mocked SDK + streaming STT)
  const agentStartRes = await fetch(`${baseUrl}/api/sarvam/voice-agent/turn`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action: 'start',
      turnIndex: 0,
      scenario: {
        title: 'Salary & Rate Negotiation',
        category: 'Salary & Rate Negotiation',
        prompt: 'Explain why you deserve 24 LPA base instead of 20 LPA.',
      },
      languageCode: 'en-IN',
    }),
  });
  assert.equal(agentStartRes.status, 200);
  const agentStart = await agentStartRes.json();
  assert.equal(agentStart.turnIndex, 0);
  assert.equal(agentStart.shouldEnd, false);
  assert.ok(agentStart.agentPersona.includes('Compensation'));
  assert.ok(agentStart.agentReply.length > 15);

  const convHistory = [{ role: 'agent', text: agentStart.agentReply }];
  for (let round = 1; round <= 3; round += 1) {
    const turnRes = await fetch(`${baseUrl}/api/sarvam/voice-agent/turn`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'turn',
        turnIndex: round,
        maxTurns: 3,
        sampleTurnIdx: round - 1,
        history: convHistory,
        scenario: {
          title: 'Salary & Rate Negotiation',
          category: 'Salary & Rate Negotiation',
          prompt: 'Explain why you deserve 24 LPA base instead of 20 LPA.',
        },
        languageCode: 'en-IN',
      }),
    });
    assert.equal(turnRes.status, 200);
    const turnData = await turnRes.json();
    assert.equal(turnData.turnIndex, round);
    assert.ok(turnData.userTranscript.length > 10);
    assert.ok(turnData.agentReply.length > 10);
    assert.ok(turnData.turnScore >= 30 && turnData.turnScore <= 100);
    if (round < 3) {
      assert.equal(turnData.shouldEnd, false);
      assert.equal(turnData.verdict, null);
    } else {
      assert.equal(turnData.shouldEnd, true);
      assert.ok(turnData.verdict && turnData.verdict.overallScore >= 30);
      assert.ok(turnData.verdict.prism && typeof turnData.verdict.prism.clarityScore === 'number');
    }
    convHistory.push({ role: 'user', text: turnData.userTranscript });
    convHistory.push({ role: 'agent', text: turnData.agentReply });
  }

  let agentSdkSawHistory = false;
  const mockLiveTurn = await runVoiceAgentTurn({
    apiKey: 'mock_key',
    action: 'turn',
    turnIndex: 3,
    maxTurns: 3,
    audioBase64: loudWav.toString('base64'),
    durationSec: 10,
    languageCode: 'en-IN',
    keyterms: ['Redis', '24 LPA'],
    speaker: 'simran_en_customer',
    ttsModel: 'bulbul:v4-flash',
    dictId: 'p_1234abcd',
    history: [
      { role: 'agent', text: 'Why 24 LPA base?' },
      { role: 'user', text: 'Cut p99 Redis latency 40%.' },
      { role: 'agent', text: 'What tradeoff did you take?' },
    ],
    scenario: {
      title: 'Salary & Rate Negotiation',
      category: 'Salary & Rate Negotiation',
      prompt: 'Justify 24 LPA base.',
    },
    clientOverride: {
      speechToText: {
        transcribe: async (req) => ({
          transcript: 'Tradeoff was extra Redis memory for 24 LPA target.',
          words: [{ text: 'Redis', start: 1.1, end: 1.5 }],
        }),
      },
      chat: {
        completions: async (req) => {
          assert.equal(req.model, 'sarvam-105b-conversations');
          assert.ok(req.messages.length >= 4);
          agentSdkSawHistory = true;
          return {
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    agentReply: 'Clear tradeoff backed by Redis numbers. Negotiation round complete.',
                    coachingTip: 'Crisp closing framing.',
                    turnScore: 89,
                    directnessScore: 4.8,
                    shouldEnd: true,
                    verdict: {
                      overallScore: 88,
                      pressureHandling: 'Composure maintained across 3 counterpart turns',
                      strongestPoint: 'Redis latency & memory tradeoff',
                      nextDrillFocus: 'Keep leading with outcome metrics',
                    },
                  }),
                },
              },
            ],
          };
        },
      },
      decisions: {
        create: async () => ({
          answers: {
            directness: { score: 3.7, confidence: 0.9 },
            structure: { score: 3.6, confidence: 0.88 },
            filler_control: { score: 3.9, confidence: 0.92 },
            pressure_recovery: { noul: 0.9 },
          },
          request_id: 'prism_agent_1',
        }),
      },
      textToSpeech: {
        convert: async (req) => {
          assert.equal(req.dict_id, 'p_1234abcd');
          return { audios: [loudWav.toString('base64')] };
        },
      },
    },
  });
  assert.equal(agentSdkSawHistory, true);
  assert.equal(mockLiveTurn.shouldEnd, true);
  assert.equal(mockLiveTurn.sttModel, 'saaras:v4');
  assert.equal(mockLiveTurn.verdict.overallScore, 88);
  assert.ok(mockLiveTurn.verdict.prism.clarityScore >= 80);
  assert.ok(mockLiveTurn.verdict.prism.directness.score >= 4);
  assert.ok(mockLiveTurn.verdict.prism.structure.score >= 4);

  let streamConnected = false;
  const mockStreamStt = await transcribeSpeechStreamingSarvam({
    apiKey: 'mock_key',
    wavBuffer: loudWav,
    languageCode: 'codemix',
    keyterms: ['Sarvam', 'Redis'],
    clientOverride: {
      speechToTextStreaming: {
        connect: async (args) => {
          assert.equal(args.model, 'saaras:v4');
          assert.ok(args.keyterms.includes('Sarvam'));
          streamConnected = true;
          const handlers = {};
          return {
            on: (ev, cb) => {
              handlers[ev] = cb;
            },
            waitForOpen: async () => {},
            transcribe: () => {},
            flush: () => {
              handlers.message?.({
                type: 'data',
                transcript: 'Sarvam Voice Agent streaming test ok',
                words: [{ text: 'Sarvam', start: 0.2, end: 0.6 }],
              });
            },
            close: () => {},
          };
        },
      },
    },
  });
  assert.equal(streamConnected, true);
  assert.equal(mockStreamStt.fallback, false);
  assert.equal(mockStreamStt.model, 'saaras:v4-streaming');
  assert.ok(mockStreamStt.transcript.includes('Sarvam Voice Agent'));

  // 16. SSRF guard blocks loopback, IPv4-mapped IPv6, and private 302 redirect hops
  await assert.rejects(
    () => fetchJobPostingFromUrl('http://127.0.0.1:3000/secret'),
    /not allowed/i
  );
  await assert.rejects(
    () => fetchJobPostingFromUrl('http://[::ffff:127.0.0.1]/secret'),
    /not allowed/i
  );
  await assert.rejects(
    () =>
      fetchJobPostingFromUrl('https://93.184.216.34/job', async () => ({
        status: 302,
        headers: new Headers({ location: 'http://169.254.169.254/latest/meta-data' }),
        text: async () => '',
      })),
    /not allowed/i
  );

  // 17. Bilingual Voice Agent speaker resolution + localized prompts (zero-key Hindi & mocked Tamil)
  assert.equal(
    resolveVoiceAgentSpeaker('ta-IN', 'simran_en_customer', 'Campus Placement'),
    'gokul_ta_narration'
  );
  assert.equal(
    resolveVoiceAgentSpeaker('codemix', 'simran_en_customer', 'Multilingual / Code-Mixed Confidence'),
    'ishita_enhi_customer_expressive'
  );
  assert.equal(
    resolveVoiceAgentSpeaker('en-IN', 'dev_en_conversational', 'Campus Placement'),
    'dev_en_conversational'
  );

  const hiZeroKeyStart = await runVoiceAgentTurn({
    apiKey: '',
    action: 'start',
    languageCode: 'hi-IN',
    speaker: 'simran_en_customer',
    scenario: {
      title: 'Hindi Negotiation',
      category: 'Salary & Rate Negotiation',
      prompt: 'Negotiate 24 LPA base.',
    },
  });
  assert.equal(hiZeroKeyStart.ok, true);
  assert.equal(hiZeroKeyStart.resolvedSpeaker, 'shubh_enhi_companion');
  assert.match(hiZeroKeyStart.agentReply, /[\u0900-\u097F]/);

  let tamilPromptSeen = false;
  let tamilSpeakerUsed = '';
  const taMockTurn = await runVoiceAgentTurn({
    apiKey: 'mock_key',
    action: 'turn',
    turnIndex: 1,
    maxTurns: 3,
    languageCode: 'ta-IN',
    speaker: 'simran_en_customer',
    ttsModel: 'bulbul:v4-flash',
    userText: 'Latency dropped from 320ms to 75ms in production.',
    scenario: {
      title: 'Tamil Standup Update',
      category: 'US Client Standup',
      prompt: 'Summarize weekly latency win.',
    },
    clientOverride: {
      chat: {
        completions: async (req) => {
          const sys = req.messages?.[0]?.content || '';
          tamilPromptSeen = /spoken Tamil/i.test(sys);
          return {
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    agentReply: '75ms latency nallathu, aana peak load risk enna?',
                    coachingTip: 'Peak load mitigation details add pannunga.',
                    turnScore: 84,
                    directnessScore: 4.5,
                    shouldEnd: false,
                    verdict: null,
                  }),
                },
              },
            ],
          };
        },
      },
      textToSpeech: {
        convert: async (req) => {
          tamilSpeakerUsed = req.speaker;
          assert.equal(req.target_language_code, 'ta-IN');
          return { audios: [loudWav.toString('base64')] };
        },
      },
    },
  });
  assert.equal(tamilPromptSeen, true);
  assert.equal(tamilSpeakerUsed, 'gokul_ta_narration');
  assert.equal(taMockTurn.resolvedSpeaker, 'gokul_ta_narration');

  console.log('ALL FLUENCY MIRROR V2 BACKEND SMOKE TESTS PASSED', {
    productsCount: health.products.length,
    prismScore: analysis.prism.clarityScore,
    eventsDetected: analysis.events.length,
    dictionaryCount: pdfData.dictionaryContext.length,
  });
} finally {
  if (savedSarvamKey !== undefined) {
    process.env.SARVAM_API_KEY = savedSarvamKey;
  }
  server.close();
}
