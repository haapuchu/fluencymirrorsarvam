/**
 * Deterministic spoken-clarity analyzer and offline Sarvam Prism / Document AI
 * fallback module. Ensures zero-key instant testing without external LLM calls.
 */

const HINGLISH_MAP = {
  matlab: 'that means',
  toh: 'so',
  yaar: '(drop)',
  achha: 'okay / well',
  accha: 'okay / well',
  samjhe: '(drop)',
  dekho: 'look / notice',
  bhai: '(drop)',
  bas: 'just',
  waise: 'by the way',
  matlab_ki: 'meaning that',
  haan: 'yes',
  na: '(drop)',
  ki: 'that',
  theek: 'okay',
  chalo: 'alright',
  arre: '(drop)',
  ekdam: 'directly',
  mtlb: 'that means',
  // Devanagari script equivalents returned by Saaras v4 (verbatim / codemix / hi-IN)
  मतलब: 'that means',
  तो: 'so',
  यार: '(drop)',
  अच्छा: 'okay / well',
  समझे: '(drop)',
  देखो: 'look / notice',
  भाई: '(drop)',
  बस: 'just',
  वैसे: 'by the way',
  हाँ: 'yes',
  ठीक: 'okay',
  चलो: 'alright',
  अरे: '(drop)',
  अरेयार: '(drop)',
  एकदम: 'directly',
};

const ENGLISH_FILLERS = [
  'basically',
  'actually',
  'literally',
  'honestly',
  'like',
  'you know',
  'i mean',
  'sort of',
  'kind of',
  'so yeah',
  'umm',
  'um',
  'uh',
  'uhh',
  'erm',
  'just',
  // Devanagari phonetic renderings produced by Saaras v4 verbatim mode on Hinglish audio
  'बेसिकली',
  'एक्चुअली',
  'एक्चुली',
  'लिटरली',
  'ऑनेस्टली',
  'लाइक',
  'अम',
  'अम्म',
  'उम',
  'यू नो',
];

function unicodeWordBoundaryRegex(phrase) {
  return new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(phrase)}(?![\\p{L}\\p{N}])`, 'giu');
}

const PREAMBLE_PATTERNS = [
  /^(so\s+)?(basically|actually|hi|hello|good\s+\w+|yeah|um+|uh+|toh|matlab|thank\s+you|first\s+of\s+all|let\s+me\s+tell|today\s+i\s+will|i\s+would\s+like\s+to|my\s+name\s+is)/i,
];

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function bareWord(w = '') {
  return String(w || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');
}

function findWordTimestamp(wordTimestamps = [], charOffset, fullText, matchedWord = '', occurrenceIdx = 0) {
  if (!Array.isArray(wordTimestamps) || wordTimestamps.length === 0) return null;
  const words = fullText.trim().split(/\s+/).filter(Boolean);
  const totalWords = Math.max(words.length, 1);
  const prefixWords = fullText.slice(0, charOffset).trim().split(/\s+/).filter(Boolean).length;
  const target = bareWord(matchedWord);

  // When timestamps cover most words in the transcript (real Saaras v4 word output),
  // match inside a small index window around prefixWords before falling back to index lookup.
  if (wordTimestamps.length >= totalWords * 0.65) {
    const startIdx = Math.max(0, prefixWords - 3);
    const endIdx = Math.min(wordTimestamps.length - 1, prefixWords + 3);
    if (target) {
      for (let i = startIdx; i <= endIdx; i += 1) {
        const entry = wordTimestamps[i];
        if (entry && bareWord(entry.text) === target && typeof entry.start === 'number' && Number.isFinite(entry.start)) {
          return Number(entry.start.toFixed(1));
        }
      }
    }
    const idx = Math.min(wordTimestamps.length - 1, Math.max(0, prefixWords));
    const entry = wordTimestamps[idx];
    if (entry && typeof entry.start === 'number' && Number.isFinite(entry.start)) {
      return Number(entry.start.toFixed(1));
    }
    return null;
  }

  // Sparse sample word timestamps: locate the Nth matching word directly without clamping tails.
  if (target) {
    let seen = 0;
    for (const entry of wordTimestamps) {
      if (entry && bareWord(entry.text) === target) {
        if (seen === occurrenceIdx && typeof entry.start === 'number' && Number.isFinite(entry.start)) {
          return Number(entry.start.toFixed(1));
        }
        seen += 1;
      }
    }
  }
  return null;
}

export function detectCrutchesAndTimestamps(
  rawTranscript = '',
  durationSec = 30,
  silenceFreezes = [],
  wordTimestamps = []
) {
  const cleanText = rawTranscript.trim();
  const words = cleanText ? cleanText.split(/\s+/) : [];
  const totalWords = Math.max(words.length, 1);
  const effectiveDuration = Math.max(Number(durationSec) || 15, 5);

  const events = [];
  const seenCounts = new Map();

  for (const [term, suggestion] of Object.entries(HINGLISH_MAP)) {
    const regex = unicodeWordBoundaryRegex(term.replace('_', ' '));
    let match;
    while ((match = regex.exec(cleanText)) !== null) {
      const bare = bareWord(match[0]);
      const occ = seenCounts.get(bare) || 0;
      seenCounts.set(bare, occ + 1);
      const exactTs = findWordTimestamp(wordTimestamps, match.index, cleanText, match[0], occ);
      const prefixWords = cleanText.slice(0, match.index).trim().split(/\s+/).filter(Boolean).length;
      const fallbackTs = Number(((prefixWords / totalWords) * effectiveDuration).toFixed(1));
      events.push({
        id: `hinglish-${term}-${events.length}`,
        word: match[0],
        kind: 'hinglish',
        suggestion,
        timestampSec: exactTs ?? fallbackTs,
        timestampSource: exactTs !== null ? 'saaras_word' : 'estimated',
      });
    }
  }

  for (const filler of ENGLISH_FILLERS) {
    const regex = unicodeWordBoundaryRegex(filler);
    let match;
    while ((match = regex.exec(cleanText)) !== null) {
      const bare = bareWord(match[0]);
      const occ = seenCounts.get(bare) || 0;
      seenCounts.set(bare, occ + 1);
      const exactTs = findWordTimestamp(wordTimestamps, match.index, cleanText, match[0], occ);
      const prefixWords = cleanText.slice(0, match.index).trim().split(/\s+/).filter(Boolean).length;
      const fallbackTs = Number(((prefixWords / totalWords) * effectiveDuration).toFixed(1));
      events.push({
        id: `filler-${filler.replace(/\s+/g, '_')}-${events.length}`,
        word: match[0],
        kind: 'filler',
        suggestion: 'cut filler',
        timestampSec: exactTs ?? fallbackTs,
        timestampSource: exactTs !== null ? 'saaras_word' : 'estimated',
      });
    }
  }

  const normalizedFreezes = Array.isArray(silenceFreezes) ? silenceFreezes : [];
  for (let i = 0; i < normalizedFreezes.length; i += 1) {
    const freeze = normalizedFreezes[i];
    if (freeze && typeof freeze.startSec === 'number') {
      events.push({
        id: `freeze-${i}`,
        word: `silence (${Number(freeze.durationSec || 1.3).toFixed(1)}s)`,
        kind: 'freeze',
        suggestion: 'breathe cleanly in <0.5s',
        timestampSec: Number(freeze.startSec.toFixed(1)),
        durationSec: Number((freeze.durationSec || 1.3).toFixed(1)),
        timestampSource: 'audio_worklet',
      });
    }
  }

  events.sort((a, b) => a.timestampSec - b.timestampSec);

  let preambleWords = 0;
  for (const word of words) {
    const bare = word.toLowerCase().replace(/[^a-z']/g, '');
    if (!bare) continue;
    if (
      HINGLISH_MAP[bare] ||
      ENGLISH_FILLERS.includes(bare) ||
      ['so', 'hi', 'hello', 'sir', 'maam', 'everyone', 'today', 'good', 'morning', 'my', 'name', 'is', 'first', 'all', 'well'].includes(
        bare
      )
    ) {
      preambleWords += 1;
    } else {
      break;
    }
  }

  const firstClause = cleanText.split(/[.!?]/)[0] || '';
  const hasExplicitPreamble = PREAMBLE_PATTERNS.some((rx) => rx.test(firstClause));
  const speechRateWps = words.length / effectiveDuration;

  let timeToPointSec = Number((preambleWords / Math.max(speechRateWps, 1.8)).toFixed(1));
  if (hasExplicitPreamble && timeToPointSec < 2.8) {
    timeToPointSec = Math.min(effectiveDuration, Number((timeToPointSec + 2.5).toFixed(1)));
  }
  timeToPointSec = Math.max(0.8, Math.min(effectiveDuration, timeToPointSec));

  const crutchCount = events.filter((e) => e.kind !== 'freeze').length;
  const freezeCount = events.filter((e) => e.kind === 'freeze').length;
  const crutchesPerMin = Number(((crutchCount / effectiveDuration) * 60).toFixed(1));
  const wordsPerMin = Math.round((words.length / effectiveDuration) * 60);

  return {
    durationSec: effectiveDuration,
    timeToPointSec,
    timeToPointVerdict: timeToPointSec <= 5 ? 'Direct opening (<5s)' : `Preamble delay (${timeToPointSec}s)`,
    crutchCount,
    freezeCount,
    crutchesPerMin,
    wordCount: words.length,
    wordsPerMin,
    events,
    wordTimestamps,
  };
}

export function analyzeTranscriptSubstance(rawTranscript = '', cleanedTranscript = '') {
  let baseText = (cleanedTranscript || rawTranscript || '').trim();
  if (!baseText) return { lowSubstance: true, stripped: '', words: [] };

  let stripped = baseText;
  for (const term of Object.keys(HINGLISH_MAP)) {
    const replacement = HINGLISH_MAP[term];
    const rx = unicodeWordBoundaryRegex(term.replace('_', ' '));
    stripped = stripped.replace(rx, replacement.startsWith('(') ? '' : replacement.split('/')[0].trim());
  }
  for (const filler of ENGLISH_FILLERS) {
    const rx = unicodeWordBoundaryRegex(filler);
    stripped = stripped.replace(rx, '');
  }
  stripped = stripped.replace(/\s{2,}/g, ' ').replace(/\s+([,.!?])/g, '$1').trim();

  const words = stripped.split(/\s+/).filter(Boolean);
  const lowSubstance =
    words.length < 6 ||
    /^(hi|hello|hey|test|testing|mic check|good morning|good afternoon|um+|uh+)(\s+(hi|hello|hey|test|testing|mic|check|there|sir|everyone))*[.!?]*$/i.test(
      stripped
    );

  return { lowSubstance, stripped, words };
}

export function buildLowSubstanceGuidance(prompt = '') {
  return {
    tightenedScript:
      'No substantive answer was spoken yet — only fillers or a brief check were captured. Re-record by stating your direct answer in the very first sentence.',
    anchorBeats: [
      'Observation: No core answer or concrete details were spoken in this recording.',
      `Opening Cue: Start your first sentence by directly answering "${prompt.slice(0, 65)}${prompt.length > 65 ? '...' : ''}".`,
      'Evidence Cue: Follow with 1 real action you took and 1 factual outcome you observed.',
    ],
  };
}

export function buildLocalPrismScores({ stats, lowSubstance }) {
  if (lowSubstance) {
    return {
      source: 'local_deterministic',
      model: 'sarvam-prism-fallback',
      directness: { score: 1.2, confidence: 0.88, label: 'Needs direct opener' },
      structure: { score: 1.3, confidence: 0.85, label: 'Missing structure' },
      filler_control: { score: 2.0, confidence: 0.72, label: 'Too brief to score' },
      pressure_recovery: { probability: 0.25, recovered: false },
      clarityScore: 26,
    };
  }

  const directRaw = Math.max(1, Math.min(5, 5 - Math.max(0, stats.timeToPointSec - 3.0) * 0.35));
  const structRaw = Math.max(1, Math.min(5, (stats.wordCount >= 35 ? 4.4 : 3.2) - stats.freezeCount * 0.45));
  const fillerRaw = Math.max(1, Math.min(5, 5 - stats.crutchesPerMin * 0.22));
  const recProb = Number(Math.max(0.15, Math.min(0.96, 0.9 - stats.freezeCount * 0.18 - stats.crutchCount * 0.04)).toFixed(2));

  const directScore = Number(directRaw.toFixed(2));
  const structScore = Number(structRaw.toFixed(2));
  const fillerScore = Number(fillerRaw.toFixed(2));

  const clarityScore = Math.round(((directScore + structScore + fillerScore) / 15) * 80 + recProb * 20);

  return {
    source: 'local_deterministic',
    model: 'sarvam-prism-fallback',
    directness: {
      score: directScore,
      confidence: 0.78,
      label: directScore >= 4 ? 'Hits point fast' : directScore >= 2.8 ? 'Moderate preamble' : 'Buried lead',
    },
    structure: {
      score: structScore,
      confidence: 0.76,
      label: structScore >= 4 ? 'Clear beats & close' : 'Loose flow',
    },
    filler_control: {
      score: fillerScore,
      confidence: 0.81,
      label: fillerScore >= 4 ? 'Crisp wording' : 'Noticeable crutches',
    },
    pressure_recovery: {
      probability: recProb,
      recovered: recProb >= 0.6,
    },
    clarityScore: Math.max(0, Math.min(100, clarityScore)),
  };
}

export function getRoleCalibrationFeedback(category = 'Campus Placement') {
  const map = {
    'Campus Placement':
      'Campus Placement mode: Name the core problem solved and stack upfront, then prove it with one measurable metric.',
    'US Client Standup':
      'US Client Standup mode: Lead with status + exact blocker/ETA in the first 5 seconds; cut backstory.',
    'HR Behavioral':
      'HR Behavioral mode: Keep Situation under 20% of your answer; spend 60% on your Action and Result.',
    'Salary & Rate Negotiation':
      'Salary & Rate Negotiation mode: State your market anchor or rate firmly in sentence one without apologetic hedging.',
    '60-Second Pitch / Explain Your Idea':
      '60-Second Pitch mode: Hook with who hurts and how badly in 5 seconds, then concrete wedge and traction.',
    'Tough Everyday Conversation':
      'Tough Conversation mode: State your boundary or ask politely in sentence one without over-explaining.',
    'Multilingual / Code-Mixed Confidence':
      'Multilingual Confidence mode: Keep core nouns and numbers sharp; drop filler bridges while keeping natural bilingual clarity.',
  };
  return map[category] || 'Speak directly from sentence one, keep pauses deliberate, and end with one concrete takeaway.';
}

export function buildLocalFluencyAnalysis({
  prompt,
  category,
  rawTranscript,
  cleanedTranscript,
  durationSec,
  silenceFreezes,
  wordTimestamps = [],
  dictionaryContext = [],
  resumeContextText = '',
  jobContextText = '',
}) {
  const sourceText = (rawTranscript || cleanedTranscript || '').trim();
  const stats = detectCrutchesAndTimestamps(sourceText, durationSec, silenceFreezes, wordTimestamps);

  const { lowSubstance, words } = analyzeTranscriptSubstance(rawTranscript, cleanedTranscript);
  const lowGuidance = lowSubstance ? buildLowSubstanceGuidance(prompt) : null;

  const tightenedScript = lowGuidance
    ? lowGuidance.tightenedScript
    : words.slice(0, 75).join(' ') + (words.length > 75 ? '...' : '');

  const sentences = tightenedScript
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const anchorBeats = lowGuidance
    ? lowGuidance.anchorBeats
    : [
        sentences[0] ? `Lead: ${sentences[0].slice(0, 85)}` : 'Lead: State the direct point from what you covered first.',
        sentences[1] ? `Proof: ${sentences[1].slice(0, 85)}` : 'Proof: Back your opening point with concrete facts or examples.',
        sentences[2]
          ? `Impact: ${sentences[2].slice(0, 85)}`
          : 'Impact: Close cleanly in 1 short sentence summarizing the outcome.',
      ];

  const roleFeedback = getRoleCalibrationFeedback(category);
  const prism = buildLocalPrismScores({ stats, lowSubstance });

  const jobSkills = extractContextKeywords(jobContextText);
  const resumeSkills = extractContextKeywords(resumeContextText);
  const combinedText = `${resumeContextText}\n${jobContextText}`;
  const isSarvamProject = /sarvam|saaras|bulbul|prism/i.test(combinedText);
  const focusSkill = jobSkills[0] || resumeSkills[0] || 'your core delivery';

  const tailoredQuestions = [];
  if (lowSubstance) {
    tailoredQuestions.push(
      `What is your direct 1-sentence answer to "${prompt.slice(0, 80)}${prompt.length > 80 ? '...' : ''}"?`,
      jobTextToQuestion(focusSkill),
      'Which single action did you take personally, and what concrete outcome followed?'
    );
  } else if (jobSkills.length > 0 || resumeSkills.length > 0) {
    tailoredQuestions.push(
      isSarvamProject
        ? 'Walk me through the concrete failure case in your pipeline and how you verified fallback resilience.'
        : `Looking at what you just covered alongside your notes on ${focusSkill}, what concrete number backs that up?`,
      `If I press you on ${jobSkills[1] || jobSkills[0] || 'a tight constraint'}, what tradeoff would you defend in 20 seconds?`,
      'How would you answer that same question if interrupted halfway with a skeptical counter-question?'
    );
  } else {
    const categoryProbes = {
      'Salary & Rate Negotiation': [
        'If they reply that the budget band is locked at the lower number, what is your exact next response?',
        'Name the single strongest measurable outcome that justifies your higher range.',
        'What non-base lever (joining bonus, equity, 6-month review) will you propose if base cannot move?',
      ],
      '60-Second Pitch / Explain Your Idea': [
        'Who experiences this pain most sharply every week, and what do they use right now instead?',
        'Why does your approach work better than a generic wrapper or manual checklist?',
        'What concrete evidence or user signal proves people actually want this?',
      ],
      'Tough Everyday Conversation': [
        'If the other person pushes back emotionally or tries to guilt you into agreeing, how do you hold your boundary?',
        'What is your single clear ask or next step in one sentence?',
        'What compromise can you offer upfront without giving up what matters?',
      ],
      'Multilingual / Code-Mixed Confidence': [
        'Can you say your core opening point cleanly without relying on "matlab", "toh", or "actually"?',
        'How would you state the exact same takeaway to an English-only client vs. a bilingual colleague?',
        'Repeat your closing line 10% slower with deliberate pauses around the key number.',
      ],
    };
    const preset = categoryProbes[category] || [
      'What exact number, deadline, or measurable result proves that impact?',
      'What was the hardest constraint or tradeoff involved, and what did you choose?',
      'What would break first if this scaled 10x, and what is the first mitigation?',
    ];
    tailoredQuestions.push(...preset);
  }

  const keytermCoverage = evaluateKeytermCoverage(
    dictionaryContext,
    rawTranscript,
    cleanedTranscript
  );

  return {
    mode: 'local-fallback',
    ...stats,
    anchorBeats,
    tightenedScript,
    roleFeedback,
    prism,
    keytermCoverage,
    followUpQuestion: tailoredQuestions[0],
    tailoredQuestions,
  };
}

export function evaluateKeytermCoverage(dictionaryContext = [], rawTranscript = '', cleanedTranscript = '') {
  const uniqueTerms = [];
  const seen = new Set();
  for (const raw of Array.isArray(dictionaryContext) ? dictionaryContext : []) {
    const clean = String(raw || '').trim().slice(0, 64);
    const lower = clean.toLowerCase();
    if (clean && !seen.has(lower)) {
      seen.add(lower);
      uniqueTerms.push(clean);
    }
    if (uniqueTerms.length >= 50) break;
  }

  if (!uniqueTerms.length) {
    return { total: 0, hitCount: 0, hitRatePct: 0, hitTerms: [], missedTerms: [] };
  }

  const haystack = `${rawTranscript || ''}\n${cleanedTranscript || ''}`.trim();
  const hitTerms = [];
  const missedTerms = [];

  for (const term of uniqueTerms) {
    const exactRx = unicodeWordBoundaryRegex(term);
    const loose = term.replace(/[._/-]+/g, ' ').trim();
    const matched =
      Boolean(haystack && exactRx.test(haystack)) ||
      Boolean(
        haystack &&
          loose &&
          loose.toLowerCase() !== term.toLowerCase() &&
          unicodeWordBoundaryRegex(loose).test(haystack)
      );
    if (matched) hitTerms.push(term);
    else missedTerms.push(term);
  }

  const total = uniqueTerms.length;
  const hitCount = hitTerms.length;
  return {
    total,
    hitCount,
    hitRatePct: Math.round((hitCount / total) * 100),
    hitTerms,
    missedTerms,
  };
}

function jobTextToQuestion(skill) {
  return `How does your experience with ${skill} prepare you for the core requirement here?`;
}

export function extractContextKeywords(text = '') {
  if (!text.trim()) return [];
  const techMatches =
    text.match(
      /\b(?:React|Next\.js|Node\.js|Express|TypeScript|JavaScript|Python|Java|Go|Rust|PostgreSQL|MySQL|MongoDB|Redis|Kafka|Docker|Kubernetes|AWS|GCP|Azure|GraphQL|REST|gRPC|WebSockets|AudioWorklet|PCM|Sarvam|Saaras|Bulbul|Prism|LLM|RAG|CI\/CD|Tailwind|FastAPI|Django|Spring|C\+\+|Microservices|OAuth|JWT|Negotiation|Compensation|Pricing|Pitch|Retention)\b/gi
    ) || [];

  const titleCaseMatches = text.match(/\b[A-Z][a-zA-Z0-9.+/-]{2,}\b/g) || [];
  const merged = [...techMatches, ...titleCaseMatches];
  const deduped = [];
  const seen = new Set();

  for (const term of merged) {
    const clean = term.trim().replace(/[.,;:!?)]+$/, '');
    const lower = clean.toLowerCase();
    if (
      clean.length >= 2 &&
      !seen.has(lower) &&
      !['The', 'And', 'For', 'With', 'Built', 'Using', 'That', 'This', 'Role', 'Responsibilities'].includes(clean)
    ) {
      seen.add(lower);
      deduped.push(clean);
    }
    if (deduped.length >= 50) break;
  }

  return deduped;
}

export function extractLocalResumeContext({ resumeText = '', jobText = '', jobUrl = '' }) {
  const combined = `${resumeText}\n${jobText}`;
  const deduped = extractContextKeywords(combined);
  const terms = deduped.length ? deduped : ['React', 'Node.js', 'PostgreSQL', 'Docker', 'latency', 'Sarvam'];

  const customQuestions = [
    {
      id: 'tailored-pitch-doc',
      category: '60-Second Pitch / Explain Your Idea',
      title: 'Core Pitch From Uploaded Notes',
      prompt: `Looking at your background (${terms.slice(0, 3).join(', ')}), summarize the core problem and measurable impact in 45 seconds.`,
      roleFocus: 'Lead with problem + outcome before listing implementation stack.',
      sampleRaw:
        `So basically matlab regarding ${terms[0] || 'this work'}, I built the workflow and actually toh latency dropped nicely.`,
      sampleClean:
        `Using ${terms.slice(0, 2).join(' and ') || 'our stack'}, I built the core workflow and delivered measurable latency improvements.`,
    },
    {
      id: 'tailored-tradeoff-doc',
      category: 'Campus Placement',
      title: `Technical Tradeoff: ${terms[0] || 'Architecture'}`,
      prompt: `In your work with ${terms.slice(0, 2).join(' and ')}, what was the toughest constraint or bottleneck you solved?`,
      roleFocus: 'State bottleneck, concrete change, and before/after metric.',
      sampleRaw:
        `Actually during load testing on ${terms[0] || 'the service'}, matlab we hit stalls and toh adding caching fixed it.`,
      sampleClean:
        `During load testing on ${terms[0] || 'the service'}, request stalls spiked under concurrency until targeted caching restored p95 latency.`,
    },
    {
      id: 'tailored-stakeholder-doc',
      category: jobUrl || jobText ? 'US Client Standup' : 'Tough Everyday Conversation',
      title: 'Aligning Stakeholders Under Pressure',
      prompt: `You are asked to justify your timeline or priority on ${terms[1] || terms[0] || 'your current project'}. Give a clear 45-second stance.`,
      roleFocus: 'Clear recommendation first, tradeoff second, concrete next step third.',
      sampleRaw:
        'Honestly I feel we need more time, bas actually testing needs two days so can we adjust Friday?',
      sampleClean:
        'Shipping cleanly requires 48 hours of regression verification; I recommend locking core scope today and confirming sign-off by Friday noon.',
    },
  ];

  return {
    mode: 'local-fallback',
    dictionaryContext: terms.slice(0, 50),
    summary: `Extracted ${terms.length} Sarvam keyterms (${terms.slice(0, 5).join(', ')}) and 3 tailored drills.`,
    customQuestions,
  };
}
