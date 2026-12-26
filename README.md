# Fluency Mirror — Spoken Clarity Under Pressure

**Live Application:** https://fluencymirrorsarvam.onrender.com/

**Speak clearly under pressure. Train spoken clarity in 90 seconds a day.**

Built for the **Sarvam AI Year-End Hackathon (Dec 25–30, 2026)** targeting **Resolution 04 — Learn a New Skill** alongside **Beta Testers** (powered by **Sarvam's latest TTS model**). Every core step of the coaching loop runs natively on the official `sarvamai` Node.js SDK (`^1.1.27-alpha.1`) against `https://api.sarvam.ai`, with full **zero-key deterministic fallbacks** and **1-click sample diagnostics** so judges can test every workflow immediately without mic hardware or API credentials.

---

## Quick Start for Judges (60-Second Live Evaluation)

Open **https://fluencymirrorsarvam.onrender.com/** (works immediately in **Zero-Key Mode**, or click the top status pill to supply a unified `SARVAM_API_KEY`):

1. **Hero Interactive Proof (`/`):** Play the 1-click **Before / After** sample audio teaser showing how raw filler-heavy speech transforms into a crisp cloned 30-second version.
2. **Everyday & Career Scenarios (`/scenarios`):** Browse 7 high-stakes drills (`Salary Negotiation`, `60s Pitch`, `Tough Everyday Conversation`, `Multilingual / Code-Mixed Confidence`, `Campus Placement`, `US Client Standup`, `HR Behavioral`), build a **+ Custom Topic**, or upload a resume, pitch deck PDF, or note photo via **Document AI**.
3. **90-Second Practice Studio (`/app`):**
   - Click **Try Sample Answer** (or **Start Blind Capture**) for Attempt 1 (`AudioWorklet` 16 kHz mono PCM WAV + optional `3.2x` **Hostel Whisper Mode** + **Cut Me Off** interruptions).
   - Inspect the **4-Card Diagnostic Mirror**: Stacked Before/After Waveform Diff, **3-Second Stumble Replay**, **Hear Your Crisp Self** voice cloning player (`Raw -> Cloned` A/B switcher), **3 Anchor Beats**, **Keyterms Hit Tracker**, **Mayura Cross-Lingual** output, **Sarvam Dictate** bullet notes, and **Token Factory** second opinion.
   - Click **Preview Sample Attempt 2** (or re-speak from Anchor Beats) to compute the **Sarvam Prism** Before/After delta.
   - Click **Start 3-Turn Voice Agent** (inside Setup or Mirror Card 4) to spar 3 live interactive rounds against a sharp counterpart persona (`saaras:v4` + `sarvam-105b-conversations` + Bulbul TTS + `Sarvam Prism` scorecard).
4. **Longitudinal Skill Tracker (`/dashboard`):** Local-first Time-to-Point trend, crutches/min curve, daily streak, crutch heatmap, and 60-Second Daily Warm-Up launcher.
5. **Shareable Delta Cards (`/share/:id`):** Export 2x Retina editorial PNG cards (Noir, Ivory Paper, Transparent Sticker Overlay) or copy a structured social summary.

---

## Sarvam AI Product Ecosystem Utilization

Every Sarvam AI capability below powers a distinct user-facing stage inside [`server/lib/sarvam.js`](server/lib/sarvam.js), [`server/lib/voiceAgent.js`](server/lib/voiceAgent.js), [`server/lib/llm.js`](server/lib/llm.js), and [`server/index.js`](server/index.js):

| Sarvam Product | Model / SDK / Endpoint | Concrete Feature & Utilization in Code |
|---|---|---|
| **Saaras** | `saaras:v4` (`speechToText.transcribe` & `speechToTextStreaming.connect`) | Runs dual-pass speech-to-text (`verbatim` to expose stumbles + `codemix`/`transcribe` for clean Hinglish and regional output) with `timestamp_granularity: "word"` and up to `50` Document AI `keyterms`. Maps every English filler, Hinglish crutch, and `>1.2s` silence freeze to exact waveform coordinates via `POST /api/sarvam/stt`. |
| **Voice Agents** | `POST /api/sarvam/voice-agent/turn` (`saaras:v4` + `sarvam-105b-conversations` + Bulbul TTS + `Sarvam Prism`) | Drives the stateful 3-round **Live Counterpart Voice Agent** in [`VoiceAgentSparring.jsx`](src/components/VoiceAgentSparring.jsx). Transcribes spoken user turns (`AudioWorklet` WAV or WebSocket streaming helper), challenges vague claims with role-calibrated multi-turn conversation history, synthesizes counterpart rebuttals aloud with custom pronunciation rules, and outputs a final `Sarvam Prism` scorecard. |
| **Instant Voice Cloning (Beta) / Content Studio** | `voiceCloning.createVoice` + `voiceCloning.convert` (`sarvam-voice-cloning`) | Powers **"Hear Your Crisp Self"**. Automatically trims leading/trailing silence via RMS voice-activity slicing ([`wavHelper.js`](server/lib/wavHelper.js)), clones the speaker's Attempt 1 16 kHz WAV clip, and plays back their tightened 30-second script in their own cloned voice across 13 languages (`POST /api/sarvam/voice-clone`), seamlessly falling back to `bulbul:v4-flash` if a mic sample is too noisy or brief. |
| **Bulbul Text-to-Speech** | `bulbul:v4-flash` & **Sarvam's latest TTS model** (`textToSpeech.convert` & `convertStream`) | Delivers real-time spoken **"Cut Me Off"** interruptions (`>15s` preamble or `>2.4s` silence freeze), spoken counterpart follow-up probes, pre-capture translated prompt playback, and low-latency streamed audio across native v4 persona voices (`simran_en_customer`, `shubh_enhi_companion`, `dev_en_conversational`, `rohan_en_recovery`, `gokul_ta_narration`, `kavitha_te_conversation`, etc.) via `POST /api/sarvam/tts`, `/api/sarvam/tts-stream`, and `/api/sarvam/interrupt`. |
| **Pronunciation Dictionary** | `POST /text-to-speech/pronunciation-dictionary` (`dict_id`) | Allows users to save custom phonetic mappings for Indian names, company acronyms, and engineering jargon (default presets for `Sarvam`, `Saaras`, `LPA`), creating synced `p_*` dictionary IDs injected into Bulbul TTS probes, interruptions, and Voice Agent speech (`POST /api/sarvam/pronunciation-dict`). |
| **Sarvam 105B** | `sarvam-105b` & `sarvam-105b-conversations` (`chat.completions`) | `sarvam-105b` (with `reasoning_effort: null` for un-truncated strict JSON) synthesizes Time-to-Point diagnostics, evidence-grounded **3 Anchor Beats**, crisp 30s rewrites, and 3 custom drills from uploaded documents (`POST /api/analyze`, `POST /api/resume-context`). `sarvam-105b-conversations` powers low-latency live interruptions and multi-turn Voice Agent dialogue (`chatMultiTurnSarvam`). |
| **Sarvam Token Factory** | `chat.completionsV2` (`gemma4`, `qwen38-27b`, `glm5.3-flash`) | Lets speakers request a blunt open-weight hiring-manager **"Second Opinion"** critique alongside `sarvam-105b`, returning a verified strength, sharpening gap, and 1-sentence opener rewrite via `POST /api/sarvam/second-opinion`. |
| **Sarvam Prism** | `POST /v2/systemone` (`client.decisions.create`, `sarvam-prism`) | Eliminates LLM grading drift by scoring Attempt 1, Attempt 2, and completed 3-turn Voice Agent sparring deterministically across 4 calibrated dimensions: `directness` (1–5), `structure` (1–5), `filler_control` (1–5), and `pressure_recovery` (`noul`). |
| **Document AI (Sarvam Vision)** | `docAi.parse` -> `getStatus(job_id)` -> `getResults(job_id)` (`sarvam-doc-ai`) | Parses digital or scanned PDFs, slide decks, and note photos (`POST /api/resume-context`, `POST /api/job-context`) using markdown output extraction (`output_format: "md"`), feeding up to `50` domain `keyterms` into `saaras:v4`, generating 3 tailored scenario drills, and powering the **Document AI Keyterms Hit Tracker**. |
| **Mayura & Sarvam Translate** | `mayura:v1` & `sarvam-translate:v1` (`text.translate`) | Powers **Cross-Lingual Coaching** and **Pre-Capture Prompt Localization** via `POST /api/sarvam/translate`: translates tightened 30s scripts and Anchor Beats into native Indian scripts or Romanized text (`output_script: "roman"`), paired with language-matched Bulbul voices and extended regional script routing (`sarvam-translate:v1`). |
| **Sarvam Dictate** | `dictate-v1` (`client.dictate.transcribe`) | Converts unstructured spoken answers directly into clean, executive bullet notes while preserving spoken numbers and loaded terminology (`POST /api/sarvam/dictate`). |

---

## Indian Languages & Code-Mix Support

Designed around how India actually speaks across campus interviews, client standups, and daily conversations (`src/data/scenarios.js`, `server/lib/sarvam.js`):

- **Primary Studio Modes:** Code-Mixed Hinglish (`codemix`), Indian English (`en-IN`), Hindi (`hi-IN`), Tamil (`ta-IN`), Telugu (`te-IN`), Kannada (`kn-IN`), Bengali (`bn-IN`), Marathi (`mr-IN`), Gujarati (`gu-IN`), Punjabi (`pa-IN`), Malayalam (`ml-IN`), and Odia (`od-IN`).
- **Voice Cloning & Extended Translation:** Adds Assamese (`as-IN`) in Instant Voice Cloning (13 languages) plus extended regional language routing via `sarvam-translate:v1` (`brx-IN`, `doi-IN`, `kok-IN`, `ks-IN`, `mai-IN`, `mni-IN`, `ne-IN`, `sa-IN`, `sat-IN`, `sd-IN`, `ur-IN`).
- **Code-Mix Diagnostics:** Unicode-aware crutch boundary detector flags both Latinized and Devanagari fillers (`matlab`, `yaar`, `toh`, `basically`, `actually`, `like`, `मतलब`, `यार`, `बेसिकली`) mapped to word timestamps.

---

## System Architecture

```
Browser Client (React 18 + Vite + Tailwind CSS + AudioWorklet)
  ├── /                Landing showcase + interactive sample audio player
  ├── /app             Practice Studio: Custom Topic -> 45s Blind Capture -> Diagnostic Mirror -> Voice Agent
  ├── /scenarios       7 Career & Everyday drill categories + Document AI uploader
  ├── /dashboard       Local-first streak, Time-to-Point curve, crutch heatmap, 60s Warm-Up
  └── /share/:id       Downloadable 2x PNG delta cards (Noir, Ivory, Sticker)
         │
         ├───► /pcm-worklet.js (16 kHz mono PCM WAV + 3.2x Hostel Whisper Gain + >1.2s freeze tracker)
         ▼
Express Backend (server/index.js)
  ├── /api/health
  ├── /api/sarvam/stt                   (saaras:v4 REST & WebSocket streaming helper)
  ├── /api/sarvam/voice-clone           (Instant Voice Cloning Beta + Bulbul fallback)
  ├── /api/sarvam/tts & tts-stream      (Bulbul TTS + Sarvam's latest TTS model + p_* dict_id)
  ├── /api/sarvam/interrupt             (sarvam-105b-conversations + spoken "Cut Me Off")
  ├── /api/sarvam/voice-agent/turn      (3-turn sparring: saaras:v4 + conversations + Bulbul + Prism)
  ├── /api/sarvam/pronunciation-dict    (custom phonetic dictionary sync)
  ├── /api/sarvam/translate             (mayura:v1 + sarvam-translate:v1 + Romanized mode)
  ├── /api/sarvam/dictate               (dictate-v1 structured notes)
  ├── /api/sarvam/second-opinion        (Token Factory chat.completionsV2)
  ├── /api/resume-context & /job-context (Document AI Sarvam Vision + 50 keyterms)
  └── /api/analyze                      (sarvam-105b + Sarvam Prism rubric delta)
         │
         ▼
  Resilient Execution Layer
  ├── Live Path: sarvamai SDK (SARVAM_API_KEY via .env or browser BYOK x-sarvam-key)
  └── Zero-Key Fallback: server/lib/localAnalyzer.js (deterministic scoring + offline diagnostics)
```

---

## Local Setup & Verification

### Prerequisites
- Node.js `22+` and `npm`
- Optional: A Sarvam AI API key (`SARVAM_API_KEY`). All routes, smoke tests, and studio flows operate cleanly even without a key.

### Run Locally

```bash
git clone https://github.com/haapuchu/fluencymirrorsarvam.git
cd fluencymirrorsarvam
npm install

# Optional: configure live Sarvam AI key (or enter it in-app via Settings)
cp .env.example .env

# Build frontend, run backend smoke suite, and launch production server
npm run build
npm run test:smoke
npm start
# Serves at http://localhost:3000
```

Development mode (concurrent Vite client + Express server):

```bash
npm run dev
```

### Run via Docker

Single-command multi-stage Node 22 Alpine container (`Dockerfile`, `docker-compose.yml`), no required `.env`:

```bash
docker compose up --build
# Serves at http://localhost:3000
```

### Automated Verification

`npm run test:smoke` runs [`server/smoke.test.js`](server/smoke.test.js) in deterministic zero-key mode plus mocked SDK adapters covering:
- `/api/health` product catalog verification (`14` active Sarvam product identifiers)
- WAV silence slicing (`wavHelper.js`) and Devanagari/Hinglish word-timestamp boundary detection
- Zero-key deterministic `/api/analyze`, `Sarvam Prism` schema normalization, and `sarvam-105b` JSON diagnostics
- `Document AI` positional `getStatus(job_id)` + `getResults(job_id)` flow and `50` `keyterms` extraction
- `Instant Voice Cloning` fallback to `bulbul:v4-flash`, `Bulbul` `dict_id` pass-through, `Mayura` + `Sarvam Translate`, `Sarvam Dictate`, `Token Factory`, `Voice Agent` 3-turn sparring (`POST /api/sarvam/voice-agent/turn`), and `saaras:v4` WebSocket streaming helper (`speechToTextStreaming.connect`)
- Absolute Render Open Graph / Twitter Card metadata validation in [`index.html`](index.html)
