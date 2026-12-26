# Fluency Mirror

**Spoken clarity under pressure — trained in 90 seconds a day, powered natively by Sarvam AI.**

Live Application: https://fluencymirrorsarvam.onrender.com/  
Hackathon Track: **Resolution 04 — Learn a New Skill** (with **Beta Testers** showcase powered by **Sarvam's latest TTS model**)

---

## Executive Summary

Fluency Mirror is a voice-first spoken clarity coach built for India's students, engineers, freelancers, and everyday professionals. In 90 seconds a day, it isolates why speakers lose high-stakes rooms — buried leads, unconscious code-mix fillers, and mid-sentence silence freezes — and fixes them through a closed-loop workflow where every step depends on a specialized Sarvam AI capability.

Unlike generic chat wrappers or Western accent graders, Sarvam AI is not an optional plug-in inside Fluency Mirror: it is the core infrastructure that listens to raw multilingual hesitations, clones the speaker's own voice to play back their clearest self, interrupts rambling in real time, conducts stateful counterpart sparring, and grades improvement with calibrated non-hallucinating rubrics.

---

## The Problem: Why Smart Speakers Lose High-Stakes Rooms

Millions of capable Indian professionals fail interviews, client escalations, pitch meetings, and salary negotiations — not from a lack of domain knowledge, but from **spoken friction under time pressure**:

1. **Burying the Lead:** Spending 12 to 18 seconds on nervous greetings and background context before answering the actual question.
2. **Code-Mix Crutches & Verbal Hesitation:** Unconsciously inserting bilingual fillers (*"basically"*, *"actually"*, *"matlab"*, *"yaar"*, *"toh"*) when translating rapid thoughts between an Indian language and English under stress.
3. **Acoustic Freezes in Real Environments:** Freezing silently for over a second mid-sentence, or practicing softly late at night in shared hostels where standard browser recording pipelines drop or smooth over silence.
4. **The Teleprompter Trap of Existing Tools:** Live transcription UIs let users watch and edit text while talking, hiding real speaking habits. Meanwhile, generic LLM coaches either hallucinate uncalibrated `"7/10"` praise, rewrite scripts using fabricated numbers the speaker never said, or play model answers in unfamiliar foreign voices.

---

## The Solution: The 90-Second Closed Coaching Loop

Fluency Mirror breaks the problem into a repeatable daily training cycle designed around three principles — **never critique accent**, **never invent facts**, and **prove progress with measurable before/after deltas**:

1. **Blind Capture (45s):** The user speaks with live transcripts completely hidden so they confront their real cadence. A dedicated `16 kHz` mono PCM WAV `AudioWorklet` ([`public/pcm-worklet.js`](public/pcm-worklet.js)) captures raw audio with **Hostel Whisper Mode (`3.2x` software gain)**, logs silence freezes `>1.2s`, and optionally triggers **"Cut Me Off"** spoken interruptions if the user stalls past `15s` or freezes past `2.4s`.
2. **Diagnostic Mirror & "Hear Your Crisp Self":** The spoken recording aligns verbatim speech above a tightened 30-second version on an interactive waveform, pairing clickable **3-second stumble replay** markers with **Sarvam Instant Voice Cloning** so the user hears their tighter answer **in their own voice**, alongside **3 Anchor Beats**, **Mayura Cross-Lingual** translations, **Sarvam Dictate** bullet notes, and **Token Factory** open-weight critiques.
3. **Attempt 2 Re-Speak & Live 3-Turn Voice Agent:** The user re-speaks from 3 Anchor Beats (or enters a 3-round **Live Counterpart Voice Agent** call) and unlocks calibrated **Sarvam Prism** Before/After deltas and downloadable 2x editorial share cards (`/share/:id`).

---

## Why Sarvam AI Is Essential to Every Step

Fluency Mirror runs natively on the official `sarvamai` SDK (`^1.1.27-alpha.1` against `https://api.sarvam.ai`). Every Sarvam service solves a distinct technical bottleneck that no single model could handle alone:

### 1. Exposing Real Stumbles & Multilingual Fillers — **Saaras (`saaras:v4`)**
- **Bottleneck Solved:** Standard ASR auto-polishes stumbles ("um", "matlab", partial restarts), hiding the exact speech habits users need to eliminate, and frequently mishears Indian proper nouns or domain jargon.
- **How Fluency Mirror Uses It:** [`transcribeSpeechSarvam`](server/lib/sarvam.js) executes parallel dual-mode transcription (`verbatim` + `codemix`/`transcribe`) via `client.speechToText.transcribe` alongside a WebSocket streaming helper (`client.speechToTextStreaming.connect`). Requesting `timestamp_granularity: "word"` and injecting up to `50` user-extracted `keyterms` maps every Latin or Devanagari crutch (`matlab`, `yaar`, `मतलब`, `बेसिकली`) onto interactive waveform timestamps (`POST /api/sarvam/stt`).

### 2. Letting Speakers Hear Their Confident Self — **Instant Voice Cloning (Beta) / Content Studio**
- **Bottleneck Solved:** Reading a better script on screen or hearing an unfamiliar synthetic narrator rarely transfers to spoken muscle memory; speakers internalize pacing and cadence dramatically faster when they hear *their own voice* deliver the tightened version.
- **How Fluency Mirror Uses It:** [`cloneAndSpeakSarvam`](server/lib/sarvam.js) uses RMS voice-activity windowing in [`server/lib/wavHelper.js`](server/lib/wavHelper.js) to strip dead silence from Attempt 1's 16 kHz WAV recording, clones the user's vocal timbre via `client.voiceCloning.createVoice`, and synthesizes the tightened 30-second script via `client.voiceCloning.convert` (`POST /api/sarvam/voice-clone`). An interactive `Compare: Raw -> Cloned` switcher lets speakers A/B test their raw ramble against their cloned self across 13 supported languages, falling back gracefully to `bulbul:v4-flash` if mic audio is too brief or noisy.

### 3. Simulating Real-Time Pressure & Accurate Jargon — **Bulbul TTS & Pronunciation Dictionary**
- **Bottleneck Solved:** Polite silence rewards rambling. Real interviewers, clients, and landlords interrupt when speakers bury the point, and mispronounced Indian names or acronyms break immersion.
- **How Fluency Mirror Uses It:** [`synthesizeSpeechSarvam`](server/lib/sarvam.js) and `streamSpeechSarvam` run `bulbul:v4-flash` and **Sarvam's latest TTS model** (`client.textToSpeech.convert` & `convertStream`) using explicit native v4 speaker personas (`simran_en_customer`, `shubh_enhi_companion`, `dev_en_conversational`, `rohan_en_recovery`, `gokul_ta_narration`, `kavitha_te_conversation`, etc.). Bulbul speaks live **"Cut Me Off"** interruptions (`POST /api/sarvam/interrupt`), counterpart follow-up probes, and localized drill prompts — enhanced by **Pronunciation Dictionary** (`POST /text-to-speech/pronunciation-dictionary`), which creates synced `p_*` phonetic dictionaries (`Sarvam`, `Saaras`, `LPA`, plus custom user rules) passed as `dict_id`.

### 4. Stateful Back-and-Forth Sparring Under Pressure — **Voice Agents**
- **Bottleneck Solved:** Practicing monologues only solves half of real communication; speakers still crumble when a counterpart pushes back specifically on a weak claim or missing metric.
- **How Fluency Mirror Uses It:** [`runVoiceAgentTurn`](server/lib/voiceAgent.js) (`POST /api/sarvam/voice-agent/turn`) and [`VoiceAgentSparring.jsx`](src/components/VoiceAgentSparring.jsx) combine `saaras:v4` audio transcription, stateful multi-turn `sarvam-105b-conversations` rebuttal generation (`chatMultiTurnSarvam`), custom `dict_id` Bulbul audio synthesis, and end-of-call `Sarvam Prism` scoring across 3 escalating live rounds (Compensation Partner, Seed Investor, US Staff PM, Senior Engineer, or Firm Counterpart).

### 5. Evidence-Grounded Coaching & Independent Critiques — **Sarvam 105B & Token Factory**
- **Bottleneck Solved:** Generic LLMs frequently invent resume metrics the speaker never uttered or bloat coaching tips into walls of text users cannot retain during Attempt 2.
- **How Fluency Mirror Uses It:**
  - **`sarvam-105b` ([`server/lib/llm.js`](server/lib/llm.js)):** Runs structured JSON analysis with `reasoning_effort: null` to guarantee complete, un-truncated JSON containing **Time-to-Point** diagnosis, **3 Anchor Beats** (`Lead`, `Proof`, `Impact`), a tightened 30s script strictly grounded in spoken facts, and 3 custom PDF drills (`POST /api/analyze`, `POST /api/resume-context`).
  - **`sarvam-105b-conversations`:** Powers low-latency interruption phrasing (`<14` words) and multi-turn Voice Agent dialogue.
  - **Sarvam Token Factory (`chat.completionsV2`):** Queries open-weight models (`gemma4`, `qwen38-27b`, `glm5.3-flash`) via `POST /api/sarvam/second-opinion` to give speakers a concise second hiring-manager opinion (1 verified strength, 1 sharpest gap, 1 crisp opener rewrite).

### 6. Calibrated Before/After Scoring Without Score Drift — **Sarvam Prism (`POST /v2/systemone`)**
- **Bottleneck Solved:** Asking a chat LLM `"rate this speech 0–100"` produces noisy, inconsistent numbers that undermine trust when comparing Attempt 1 against Attempt 2.
- **How Fluency Mirror Uses It:** [`scoreWithSarvamPrism`](server/lib/sarvam.js) calls `client.decisions.create` (`model: "sarvam-prism"`) synchronously on structured state across 4 explicit criteria: `directness` (1–5), `structure` (1–5), `filler_control` (1–5), and `pressure_recovery` (`noul`). Comparing Attempt 1 and Attempt 2 Prism outputs yields a verifiable numeric clarity delta (`POST /api/analyze` and Voice Agent Verdict).

### 7. Grounding Drills in Real Resumes, Decks, and Notes — **Document AI (Sarvam Vision)**
- **Bottleneck Solved:** Everyday users upload messy scanned PDFs, slide decks, or camera photos of handwritten notes that brittle text extractors like `pdf-parse` fail to read cleanly.
- **How Fluency Mirror Uses It:** [`parseDocumentSarvam`](server/lib/sarvam.js) invokes `client.docAi.parse` -> positional `getStatus(job_id)` -> `getResults(job_id)` (`output_format: "md"`) to extract structured context, auto-arm up to `50` technical/business `keyterms` for `saaras:v4`, generate 3 custom drills, and drive the **Document AI Keyterms Hit Tracker** comparing terms uploaded versus terms actually spoken aloud (`POST /api/resume-context`, `POST /api/job-context`).

### 8. Multilingual Practice & Instant Note Capture — **Mayura, Sarvam Translate & Sarvam Dictate**
- **Bottleneck Solved:** Bilingual speakers often need to rehearse or refine ideas across regional languages, toggle Romanized script for fast reading, and turn rambling voice notes into clean written takeaways.
- **How Fluency Mirror Uses It:**
  - **Mayura (`mayura:v1`) & Sarvam Translate (`sarvam-translate:v1`):** [`translateTextSarvam`](server/lib/sarvam.js) translates drill prompts *before* capture and translates tightened scripts + Anchor Beats *after* capture across 12+ primary studio languages and 22 regional scripts (`POST /api/sarvam/translate`), supporting `output_script: "roman"` and matching regional Bulbul voices.
  - **Sarvam Dictate (`dictate-v1`):** [`dictateCleanNotesSarvam`](server/lib/sarvam.js) transforms spontaneous Attempt 1/2 audio directly into clean executive bullet summaries while preserving numbers and loaded terminology (`POST /api/sarvam/dictate`).

---

## Indian Language & Everyday Scenario Coverage

### Supported Languages (`src/data/scenarios.js`, `server/lib/sarvam.js`)
- **Full Voice & Studio Coaching (12 Modes):** Code-Mixed Hinglish (`codemix`), Indian English (`en-IN`), Hindi (`hi-IN`), Tamil (`ta-IN`), Telugu (`te-IN`), Kannada (`kn-IN`), Bengali (`bn-IN`), Marathi (`mr-IN`), Gujarati (`gu-IN`), Punjabi (`pa-IN`), Malayalam (`ml-IN`), Odia (`od-IN`).
- **Voice Cloning & Extended Translation:** Adds Assamese (`as-IN`) in Instant Voice Cloning (13 languages) plus extended `sarvam-translate:v1` script coverage (`brx-IN`, `doi-IN`, `kok-IN`, `ks-IN`, `mai-IN`, `mni-IN`, `ne-IN`, `sa-IN`, `sat-IN`, `sd-IN`, `ur-IN`).

### High-Stakes Scenario Directory (`/scenarios`)
Fluency Mirror spans career readiness and everyday high-pressure conversations:
- **Everyday Life:** `Salary & Rate Negotiation`, `60-Second Pitch / Explain Your Idea`, `Tough Everyday Conversation`, `Multilingual / Code-Mixed Confidence`, plus `+ Custom Topic` builder.
- **Career & Technical:** `Campus Placement`, `US Client Standup`, `HR Behavioral`, plus custom drills generated live from uploaded PDFs or notes.

---

## What Makes Fluency Mirror Architecturally Distinct

- **11 Sarvam Products Working in Concert, Zero Redundancy:** Every Sarvam model owns a specific responsibility (`Saaras v4` acoustic/word alignment, `Voice Cloning` vocal modeling, `Bulbul` real-time pressure & probes, `Pronunciation Dictionary` phonetic fidelity, `Sarvam 105B` structured distillation, `Token Factory` open-weight critique, `Sarvam Prism` calibrated scoring, `Document AI` OCR keyterms, `Mayura / Translate` regional scripts, `Dictate` structured notes, `Voice Agents` multi-turn call orchestration).
- **Precision Browser Audio Pipeline:** Raw `16 kHz` Int16 PCM capture directly in an isolated Web Audio `AudioWorklet` thread avoids lossy codec artifacts and drives live amplitude metering, Hostel Whisper `3.2x` gain, and silence-freeze tracking.
- **Zero-Key Resilience by Design:** If `SARVAM_API_KEY` is omitted, rejected (`401/403`), or out of credits (`402`), every endpoint fails soft into deterministic local analysis ([`server/lib/localAnalyzer.js`](server/lib/localAnalyzer.js)) and 1-click sample workflows so evaluation never stalls.
- **Privacy-First Client Storage:** API keys entered in the UI live strictly in browser `localStorage` (`fm_sarvam_settings_v2`), longitudinal habit logs stay in IndexedDB/`localStorage` (`/dashboard`), and downloadable 2x PNG clarity delta cards render locally on HTML5 Canvas (`/share/:id`).

---

## System Architecture & API Surface

```
React 18 + Vite + Tailwind CSS Frontend
  ├── /                Interactive product landing + Before/After sample audio teaser
  ├── /app             Practice Studio (Custom Topic -> Blind Capture -> Mirror -> Voice Agent)
  ├── /scenarios       Filterable drill directory + Document AI context dropzone
  ├── /dashboard       Local-first streak, Time-to-Point trend, crutch heatmap, 60s Warm-Up
  └── /share/:id       2x Retina PNG card exporter (Noir, Ivory Paper, Clear Sticker Overlay)
         │
         ├───► /pcm-worklet.js (16 kHz Mono PCM WAV + 3.2x Hostel Whisper + Silence Tracker)
         ▼
Express 4 Backend (server/index.js)
  ├── GET  /api/health                    -> Stack readiness & 14 registered Sarvam product IDs
  ├── POST /api/sarvam/stt                -> Dual-mode saaras:v4 + word timestamps + 50 keyterms
  ├── POST /api/sarvam/voice-clone        -> Instant Voice Cloning Beta + Bulbul v4 fallback
  ├── POST /api/sarvam/tts & tts-stream   -> Bulbul v4-flash & Sarvam's latest TTS model + p_* dict_id
  ├── POST /api/sarvam/interrupt          -> sarvam-105b-conversations + spoken "Cut Me Off"
  ├── POST /api/sarvam/voice-agent/turn   -> Stateful 3-turn sparring (saaras + 105b-conv + Bulbul + Prism)
  ├── POST /api/sarvam/pronunciation-dict -> Custom phonetic dictionary sync (dict_id)
  ├── POST /api/sarvam/translate          -> mayura:v1 & sarvam-translate:v1 + Romanized mode
  ├── POST /api/sarvam/dictate            -> dictate-v1 structured bullet note extraction
  ├── POST /api/sarvam/second-opinion     -> Token Factory open-weight hiring-manager critique
  ├── POST /api/resume-context & /job-context -> Document AI Sarvam Vision OCR + keyterms + drills
  └── POST /api/analyze                   -> sarvam-105b diagnostics + calibrated Sarvam Prism delta
```

---

## 60-Second Evaluator Walkthrough

1. Open **https://fluencymirrorsarvam.onrender.com/app** (works immediately without keys or mic; optional **Zero-Key Mode** pill in the top bar accepts a `SARVAM_API_KEY`).
2. Click **Try Sample Answer** to test Attempt 1 diagnostics across all 4 Mirror cards (Waveform Diff, Stumble Replay, **Hear Your Crisp Self** A/B playback, Anchor Beats, Keyterms Hit Tracker, Cross-Lingual Mayura, Sarvam Dictate, and Token Factory).
3. Click **Preview Sample Attempt 2** to inspect the calibrated **Sarvam Prism** Before/After delta and open **View Shareable Delta Card**.
4. Click **Start 3-Turn Voice Agent** (inside Setup or Mirror Card 4) and step through Rounds 1–3 via mic, text, or **Use Sample Reply** to test the interactive counterpart call and final Pressure Scorecard.

---

## Local Setup, Testing & Docker

### Local Development & Production Build

Requires **Node.js 22+**:

```bash
git clone https://github.com/haapuchu/fluencymirrorsarvam.git
cd fluencymirrorsarvam
npm install

# Optional: configure SARVAM_API_KEY in .env (all routes still run cleanly in zero-key mode)
cp .env.example .env

npm run build
npm run test:smoke
npm start
# Open http://localhost:3000
```

For hot-reload development (`vite` client + `express` API):

```bash
npm run dev
```

### Single-Command Docker Deployment

Multi-stage Node 22 Alpine build ([`Dockerfile`](Dockerfile), [`docker-compose.yml`](docker-compose.yml)), zero mandatory environment variables:

```bash
docker compose up --build
# Serves production build at http://localhost:3000
```

### Automated Verification Suite

`npm run test:smoke` executes [`server/smoke.test.js`](server/smoke.test.js) covering offline deterministic execution and mocked SDK adapters across all endpoints:
- `/api/health` catalog check (`14` Sarvam product identifiers including `voice-agents`)
- PCM WAV silence trimming ([`wavHelper.js`](server/lib/wavHelper.js)) and Unicode Latin/Devanagari crutch word-timestamp mapping
- Deterministic `/api/analyze` fallback, `Sarvam Prism` rubric schema mapping, and `sarvam-105b` JSON structuring
- `Document AI` positional `getStatus(job_id)` / `getResults(job_id)` polling and `50` `keyterms` extraction
- `Instant Voice Cloning` fallback to `bulbul:v4-flash`, `Pronunciation Dictionary` `dict_id` pass-through, `Mayura` + `Sarvam Translate`, `Sarvam Dictate`, `Token Factory`, `Voice Agent` 3-turn lifecycle (`POST /api/sarvam/voice-agent/turn`), `saaras:v4` WebSocket streaming helper (`speechToTextStreaming.connect`), and Render Open Graph metadata verification in [`index.html`](index.html)
