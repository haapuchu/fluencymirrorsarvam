# Fluency Mirror

**Train spoken clarity under pressure in 90 seconds a day — built from the ground up on Sarvam AI.**

Live Production Demo: **https://fluencymirrorsarvam.onrender.com/**  
Target Track: **Resolution 04 — Learn a New Skill** (with **Beta Testers** integration powered by **Sarvam's latest TTS model**)

---

## Overview

Fluency Mirror solves a daily communication problem for India's students, engineers, founders, and everyday speakers: people rarely fail high-stakes rooms because they lack skill — they lose them in the first 15 seconds due to nervous preamble, bilingual crutch words (*"matlab"*, *"yaar"*, *"basically"*), and mid-sentence freezes under pressure.

Built as a complete start-to-finish web application rather than a single prompt wrapper, Fluency Mirror runs an end-to-end closed training loop — **Blind Capture -> Own-Voice Mirror -> Calibrated Re-Speak -> Live 3-Turn Voice Agent -> Shareable Delta Card** — where 11 tightly connected Sarvam AI models and endpoints form the core engine. Every feature works out of the box at **https://fluencymirrorsarvam.onrender.com/** in either **Sarvam Live Mode** (using a unified `SARVAM_API_KEY`) or **Zero-Key Deterministic Mode** with 1-click sample diagnostics, so evaluators can test every screen start to finish without microphone hardware or credentials.

---

## End-to-End Working Workflow (Start to Finish)

Every route and feature is live, responsive across desktop and mobile, and testable in under 90 seconds:

1. **Interactive Proof on Landing (`/`):** Play a 1-click **Before / After** speech comparison right in the hero to hear how filler-heavy, paused delivery tightens into a crisp 30-second answer.
2. **Domain Grounding & Scenario Setup (`/scenarios` & `/app`):** Pick from 7 everyday and career scenarios, write a `+ Custom Topic`, localize prompts into regional languages via **Mayura**, save custom jargon pronunciations via **Pronunciation Dictionary**, or drop a resume, pitch deck PDF, or note photo into **Document AI (Sarvam Vision)** to extract up to 50 `saaras:v4` `keyterms` and 3 custom drills.
3. **Attempt 1 — 45s Blind Capture (`/app`):** Live transcripts stay intentionally hidden while a dedicated `16 kHz` mono PCM WAV `AudioWorklet` ([`public/pcm-worklet.js`](public/pcm-worklet.js)) records audio with optional **Hostel Whisper Mode (`3.2x` gain)**, logs silence freezes `>1.2s`, and fires live spoken **"Cut Me Off"** interruptions (`sarvam-105b-conversations` + Bulbul) if the speaker rambles past `15s` or stalls past `2.4s`. *(No mic available? Click **Try Sample Answer** for the complete pipeline.)*
4. **4-Card Diagnostic Mirror (`/app`):**
   - **Stacked Mirror Diff Waveform & 3-Second Stumble Replay:** Word-level `saaras:v4` timestamps pin every filler, Hinglish crutch, and freeze onto the waveform; clicking any badge replays the exact 3-second audio window around that stumble.
   - **Hear Your Crisp Self (`Compare: Raw -> Cloned`):** Trims silence from Attempt 1's WAV and plays the tightened 30-second version **in the user's own cloned voice** via **Instant Voice Cloning (Beta)** (auto-falling back to `bulbul:v4-flash` if mic audio is too brief).
   - **3 Evidence-Grounded Anchor Beats & Cross-Lingual Tools:** Distills `Lead`, `Proof`, and `Impact` beats strictly from spoken facts via `sarvam-105b`, tracks spoken document terms in the **Keyterms Hit Tracker**, translates beats/scripts across 12+ modes via **Mayura / Sarvam Translate** (with Romanized toggle), extracts clean executive bullets via **Sarvam Dictate**, and offers a **Token Factory** open-weight second opinion.
5. **Attempt 2 Re-Speak & Live 3-Turn Voice Agent (`/app`):** Re-speak from the 3 Anchor Beats (or click **Preview Sample Attempt 2**) to compare Attempt 1 vs Attempt 2 using **Sarvam Prism** (`POST /v2/systemone`), then launch **Start 3-Turn Voice Agent** for 3 escalating live counterpart rounds ending in a `Sarvam Prism` **Counterpart Pressure Scorecard**.
6. **Habit Tracking & Proof Cards (`/dashboard` & `/share/:id`):** Track longitudinal Time-to-Point trends, crutches/min reductions, daily streaks, and top crutch heatmaps in local storage/IndexedDB, launch the **60-Second Daily Warm-Up**, or export 2x Retina editorial PNG Before/After cards (`/share/:id` in Noir, Ivory Paper, or Clear Sticker styles).

---

## Everyday Usefulness & Track Alignment (Resolution 04 — Learn a New Skill)

Real communication skill is not built by annual 2-hour mock interviews; it is built through short daily reps under realistic pressure. Fluency Mirror turns **"Speak clearly under pressure"** into a measurable **90-second daily skill loop**:

- **Built for Everyday Indians, Not Only Software Candidates:** Keeps career drills (`Campus Placement`, `US Client Standup`, `HR Behavioral`) while expanding into universal daily situations where clarity changes outcomes:
  - `Salary & Rate Negotiation`
  - `60-Second Pitch / Explain Your Idea`
  - `Tough Everyday Conversation` (negotiating rent/repairs with a landlord, pushing back with a doctor, manager, or family request)
  - `Multilingual / Code-Mixed Confidence` (translating rapid Indian-language thinking into clear English or regional delivery)
- **Zero Accent Policing:** Never scores or penalizes Indian accents. Targets structural clarity: **Time-to-Point** latency, Latin/Devanagari verbal crutches (`matlab`, `yaar`, `toh`, `basically`, `actually`, `मतलब`, `यार`), and mid-sentence freezes.
- **Native Indian Language & Code-Mix Coverage (`src/data/scenarios.js`, `server/lib/sarvam.js`):**
  - Full Voice & Studio coaching across **12 modes**: Code-Mixed Hinglish (`codemix`), Indian English (`en-IN`), Hindi (`hi-IN`), Tamil (`ta-IN`), Telugu (`te-IN`), Kannada (`kn-IN`), Bengali (`bn-IN`), Marathi (`mr-IN`), Gujarati (`gu-IN`), Punjabi (`pa-IN`), Malayalam (`ml-IN`), Odia (`od-IN`).
  - **13 languages** in Voice Cloning Beta (adding Assamese `as-IN`) plus extended regional script support (`sarvam-translate:v1`: `brx-IN`, `doi-IN`, `kok-IN`, `ks-IN`, `mai-IN`, `mni-IN`, `ne-IN`, `sa-IN`, `sat-IN`, `sd-IN`, `ur-IN`).

---

## Originality: Five Fresh Takes on Speech Coaching

Most speech apps fall into two traps: passive transcription editors or generic LLM mock chatbots. Fluency Mirror introduces five tightly integrated product mechanics:

1. **Blind Capture (Removing the Teleprompter Crutch):** Hiding live rolling text during speech forces speakers to rely on structured recall rather than editing words on screen mid-sentence, exposing authentic pacing and `>1.2s` freezes.
2. **"Hear Your Crisp Self" via Own-Voice Cloning:** Instead of playing model answers in a stranger's synthetic voice, Fluency Mirror extracts clean acoustic frames from the user's own Attempt 1 recording and synthesizes their tightened 30s version in their own vocal identity — bridging the psychological gap between reading advice and hearing how their best self sounds.
3. **3-Second Stumble Replay + Waveform Alignment:** Rather than burying feedback in paragraphs, every filler and freeze becomes an interactive marker tied to `saaras:v4` word timestamps so users hear the exact 3-second stumble window that broke their momentum.
4. **Zero-Hallucination Anchor Beats + Keyterms Hit Tracker:** Prompts on `sarvam-105b` strictly prohibit inventing numbers or projects the speaker never said, while cross-referencing spoken speech against `50` keyterms extracted from uploaded PDFs or handwritten notes to show which critical facts were forgotten under pressure.
5. **Hostel Whisper Mode (`3.2x` Gain) + Spoken "Cut Me Off" Interruptions:** Engineered for students and professionals practicing quietly in shared rooms while still facing real-time audible interruption when preamble exceeds `15s` or silence hits `2.4s`.

---

## Sarvam AI Architecture: Why Every Service Is Essential

Fluency Mirror is architected on the official `sarvamai` Node.js SDK (`^1.1.27-alpha.1`) so that the output of one Sarvam service directly feeds the next stage of the coaching pipeline:

```
  [PDF / Note Photo] ──► Document AI (Sarvam Vision) ──► 50 Keyterms + 3 Custom Drills
                                                               │
                                                               ▼
  [16 kHz AudioWorklet WAV] ──► Saaras v4 (verbatim + codemix + word timestamps + keyterms)
         │                             │
         │                             ├──► Sarvam 105B (reasoning_effort: null -> Anchor Beats + 30s Script)
         │                             ├──► Sarvam Prism (POST /v2/systemone -> Calibrated Rubric Delta)
         │                             ├──► Sarvam Dictate (dictate-v1 -> Structured Bullet Notes)
         │                             └──► Token Factory (chat.completionsV2 -> Open-Weight Critique)
         │                                     │
         ├──► Instant Voice Cloning (Beta) ◄───┴── Synthesizes 30s Crisp Script in User's Own Voice
         │
         └──► Voice Agent Sparring (/api/sarvam/voice-agent/turn)
                 └── Saaras v4 -> sarvam-105b-conversations (Multi-Turn) -> Bulbul + dict_id -> Sarvam Prism
```

### Connected Sarvam Stack ([`server/lib/sarvam.js`](server/lib/sarvam.js), [`server/lib/voiceAgent.js`](server/lib/voiceAgent.js), [`server/lib/llm.js`](server/lib/llm.js))

| Sarvam Service | SDK / Model / API | Essential Role in Fluency Mirror |
|---|---|---|
| **Saaras (`saaras:v4`)** | `speechToText.transcribe` (`verbatim` + `codemix`/`transcribe`), `speechToTextStreaming.connect` | Exposes raw fillers and code-mix crutches instead of silently hiding them; supplies `word` timestamps for 3s stumble replay and consumes `50` Document AI `keyterms`. |
| **Instant Voice Cloning (Beta) / Content Studio** | `voiceCloning.createVoice` + `convert` | Slices clean speech from Attempt 1 WAV ([`wavHelper.js`](server/lib/wavHelper.js)) to voice the tighter 30s script in the speaker's own voice (**Hear Your Crisp Self**), falling back cleanly to `bulbul:v4-flash`. |
| **Bulbul TTS** | `bulbul:v4-flash` & **Sarvam's latest TTS model** (`textToSpeech.convert` & `convertStream`) | Delivers low-latency spoken **"Cut Me Off"** interruptions, counterpart probes, localized prompt playback, and Voice Agent speech via explicit v4 personas (`simran_en_customer`, `shubh_enhi_companion`, `gokul_ta_narration`, `kavitha_te_conversation`, etc.). |
| **Pronunciation Dictionary** | `POST /text-to-speech/pronunciation-dictionary` (`dict_id`) | Registers phonetic rules for Indian names, compensation acronyms (`LPA`), and tech stacks (`p_*` dictionary IDs) injected directly into Bulbul TTS calls. |
| **Voice Agents** | `POST /api/sarvam/voice-agent/turn` (`VoiceAgentSparring.jsx`) | Runs a stateful 3-round live counterpart call combining `saaras:v4`, multi-turn `sarvam-105b-conversations`, Bulbul TTS + `dict_id`, and a final `Sarvam Prism` Pressure Scorecard. |
| **Sarvam 105B** | `sarvam-105b` & `sarvam-105b-conversations` (`chat.completions`) | `sarvam-105b` (with `reasoning_effort: null`) computes structured Time-to-Point diagnostics, evidence-grounded Anchor Beats, and custom drills; `sarvam-105b-conversations` powers `<14`-word spoken interruptions and Voice Agent dialogue. |
| **Sarvam Token Factory** | `chat.completionsV2` (`gemma4`, `qwen38-27b`, `glm5.3-flash`) | Adds a fast open-weight hiring-manager second opinion (strength, sharpest fix, 1-sentence opener rewrite) alongside `sarvam-105b`. |
| **Sarvam Prism** | `client.decisions.create` (`POST /v2/systemone`, `sarvam-prism`) | Replaces uncalibrated chat scores with deterministic rubric scoring across `directness`, `structure`, `filler_control`, and `pressure_recovery` (`noul`) for Attempt 1, Attempt 2, and Voice Agent verdicts. |
| **Document AI (Sarvam Vision)** | `docAi.parse` -> positional `getStatus(job_id)` -> `getResults(job_id)` | Reads scanned PDFs, resumes, pitch decks, and note photos (`output_format: "md"`) into `50` `saaras:v4` `keyterms`, 3 custom drills, and the **Keyterms Hit Tracker**. |
| **Mayura & Sarvam Translate** | `text.translate` (`mayura:v1` & `sarvam-translate:v1`) | Localizes drill prompts *before* capture and translates Anchor Beats + scripts *after* capture across regional scripts or Romanized text (`output_script: "roman"`). |
| **Sarvam Dictate** | `dictate.transcribe` (`dictate-v1`) | Converts raw spoken audio into clean executive bullet notes while preserving spoken numbers and loaded keyterms. |

---

## Polish, Reliability & Local Verification

### Zero-Key Fallback & Privacy Architecture
- **Automatic Soft Fallback:** If `SARVAM_API_KEY` is absent, rejected (`401/403`), or out of quota (`402`), [`server/lib/localAnalyzer.js`](server/lib/localAnalyzer.js) and pre-bundled sample audios ensure every single route (`/`, `/app`, `/scenarios`, `/dashboard`, `/share/:id`) continues running smoothly.
- **Privacy-First State:** Browser-entered BYOK keys live only in `localStorage` (`fm_sarvam_settings_v2`), habit telemetry persists locally in IndexedDB/`localStorage`, and editorial PNG share cards export directly on HTML5 Canvas without server persistence.

### Local Setup (`Node.js 22+`)

```bash
git clone https://github.com/haapuchu/fluencymirrorsarvam.git
cd fluencymirrorsarvam
npm install

# Optional: add SARVAM_API_KEY to .env (or configure in-app via top Settings pill)
cp .env.example .env

npm run build
npm run test:smoke
npm start
# Open http://localhost:3000
```

Development mode (Vite HMR + Express API):

```bash
npm run dev
```

### Single-Command Docker Build

Multi-stage Node 22 Alpine container ([`Dockerfile`](Dockerfile), [`docker-compose.yml`](docker-compose.yml)) requiring zero mandatory `.env`:

```bash
docker compose up --build
# Serves production build on http://localhost:3000
```

### Automated Test Coverage ([`server/smoke.test.js`](server/smoke.test.js))

`npm run test:smoke` runs offline deterministic assertions plus mocked `sarvamai` SDK adapters verifying:
- `/api/health` reporting all `14` active Sarvam product identifiers (including `voice-agents`)
- WAV energy trimming ([`wavHelper.js`](server/lib/wavHelper.js)) and Devanagari/Hinglish word-timestamp boundary detection
- Zero-key `/api/analyze`, `Sarvam Prism` rubric schema mapping, and `sarvam-105b` JSON structuring
- `Document AI` positional `getStatus(job_id)` / `getResults(job_id)` job flow and `50` `keyterms` extraction
- `Instant Voice Cloning` fallback to `bulbul:v4-flash`, `Pronunciation Dictionary` `dict_id` forwarding, `Mayura` + `Sarvam Translate`, `Sarvam Dictate`, `Token Factory`, 3-turn **Voice Agent** execution (`POST /api/sarvam/voice-agent/turn`), `saaras:v4` WebSocket streaming (`speechToTextStreaming.connect`), and absolute Open Graph metadata in [`index.html`](index.html)

---

## Active Hackathon Build Status (Day 2 of 5 · Dec 26, 2026)

This repository represents an active **Day 2** milestone during the **Sarvam AI Year-End Hackathon (Dec 25–30, 2026)**. While the end-to-end 90-second training loop, live deployment, and core Sarvam AI integrations documented above are operational today, the product is actively evolving throughout the remainder of the build window. Further improvements, new feature additions, and refinements inspired by ongoing testing and community feedback are currently being scoped out and will continue to be implemented across Days 3–5 before final submission.
