# Fluency Mirror — Sarvam AI Year-End Hackathon

**Speak clearly under pressure. Train your spoken clarity in 90 seconds a day.**

Targeted for **Resolution 04 — Learn a New Skill** alongside **Beta Testers** (powered by **Sarvam's latest TTS model** for live interruptions and follow-up probes) in the Sarvam AI Year-End Hackathon (Dec 25–30, 2026).

---

## Core 90-Second Loop

1. **Blind Capture (45s):** Records 16 kHz mono PCM WAV via `AudioWorklet` while live words remain hidden, preventing mid-sentence self-editing. Supports Hostel Whisper Mode (`3.2x` microphone gain) and real-time `>1.2s` silence freeze logging.
2. **Diagnostic Mirror + Hear Your Crisp Self:** Renders a clickable 64-bar waveform highlighting fillers, code-mix crutches, and silence freezes, with **3-Second Stumble Replay** and **Sarvam Instant Voice Cloning** so speakers hear their tightened 30-second version delivered cleanly in their own voice (with automatic fallback to `bulbul:v4-flash`).
3. **Attempt 2 Re-Speak Delta:** Speakers re-deliver from 3 evidence-grounded **Anchor Beats** (`LEAD`, `PROOF`, `IMPACT`) with optional **"Cut Me Off"** interruptions via Sarvam's latest expressive TTS model + `sarvam-105b-conversations`, then verify progress with calibrated **Sarvam Prism** rubric scores (`POST /v2/systemone`).

---

## Sarvam AI Architecture (`sarvamai` SDK · `api.sarvam.ai`)

All nine Sarvam AI product capabilities are integrated in [`server/lib/sarvam.js`](server/lib/sarvam.js) and [`server/lib/llm.js`](server/lib/llm.js):

| Product / Model | SDK Call / Endpoint | Responsibility |
|---|---|---|
| **`saaras:v4`** | `client.speechToText.transcribe` (`mode: 'verbatim'` + `codemix`, `timestamp_granularity: 'word'`, up to 50 `keyterms`) | Captures verbatim crutches & word timestamps across 11+ Indian languages and English; chunks >25s WAVs automatically. |
| **Instant Voice Cloning (Beta)** | `client.voiceCloning.createVoice` + `convert` + `deleteVoice` | Clones the speaker's cleanest Attempt 1 WAV slice to generate **Hear Your Crisp Self**, falling back to `bulbul:v4-flash` when clips fail quality checks. |
| **Bulbul (`bulbul:v4-flash` & Sarvam's latest TTS model Beta)** | `client.textToSpeech.convert` & `convertStream` (`speaker`, `pace`, `pitch`, `loudness`) | Powers live **"Cut Me Off"** interruptions and spoken counterpart follow-up probes with v4 persona speaker IDs (`simran_en_customer`, etc.). |
| **`sarvam-105b` & `sarvam-105b-conversations`** | `client.chat.completions` (`reasoning_effort: null`, `max_tokens: 2048`) | Generates structured coaching diagnostics, 3 Anchor Beats, 30s tightened script, document-tailored drills, and low-latency live interruptions. |
| **Sarvam Prism** | `client.decisions.create` (`POST /v2/systemone`, `model: 'sarvam-prism'`) | Computes calibrated rubric scores across `directness`, `structure`, `filler_control`, and `pressure_recovery`. |
| **Document AI (Sarvam Vision)** | `client.docAi.parse` -> positional `getStatus(job_id)` -> `getResults(job_id)` | Extracts text from PDF resumes, pitch decks, and scanned note images into 50 `saaras:v4` `keyterms` and 3 custom drills. |
| **Mayura (`mayura:v1` & `sarvam-translate:v1`)** | `client.text.translate` (`POST /api/sarvam/translate`) | Translates tightened 30s scripts and 3 Anchor Beats across 11+ Indian languages and English (colloquial, code-mixed, formal, and Romanized pronunciation). |
| **Sarvam Dictate (`dictate-v1`)** | `client.dictate.transcribe` (`POST /api/sarvam/dictate`) | Transforms messy filler-heavy spoken captures into clean formatted bullet notes while keeping exact metrics and technical vocabulary. |
| **Token Factory (`gemma4`, `qwen38-27b`, `glm5.3-flash`)** | `client.chat.completionsV2` (`POST /api/sarvam/second-opinion`) | Delivers a fast open-weight second-opinion critique (strength, sharpening fix, crisp 1-sentence opener) alongside `sarvam-105b`. |

```
Browser (React + Vite)
  ├── /                Editorial Landing + Interactive Before/After Hero Teaser
  ├── /app             Practice Studio (Setup + Document AI -> Blind Capture -> Mirror -> Delta)
  ├── /dashboard       Local-First Progress Tracker, Daily Streak, Crutch Heatmap
  └── /share/:id       Shareable Before/After Delta Card (/share/demo pre-loaded)
         │
         ▼
Express Backend (server/index.js) ──► Zero-Key Deterministic Engine (server/lib/localAnalyzer.js)
         │
         ▼
  sarvamai SDK (server/lib/sarvam.js) -> https://api.sarvam.ai
```

---

## Quick Start (Works With Zero API Keys or With Your Indus Key)

Evaluators can test every workflow immediately without setting any environment variables (deterministic local fallbacks and **Try Sample Answer** work out of the box), or connect an Indus `SARVAM_API_KEY` via `.env` or the browser Settings panel.

### Option A: Local Node.js (Node 22+)

```bash
npm install
cp .env.example .env   # Optional: add SARVAM_API_KEY
npm run build
npm run test:smoke
npm start
```

Open `http://localhost:3000`.

### Option B: Single-Command Docker Compose

```bash
docker compose up --build
```

Open `http://localhost:3000`.

---

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `PORT` | No | Express server port (default `3000`). |
| `SARVAM_API_KEY` | No (optional BYOK in UI) | Unified Sarvam AI / Indus subscription key powering all 6 Sarvam capabilities. Without it, local deterministic scoring runs automatically. |

---

## Verification Commands

```bash
npm run build        # Build Vite production bundle to dist/
npm run test:smoke   # Run automated tests (health, Prism schema, Document AI & Voice Cloning adapters, WAV splitting, PDF fallback, SSRF check)
```
