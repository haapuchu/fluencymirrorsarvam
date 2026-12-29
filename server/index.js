import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import {
  analyzeFluency,
  extractResumeContext,
  generateLiveInterruption,
} from './lib/llm.js';
import { runVoiceAgentTurn } from './lib/voiceAgent.js';
import { fetchJobPostingFromUrl } from './lib/jobFetcher.js';
import { extractFallbackPdfText } from './lib/pdfFallback.js';
import {
  V4_SPEAKERS,
  cloneAndSpeakSarvam,
  createPronunciationDictSarvam,
  critiqueWithTokenFactorySarvam,
  dictateCleanNotesSarvam,
  parseDocumentSarvam,
  resolveSarvamKey,
  streamSpeechSarvam,
  synthesizeSpeechSarvam,
  transcribeSpeechSarvam,
  translateTextSarvam,
} from './lib/sarvam.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    next();
  });
  app.use(express.json({ limit: '25mb' }));

  // Lightweight sliding-window guard when anonymous visitors hit shared Render SARVAM_API_KEY
  const rateBuckets = new Map();
  const RATE_WINDOW_MS = 15 * 60 * 1000;
  const RATE_MAX_SHARED = 45;
  const sharedKeyRateGuard = (req, res, next) => {
    if (process.env.NODE_ENV === 'test') return next();
    const hasByok = Boolean(
      req?.headers?.['x-sarvam-key']?.toString().trim() || req?.body?.sarvamApiKey?.trim()
    );
    const hasSharedKey = Boolean(process.env.SARVAM_API_KEY?.trim());
    if (hasByok || !hasSharedKey) return next();

    const ip = req.ip || 'unknown';
    const now = Date.now();
    if (rateBuckets.size > 2000) rateBuckets.clear();
    const bucket = rateBuckets.get(ip);
    if (!bucket || now - bucket.windowStart > RATE_WINDOW_MS) {
      rateBuckets.set(ip, { windowStart: now, count: 1 });
      return next();
    }
    if (bucket.count >= RATE_MAX_SHARED) {
      return res.status(429).json({
        error: 'RATE_LIMITED',
        message: 'Shared demo quota reached temporarily. Add your own SARVAM_API_KEY in Settings or wait a few minutes.',
      });
    }
    bucket.count += 1;
    return next();
  };
  app.use(['/api/sarvam', '/api/analyze', '/api/resume-context'], sharedKeyRateGuard);

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      engine: 'sarvam-ai',
      envKeys: {
        sarvam: Boolean(process.env.SARVAM_API_KEY?.trim()),
      },
      products: [
        'saaras:v4',
        'bulbul:v4-pro',
        'bulbul:v4-flash',
        'sarvam-105b',
        'sarvam-105b-conversations',
        'sarvam-prism',
        'sarvam-voice-cloning',
        'sarvam-doc-ai',
        'mayura:v1',
        'sarvam-translate:v1',
        'dictate-v1',
        'token-factory:gemma4',
        'pronunciation-dictionary',
        'voice-agents',
      ],
      speakers: V4_SPEAKERS,
    });
  });

  app.post('/api/sarvam/stt', async (req, res) => {
    try {
      const apiKey = resolveSarvamKey(req);
      const { audioBase64 = '', languageCode = 'codemix', keyterms = [] } = req.body || {};
      if (!audioBase64) {
        return res.status(400).json({ error: 'AUDIO_REQUIRED', message: 'Base64 WAV audio is required.' });
      }
      const wavBuffer = Buffer.from(audioBase64, 'base64');
      const result = await transcribeSpeechSarvam({
        apiKey,
        wavBuffer,
        languageCode,
        keyterms,
      });
      return res.json(result);
    } catch (err) {
      return res.status(500).json({
        error: 'STT_ERROR',
        message: err?.message || 'Speech-to-text processing failed.',
      });
    }
  });

  app.post('/api/sarvam/voice-clone', async (req, res) => {
    try {
      const apiKey = resolveSarvamKey(req);
      const {
        audioBase64 = '',
        text = '',
        languageCode = 'en-IN',
        speaker = 'simran_en_customer',
      } = req.body || {};

      if (!String(text || '').trim()) {
        return res.status(400).json({ error: 'TEXT_REQUIRED', message: 'Script text is required for synthesis.' });
      }

      const wavBuffer = audioBase64 ? Buffer.from(audioBase64, 'base64') : null;
      const result = await cloneAndSpeakSarvam({
        apiKey,
        wavBuffer,
        text,
        languageCode,
        fallbackSpeaker: speaker,
      });
      return res.json(result);
    } catch (err) {
      return res.status(500).json({
        error: 'VOICE_CLONE_ERROR',
        message: err?.message || 'Voice cloning failed cleanly.',
      });
    }
  });

  app.post('/api/sarvam/tts', async (req, res) => {
    try {
      const apiKey = resolveSarvamKey(req);
      const {
        text = '',
        languageCode = 'en-IN',
        model = 'bulbul:v4-pro',
        speaker = 'simran_en_customer',
        pace = 1.0,
        pitch = 0.0,
        loudness = 1.0,
        dictId = '',
      } = req.body || {};

      if (!String(text || '').trim()) {
        return res.status(400).json({ error: 'TEXT_REQUIRED', message: 'Provide text to convert to speech.' });
      }

      const result = await synthesizeSpeechSarvam({
        apiKey,
        text,
        languageCode,
        model,
        speaker,
        pace,
        pitch,
        loudness,
        dictId,
      });
      return res.json(result);
    } catch (err) {
      return res.status(500).json({
        error: 'TTS_ERROR',
        message: err?.message || 'Text-to-speech failed.',
      });
    }
  });

  app.post('/api/sarvam/tts-stream', async (req, res) => {
    try {
      const apiKey = resolveSarvamKey(req);
      if (!apiKey) {
        return res.status(400).json({ error: 'KEY_NOT_SET', message: 'Sarvam API key required for binary TTS streaming.' });
      }
      const {
        text = '',
        languageCode = 'en-IN',
        model = 'bulbul:v4-pro',
        speaker = 'simran_en_customer',
        pace = 1.05,
        pitch = 0.0,
        loudness = 1.05,
        dictId = '',
      } = req.body || {};

      const { response } = await streamSpeechSarvam({
        apiKey,
        text,
        languageCode,
        model,
        speaker,
        pace,
        pitch,
        loudness,
        dictId,
      });
      res.setHeader('Content-Type', 'audio/mpeg');
      const nodeStream = Readable.fromWeb(response.stream());
      nodeStream.on('error', () => {
        if (!res.headersSent) {
          res.status(502).json({ error: 'TTS_STREAM_ERROR', message: 'Audio stream aborted.' });
        } else {
          res.destroy();
        }
      });
      nodeStream.pipe(res);
    } catch (err) {
      return res.status(502).json({
        error: 'TTS_STREAM_ERROR',
        message: err?.message || 'Unable to stream audio from Bulbul v4.',
      });
    }
  });

  app.post('/api/sarvam/interrupt', async (req, res) => {
    try {
      const apiKey = resolveSarvamKey(req);
      const {
        prompt = '',
        category = 'Campus Placement',
        partialTranscript = '',
        reason = 'long_preamble',
        speaker = 'simran_en_customer',
        model = 'bulbul:v4-pro',
        languageCode = 'en-IN',
        dictId = '',
      } = req.body || {};

      const result = await generateLiveInterruption({
        apiKey,
        prompt,
        category,
        partialTranscript,
        reason,
        speaker,
        model,
        languageCode,
        dictId,
      });
      return res.json(result);
    } catch (err) {
      return res.status(500).json({
        error: 'INTERRUPT_ERROR',
        message: err?.message || 'Live interruption failed.',
      });
    }
  });

  app.post('/api/sarvam/pronunciation-dict', async (req, res) => {
    try {
      const apiKey = resolveSarvamKey(req);
      const entries = req.body?.entries || {};
      const languageCode = req.body?.languageCode || 'en-IN';
      const result = await createPronunciationDictSarvam({ apiKey, entries, languageCode });
      return res.json(result);
    } catch (err) {
      return res.status(400).json({
        error: 'PRONUNCIATION_DICT_ERROR',
        message: err?.message || 'Failed to create pronunciation dictionary.',
      });
    }
  });

  app.post('/api/sarvam/translate', async (req, res) => {
    try {
      const apiKey = resolveSarvamKey(req);
      const {
        text = '',
        anchorBeats = [],
        sourceLanguageCode = 'auto',
        targetLanguageCode = 'hi-IN',
        mode = 'modern-colloquial',
        outputScript = null,
        model = 'mayura:v1',
      } = req.body || {};

      if (!String(text || '').trim() && (!Array.isArray(anchorBeats) || anchorBeats.length === 0)) {
        return res.status(400).json({ error: 'TEXT_REQUIRED', message: 'Provide text or anchor beats to translate.' });
      }

      const result = await translateTextSarvam({
        apiKey,
        text,
        anchorBeats,
        sourceLanguageCode,
        targetLanguageCode,
        mode,
        outputScript,
        model,
      });
      return res.json(result);
    } catch (err) {
      return res.status(500).json({
        error: 'TRANSLATE_ERROR',
        message: err?.message || 'Mayura translation failed.',
      });
    }
  });

  app.post('/api/sarvam/dictate', async (req, res) => {
    try {
      const apiKey = resolveSarvamKey(req);
      const {
        audioBase64 = '',
        fallbackText = '',
        languageCode = 'codemix',
        keyterms = [],
      } = req.body || {};

      if (!audioBase64 && !fallbackText) {
        return res.status(400).json({ error: 'AUDIO_OR_TEXT_REQUIRED', message: 'Audio or transcript required for Dictate cleanup.' });
      }
      const wavBuffer = audioBase64 ? Buffer.from(audioBase64, 'base64') : null;
      const result = await dictateCleanNotesSarvam({
        apiKey,
        wavBuffer,
        fallbackText,
        languageCode,
        keyterms,
      });
      return res.json(result);
    } catch (err) {
      return res.status(500).json({
        error: 'DICTATE_ERROR',
        message: err?.message || 'Sarvam Dictate processing failed.',
      });
    }
  });

  app.post('/api/sarvam/second-opinion', async (req, res) => {
    try {
      const apiKey = resolveSarvamKey(req);
      const {
        model = 'gemma4',
        prompt = '',
        category = '',
        rawTranscript = '',
        cleanedTranscript = '',
      } = req.body || {};

      if (!String(cleanedTranscript || rawTranscript || '').trim()) {
        return res.status(400).json({ error: 'TRANSCRIPT_REQUIRED', message: 'Spoken transcript required for second opinion.' });
      }

      const result = await critiqueWithTokenFactorySarvam({
        apiKey,
        model,
        prompt,
        category,
        rawTranscript,
        cleanedTranscript,
      });
      return res.json(result);
    } catch (err) {
      return res.status(500).json({
        error: 'TOKEN_FACTORY_ERROR',
        message: err?.message || 'Token Factory critique failed.',
      });
    }
  });

  app.post('/api/job-context', async (req, res) => {
    try {
      const jobUrl = req.body?.jobUrl?.trim() || '';
      if (!jobUrl) {
        return res.status(400).json({ error: 'EMPTY_URL', message: 'Provide a job posting or target URL.' });
      }
      const result = await fetchJobPostingFromUrl(jobUrl);
      return res.json(result);
    } catch (err) {
      return res.status(400).json({
        error: 'JOB_FETCH_ERROR',
        message: err.message || 'Unable to parse target URL.',
      });
    }
  });

  app.post('/api/resume-context', async (req, res) => {
    try {
      const apiKey = resolveSarvamKey(req);
      let resumeText = req.body?.resumeText?.trim() || '';
      const jobText = req.body?.jobText?.trim() || '';
      const jobUrl = req.body?.jobUrl?.trim() || '';
      const fileBase64 = req.body?.fileBase64 || req.body?.pdfBase64 || '';
      const filename = req.body?.filename || 'uploaded_document.pdf';
      const contentType = req.body?.contentType || 'application/pdf';
      const docLang = req.body?.languageCode || 'en-IN';
      let extractionSource = 'text';
      let pagesProcessed = null;

      if (fileBase64) {
        const buffer = Buffer.from(fileBase64, 'base64');
        const isImage = /^image\//i.test(contentType) || /\.(png|jpe?g|webp)$/i.test(filename);
        const isPdf = /pdf/i.test(contentType) || /\.pdf$/i.test(filename);

        if (!isImage && isPdf && !buffer.subarray(0, 1024).toString('latin1').includes('%PDF-')) {
          return res.status(400).json({
            error: 'INVALID_PDF',
            message: 'Unable to read this PDF file. Please verify it is a valid PDF or paste text below.',
          });
        }

        let docRes = null;
        if (apiKey) {
          docRes = await parseDocumentSarvam({
            apiKey,
            fileBuffer: buffer,
            filename,
            contentType,
            language: docLang === 'codemix' || docLang === 'auto' ? 'en-IN' : docLang,
          });
          if (docRes.ok && docRes.text) {
            resumeText = docRes.text;
            extractionSource = docRes.source;
            pagesProcessed = docRes.pagesProcessed ?? 1;
          }
        }

        if (extractionSource === 'text') {
          if (isImage) {
            if (!apiKey) {
              return res.status(400).json({
                error: 'IMAGE_REQUIRES_SARVAM_KEY',
                message:
                  'Reading photos or scanned images requires a configured SARVAM_API_KEY (Sarvam Document AI). Upload a digital PDF or paste text below.',
              });
            }
            if (docRes?.source === 'sarvam-vision-empty') {
              return res.status(400).json({
                error: 'EMPTY_IMAGE_TEXT',
                message:
                  'Sarvam Document AI did not detect readable text in this image. Try a sharper, well-lit photo with clear text or paste your notes below.',
              });
            }
            return res.status(502).json({
              error: 'DOC_AI_IMAGE_FAILED',
              message: `Sarvam Document AI could not process this image (${docRes?.error || 'no text returned'}). Please try again or paste your notes below.`,
            });
          }
          try {
            const pdfText = extractFallbackPdfText(buffer);
            if (!pdfText) {
              return res.status(400).json({
                error: 'EMPTY_PDF_TEXT',
                message: apiKey
                  ? 'Could not extract readable text from this PDF. Try a sharper scan or paste your notes below.'
                  : 'Could not extract selectable text from this PDF. Configure SARVAM_API_KEY for OCR or paste your notes below.',
              });
            }
            resumeText = pdfText;
            extractionSource = 'local-pdf-fallback';
          } catch {
            return res.status(400).json({
              error: 'INVALID_PDF',
              message: 'Unable to read this PDF file. Please verify it is a valid PDF or paste text below.',
            });
          }
        }
      }

      if (!resumeText && !jobText) {
        return res.status(400).json({
          error: 'EMPTY_CONTEXT',
          message: 'Provide resume/note text, upload a PDF or image, or paste target context.',
        });
      }

      const result = await extractResumeContext({
        apiKey,
        resumeText,
        jobText,
        jobUrl,
      });

      return res.json({
        ...result,
        extractionSource,
        pagesProcessed,
        extractedResumeText: resumeText ? resumeText.slice(0, 6000) : '',
      });
    } catch (err) {
      return res.status(500).json({
        error: 'RESUME_CONTEXT_ERROR',
        message: err.message || 'Failed to extract document context.',
      });
    }
  });

  app.post('/api/analyze', async (req, res) => {
    try {
      const apiKey = resolveSarvamKey(req);
      const {
        prompt,
        category = 'Campus Placement',
        roleFocus = '',
        rawTranscript = '',
        cleanedTranscript = '',
        durationSec = 30,
        silenceFreezes = [],
        wordTimestamps = [],
        dictionaryContext = [],
        resumeContextText = '',
        jobContextText = '',
        jobUrl = '',
      } = req.body || {};

      if (!rawTranscript.trim() && !cleanedTranscript.trim()) {
        return res.status(400).json({
          error: 'NO_TRANSCRIPT',
          message: 'No speech transcript was captured. Please re-record or run 1-Click Sample Diagnostics.',
        });
      }

      const analysis = await analyzeFluency({
        apiKey,
        prompt: prompt || 'Explain your work clearly',
        category,
        roleFocus,
        rawTranscript,
        cleanedTranscript,
        durationSec,
        silenceFreezes,
        wordTimestamps,
        dictionaryContext,
        resumeContextText,
        jobContextText,
        jobUrl,
      });

      return res.json(analysis);
    } catch (err) {
      return res.status(500).json({
        error: 'ANALYZE_ERROR',
        message: err.message || 'Failed to analyze fluency session.',
      });
    }
  });

  app.post('/api/sarvam/voice-agent/turn', async (req, res) => {
    try {
      const apiKey = resolveSarvamKey(req);
      const result = await runVoiceAgentTurn({
        apiKey,
        ...(req.body || {}),
      });
      return res.json(result);
    } catch (err) {
      if (err?.code === 'EMPTY_TURN_SPEECH') {
        return res.status(400).json({
          error: 'EMPTY_TURN_SPEECH',
          message: err.message,
        });
      }
      return res.status(500).json({
        error: 'VOICE_AGENT_ERROR',
        message: err.message || 'Voice Agent turn failed.',
      });
    }
  });

  if (fs.existsSync(distDir)) {
    const PUBLIC_ORIGIN = 'https://fluencymirrorsarvam.onrender.com';
    const indexHtmlPath = path.join(distDir, 'index.html');
    const baseIndexHtml = fs.readFileSync(indexHtmlPath, 'utf8');
    const ROUTE_META = {
      '/app': {
        title: 'Practice Studio · Fluency Mirror',
        desc: 'Run a 90-second Blind Capture drill, hear your own voice cleaned up, and spar live with a Sarvam Voice Agent.',
      },
      '/scenarios': {
        title: 'Drills & Document AI · Fluency Mirror',
        desc: 'Pick everyday or career speaking drills, or upload a resume PDF or photo to seed custom Sarvam keyterms.',
      },
      '/dashboard': {
        title: 'Progress Tracker · Fluency Mirror',
        desc: 'Track your daily speaking streak, recurring filler crutches, Time-to-Point trend, and Sarvam Prism clarity scores.',
      },
      '/share': {
        title: 'Progress Delta Card · Fluency Mirror',
        desc: 'Before-and-after spoken clarity card with acoustic waveform contrast and calibrated Sarvam Prism scores.',
      },
      '/privacy': {
        title: 'Privacy Policy · Fluency Mirror',
        desc: 'Local-first IndexedDB storage, transient Sarvam AI audio and document processing, BYOK key privacy, and instant data deletion.',
      },
    };
    const escAttr = (val) => String(val).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
    const renderRouteHtml = (reqPath) => {
      const normalized = reqPath === '/' ? '/' : reqPath.replace(/\/+$/, '');
      const key = Object.keys(ROUTE_META).find(
        (prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`)
      );
      if (!key) return baseIndexHtml;
      const { title, desc } = ROUTE_META[key];
      const canonical = `${PUBLIC_ORIGIN}${normalized}`;
      return baseIndexHtml
        .replace(/<title>[\s\S]*?<\/title>/, `<title>${escAttr(title)}</title>`)
        .replace(/<meta name="description"\s+content="[^"]*"\s*\/>/, `<meta name="description" content="${escAttr(desc)}" />`)
        .replace(/<link rel="canonical" href="[^"]*"\s*\/>/, `<link rel="canonical" href="${escAttr(canonical)}" />`)
        .replace(/<meta property="og:url" content="[^"]*"\s*\/>/, `<meta property="og:url" content="${escAttr(canonical)}" />`)
        .replace(/<meta property="og:title" content="[^"]*"\s*\/>/, `<meta property="og:title" content="${escAttr(title)}" />`)
        .replace(/<meta property="og:description"\s+content="[^"]*"\s*\/>/, `<meta property="og:description" content="${escAttr(desc)}" />`)
        .replace(/<meta name="twitter:title" content="[^"]*"\s*\/>/, `<meta name="twitter:title" content="${escAttr(title)}" />`)
        .replace(/<meta name="twitter:description"\s+content="[^"]*"\s*\/>/, `<meta name="twitter:description" content="${escAttr(desc)}" />`);
    };

    app.use('/assets', express.static(path.join(distDir, 'assets'), { maxAge: '1d' }));
    app.use(express.static(distDir, { index: false }));
    app.get('*', (req, res) => {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.send(renderRouteHtml(req.path));
    });
  } else {
    app.get('/', (_req, res) => {
      res.send('Fluency Mirror v2 (Sarvam AI) API running. Run "npm run build" to serve the frontend bundle.');
    });
  }

  return app;
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const port = Number(process.env.PORT || 3000);
  const app = createApp();
  app.listen(port, '0.0.0.0', () => {
    console.log(`Fluency Mirror (Sarvam AI) listening on http://localhost:${port}`);
  });
}
