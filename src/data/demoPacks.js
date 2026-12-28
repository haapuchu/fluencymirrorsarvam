// Pre-generated genuine Sarvam AI demo snapshots for instant zero-mic Sample Mode.
// Live mic recordings and manual edits always call the live Express /api/sarvam/* routes.
export const DEMO_PACKS = {
  "placement-project": {
    "id": "placement-project",
    "generatedWith": "Sarvam AI",
    "attempt1Analysis": {
      "mode": "sarvam-105b",
      "durationSec": 20.8,
      "timeToPointSec": 4.5,
      "timeToPointVerdict": "Lead buried in 4.5s of fluff and fillers",
      "crutchCount": 6,
      "freezeCount": 1,
      "crutchesPerMin": 17.3,
      "wordCount": 45,
      "wordsPerMin": 130,
      "events": [
        {
          "id": "filler-basically-2",
          "word": "basically",
          "kind": "filler",
          "suggestion": "cut filler",
          "timestampSec": 0.3,
          "timestampSource": "saaras_word"
        },
        {
          "id": "filler-actually-4",
          "word": "actually",
          "kind": "filler",
          "suggestion": "cut filler",
          "timestampSec": 1.9,
          "timestampSource": "saaras_word"
        },
        {
          "id": "freeze-0",
          "word": "silence (1.5s)",
          "kind": "freeze",
          "suggestion": "breathe cleanly in <0.5s",
          "timestampSec": 6.9,
          "durationSec": 1.5,
          "timestampSource": "audio_worklet"
        },
        {
          "id": "hinglish-matlab-0",
          "word": "Matlab",
          "kind": "hinglish",
          "suggestion": "that means",
          "timestampSec": 8.6,
          "timestampSource": "saaras_word"
        },
        {
          "id": "hinglish-toh-1",
          "word": "toh",
          "kind": "hinglish",
          "suggestion": "so",
          "timestampSec": 11.1,
          "timestampSource": "saaras_word"
        },
        {
          "id": "filler-like-5",
          "word": "like",
          "kind": "filler",
          "suggestion": "cut filler",
          "timestampSec": 12.3,
          "timestampSource": "saaras_word"
        },
        {
          "id": "filler-basically-3",
          "word": "basically",
          "kind": "filler",
          "suggestion": "cut filler",
          "timestampSec": 15.7,
          "timestampSource": "saaras_word"
        }
      ],
      "wordTimestamps": [
        {
          "text": "So",
          "start": 0,
          "end": 0.31
        },
        {
          "text": "basically",
          "start": 0.31,
          "end": 1.09
        },
        {
          "text": "actually",
          "start": 1.92,
          "end": 2.51
        },
        {
          "text": "matlab",
          "start": 8.55,
          "end": 9.17
        },
        {
          "text": "toh",
          "start": 11.05,
          "end": 11.29
        },
        {
          "text": "like",
          "start": 12.35,
          "end": 12.63
        },
        {
          "text": "basically",
          "start": 15.7,
          "end": 16.48
        }
      ],
      "anchorBeats": [
        "Lead: My final-year project is a campus clinic queue web app built with React and Node.",
        "Proof: It sends automated SMS turn alerts.",
        "Impact: This cut student wait times from 45 minutes by 60 percent."
      ],
      "tightenedScript": "My final-year project is a campus clinic queue web app built with React and Node. It sends automated SMS turn alerts. This cut student wait times from 45 minutes by 60 percent.",
      "roleFeedback": "For campus placements, open with the problem and the measured outcome immediately so the hiring manager sees impact before hearing the tech stack.",
      "prism": {
        "source": "sarvam_prism",
        "model": "sarvam-prism",
        "directness": {
          "score": 3.33,
          "confidence": 0.52,
          "label": "Moderate preamble"
        },
        "structure": {
          "score": 3.35,
          "confidence": 0.47,
          "label": "Loose structure"
        },
        "filler_control": {
          "score": 3,
          "confidence": 0.61,
          "label": "Frequent crutches"
        },
        "pressure_recovery": {
          "probability": 0.71,
          "recovered": true
        },
        "clarityScore": 66
      },
      "keytermCoverage": {
        "total": 0,
        "hitCount": 0,
        "hitRatePct": 0,
        "hitTerms": [],
        "missedTerms": []
      },
      "followUpQuestion": "What specific bottleneck in the old manual queue made the 45-minute wait necessary?",
      "tailoredQuestions": [
        "What specific bottleneck in the old manual queue made the 45-minute wait necessary?",
        "How did you validate the 60 percent drop in wait times during your testing phase?",
        "If you had to replace Node with another backend, which constraint would drive that decision?"
      ]
    },
    "attempt2Analysis": {
      "mode": "sarvam-105b",
      "durationSec": 14.1,
      "timeToPointSec": 2.1,
      "timeToPointVerdict": "Strong: problem and metric lead in 2s",
      "crutchCount": 0,
      "freezeCount": 0,
      "crutchesPerMin": 0,
      "wordCount": 31,
      "wordsPerMin": 132,
      "events": [],
      "wordTimestamps": [],
      "anchorBeats": [
        "Lead: My final-year project is a campus clinic queue web app built with React and Node",
        "Proof: It sends automated SMS turn alerts",
        "Impact: cutting student wait times from 45 minutes by 60 percent"
      ],
      "tightenedScript": "My final-year project is a campus clinic queue web app built with React and Node. It sends automated SMS turn alerts, cutting student wait times from 45 minutes by 60 percent. This solved the campus placement hiring manager problem of seeing clear, deployable impact fast.",
      "roleFeedback": "You lead with the problem and the measured outcome immediately, which is ideal for campus placements because it shows deployable impact before naming the stack.",
      "prism": {
        "source": "sarvam_prism",
        "model": "sarvam-prism",
        "directness": {
          "score": 3.99,
          "confidence": 0.49,
          "label": "Moderate preamble"
        },
        "structure": {
          "score": 4.01,
          "confidence": 0.5,
          "label": "Clear beats & close"
        },
        "filler_control": {
          "score": 4.92,
          "confidence": 0.96,
          "label": "Crisp phrasing"
        },
        "pressure_recovery": {
          "probability": 0.05,
          "recovered": false
        },
        "clarityScore": 70
      },
      "keytermCoverage": {
        "total": 0,
        "hitCount": 0,
        "hitRatePct": 0,
        "hitTerms": [],
        "missedTerms": []
      },
      "followUpQuestion": "Which specific React component handled the real-time queue state updates?",
      "tailoredQuestions": [
        "Which specific React component handled the real-time queue state updates?",
        "How did you test the SMS alert delivery reliability before deployment?",
        "What was the biggest integration challenge between the Node backend and the SMS provider?"
      ]
    },
    "dictate": {
      "notesText": "- Hi sir, my final year project is on campus clinic queue management.\n- Students wait 45 minutes, so we built a web app using React and Node.\n- It sends SMS alerts, so waiting time dropped by 60%.",
      "model": "dictate-v1-2026-11-11",
      "notice": "Sample preview · Pre-generated with Sarvam Dictate."
    },
    "secondOpinion": {
      "ok": true,
      "fallbackUsed": false,
      "model": "gemma4",
      "requestedModel": "gemma4",
      "strength": "Quantifiable impact on wait times.",
      "weakness": "Lacks explanation of the technical 'how' or personal contribution.",
      "openerRewrite": "I built a campus clinic queue web app using React and Node to automate SMS turn alerts.",
      "requestId": "20261228_5b93825f-734c-4d5a-aecc-2fc5531c9445",
      "notice": "Sample preview · Pre-generated with Sarvam Token Factory V2."
    },
    "translationHi": {
      "ok": true,
      "fallbackUsed": false,
      "model": "mayura:v1",
      "sourceLanguageCode": "en-IN",
      "targetLanguageCode": "hi-IN",
      "mode": "modern-colloquial",
      "outputScript": null,
      "translatedText": "मेरा final-year project एक campus clinic queue web app है जो React और Node के साथ बनाया गया है। यह automated SMS turn alerts भेजता है। इसने student wait times 45 minutes से 60 percent तक कम कर दिए।",
      "nativeText": "मेरा final-year project एक campus clinic queue web app है जो React और Node के साथ बनाया गया है। यह automated SMS turn alerts भेजता है। इसने student wait times 45 minutes से 60 percent तक कम कर दिए।",
      "translatedBeats": [
        "Lead: मेरा final-year project एक campus clinic queue web app है जो React और Node के साथ बनाया गया है।",
        "Proof: यह automated SMS turn alerts भेजता है।",
        "Impact: इस cut से student wait times 45 minutes से 60 percent तक कम हो गए।"
      ],
      "recommendedSpeaker": "shubh_enhi_companion",
      "requestId": "20261228_3d850259-d7d8-43e8-b355-ceec4d503195",
      "notice": "Sample preview · Pre-generated with Mayura Translate."
    },
    "translationHiAudioUrl": "/assets/samples/probes/placement-project-hi.mp3",
    "probeAudioUrls": [
      "/assets/samples/probes/placement-project-probe-1.mp3",
      "/assets/samples/probes/placement-project-probe-2.mp3",
      "/assets/samples/probes/placement-project-probe-3.mp3"
    ]
  },
  "salary-negotiation": {
    "id": "salary-negotiation",
    "generatedWith": "Sarvam AI",
    "attempt1Analysis": {
      "mode": "sarvam-105b",
      "durationSec": 19.2,
      "timeToPointSec": 9.2,
      "timeToPointVerdict": "Point delayed by 9s of fillers",
      "crutchCount": 6,
      "freezeCount": 1,
      "crutchesPerMin": 18.8,
      "wordCount": 41,
      "wordsPerMin": 128,
      "events": [
        {
          "id": "filler-uh-5",
          "word": "Uh",
          "kind": "filler",
          "suggestion": "cut filler",
          "timestampSec": 0,
          "timestampSource": "estimated"
        },
        {
          "id": "filler-actually-3",
          "word": "actually",
          "kind": "filler",
          "suggestion": "cut filler",
          "timestampSec": 1.4,
          "timestampSource": "saaras_word"
        },
        {
          "id": "hinglish-matlab-0",
          "word": "matlab",
          "kind": "hinglish",
          "suggestion": "that means",
          "timestampSec": 3.6,
          "timestampSource": "saaras_word"
        },
        {
          "id": "freeze-0",
          "word": "silence (1.9s)",
          "kind": "freeze",
          "suggestion": "breathe cleanly in <0.5s",
          "timestampSec": 7.2,
          "durationSec": 1.9,
          "timestampSource": "audio_worklet"
        },
        {
          "id": "hinglish-bas-2",
          "word": "Bas",
          "kind": "hinglish",
          "suggestion": "just",
          "timestampSec": 9.2,
          "timestampSource": "saaras_word"
        },
        {
          "id": "hinglish-yaar-1",
          "word": "yaar",
          "kind": "hinglish",
          "suggestion": "(drop)",
          "timestampSec": 12.6,
          "timestampSource": "saaras_word"
        },
        {
          "id": "filler-like-4",
          "word": "like",
          "kind": "filler",
          "suggestion": "cut filler",
          "timestampSec": 15.3,
          "timestampSource": "saaras_word"
        }
      ],
      "wordTimestamps": [
        {
          "text": "actually",
          "start": 1.45,
          "end": 1.93
        },
        {
          "text": "matlab",
          "start": 3.57,
          "end": 4.13
        },
        {
          "text": "Bas",
          "start": 9.2,
          "end": 9.9
        },
        {
          "text": "yaar",
          "start": 12.62,
          "end": 13
        },
        {
          "text": "like",
          "start": 15.31,
          "end": 15.71
        }
      ],
      "anchorBeats": [
        "Lead: Thank you for extending the offer",
        "Proof: Based on my three years scaling payments APIs and cutting checkout latency by 38 percent",
        "Impact: I am targeting 24 LPA base and ready to sign this week once we align there"
      ],
      "tightenedScript": "Thank you for extending the offer. Based on my three years scaling payments APIs and cutting checkout latency by 38 percent, I am targeting 24 LPA base. I am ready to sign this week once we align there.",
      "roleFeedback": "State your researched target and concrete outcome within the first five seconds to keep the negotiation momentum strong.",
      "prism": {
        "source": "sarvam_prism",
        "model": "sarvam-prism",
        "directness": {
          "score": 3.08,
          "confidence": 0.52,
          "label": "Moderate preamble"
        },
        "structure": {
          "score": 3.3,
          "confidence": 0.36,
          "label": "Loose structure"
        },
        "filler_control": {
          "score": 2.83,
          "confidence": 0.56,
          "label": "Frequent crutches"
        },
        "pressure_recovery": {
          "probability": 0.7,
          "recovered": true
        },
        "clarityScore": 63
      },
      "keytermCoverage": {
        "total": 0,
        "hitCount": 0,
        "hitRatePct": 0,
        "hitTerms": [],
        "missedTerms": []
      },
      "followUpQuestion": "Can you share the compensation bands for similar payments roles?",
      "tailoredQuestions": [
        "Can you share the compensation bands for similar payments roles?",
        "Is the 24 LPA base flexible, or is there a hard ceiling?",
        "What additional components can bridge the gap if base is capped?"
      ]
    },
    "attempt2Analysis": {
      "mode": "sarvam-105b",
      "durationSec": 13.1,
      "timeToPointSec": 5.8,
      "timeToPointVerdict": "Strong start; lead lands in under 6s",
      "crutchCount": 0,
      "freezeCount": 0,
      "crutchesPerMin": 0,
      "wordCount": 37,
      "wordsPerMin": 169,
      "events": [],
      "wordTimestamps": [],
      "anchorBeats": [
        "Lead: Thank you for extending the offer",
        "Proof: Based on my three years scaling payments APIs and cutting checkout latency by 38 percent",
        "Impact: I am targeting 24 LPA base and ready to sign this week once we align there"
      ],
      "tightenedScript": "Thank you for extending the offer. Based on my three years scaling payments APIs and cutting checkout latency by 38 percent, I am targeting 24 LPA base. I am ready to sign this week once we align there.",
      "roleFeedback": "You lead with warmth and state your researched target immediately, which fits the negotiation frame perfectly; just trim the final clause to keep the close crisp.",
      "prism": {
        "source": "sarvam_prism",
        "model": "sarvam-prism",
        "directness": {
          "score": 3.01,
          "confidence": 0.7,
          "label": "Moderate preamble"
        },
        "structure": {
          "score": 4.04,
          "confidence": 0.74,
          "label": "Clear beats & close"
        },
        "filler_control": {
          "score": 4.9,
          "confidence": 0.95,
          "label": "Crisp phrasing"
        },
        "pressure_recovery": {
          "probability": 0.05,
          "recovered": false
        },
        "clarityScore": 65
      },
      "keytermCoverage": {
        "total": 0,
        "hitCount": 0,
        "hitRatePct": 0,
        "hitTerms": [],
        "missedTerms": []
      },
      "followUpQuestion": "Can we bridge the gap between 18 LPA and 24 LPA base?",
      "tailoredQuestions": [
        "Can we bridge the gap between 18 LPA and 24 LPA base?",
        "Is the 38 percent latency reduction part of the performance review criteria for the new role?",
        "What is the latest date you need my signed acceptance?"
      ]
    },
    "dictate": {
      "notesText": "- Hi.\n- Thank you so much for the offer.\n- मतलब I really enjoyed talking to the engineering team.\n- I was checking market bands and यार given my distributed payments work, could we move closer to 24 LPA base?",
      "model": "dictate-v1-2026-11-11",
      "notice": "Sample preview · Pre-generated with Sarvam Dictate."
    },
    "secondOpinion": {
      "ok": true,
      "fallbackUsed": false,
      "model": "gemma4",
      "requestedModel": "gemma4",
      "strength": "Quantified impact with the 38 percent latency reduction.",
      "weakness": "Jumped to the number too quickly without establishing a value-based anchor first.",
      "openerRewrite": "Thank you for the offer. Given my track record scaling payments APIs and reducing checkout latency by 38 percent,",
      "requestId": "20261228_25344ebf-e1a6-4116-ad4b-585c6cea5c5a",
      "notice": "Sample preview · Pre-generated with Sarvam Token Factory V2."
    },
    "translationHi": {
      "ok": true,
      "fallbackUsed": false,
      "model": "mayura:v1",
      "sourceLanguageCode": "en-IN",
      "targetLanguageCode": "hi-IN",
      "mode": "modern-colloquial",
      "outputScript": null,
      "translatedText": "Offer extend करने के लिए thank you. मेरे तीन साल के scaling payments APIs और checkout latency को 38 percent तक कम करने के आधार पर, मैं 24 LPA base target कर रही हूँ। एक बार जब हम align हो जाएँगे, तो मैं इस week sign करने के लिए ready हूँ।",
      "nativeText": "Offer extend करने के लिए thank you. मेरे तीन साल के scaling payments APIs और checkout latency को 38 percent तक कम करने के आधार पर, मैं 24 LPA base target कर रही हूँ। एक बार जब हम align हो जाएँगे, तो मैं इस week sign करने के लिए ready हूँ।",
      "translatedBeats": [
        "Lead: Offer extend करने के लिए thank you",
        "Proof: मेरे तीन साल के scaling payments APIs और checkout latency को 38 percent तक कम करने के आधार पर",
        "Impact: मैं 24 LPA base पर target कर रही हूँ और जब हम align हो जाएँगे, तो मैं इस week sign करने के लिए ready हूँ"
      ],
      "recommendedSpeaker": "shubh_enhi_companion",
      "requestId": "20261228_2b5e0153-a9b5-488c-84c6-b8c5acf4ffb3",
      "notice": "Sample preview · Pre-generated with Mayura Translate."
    },
    "translationHiAudioUrl": "/assets/samples/probes/salary-negotiation-hi.mp3",
    "probeAudioUrls": [
      "/assets/samples/probes/salary-negotiation-probe-1.mp3",
      "/assets/samples/probes/salary-negotiation-probe-2.mp3",
      "/assets/samples/probes/salary-negotiation-probe-3.mp3"
    ]
  },
  "sixty-second-pitch": {
    "id": "sixty-second-pitch",
    "generatedWith": "Sarvam AI",
    "attempt1Analysis": {
      "mode": "sarvam-105b",
      "durationSec": 15.4,
      "timeToPointSec": 8.5,
      "timeToPointVerdict": "Point buried under 8.5s of filler and hesitation",
      "crutchCount": 6,
      "freezeCount": 1,
      "crutchesPerMin": 23.4,
      "wordCount": 33,
      "wordsPerMin": 129,
      "events": [
        {
          "id": "filler-basically-2",
          "word": "basically",
          "kind": "filler",
          "suggestion": "cut filler",
          "timestampSec": 0.2,
          "timestampSource": "saaras_word"
        },
        {
          "id": "filler-like-4",
          "word": "like",
          "kind": "filler",
          "suggestion": "cut filler",
          "timestampSec": 2.5,
          "timestampSource": "saaras_word"
        },
        {
          "id": "filler-you_know-5",
          "word": "you know",
          "kind": "filler",
          "suggestion": "cut filler",
          "timestampSec": 3.3,
          "timestampSource": "estimated"
        },
        {
          "id": "freeze-0",
          "word": "silence (2.1s)",
          "kind": "freeze",
          "suggestion": "breathe cleanly in <0.5s",
          "timestampSec": 4.7,
          "durationSec": 2.1,
          "timestampSource": "audio_worklet"
        },
        {
          "id": "filler-actually-3",
          "word": "Actually",
          "kind": "filler",
          "suggestion": "cut filler",
          "timestampSec": 6.9,
          "timestampSource": "saaras_word"
        },
        {
          "id": "hinglish-matlab-0",
          "word": "matlab",
          "kind": "hinglish",
          "suggestion": "that means",
          "timestampSec": 7.5,
          "timestampSource": "saaras_word"
        },
        {
          "id": "hinglish-toh-1",
          "word": "toh",
          "kind": "hinglish",
          "suggestion": "so",
          "timestampSec": 10.8,
          "timestampSource": "saaras_word"
        }
      ],
      "wordTimestamps": [
        {
          "text": "So",
          "start": 0.01,
          "end": 0.18
        },
        {
          "text": "basically",
          "start": 0.18,
          "end": 0.73
        },
        {
          "text": "like",
          "start": 2.49,
          "end": 2.78
        },
        {
          "text": "Actually",
          "start": 6.86,
          "end": 7.46
        },
        {
          "text": "matlab",
          "start": 7.47,
          "end": 7.83
        },
        {
          "text": "toh",
          "start": 10.77,
          "end": 11.23
        }
      ],
      "anchorBeats": [
        "Lead: Qualified people lose rooms when early fillers hide their craft.",
        "Proof: Fluency Mirror records 45 seconds blind, pins every stumble on your waveform, and plays your tightened version in your own cloned voice.",
        "Impact: It turns hidden stumbles into a clear, tightened version in your own voice."
      ],
      "tightenedScript": "Qualified people lose rooms when early fillers hide their craft. Fluency Mirror records 45 seconds blind, pins every stumble on your waveform, and plays your tightened version in your own cloned voice.",
      "roleFeedback": "In a 60-second pitch, lead with the pain point immediately rather than opening with setup phrases. Replacing Hinglish markers and silence freezes with direct claims will help builders grasp the mechanism faster.",
      "prism": {
        "source": "sarvam_prism",
        "model": "sarvam-prism",
        "directness": {
          "score": 2.79,
          "confidence": 0.51,
          "label": "Buried lead"
        },
        "structure": {
          "score": 2.42,
          "confidence": 0.58,
          "label": "Loose structure"
        },
        "filler_control": {
          "score": 2.85,
          "confidence": 0.67,
          "label": "Frequent crutches"
        },
        "pressure_recovery": {
          "probability": 0.66,
          "recovered": true
        },
        "clarityScore": 56
      },
      "keytermCoverage": {
        "total": 0,
        "hitCount": 0,
        "hitRatePct": 0,
        "hitTerms": [],
        "missedTerms": []
      },
      "followUpQuestion": "Which part of the interview or meeting freeze do you want to highlight first?",
      "tailoredQuestions": [
        "Which part of the interview or meeting freeze do you want to highlight first?",
        "How will you describe the waveform pin to a builder in one sentence?",
        "What proof will you share if the builder asks why 45 seconds matters?"
      ]
    },
    "attempt2Analysis": {
      "mode": "sarvam-105b",
      "durationSec": 10.5,
      "timeToPointSec": 0.8,
      "timeToPointVerdict": "Hook missing; starts with problem, not who hurts",
      "crutchCount": 0,
      "freezeCount": 0,
      "crutchesPerMin": 0,
      "wordCount": 32,
      "wordsPerMin": 183,
      "events": [],
      "wordTimestamps": [],
      "anchorBeats": [
        "Lead: Qualified people lose rooms when early fillers hide their craft",
        "Proof: Fluency Mirror records 45 seconds blind, pins every stumble on your waveform",
        "Impact: plays your tightened version in your own cloned voice"
      ],
      "tightenedScript": "Qualified people lose rooms because early fillers hide their craft. Fluency Mirror records 45 seconds blind, pins every stumble on your waveform, and plays your tightened version in your own cloned voice.",
      "roleFeedback": "Your pitch opens with the problem but skips the human hook that tells builders who is hurting in the first five seconds; add a direct stakeholder pain point immediately to match the 60-Second Pitch structure.",
      "prism": {
        "source": "sarvam_prism",
        "model": "sarvam-prism",
        "directness": {
          "score": 4,
          "confidence": 0.5,
          "label": "Direct opening (<5s)"
        },
        "structure": {
          "score": 3.21,
          "confidence": 0.4,
          "label": "Loose structure"
        },
        "filler_control": {
          "score": 4.91,
          "confidence": 0.95,
          "label": "Crisp phrasing"
        },
        "pressure_recovery": {
          "probability": 0.08,
          "recovered": false
        },
        "clarityScore": 66
      },
      "keytermCoverage": {
        "total": 0,
        "hitCount": 0,
        "hitRatePct": 0,
        "hitTerms": [],
        "missedTerms": []
      },
      "followUpQuestion": "What is the exact role or title of the qualified people who lose these rooms?",
      "tailoredQuestions": [
        "What is the exact role or title of the qualified people who lose these rooms?",
        "Can you name the specific early fillers that most often hide their craft in your recordings?",
        "How does the cloned voice playback change the listener's perception of the tightened version?"
      ]
    },
    "dictate": {
      "notesText": "- Basically what we are building is an AI clarity coach.\n- मतलब people freeze in interviews or meetings and तो we record 45 seconds and highlight where they rambled.",
      "model": "dictate-v1-2026-11-11",
      "notice": "Sample preview · Pre-generated with Sarvam Dictate."
    },
    "secondOpinion": {
      "ok": true,
      "fallbackUsed": false,
      "model": "gemma4",
      "requestedModel": "gemma4",
      "strength": "Clear, high-concept product utility with a distinct technical mechanism.",
      "weakness": "The problem statement is vague; 'lose rooms' and 'early fillers' lack immediate stakes for a builder audience.",
      "openerRewrite": "Qualified speakers lose opportunities when filler words mask their expertise.",
      "requestId": "20261228_afafb0f0-807f-4cab-8d11-d19a8f2f874d",
      "notice": "Sample preview · Pre-generated with Sarvam Token Factory V2."
    },
    "translationHi": {
      "ok": true,
      "fallbackUsed": false,
      "model": "mayura:v1",
      "sourceLanguageCode": "en-IN",
      "targetLanguageCode": "hi-IN",
      "mode": "modern-colloquial",
      "outputScript": null,
      "translatedText": "Qualified लोग rooms lose कर देते हैं जब early fillers उनकी craft hide कर देते हैं। Fluency Mirror 45 seconds तक blind record करता है, हर stumble को आपके waveform पर pin करता है, और आपके tightened version को आपके cloned voice में play करता है।",
      "nativeText": "Qualified लोग rooms lose कर देते हैं जब early fillers उनकी craft hide कर देते हैं। Fluency Mirror 45 seconds तक blind record करता है, हर stumble को आपके waveform पर pin करता है, और आपके tightened version को आपके cloned voice में play करता है।",
      "translatedBeats": [
        "Lead: Qualified लोग rooms lose कर देते हैं जब early fillers उनकी craft hide कर देते हैं।",
        "Proof: Fluency Mirror 45 seconds blind record करता है, आपके waveform पर हर stumble pin करता है, और आपके tightened version को आपके cloned voice में play करता है।",
        "Impact: यह hidden stumbles को आपके own voice में एक clear, tightened version में बदल देता है।"
      ],
      "recommendedSpeaker": "shubh_enhi_companion",
      "requestId": "20261228_49025561-e3a7-4ca5-9d9b-7ce905db1e1e",
      "notice": "Sample preview · Pre-generated with Mayura Translate."
    },
    "translationHiAudioUrl": "/assets/samples/probes/sixty-second-pitch-hi.mp3",
    "probeAudioUrls": [
      "/assets/samples/probes/sixty-second-pitch-probe-1.mp3",
      "/assets/samples/probes/sixty-second-pitch-probe-2.mp3",
      "/assets/samples/probes/sixty-second-pitch-probe-3.mp3"
    ]
  }
};
