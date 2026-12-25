export const SCENARIO_CATEGORIES = [
  'Campus Placement',
  'US Client Standup',
  'HR Behavioral',
  'Salary & Rate Negotiation',
  '60-Second Pitch / Explain Your Idea',
  'Tough Everyday Conversation',
  'Multilingual / Code-Mixed Confidence',
];

export const LANGUAGES = [
  { code: 'codemix', label: 'EN + Hinglish (Code-Mix)' },
  { code: 'en-IN', label: 'Indian English' },
  { code: 'hi-IN', label: 'Hindi' },
  { code: 'ta-IN', label: 'Tamil + English' },
  { code: 'te-IN', label: 'Telugu + English' },
  { code: 'kn-IN', label: 'Kannada + English' },
  { code: 'bn-IN', label: 'Bengali + English' },
  { code: 'mr-IN', label: 'Marathi + English' },
  { code: 'gu-IN', label: 'Gujarati + English' },
  { code: 'ml-IN', label: 'Malayalam + English' },
  { code: 'pa-IN', label: 'Punjabi + English' },
  { code: 'od-IN', label: 'Odia + English' },
];

export const V4_SPEAKERS = [
  { id: 'simran_en_customer', label: 'Simran · Clear English Coach' },
  { id: 'shubh_enhi_companion', label: 'Shubh · Bilingual Hinglish Coach' },
  { id: 'dev_en_conversational', label: 'Dev · Direct Engineering Lead' },
  { id: 'sanchita_hi_interview', label: 'Sanchita · Interviewer Persona' },
  { id: 'ishita_enhi_customer_expressive', label: 'Ishita · Expressive Hinglish Probe' },
  { id: 'rohan_en_recovery', label: 'Rohan · Calm Negotiation Counterpart' },
  { id: 'arnab_bn_conversation', label: 'Arnab · Bengali Conversational' },
  { id: 'gokul_ta_narration', label: 'Gokul · Tamil Clarity Coach' },
  { id: 'kavitha_te_conversation', label: 'Kavitha · Telugu Conversational' },
  { id: 'chaitra_kn_conversation', label: 'Chaitra · Kannada Conversational' },
  { id: 'ishita_mr_conversational', label: 'Ishita · Marathi Conversational' },
  { id: 'pooja_gu_conversational', label: 'Pooja · Gujarati Conversational' },
  { id: 'anand_pa_conversation', label: 'Anand · Punjabi Conversational' },
];

export const SCENARIOS = [
  {
    id: 'salary-negotiation',
    category: 'Salary & Rate Negotiation',
    group: 'Everyday',
    targetSec: 45,
    tags: ['salary', 'offer', 'compensation', 'ctc', 'raise', 'freelance rate'],
    title: 'Anchor Your Target Offer Without Hedging',
    prompt: 'We are excited to extend an offer at 18 LPA base. What compensation were you targeting?',
    roleFocus: 'Thank warmly, state your researched target first, and tie it to 1 concrete outcome.',
    sampleDurationSec: 38,
    sampleRaw:
      'Uh hi, actually thank you so much for the offer, matlab I really enjoyed talking to the engineering team. Bas I was checking market bands and yaar given my distributed payments work, like, could we move closer to 24 LPA base?',
    sampleClean:
      'Thank you for extending the offer. Based on my three years scaling payments APIs and cutting checkout latency by 38 percent, I am targeting 24 LPA base and ready to sign this week once we align there.',
    sampleFreezes: [
      { startSec: 11.4, durationSec: 1.9 },
      { startSec: 23.2, durationSec: 1.6 },
    ],
    sampleWords: [
      { text: 'Uh', start: 0.4, end: 0.8 },
      { text: 'actually', start: 1.5, end: 2.2 },
      { text: 'matlab', start: 7.4, end: 8.1 },
      { text: 'Bas', start: 14.2, end: 14.8 },
      { text: 'yaar', start: 17.5, end: 18.2 },
      { text: 'like', start: 21.3, end: 21.9 },
    ],
  },
  {
    id: 'sixty-second-pitch',
    category: '60-Second Pitch / Explain Your Idea',
    group: 'Everyday',
    targetSec: 45,
    tags: ['pitch', 'founder', 'demo', 'product', 'startup', 'elevator pitch'],
    title: 'Explain Your Idea Without Jargon Drift',
    prompt: 'You have 45 seconds in a room of builders: what problem are you solving and why does it matter?',
    roleFocus: 'Hook with who hurts in 5 seconds, explain the mechanism, and share proof.',
    sampleDurationSec: 35,
    sampleRaw:
      'So basically what we are building is, you know, like an AI clarity coach. Actually matlab people freeze in interviews or meetings, and toh we record 45 seconds and highlight where they rambled.',
    sampleClean:
      'Qualified professionals lose high-stakes conversations when early hesitation hides their real ability. Fluency Mirror records 45 seconds blind, maps every filler and pause onto your audio waveform, and lets you hear the tightened 30-second version in your own cloned voice.',
    sampleFreezes: [{ startSec: 15.8, durationSec: 2.1 }],
    sampleWords: [
      { text: 'So', start: 0.3, end: 0.7 },
      { text: 'basically', start: 0.9, end: 1.7 },
      { text: 'like', start: 5.1, end: 5.5 },
      { text: 'Actually', start: 10.6, end: 11.4 },
      { text: 'matlab', start: 11.6, end: 12.2 },
      { text: 'toh', start: 19.2, end: 19.8 },
    ],
  },
  {
    id: 'tough-everyday-convo',
    category: 'Tough Everyday Conversation',
    group: 'Everyday',
    targetSec: 45,
    tags: ['manager', 'boundary', 'deadline', 'scope', 'pushback', 'weekend'],
    title: 'Push Back Calmly on Scope or Requests',
    prompt:
      'A manager or client asks for an extra weekend deliverable on top of an already packed deadline. Push back clearly.',
    roleFocus: 'Acknowledge priority calmly, present exact tradeoff options, and confirm one path.',
    sampleDurationSec: 34,
    sampleRaw:
      'Uh honestly I want to help, bas actually my weekend schedule already has the auth migration which needs eight hours. Toh matlab can we maybe push the reporting dashboard to Tuesday?',
    sampleClean:
      'I can complete the auth migration first, though both deliverables cannot ship cleanly before Monday without risking regressions. If we deploy auth tonight and schedule the reporting dashboard for Tuesday noon, both stay reliable.',
    sampleFreezes: [{ startSec: 10.4, durationSec: 1.7 }],
    sampleWords: [
      { text: 'Uh', start: 0.3, end: 0.7 },
      { text: 'honestly', start: 0.8, end: 1.6 },
      { text: 'bas', start: 6.8, end: 7.3 },
      { text: 'actually', start: 7.5, end: 8.2 },
      { text: 'Toh', start: 18.4, end: 19.0 },
      { text: 'matlab', start: 19.2, end: 19.8 },
    ],
  },
  {
    id: 'landlord-medical-clarify',
    category: 'Tough Everyday Conversation',
    group: 'Everyday',
    targetSec: 45,
    tags: ['landlord', 'deposit', 'doctor', 'family', 'rent', 'hospital', 'boundary'],
    title: 'Hold Firm With a Landlord, Clinic, or Request',
    prompt:
      'Your landlord or a billing desk is charging an unexpected fee on checkout. Ask for a clear breakdown and hold your boundary calmly.',
    roleFocus: 'State the exact agreement upfront, avoid apologetic filler, and request one clear resolution.',
    sampleDurationSec: 33,
    sampleRaw:
      'Actually uncle, matlab look I really appreciate the building stay, bas like our rental agreement clearly mentioned painting is normal wear and tear, toh yaar deduct karna 15000 deposit seems unfair right?',
    sampleClean:
      'Our signed rental agreement excludes normal wear and tear from painting deductions. Since I returned the flat on schedule with zero structural damage, please release the full 15,000 rupee deposit today.',
    sampleFreezes: [{ startSec: 12.6, durationSec: 1.8 }],
    sampleWords: [
      { text: 'Actually', start: 0.3, end: 0.9 },
      { text: 'matlab', start: 2.1, end: 2.7 },
      { text: 'bas', start: 7.2, end: 7.7 },
      { text: 'like', start: 8.1, end: 8.5 },
      { text: 'toh', start: 16.4, end: 16.9 },
      { text: 'yaar', start: 17.1, end: 17.7 },
    ],
  },
  {
    id: 'multilingual-confidence',
    category: 'Multilingual / Code-Mixed Confidence',
    group: 'Everyday',
    targetSec: 45,
    tags: ['hinglish', 'hindi', 'marathi', 'regional', 'codemix', 'bilingual'],
    title: 'Keep Hinglish Clear Without Crutch Bridges',
    prompt:
      'Explain why voice-first workflows help regional users abandon long English web forms.',
    roleFocus: 'Keep regional context natural while eliminating filler bridges like matlab and toh.',
    sampleDurationSec: 37,
    sampleRaw:
      'Dekho, problem kya hai ki, matlab users in tier-two towns samjhte nahi hain long English forms. Toh basically jab humne Hindi aur Marathi voice intake lagaya, yaar completion tripled.',
    sampleClean:
      'Users in regional clinics regularly abandon long English web forms mid-way. Once we replaced forms with guided Hindi and Marathi voice prompts, completed check-ins tripled within three weeks.',
    sampleFreezes: [{ startSec: 14.0, durationSec: 1.8 }],
    sampleWords: [
      { text: 'Dekho', start: 0.4, end: 1.0 },
      { text: 'matlab', start: 3.1, end: 3.7 },
      { text: 'Toh', start: 10.5, end: 11.0 },
      { text: 'basically', start: 11.2, end: 12.1 },
      { text: 'yaar', start: 21.0, end: 21.6 },
    ],
  },
  {
    id: 'regional-english-bridge',
    category: 'Multilingual / Code-Mixed Confidence',
    group: 'Everyday',
    targetSec: 45,
    tags: ['tamil', 'telugu', 'kannada', 'bengali', 'hindi', 'translation', 'recap'],
    title: 'Recap a Regional Customer Call in Clear English',
    prompt:
      'Summarize what a regional vendor or customer asked for in Hindi/Tamil so an English-speaking team knows what to approve today.',
    roleFocus: 'Give the decision ask in sentence 1, state exact INR/time constraints, and avoid "matlab" bridges.',
    sampleDurationSec: 36,
    sampleRaw:
      'So actually the vendor in Pune said ki, matlab raw material dispatch wait karega Friday tak unless we clear 40 percent advance. Toh basically he needs confirmation by 3 PM today.',
    sampleClean:
      'The Pune vendor cannot dispatch materials until we clear a 40 percent advance. They need written approval by 3 PM today to keep Friday delivery on track.',
    sampleFreezes: [{ startSec: 13.8, durationSec: 1.7 }],
    sampleWords: [
      { text: 'So', start: 0.3, end: 0.7 },
      { text: 'actually', start: 0.9, end: 1.6 },
      { text: 'matlab', start: 4.5, end: 5.1 },
      { text: 'Toh', start: 18.2, end: 18.7 },
      { text: 'basically', start: 19.0, end: 19.8 },
    ],
  },
  {
    id: 'placement-project',
    category: 'Campus Placement',
    group: 'Career',
    targetSec: 45,
    tags: ['campus', 'placement', 'internship', 'project', 'interview'],
    title: 'Explain Final-Year Project (Non-Technical)',
    prompt: 'Explain your final-year project to a hiring manager in 45 seconds without losing the thread.',
    roleFocus: 'Lead with what problem it solves and measured outcome before naming frameworks.',
    sampleDurationSec: 36,
    sampleRaw:
      'So basically hi sir, actually my final year project is on campus clinic queue management. Matlab students wait 45 minutes so toh we built like a web app using React and Node and basically it sends SMS alerts so waiting time dropped by 60 percent.',
    sampleClean:
      'My final-year project is a campus clinic queue web app built with React and Node. It sends automated SMS turn alerts, cutting student wait times from 45 minutes by 60 percent.',
    sampleFreezes: [{ startSec: 11.2, durationSec: 1.5 }],
    sampleWords: [
      { text: 'So', start: 0.3, end: 0.6 },
      { text: 'basically', start: 0.8, end: 1.4 },
      { text: 'actually', start: 2.1, end: 2.7 },
      { text: 'matlab', start: 7.4, end: 8.1 },
      { text: 'toh', start: 14.2, end: 14.7 },
    ],
  },
  {
    id: 'client-standup',
    category: 'US Client Standup',
    group: 'Career',
    targetSec: 45,
    tags: ['standup', 'agile', 'blocker', 'engineering', 'client'],
    title: 'Daily Standup Update With Blocker',
    prompt: 'Give your 45-second status update on a delayed payment API integration and your next step.',
    roleFocus: 'Metric-first: state what shipped, exact blocker, and revised ETA in first 5 seconds.',
    sampleDurationSec: 32,
    sampleRaw:
      'Good morning everyone, umm actually yesterday I was working on the webhook handler. Toh basically there was a signature mismatch error in staging, matlab I am verifying key rotation today and by 4 PM IST I will push the fix.',
    sampleClean:
      'Yesterday I completed the webhook handler locally; staging is blocked on a signature mismatch. I am verifying key rotation now and will deploy the verified fix by 4 PM IST.',
    sampleFreezes: [{ startSec: 12.1, durationSec: 1.6 }],
    sampleWords: [
      { text: 'umm', start: 1.4, end: 1.9 },
      { text: 'actually', start: 2.1, end: 2.8 },
      { text: 'Toh', start: 8.5, end: 9.0 },
      { text: 'basically', start: 9.2, end: 9.9 },
      { text: 'matlab', start: 14.8, end: 15.4 },
    ],
  },
  {
    id: 'hr-conflict',
    category: 'HR Behavioral',
    group: 'Career',
    targetSec: 45,
    tags: ['hr', 'behavioral', 'star', 'conflict', 'production', 'bug'],
    title: 'Production Bug Right Before Release (STAR)',
    prompt: 'Describe a time a feature broke right before a deadline and how you resolved it.',
    roleFocus: 'Structured STAR: 1 sentence Situation, 2 sentences Action, 1 measurable Result.',
    sampleDurationSec: 39,
    sampleRaw:
      'Actually during my internship, like two hours before demo, our dashboard API started timing out. Yaar everyone panicked, toh I checked the Postgres query logs, added a composite index on user_id, and basically latency went from 4 seconds to 180 milliseconds.',
    sampleClean:
      'Two hours before an internship demo, our dashboard API began timing out under load. I inspected PostgreSQL query plans, added a composite index on user_id, and dropped endpoint latency from 4 seconds to 180 milliseconds.',
    sampleFreezes: [{ startSec: 14.1, durationSec: 1.5 }],
    sampleWords: [
      { text: 'Actually', start: 0.3, end: 0.9 },
      { text: 'like', start: 3.3, end: 3.8 },
      { text: 'Yaar', start: 9.1, end: 9.6 },
      { text: 'toh', start: 15.8, end: 16.4 },
      { text: 'basically', start: 22.1, end: 22.8 },
    ],
  },
];
