import {
  analyzeTranscriptSubstance,
  buildLocalPrismScores,
  detectCrutchesAndTimestamps,
  evaluateKeytermCoverage,
} from './localAnalyzer.js';
import {
  chatMultiTurnSarvam,
  isAuthOrQuotaError,
  pickRegionalSpeaker,
  scoreWithSarvamPrism,
  synthesizeSpeechSarvam,
  transcribeSpeechSarvam,
  transcribeSpeechStreamingSarvam,
} from './sarvam.js';

const PERSONA_BY_CATEGORY = {
  'Salary & Rate Negotiation': {
    roleTitle: 'Compensation Partner',
    openingQuestion:
      'We already shared our initial band. Why should we move upward right now, and what exact base are you targeting?',
    sampleTurns: [
      'Thank you for extending the offer. Based on cutting our checkout API p99 latency by 40 percent and shipping multi-region failover ahead of schedule, I am targeting 24 LPA base rather than 20 LPA.',
      'Fair pushback. My competing benchmark is 23.5 LPA, and I already own your exact payment queue bottlenecks in production, which saves two quarters of onboarding ramp.',
      'If 24 LPA base is above band today, let us meet at 23 LPA base plus a 1.5 LPA 6-month milestone review, and I can sign by Friday.',
    ],
  },
  '60-Second Pitch / Explain Your Idea': {
    roleTitle: 'Seed IC Investor',
    openingQuestion:
      'Skip the backstory—what painful problem do you solve, who pays for it today, and what metric proves it works?',
    sampleTurns: [
      'We train spoken clarity in 90 seconds a day using Sarvam AI speech diagnostics instead of generic grammar tips, helping job seekers cut preamble latency by 60 percent.',
      'Retention comes from daily 90-second Attempt 1 versus Attempt 2 deltas plus downloadable proof cards rather than one-off mock interviews.',
      'Our wedge is campus placement cohorts and bilingual professionals at 299 INR per month, targeting 5,000 paid learners in Q1.',
    ],
  },
  'Tough Everyday Conversation': {
    roleTitle: 'Firm Counterpart',
    openingQuestion:
      'I hear your concern, but why is this urgent today and what exact timeline or boundary are you asking for?',
    sampleTurns: [
      'I need the plumbing leak fixed by Thursday 6 PM under our lease agreement, or I will deduct the licensed plumber invoice from next month rent with receipts attached.',
      'I checked availability: a certified technician can come tomorrow at 11 AM for 1,800 INR, and I already uploaded the moisture photos in our message thread.',
      'Confirmed—if your crew confirms a slot by 5 PM today, I will keep tomorrow morning open; otherwise I book tomorrow at 11 AM.',
    ],
  },
  'Multilingual / Code-Mixed Confidence': {
    roleTitle: 'Regional Ops Lead',
    openingQuestion:
      'Give me the crisp English status update directly—what changed this week and what blocker needs my decision today?',
    sampleTurns: [
      'Dispatch turnaround dropped from 18 hours to 11 hours across three hubs this week, though the Pune route still needs two backup vans before Friday.',
      'The root cause was manual manifest handoffs at midnight; shifting the sheet cutoff to 9 PM cleared 84 percent of delayed scans.',
      'I need approval for 14,000 INR weekly standby coverage in Pune so Friday SLA stays above 98 percent.',
    ],
  },
  'US Client Standup': {
    roleTitle: 'US Staff PM',
    openingQuestion:
      'What is the exact release status, what is blocking staging right now, and when will it hit production?',
    sampleTurns: [
      'OAuth token rotation is on track for Friday morning US time, blocked only on one firewall rule awaiting SecOps sign-off today at 3 PM IST.',
      'I already pre-staged the rollback script and verified staging throughput at 1,200 requests per second with zero error spikes.',
      'If SecOps clears the rule by 4 PM today, canary goes live Thursday 10 AM EST; if delayed past tomorrow morning, I will flag Monday release.',
    ],
  },
  'HR Behavioral': {
    roleTitle: 'Bar-Raiser Panelist',
    openingQuestion:
      'Tell me specifically what you owned during that disagreement—not what the team did—and what concrete metric changed because of your call.',
    sampleTurns: [
      'When two leads disagreed on caching strategy, I ran a 24-hour shadow test on 5 percent traffic instead of debating in slides.',
      'My individual role was writing the telemetry harness and presenting the 42ms versus 190ms p95 trace to both leads Friday morning.',
      'That settled the decision in 15 minutes, prevented a billing regression, and became our standard rollout checklist for subsequent releases.',
    ],
  },
  'Campus Placement': {
    roleTitle: 'Senior Backend Engineer',
    openingQuestion:
      'Walk me straight into the bottleneck in that project—what number broke under load and why did your fix work?',
    sampleTurns: [
      'I cut search API p99 latency from 310ms to 78ms by moving session lookups into Redis and batching Postgres aggregations.',
      'At 800 concurrent requests our connection pool saturated on join queries, so pre-aggregating top filters dropped database CPU from 86 percent to 28 percent.',
      'Tradeoff was up to 30 seconds eventual staleness on analytics counts, which we mitigated with explicit write-through invalidation on critical updates.',
    ],
  },
};

export function normalizeAgentCategory(category = 'Campus Placement') {
  const raw = String(category || 'Campus Placement').trim();
  if (!raw) return 'Campus Placement';
  if (raw.includes('|')) {
    return raw.split('|')[0].trim() || 'Campus Placement';
  }
  return raw;
}

export function getVoiceAgentPersona(category = 'Campus Placement', scenario = {}) {
  const cleanCat = normalizeAgentCategory(category);
  const base = PERSONA_BY_CATEGORY[cleanCat] || PERSONA_BY_CATEGORY['Campus Placement'];
  const combinedPrompt = `${scenario?.title || ''} ${scenario?.prompt || ''}`;

  if (/fluency mirror|saaras|audioworklet/i.test(combinedPrompt)) {
    return {
      ...base,
      cleanCategory: cleanCat,
      openingQuestion:
        'Explain how Saaras v4 and AudioWorklet PCM capture work together in Fluency Mirror to expose hidden pauses and Hinglish crutches.',
      sampleTurns: [
        'In Fluency Mirror, AudioWorklet captures 16 kHz mono PCM WAV with silence-freeze tracking over 1.2s, while Saaras v4 runs dual verbatim and codemix transcription to flag every filler at its exact word timestamp.',
        'Instead of manual self-editing during speech, Blind Capture hides live captions so users face real hesitation habits, then hear a cloned 30-second crisp version of their own voice.',
        'That drops Time-to-Point under 3 seconds and improves Sarvam Prism clarity scores measurably between Attempt 1 and Attempt 2.',
      ],
    };
  }

  return {
    ...base,
    cleanCategory: cleanCat,
  };
}

const VOICE_AGENT_LANGUAGE_DIRECTIVES = {
  'en-IN': 'Reply in crisp, natural Indian English suitable for direct executive communication.',
  codemix:
    'Match natural Indian English with light, conversational Hinglish where helpful, keeping technical metrics and JSON keys in English.',
  'hi-IN':
    'Reply in natural conversational Hindi (Devanagari script, keeping English technical units like p99, ms, LPA, SLA cleanly intact). Keep any JSON keys in English, and write spoken fields in Hindi.',
  'ta-IN':
    'Reply in natural spoken Tamil (using idiomatic English technical nouns only where normal in conversation). Keep any JSON keys in English, and write spoken fields in Tamil.',
  'te-IN':
    'Reply in natural spoken Telugu (using idiomatic English technical nouns only where normal in conversation). Keep any JSON keys in English, and write spoken fields in Telugu.',
  'kn-IN':
    'Reply in natural spoken Kannada (using idiomatic English technical nouns only where normal in conversation). Keep any JSON keys in English, and write spoken fields in Kannada.',
  'bn-IN':
    'Reply in natural spoken Bengali (using idiomatic English technical nouns only where normal in conversation). Keep any JSON keys in English, and write spoken fields in Bengali.',
  'mr-IN':
    'Reply in natural spoken Marathi (using idiomatic English technical nouns only where normal in conversation). Keep any JSON keys in English, and write spoken fields in Marathi.',
  'gu-IN':
    'Reply in natural spoken Gujarati (using idiomatic English technical nouns only where normal in conversation). Keep any JSON keys in English, and write spoken fields in Gujarati.',
  'ml-IN':
    'Reply in natural spoken Malayalam (using idiomatic English technical nouns only where normal in conversation). Keep any JSON keys in English, and write spoken fields in Malayalam.',
  'pa-IN':
    'Reply in natural spoken Punjabi (using idiomatic English technical nouns only where normal in conversation). Keep any JSON keys in English, and write spoken fields in Punjabi.',
  'od-IN':
    'Reply in natural spoken Odia (using idiomatic English technical nouns only where normal in conversation). Keep any JSON keys in English, and write spoken fields in Odia.',
};

export function getVoiceAgentLanguageDirective(languageCode = 'en-IN') {
  const raw = String(languageCode || 'en-IN').trim();
  return VOICE_AGENT_LANGUAGE_DIRECTIVES[raw] || VOICE_AGENT_LANGUAGE_DIRECTIVES['en-IN'];
}

export function resolveVoiceAgentSpeaker(
  languageCode = 'en-IN',
  requestedSpeaker = 'simran_en_customer',
  category = ''
) {
  const req = String(requestedSpeaker || '').trim();
  const lang = String(languageCode || 'en-IN').trim();
  if (!req || req === 'simran_en_customer') {
    if (lang && lang !== 'en-IN' && lang !== 'codemix') {
      return pickRegionalSpeaker(lang, 'simran_en_customer');
    }
    if (lang === 'codemix' && /multilingual|code-mix/i.test(category)) {
      return 'ishita_enhi_customer_expressive';
    }
  }
  return req || pickRegionalSpeaker(lang, 'simran_en_customer');
}

const HI_LOCALIZED_OPENERS = {
  'Salary & Rate Negotiation':
    'हमने शुरुआती सैलरी बैंड पहले ही साझा किया है। अभी इसे बढ़ाने की ठोस वजह क्या है, और आपका सटीक लक्ष्य कितना है?',
  '60-Second Pitch / Explain Your Idea':
    'भूमिका छोड़कर सीधे बताइए — आप किस असली समस्या को हल करते हैं, ग्राहक क्यों पैसे देते हैं, और प्रमाण क्या है?',
  'Tough Everyday Conversation':
    'मैं आपकी बात समझ रहा हूँ, लेकिन यह अभी ज़रूरी क्यों है और आपकी सटीक समय-सीमा या मांग क्या है?',
  'Multilingual / Code-Mixed Confidence':
    'सीधे मुद्दे पर आइए — इस सप्ताह क्या बदला है और आज मुझसे किस बात पर साफ़ फैसला चाहिए?',
  'US Client Standup':
    'रिलीज़ की सटीक स्थिति क्या है, अभी स्टेजिंग में क्या रुकावट है, और यह प्रोडक्शन में कब जाएगा?',
  'HR Behavioral':
    'साफ़ बताइए उस असहमति में आपका व्यक्तिगत निर्णय क्या था और उससे कौन सा नंबर बेहतर हुआ?',
  'Campus Placement':
    'सीधे उस प्रोजेक्ट के बॉटलनेक पर आइए — लोड में कौन सा नंबर टूटा और आपके समाधान से कितना सुधार हुआ?',
};

function getLocalizedDeterministicOpener(languageCode = 'en-IN', persona, category = '') {
  if (String(languageCode).trim() === 'hi-IN') {
    return HI_LOCALIZED_OPENERS[category] || HI_LOCALIZED_OPENERS['Campus Placement'];
  }
  return persona.openingQuestion;
}

function normalizeScore100(raw, fallback = 75) {
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) return Math.round(fallback);
  if (num <= 10) return Math.max(0, Math.min(100, Math.round(num * 10)));
  return Math.max(0, Math.min(100, Math.round(num)));
}

function extractJsonObject(text) {
  if (!text) return null;
  const fenced = String(text).match(/```(?:json)?\s*([\s\S]*?)```/i);
  const raw = fenced ? fenced[1] : String(text);
  const firstBrace = raw.indexOf('{');
  const lastBrace = raw.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1) return null;
  return JSON.parse(raw.slice(firstBrace, lastBrace + 1));
}

function extractConcreteDetail(text = '') {
  const numMatch = String(text || '').match(/(\d+(?:\.\d+)?\s*(?:%|ms|s|sec|lpa|inr|pm|am|k|x|hours?|days?|requests?))/i);
  if (numMatch) return numMatch[1].trim();
  const words = String(text || '')
    .replace(/[^\w\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 6);
  return words[0] || '';
}

function buildDeterministicTurnResponse({
  persona,
  turnIndex,
  maxTurns,
  userTranscript,
  stats,
  lowSubstance,
  keyterms = [],
  keytermHits = [],
  languageCode = 'en-IN',
}) {
  const detail = extractConcreteDetail(userTranscript);
  const isFinal = turnIndex >= maxTurns;
  const crutchPenalty = Math.min(26, Math.round((stats.crutchesPerMin || 0) * 1.4));
  const pausePenalty = Math.min(18, (stats.freezeCount || 0) * 7);
  const preamblePenalty = stats.timeToPointSec > 6 ? 12 : stats.timeToPointSec > 4 ? 5 : 0;
  const substanceBonus = detail ? 6 : 0;
  const keytermBonus = Math.min(6, keytermHits.length * 2);

  let turnScore = lowSubstance
    ? 38
    : Math.max(44, Math.min(96, 84 + substanceBonus + keytermBonus - crutchPenalty - pausePenalty - preamblePenalty));

  const directnessScore = Number(
    Math.max(1.5, Math.min(4.9, 4.7 - (stats.timeToPointSec > 5 ? 1.1 : 0.3) - (lowSubstance ? 1.6 : 0))).toFixed(1)
  );

  let agentReply = '';
  let coachingTip = '';
  const isHindi = String(languageCode || '').trim() === 'hi-IN';

  if (lowSubstance) {
    agentReply = isFinal
      ? isHindi
        ? 'समय पूरा हो गया और अभी तक कोई स्पष्ट परिणाम या सटीक नंबर सामने नहीं आया। एक ठोस तथ्य से दोबारा अभ्यास करें।'
        : 'We ran out of time and still do not have a clear takeaway or number. Run another drill leading with one concrete fact.'
      : isHindi
        ? 'यह उत्तर बहुत संक्षिप्त है। पहले वाक्य में अपना सटीक परिणाम, नंबर या सीमा बताइए।'
        : 'That was too brief to judge. Give me your specific outcome, number, or boundary in the first sentence.';
    coachingTip = isHindi
      ? 'पहले वाक्य में सीधे 1 ठोस तथ्य या नंबर बोलें।'
      : 'Answer directly in sentence 1 with 1 concrete fact or number.';
  } else if (isFinal) {
    agentReply = detail
      ? isHindi
        ? `अच्छा समापन — आपने ${detail} को स्पष्ट रखा और दबाव में अपनी बात मजबूती से पूरी की।`
        : `Clear closing with ${detail} on the table. You held your frame under questioning—sparring complete.`
      : isHindi
        ? 'सटीक समापन — बिना भटके बात पूरी की। नीचे अपना 3-राउंड स्कोरकार्ड देखें।'
        : 'Clear finish—you closed without rambling. Review your 3-round delta scorecard below.';
    coachingTip = isHindi
      ? stats.crutchCount > 0
        ? `अंतिम सुधार: अगली बार बचे हुए ${stats.crutchCount} फिलर शब्दों की जगह छोटा पॉज़ लें।`
        : 'तीनों राउंड में बिना किसी फिलर के मजबूत और साफ़ प्रदर्शन।'
      : stats.crutchCount > 0
        ? `Trimmed late hesitation—cut the ${stats.crutchCount} remaining filler word${stats.crutchCount > 1 ? 's' : ''} next run.`
        : 'Strong pressure recovery across all 3 rounds with zero fillers.';
  } else if (turnIndex === 1) {
    agentReply = detail
      ? isHindi
        ? `${detail} ठोस बात है। लेकिन इसमें सबसे बड़ा जोखिम या ट्रेडऑफ़ क्या है और आप उसे कैसे संभालेंगे?`
        : `${detail} is concrete. What is the single biggest risk, tradeoff, or counter-objection there, and how do you handle it?`
      : isHindi
        ? 'दिशा ठीक है, लेकिन इसके पीछे आपका सटीक नंबर, प्रमाण या बैकअप प्लान क्या है?'
        : 'I hear the direction, but what exact number, proof, or fallback backs that up if things go sideways?';
    coachingTip = isHindi
      ? stats.timeToPointSec > 5
        ? `मुख्य बात ${stats.timeToPointSec} सेकंड बाद आई — अगली बार 4 सेकंड के अंदर प्रमाण दें।`
        : keyterms.length && !keytermHits.length
          ? `अच्छी शुरुआत — राउंड 2 में लोड किए गए शब्द "${keyterms[0]}" का प्रयोग करें।`
          : 'अच्छी शुरुआत — राउंड 2 में ट्रेडऑफ़ और प्रमाण पर टिके रहें।'
      : stats.timeToPointSec > 5
        ? `Lead faster (${stats.timeToPointSec}s preamble)—hit the proof metric within 4s next turn.`
        : keyterms.length && !keytermHits.length
          ? `Good opener—weave in 1 loaded term like "${keyterms[0]}" in Round 2.`
          : 'Good opening frame—keep Round 2 anchored to tradeoffs and proof.';
  } else {
    agentReply = detail
      ? isHindi
        ? `${detail} स्पष्ट है। अब एक सटीक वाक्य में अपनी अंतिम समय-सीमा, मांग या निर्णय बताइए।`
        : `Understood on ${detail}. Give me your exact final ask, timeline, or fallback decision in one crisp closing statement.`
      : isHindi
        ? 'ठीक है — अब ठीक-ठीक बताइए कि आज आप मुझसे किस बात पर अंतिम सहमति चाहते हैं?'
        : 'Okay—so what exact next step or commitment are you asking me to agree to right now? Wrap it in one clear sentence.';
    coachingTip = isHindi
      ? stats.crutchCount > 1
        ? `राउंड 2 संतुलित था; समापन में "${stats.events[0]?.word || 'फिलर'}" के बजाय शांत विराम रखें।`
        : 'राउंड 2 स्पष्ट रहा — राउंड 3 में एक निर्णायक अंतिम वाक्य के साथ खत्म करें।'
      : stats.crutchCount > 1
        ? `Round 2 covered the tradeoff; pause silently instead of "${stats.events[0]?.word || 'fillers'}" on your close.`
        : 'Clean Round 2 defense—land a decisive 1-sentence close on Round 3.';
  }

  let verdict = null;
  if (isFinal) {
    const prism = buildLocalPrismScores({ stats, lowSubstance });
    verdict = {
      overallScore: Math.round((turnScore + (prism.clarityScore || turnScore)) / 2),
      pressureHandling: lowSubstance
        ? 'Needs concrete opening substance under follow-up pressure'
        : stats.freezeCount === 0 && stats.crutchCount <= 2
          ? 'Composure held cleanly across 3 counterpart interruptions'
          : 'Recovered across turns with room to trim verbal crutches',
      strongestPoint: detail
        ? `Anchored rebuttal with concrete evidence (${detail})`
        : keytermHits[0]
          ? `Applied context keyterm "${keytermHits[0]}" cleanly`
          : 'Maintained direct conversational pacing across 3 turns',
      nextDrillFocus:
        stats.timeToPointSec > 5
          ? 'Cut opening preamble below 4 seconds on Turn 1'
          : stats.crutchCount > 0
            ? 'Replace mid-thought fillers with silent 0.4s breaths'
            : 'Lock in a higher-difficulty Cut-Me-Off drill',
      prism,
    };
  }

  return {
    agentReply,
    coachingTip,
    turnScore,
    directnessScore,
    shouldEnd: isFinal,
    verdict,
    llmModel: 'sarvam-105b-conversations (local-fallback)',
    fallbackUsed: true,
  };
}

export async function runVoiceAgentTurn({
  apiKey,
  action = 'turn',
  scenario = {},
  history = [],
  turnIndex = 1,
  maxTurns = 3,
  audioBase64 = '',
  durationSec = 12,
  silenceFreezes = [],
  userText = '',
  fallbackTranscript = '',
  sampleTurnIdx = null,
  languageCode = 'en-IN',
  keyterms = [],
  ttsModel = 'bulbul:v4-pro',
  speaker = 'simran_en_customer',
  dictId = '',
  useStreamingStt = false,
  clientOverride = null,
}) {
  const category = normalizeAgentCategory(scenario?.category || 'Campus Placement');
  const prompt = scenario?.prompt || 'Walk me through your core outcome under pressure.';
  const persona = getVoiceAgentPersona(category, scenario);
  const safeMaxTurns = Math.max(2, Math.min(4, Number(maxTurns) || 3));
  const safeTurnIndex = Math.max(0, Math.min(safeMaxTurns, Number(turnIndex) || 1));
  const effectiveSpeaker = resolveVoiceAgentSpeaker(languageCode, speaker, category);
  const languageDirective = getVoiceAgentLanguageDirective(languageCode);

  // Turn 0: Start interactive sparring call with spoken persona opener
  if (action === 'start' || safeTurnIndex === 0) {
    let agentReply = getLocalizedDeterministicOpener(languageCode, persona, category);
    let llmModel = 'sarvam-105b-conversations (local-fallback)';
    let llmFallback = true;

    if (apiKey || clientOverride) {
      try {
        const reply = await chatMultiTurnSarvam({
          apiKey,
          model: 'sarvam-105b-conversations',
          systemPrompt: `You are ${persona.roleTitle} (${persona.tone || 'direct, attentive'}) opening a fast 3-round live voice sparring call. ${languageDirective} Speak 1 sharp sentence under 26 words demanding a direct answer. No quotes, no markdown.`,
          messages: [
            {
              role: 'user',
              content: `Scenario (${category}): "${prompt}". Language mode: ${languageCode}. Loaded keyterms: ${JSON.stringify(keyterms.slice(0, 8))}. Ask your opening live counterpart question now.`,
            },
          ],
          temperature: 0.35,
          maxTokens: 160,
          jsonMode: false,
          clientOverride,
        });
        const cleaned = String(reply || '').replace(/^["']|["']$/g, '').trim();
        if (cleaned.length >= 8 && cleaned.length <= 240) {
          agentReply = cleaned;
          llmModel = 'sarvam-105b-conversations';
          llmFallback = false;
        }
      } catch {
        // Keep sharp deterministic persona opener
      }
    }

    const audio = await synthesizeSpeechSarvam({
      apiKey,
      text: agentReply,
      languageCode,
      model: ttsModel,
      speaker: effectiveSpeaker,
      pace: 1.05,
      dictId,
      clientOverride,
    });

    return {
      ok: true,
      action: 'start',
      turnIndex: 0,
      maxTurns: safeMaxTurns,
      shouldEnd: false,
      agentPersona: persona.roleTitle,
      agentReply,
      coachingTip:
        String(languageCode).trim() === 'hi-IN'
          ? 'पहले 5 सेकंड में सीधे मुख्य उत्तर और 1 ठोस नंबर या तथ्य बोलें।'
          : 'State your direct answer + 1 concrete metric inside the first 5 seconds.',
      resolvedSpeaker: effectiveSpeaker,
      languageCode,
      llmModel,
      fallbackUsed: Boolean(llmFallback || audio.browserSpeechOnly),
      ...audio,
    };
  }

  // Turn 1..3: Resolve user turn (audio WAV via saaras:v4, explicit text, or 1-click sample turn)
  let userRaw = String(userText || '').trim();
  let userCleaned = userRaw;
  let sttModel = userRaw ? 'direct-text' : 'local-sample';
  let sttWords = [];
  let sttNotice = '';

  const sampleIdx =
    sampleTurnIdx !== null && sampleTurnIdx !== undefined
      ? Math.max(0, Math.min(persona.sampleTurns.length - 1, Number(sampleTurnIdx) || 0))
      : null;

  if (!userRaw && audioBase64) {
    const cleanB64 = String(audioBase64).includes(',')
      ? String(audioBase64).split(',').pop()
      : String(audioBase64);
    const wavBuffer = Buffer.from(cleanB64, 'base64');

    if (wavBuffer.length > 44 && (apiKey || clientOverride)) {
      let sttRes = null;
      if (useStreamingStt) {
        sttRes = await transcribeSpeechStreamingSarvam({
          apiKey,
          wavBuffer,
          languageCode,
          keyterms,
          clientOverride,
        });
        if (!sttRes.fallback && sttRes.transcript) {
          userRaw = sttRes.transcript;
          userCleaned = sttRes.transcript;
          sttModel = sttRes.model;
          sttWords = sttRes.words || [];
        }
      }
      if (!userRaw) {
        const restStt = await transcribeSpeechSarvam({
          apiKey,
          wavBuffer,
          languageCode,
          keyterms,
          clientOverride,
        });
        if (!restStt.fallback && (restStt.rawTranscript || restStt.cleanedTranscript)) {
          userRaw = restStt.rawTranscript || restStt.cleanedTranscript;
          userCleaned = restStt.cleanedTranscript || restStt.rawTranscript;
          sttModel = restStt.model;
          sttWords = restStt.words || [];
        } else if (restStt.notice) {
          sttNotice = restStt.notice;
        }
      }
    }
  }

  if (!userRaw && fallbackTranscript) {
    userRaw = String(fallbackTranscript).trim();
    userCleaned = userRaw;
    sttModel = 'browser-speech-fallback';
  }

  if (!userRaw && sampleIdx !== null) {
    userRaw = persona.sampleTurns[sampleIdx];
    userCleaned = userRaw;
    sttModel = 'sample-turn';
  }

  if (!userRaw) {
    const err = new Error('Speak your reply, use a 1-click Sample Turn, or type a quick response.');
    err.code = 'EMPTY_TURN_SPEECH';
    throw err;
  }

  const effectiveDur = Math.max(4, Number(durationSec) || Math.max(6, Math.round(userRaw.split(/\s+/).length / 2.2)));
  const stats = detectCrutchesAndTimestamps(userRaw, effectiveDur, silenceFreezes, sttWords);
  const substance = analyzeTranscriptSubstance(userRaw, userCleaned);
  const coverage = evaluateKeytermCoverage(keyterms, userRaw, userCleaned);

  const deterministic = buildDeterministicTurnResponse({
    persona,
    turnIndex: safeTurnIndex,
    maxTurns: safeMaxTurns,
    userTranscript: userCleaned || userRaw,
    stats,
    lowSubstance: substance.lowSubstance,
    keyterms,
    keytermHits: coverage.hitTerms,
    languageCode,
  });

  let turnOutput = deterministic;

  if (apiKey || clientOverride) {
    try {
      const priorMessages = (Array.isArray(history) ? history : []).slice(-6).map((m) => ({
        role: m?.role === 'agent' || m?.role === 'assistant' ? 'assistant' : 'user',
        content: String(m?.text || m?.content || '').trim(),
      }));

      const systemPrompt = `You are ${persona.roleTitle} (${persona.tone || 'direct, attentive'}) inside Fluency Mirror's 3-round Live Voice Agent Sparring call.
Scenario: ${category} | Prompt: "${prompt}"
Language mode: ${languageCode} | ${languageDirective}
Speaker keyterms loaded: ${JSON.stringify(keyterms.slice(0, 12))}

STRICT RULES:
- Respond ONLY with valid JSON (no markdown fences).
- Never invent user numbers or projects; react strictly to what the speaker actually said.
- Keep "agentReply" natural to speak aloud (1-2 concise sentences, max 36 words).
- If turnIndex (${safeTurnIndex}) >= maxTurns (${safeMaxTurns}), deliver a crisp closing verdict line in "agentReply", set "shouldEnd": true, and populate "verdict".

Exact JSON schema:
{
  "agentReply": "1-2 spoken counterpart sentences",
  "coachingTip": "concise tactical coaching cue under 18 words",
  "turnScore": integer from 0 to 100 (for example 78),
  "directnessScore": number from 1.0 to 5.0 (for example 4.2),
  "shouldEnd": boolean,
  "verdict": null | {
    "overallScore": integer from 0 to 100 (for example 84),
    "pressureHandling": "1 concise sentence",
    "strongestPoint": "1 concise concrete phrase grounded in user speech",
    "nextDrillFocus": "1 concrete next step"
  }
}`;

      const turnUserContent = `Round ${safeTurnIndex} of ${safeMaxTurns} user spoken reply (${stats.durationSec}s, ${stats.crutchCount} crutches, ${stats.freezeCount} pauses >1.2s, Time-to-Point ${stats.timeToPointSec}s):\n"${userCleaned || userRaw}"`;

      const [rawJsonReply, prismResult] = await Promise.all([
        chatMultiTurnSarvam({
          apiKey,
          model: 'sarvam-105b-conversations',
          systemPrompt,
          messages: [...priorMessages, { role: 'user', content: turnUserContent }],
          temperature: 0.3,
          maxTokens: 700,
          jsonMode: true,
          clientOverride,
        }),
        safeTurnIndex >= safeMaxTurns
          ? scoreWithSarvamPrism({
              apiKey,
              prompt,
              category,
              rawTranscript: userRaw,
              cleanedTranscript: userCleaned,
              stats,
              clientOverride,
            })
          : Promise.resolve(null),
      ]);

      const parsed = extractJsonObject(rawJsonReply);
      if (parsed && typeof parsed.agentReply === 'string' && parsed.agentReply.trim()) {
        const shouldEnd = safeTurnIndex >= safeMaxTurns ? true : Boolean(parsed.shouldEnd);
        turnOutput = {
          agentReply: String(parsed.agentReply).trim(),
          coachingTip: String(parsed.coachingTip || deterministic.coachingTip).trim(),
          turnScore: normalizeScore100(parsed.turnScore, deterministic.turnScore),
          directnessScore: Number(
            Math.max(1, Math.min(5, Number(parsed.directnessScore) || deterministic.directnessScore)).toFixed(1)
          ),
          shouldEnd,
          verdict: shouldEnd
            ? {
                overallScore: normalizeScore100(
                  parsed?.verdict?.overallScore,
                  deterministic.verdict?.overallScore || deterministic.turnScore
                ),
                pressureHandling: String(
                  parsed?.verdict?.pressureHandling || deterministic.verdict?.pressureHandling || ''
                ),
                strongestPoint: String(parsed?.verdict?.strongestPoint || deterministic.verdict?.strongestPoint || ''),
                nextDrillFocus: String(parsed?.verdict?.nextDrillFocus || deterministic.verdict?.nextDrillFocus || ''),
                prism: prismResult || deterministic.verdict?.prism || null,
              }
            : null,
          llmModel: 'sarvam-105b-conversations',
          fallbackUsed: false,
        };
      }
    } catch (err) {
      turnOutput = {
        ...deterministic,
        llmNotice: isAuthOrQuotaError(err)
          ? 'Sarvam credits/auth unavailable for multi-turn agent; local sparring logic kept session running.'
          : undefined,
      };
    }
  }

  const audio = await synthesizeSpeechSarvam({
    apiKey,
    text: turnOutput.agentReply,
    languageCode,
    model: ttsModel,
    speaker: effectiveSpeaker,
    pace: 1.06,
    dictId,
    clientOverride,
  });

  return {
    ok: true,
    action: 'turn',
    turnIndex: safeTurnIndex,
    maxTurns: safeMaxTurns,
    shouldEnd: turnOutput.shouldEnd,
    agentPersona: persona.roleTitle,
    userTranscript: userRaw,
    userCleanedTranscript: userCleaned,
    crutchesPerMin: stats.crutchesPerMin,
    timeToPointSec: stats.timeToPointSec,
    keytermHits: coverage.hitTerms,
    agentReply: turnOutput.agentReply,
    coachingTip: turnOutput.coachingTip,
    turnScore: turnOutput.turnScore,
    directnessScore: turnOutput.directnessScore,
    verdict: turnOutput.verdict,
    resolvedSpeaker: effectiveSpeaker,
    languageCode,
    sttModel,
    llmModel: turnOutput.llmModel,
    fallbackUsed: Boolean(turnOutput.fallbackUsed || audio.browserSpeechOnly),
    notice: sttNotice || turnOutput.llmNotice || audio.notice || '',
    ...audio,
  };
}
