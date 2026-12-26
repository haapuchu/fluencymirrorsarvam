# Fluency Mirror — Sarvam AI Year-End Hackathon

**Speak clearly under pressure. Train spoken clarity in 90 seconds a day.**

Live Demo: https://fluencymirrorsarvam.onrender.com/

Targeted for **Resolution 04 — Learn a New Skill** alongside **Beta Testers** (powered by **Sarvam's latest TTS model**) for the Sarvam AI Year-End Hackathon (Dec 25–30, 2026).

---

## Sarvam AI Product Stack (`sarvamai` SDK · `api.sarvam.ai`)

Every step of the 90-second coaching loop is backed by native Sarvam AI APIs in [`server/lib/sarvam.js`](server/lib/sarvam.js), [`server/lib/voiceAgent.js`](server/lib/voiceAgent.js), [`server/lib/llm.js`](server/lib/llm.js), and [`server/index.js`](server/index.js), with deterministic local fallbacks when no API key is configured.

| Sarvam Product | Model / Endpoint | Role in Product |
|---|---|---|
| **Saaras v4** | `saaras:v4` (`speechToText.transcribe` & `speechToTextStreaming.connect`) | Dual-mode STT (`verbatim` + `codemix`), word-level timestamps for clickable waveform scrubbing, and up to 50 `keyterms` across 11+ Indian languages and English. |
| **Voice Agents (Multi-Turn Sparring)** | `POST /api/sarvam/voice-agent/turn` (`saaras:v4` + `sarvam-105b-conversations` + Bulbul TTS) | Stateful 3-turn live counterpart sparring room where spoken rebuttals are transcribed, challenged under pressure, and scored with Sarvam Prism. |
| **Instant Voice Cloning (Beta)** | `voiceCloning.createVoice` + `convert` | Clones the speaker's Attempt 1 16 kHz WAV slice for **Hear Your Crisp Self** and A/B Before/After comparison (auto-falls back to `bulbul:v4-flash`). |
| **Bulbul Text-to-Speech** | `bulbul:v4-flash` & Sarvam's latest TTS model (`convert` / `convertStream`) | Speaks live **"Cut Me Off"** interruptions, counterpart follow-up probes, and localized drill prompts using native v4 persona voices. |
| **Pronunciation Dictionary** | `POST /text-to-speech/pronunciation-dictionary` (`dict_id`) | Syncs custom Indian names and technical jargon phonetic rules (`p_*` dictionary IDs) directly into Bulbul TTS probes and live interruptions. |
| **Sarvam 105B** | `sarvam-105b` & `sarvam-105b-conversations` | Generates evidence-grounded Anchor Beats, 30s tightened scripts, custom drills, follow-up questions, and low-latency live interruptions. |
| **Sarvam Token Factory** | `chat.completionsV2` (`gemma4`, `qwen38-27b`, `glm5.3-flash`) | Provides an open-weight hiring-manager second-opinion critique (strength, sharpening fix, 1-sentence opener rewrite) alongside `sarvam-105b`. |
| **Sarvam Prism** | `POST /v2/systemone` (`sarvam-prism`) | Computes calibrated Attempt 1 -> Attempt 2 rubric deltas across `directness`, `structure`, `filler_control`, and `pressure_recovery`. |
| **Document AI (Sarvam Vision)** | `docAi.parse` -> `getStatus(job_id)` -> `getResults(job_id)` | Extracts context from PDFs, decks, and scanned note images into 50 `saaras:v4` `keyterms`, 3 custom drills, and the **Keyterms Hit Tracker**. |
| **Mayura & Sarvam Translate** | `mayura:v1` & `sarvam-translate:v1` (`text.translate`) | Localizes prompts pre-capture and translates tightened 30s scripts + Anchor Beats across 11+ Indian languages (including Romanized script mode). |
| **Sarvam Dictate** | `dictate-v1` (`dictate.transcribe`) | Converts messy filler-heavy spoken audio directly into structured bullet notes while preserving exact numbers and terms. |

---

## Core Workflow & Routes

```
React + Vite Frontend
  ├── /              Editorial landing page + interactive Before/After sample audio teaser
  ├── /app           Studio workspace (Custom Topic + Document AI -> 45s Blind Capture -> Mirror -> 20s Defense)
  ├── /scenarios     Everyday & Career drill directory + custom topic builder
  ├── /dashboard     Local-first daily practice streak, Time-to-Point trend, crutch heatmap
  └── /share/:id     Downloadable 2x Retina Editorial Flex PNGs (Noir, Ivory Paper, Clear Overlay)
         │
         ▼
Express API (server/index.js) ──► Zero-Key Fallback Engine (server/lib/localAnalyzer.js)
         │
         ▼
  sarvamai SDK (server/lib/sarvam.js) -> https://api.sarvam.ai
```

---

## Quick Start (Zero-Key Ready or With `SARVAM_API_KEY`)

Everything works out of the box with no API keys required (via local deterministic scoring and pre-rendered spoken samples), or unlock all live Sarvam capabilities using a single unified `SARVAM_API_KEY` via `.env` or browser Settings.

```bash
npm install
cp .env.example .env   # Optional: set SARVAM_API_KEY
npm run build
npm run test:smoke
npm start              # Opens at http://localhost:3000
```

Or run via Docker:

```bash
docker compose up --build
```
