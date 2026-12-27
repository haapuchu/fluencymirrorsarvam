import {
  analyzeTranscriptSubstance,
  buildLocalFluencyAnalysis,
  buildLowSubstanceGuidance,
  detectCrutchesAndTimestamps,
  evaluateKeytermCoverage,
  extractLocalResumeContext,
  getRoleCalibrationFeedback,
} from './localAnalyzer.js';
import {
  chatSarvam,
  isAuthOrQuotaError,
  scoreWithSarvamPrism,
  synthesizeSpeechSarvam,
} from './sarvam.js';

function extractJsonObject(text) {
  if (!text) return null;
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const raw = fenced ? fenced[1] : text;
  const firstBrace = raw.indexOf('{');
  const lastBrace = raw.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1) return null;
  return JSON.parse(raw.slice(firstBrace, lastBrace + 1));
}

export async function analyzeFluency({
  apiKey,
  prompt,
  category,
  roleFocus,
  rawTranscript,
  cleanedTranscript,
  durationSec,
  silenceFreezes,
  wordTimestamps = [],
  dictionaryContext = [],
  resumeContextText = '',
  jobContextText = '',
  jobUrl = '',
}) {
  const sourceRaw = (rawTranscript || cleanedTranscript || '').trim();
  const sourceClean = (cleanedTranscript || rawTranscript || '').trim();
  const stats = detectCrutchesAndTimestamps(sourceRaw, durationSec, silenceFreezes, wordTimestamps);

  if (!apiKey) {
    return buildLocalFluencyAnalysis({
      prompt,
      category,
      rawTranscript: sourceRaw,
      cleanedTranscript: sourceClean,
      durationSec,
      silenceFreezes,
      wordTimestamps,
      dictionaryContext,
      resumeContextText,
      jobContextText,
    });
  }

  const systemPrompt =
    'You are Fluency Mirror, a practical spoken-clarity coach. Always respond with valid JSON and zero markdown fences.';

  const userPrompt = `Analyze this 45-second spoken practice attempt for Indian professionals and everyday communicators. Never critique accent. Focus purely on clarity, Time-to-Point, Hinglish/filler control, and concrete evidence.

STRICT EVIDENCE-GROUNDING RULE:
- NEVER invent technical claims, metrics, numbers, names, or project details that the speaker did NOT say.
- Every anchorBeat and sentence in tightenedScript MUST come strictly from what the speaker actually covered.
- If the transcript is empty, off-topic, or filler-only, explicitly say so and guide them on what to say in sentence 1.

Inputs:
- Scenario Category: "${category}" (${roleFocus || getRoleCalibrationFeedback(category)})
- Prompt: "${prompt}"
- Duration: ${stats.durationSec}s
- Raw Verbatim Transcript (Saaras v4): "${sourceRaw}"
- Cleaned / Code-Mix Transcript: "${sourceClean}"
- Detected Silence Freezes (>1.2s): ${JSON.stringify(silenceFreezes || [])}
- Pre-detected Crutches: ${JSON.stringify(stats.events.slice(0, 20))}
- Keyterms Loaded: ${JSON.stringify(dictionaryContext.slice(0, 30))}
- User Document / Resume Context: ${resumeContextText ? resumeContextText.slice(0, 2800) : 'None'}
- Counterpart / Job Context (${jobUrl || 'local'}): ${jobContextText ? jobContextText.slice(0, 2000) : 'None'}

Return JSON with this exact schema:
{
  "timeToPointSec": number,
  "timeToPointVerdict": "string (max 60 chars)",
  "tightenedScript": "60-80 word crisp 30s version preserving user's natural voice",
  "anchorBeats": ["Lead: ...", "Proof: ...", "Impact: ..."],
  "roleFeedback": "1-2 concise sentences tailored to ${category}",
  "followUpQuestion": "sharp realistic counterpart probe",
  "tailoredQuestions": ["probe 1", "probe 2", "probe 3"]
}`;

  const prismPromise = scoreWithSarvamPrism({
    apiKey,
    prompt,
    category,
    rawTranscript: sourceRaw,
    cleanedTranscript: sourceClean,
    stats,
  });

  const chatPromise = chatSarvam({
    apiKey,
    model: 'sarvam-105b',
    systemPrompt,
    userPrompt,
    temperature: 0.3,
    maxTokens: 2048,
    jsonMode: true,
  });

  try {
    const [prism, rawJsonText] = await Promise.all([prismPromise, chatPromise]);
    const parsed = extractJsonObject(rawJsonText);
    if (!parsed || typeof parsed !== 'object') {
      throw new Error('Malformed JSON returned from sarvam-105b.');
    }

    const { lowSubstance } = analyzeTranscriptSubstance(sourceRaw, sourceClean);
    const lowGuidance = lowSubstance ? buildLowSubstanceGuidance(prompt) : null;

    const timeToPointSec =
      typeof parsed.timeToPointSec === 'number' && parsed.timeToPointSec >= 0.5
        ? Number(Math.min(stats.durationSec, parsed.timeToPointSec).toFixed(1))
        : stats.timeToPointSec;

    const anchorBeats = lowGuidance
      ? lowGuidance.anchorBeats
      : Array.isArray(parsed.anchorBeats) && parsed.anchorBeats.length === 3
        ? parsed.anchorBeats.map((b) => String(b).trim())
        : buildLocalFluencyAnalysis({
            prompt,
            category,
            rawTranscript: sourceRaw,
            cleanedTranscript: sourceClean,
            durationSec,
            silenceFreezes,
            wordTimestamps,
          }).anchorBeats;

    const tightenedScript = lowGuidance
      ? lowGuidance.tightenedScript
      : String(parsed.tightenedScript || sourceClean || sourceRaw).trim();

    const tailoredQuestions =
      Array.isArray(parsed.tailoredQuestions) && parsed.tailoredQuestions.length > 0
        ? parsed.tailoredQuestions.map((q) => String(q).trim()).filter(Boolean).slice(0, 3)
        : [String(parsed.followUpQuestion || 'What exact number or outcome proves that result?')];

    return {
      mode: 'sarvam-105b',
      ...stats,
      timeToPointSec,
      timeToPointVerdict:
        String(parsed.timeToPointVerdict || '').trim() ||
        (timeToPointSec <= 5 ? 'Direct opening (<5s)' : `Preamble delay (${timeToPointSec}s)`),
      anchorBeats,
      tightenedScript,
      roleFeedback: String(parsed.roleFeedback || getRoleCalibrationFeedback(category)).trim(),
      prism,
      keytermCoverage: evaluateKeytermCoverage(dictionaryContext, sourceRaw, sourceClean),
      followUpQuestion: tailoredQuestions[0],
      tailoredQuestions,
    };
  } catch (err) {
    const local = buildLocalFluencyAnalysis({
      prompt,
      category,
      rawTranscript: sourceRaw,
      cleanedTranscript: sourceClean,
      durationSec,
      silenceFreezes,
      wordTimestamps,
      dictionaryContext,
      resumeContextText,
      jobContextText,
    });
    return {
      ...local,
      llmWarning: isAuthOrQuotaError(err)
        ? 'Sarvam API key was invalid or exhausted credits; running zero-key local diagnostics.'
        : `Sarvam 105B unavailable (${String(err?.message || '').slice(0, 120)}); using local deterministic diagnostics.`,
    };
  }
}

export async function extractResumeContext({ apiKey, resumeText = '', jobText = '', jobUrl = '' }) {
  if (!apiKey) {
    return extractLocalResumeContext({ resumeText, jobText, jobUrl });
  }

  try {
    const userPrompt = `Extract up to 50 specific vocabulary keyterms for Saaras v4 STT accuracy, a 1-sentence profile summary, and 3 crisp 45-second speaking drills tailored to this document/notes and target context.

Document / Resume / Notes:
"""
${resumeText.slice(0, 4500)}
"""

Target Role / Context (${jobUrl || 'not provided'}):
"""
${jobText.slice(0, 3000)}
"""

Rules for dictionaryContext:
- Return up to 50 distinct domain terms, acronyms, names, tools, or metrics copied verbatim from the document or role brief (each under 64 characters). Never return placeholder instructions.

Return JSON:
{
  "summary": "1 concise sentence summarizing domain and core strengths",
  "dictionaryContext": [],
  "customQuestions": [
    {
      "id": "tailored-1",
      "category": "Campus Placement | US Client Standup | HR Behavioral | Salary & Rate Negotiation | 60-Second Pitch / Explain Your Idea | Tough Everyday Conversation",
      "title": "short card title",
      "prompt": "direct realistic question tailored to the uploaded document",
      "roleFocus": "1-sentence delivery focus"
    }
  ]
}`;

    const rawText = await chatSarvam({
      apiKey,
      model: 'sarvam-105b',
      systemPrompt: 'You extract vocabulary keyterms and concise practice prompts in strict JSON.',
      userPrompt,
      temperature: 0.2,
      maxTokens: 2048,
      jsonMode: true,
    });

    const parsed = extractJsonObject(rawText);
    if (!parsed || !Array.isArray(parsed.customQuestions)) {
      throw new Error('Invalid JSON from sarvam-105b context extractor');
    }

    const fallback = extractLocalResumeContext({ resumeText, jobText, jobUrl });
    const placeholderTerms = new Set(['up', 'to', '50', 'keyterms', 'under 64 chars each', 'keyterm', 'term']);
    const cleanedDict = Array.isArray(parsed.dictionaryContext)
      ? parsed.dictionaryContext
          .map((s) => String(s).trim().slice(0, 64))
          .filter((s) => s && !placeholderTerms.has(s.toLowerCase()))
          .slice(0, 50)
      : [];
    const dictionaryContext = cleanedDict.length >= 2 ? cleanedDict : fallback.dictionaryContext;

    const customQuestions = parsed.customQuestions.slice(0, 3).map((q, idx) => ({
      id: String(q.id || `tailored-${idx + 1}`),
      category: String(q.category || 'Campus Placement').split('|')[0].trim().slice(0, 42) || 'Campus Placement',
      title: String(q.title || `Tailored Drill ${idx + 1}`),
      prompt: String(q.prompt || fallback.customQuestions[0].prompt),
      roleFocus: String(q.roleFocus || 'Answer directly in sentence one with a concrete fact.'),
      sampleRaw: fallback.customQuestions[idx % fallback.customQuestions.length].sampleRaw,
      sampleClean: fallback.customQuestions[idx % fallback.customQuestions.length].sampleClean,
    }));

    return {
      mode: 'sarvam-105b',
      summary: String(parsed.summary || fallback.summary),
      dictionaryContext,
      customQuestions,
    };
  } catch (err) {
    const fallback = extractLocalResumeContext({ resumeText, jobText, jobUrl });
    return {
      ...fallback,
      llmWarning: isAuthOrQuotaError(err)
        ? 'Sarvam API key rejected or out of credits; extracted context locally.'
        : `Sarvam 105B unavailable (${String(err?.message || '').slice(0, 120)}); extracted context locally.`,
    };
  }
}

export async function generateLiveInterruption({
  apiKey,
  prompt = '',
  category = '',
  partialTranscript = '',
  reason = 'long_preamble',
  speaker = 'simran_en_customer',
  model = 'bulbul:v4-pro',
  languageCode = 'en-IN',
  dictId = '',
}) {
  let nudgeText =
    reason === 'silence_freeze'
      ? 'Take a breath and give me the bottom line in one short sentence.'
      : 'Hold on, give me the main point or exact outcome first.';

  if (apiKey) {
    try {
      const reply = await chatSarvam({
        apiKey,
        model: 'sarvam-105b-conversations',
        systemPrompt:
          'You are a sharp, realistic human counterpart interrupting a speaker in practice mode. Respond with ONLY 1 spoken sentence under 14 words. Zero quotes, zero preamble.',
        userPrompt: `Scenario: ${category}. Prompt: "${prompt}". Trigger reason: ${reason}. What they said so far: "${partialTranscript.slice(-300)}". Speak a natural interruption forcing them straight to the point.`,
        temperature: 0.4,
        maxTokens: 80,
        jsonMode: false,
      });
      const clean = String(reply || '').replace(/^["']|["']$/g, '').trim();
      if (clean.length >= 6 && clean.length <= 140) {
        nudgeText = clean;
      }
    } catch {
      // keep concise deterministic interruption phrase
    }
  }

  const audio = await synthesizeSpeechSarvam({
    apiKey,
    text: nudgeText,
    languageCode,
    model,
    speaker,
    pace: 1.08,
    dictId,
  });

  return {
    text: nudgeText,
    ...audio,
  };
}
