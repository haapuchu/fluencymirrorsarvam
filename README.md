# Fluency Mirror

**Train spoken clarity under pressure in 90 seconds a day — powered end to end by Sarvam AI.**

[![Fluency Mirror Demo Video — Powered by Sarvam AI](public/assets/share.jpg)](https://www.youtube.com/watch?v=CSlLk4xJ-r4)

*Full 4-minute product walkthrough video: [youtube.com/watch?v=CSlLk4xJ-r4](https://www.youtube.com/watch?v=CSlLk4xJ-r4)*

| Field | Details |
|---|---|
| **Author** | Yumnam Adit Singh |
| **Event** | Sarvam AI Year-End Hackathon (December 25–30, 2026) |
| **Track** | Upskill — Learn a New Skill |
| **Live App** | [fluencymirrorsarvam.onrender.com](https://fluencymirrorsarvam.onrender.com/) |
| **Demo Video** | [youtube.com/watch?v=CSlLk4xJ-r4](https://www.youtube.com/watch?v=CSlLk4xJ-r4) |
| **Repository** | [github.com/haapuchu/fluencymirrorsarvam](https://github.com/haapuchu/fluencymirrorsarvam) |
| **Stack** | React 18, Vite, Tailwind CSS, Express, Docker, `sarvamai` Node.js SDK |

---

## The Problem

Most people can write a clear, confident answer when given two minutes to think and backspace. Put them in a live room — a campus placement interview, salary negotiation, client standup, founder pitch, or tough everyday conversation — and clarity breaks down. They open with ten seconds of preamble, lean on bilingual filler bridges (`matlab`, `yaar`, `toh`, `basically`, `actually`), or stall into silent freezes.

Existing tools miss this for two reasons:
1. **They polish text instead of speaking habits.** Standard transcription tools silently strip fillers and hesitations, hiding the exact moments that caused a speaker to lose momentum.
2. **They display live captions while recording.** Reading your own words mid-sentence encourages mental editing rather than real-time spoken recall.

**Fluency Mirror** turns spoken clarity into a repeatable **90-second closed loop**:

**Context Sync → Blind Capture → Own-Voice Acoustic Mirror → Calibrated Re-Speak → Live 3-Turn Voice Agent → Proof Artifact**

Every stage runs directly on **Sarvam AI** models and APIs using a single unified `SARVAM_API_KEY`. The output of one Sarvam service feeds straight into the next — document understanding primes speech recognition vocabulary, verbatim timestamps drive waveform scrubbing, reasoning compresses rambling speech into speakable beats, voice cloning replays that tighter version in your own voice, and calibrated rubric scoring quantifies measurable improvement between Attempt 1 and Attempt 2.

---

## What Makes It Different

- **Blind Capture (No Teleprompter Crutch):** Live transcripts stay hidden while speaking, exposing real pacing and `>1.2s` mid-sentence freezes instead of letting speakers edit sentences on screen.
- **Hear Your Crisp Self (Own-Voice Cloning):** Rather than playing model answers in a stranger's voice, Fluency Mirror extracts clean vocal frames from Attempt 1 and speaks the tightened script back in the speaker's own cloned voice.
- **Interactive Stumble Replay:** Every filler, Hinglish crutch, and pause maps to `saaras:v4` word timestamps. Clicking any row in **Crutch & Pause Map** smoothly scrolls the page to Track 1, highlights the exact marker, and replays the 3-second audio window around that stumble.
- **Hostel Whisper Mode (`3.2×` Gain) & Spoken "Cut Me Off" Interruptions:** Designed for students and builders practicing quietly in shared rooms while still facing real-time audible interruption when preamble exceeds `15s` or silence hits `2.4s`.
- **Context-Grounded Vocabulary & Pronunciation:** Uploaded resumes, pitch decks, and note photos seed up to `50` custom `saaras:v4` keyterms and 3 tailored drills, paired with live **Pronunciation Dictionary (`dict_id`)** A/B audio previews.
- **Zero Accent Policing:** Evaluates structure, directness, filler habits, and recovery across 12 Indian language and code-mix presets rather than penalizing Indian accents.

---

## Product Walkthrough

Watch the full narrated demo on [YouTube](https://www.youtube.com/watch?v=CSlLk4xJ-r4), or inspect the full-resolution captures (`1440×900`) taken directly from the working application below.

### 1. Stacked Acoustic Mirror & Own-Voice Clone
![Stacked Acoustic Mirror and Own-Voice Clone](public/assets/readme/01-acoustic-mirror.jpg)
*`Saaras v4` word timestamps pin every filler and `>1.2s` freeze on Track 1 for 3-second stumble replay. Track 2 plays your tightened script via **Instant Voice Cloning** beside a proportional dashed saved-time lane (`−9s saved`), paired with **Mayura Translate**.*

### 2. Sarvam Dictate, Token Factory V2 & Follow-Up Probes
![Sarvam Dictate, Token Factory V2, and Follow-Up Probes](public/assets/readme/02-dictate-token-factory.jpg)
*`Sarvam Dictate` (`dictate-v1-2026-11-11`) turns filler-heavy speech into structured Markdown notes while keeping exact numbers intact. `Token Factory V2` adds an independent open-weight hiring-manager critique (`gemma4`, `qwen38-27b`, `glm5.3-flash`). Below, `Sarvam 105B` generates 3 spoken follow-up probes with 1-click **Hear** playback and 20-second Live Defense drills.*

### 3. Attempt 1 → Attempt 2 Re-Speak Delta Matrix
![Attempt 1 to Attempt 2 Re-Speak Delta Matrix](public/assets/readme/03-respeak-delta.jpg)
*Objective before/after progress across Time-to-Point (`4.5s → 2.1s`), Crutches/Min (`17.3 → 0.0`), Freezes (`1 → 0`), and **Sarvam Prism** (`66 → 70/100`), with a transparent **Sample Preview** bar that leaves browser history untouched until you click **Save Sample to Progress**.*

### 4. Document AI (Sarvam Vision) Scanning & Keyterm Extraction
![Document AI Scanning Modal with 50 Keyterms Armed](public/assets/readme/04-document-ai-modal.jpg)
*Drop a resume PDF, pitch deck, or photo of handwritten notes. **Document AI** scans the material through a live page-scanning dialog, arms up to `50` custom `saaras:v4` keyterms, and drafts 3 tailored speaking prompts grounded in your own work.*

### 5. Live 3-Turn Voice Agent Sparring
![Live 3-Turn Voice Agent Sparring](public/assets/readme/06-voice-agent.jpg)
*Real-time conversational sparring powered by **Saaras v4 Streaming** (WebSocket toggle), `sarvam-105b-conversations`, expressive counterpart TTS with `dict_id`, and a live reactive Mirror Orb — finishing with a calibrated **Sarvam Prism** Counterpart Pressure Scorecard.*

### 6. Sarvam Engine Settings & Pronunciation Dictionary (`dict_id`)
![Sarvam Engine Settings and Pronunciation Dictionary](public/assets/readme/05-engine-settings.jpg)
*One unified `SARVAM_API_KEY` controls 12 language presets, TTS model choice, counterpart personas, **Hostel Whisper Mode (`3.2×` gain)**, spoken **Cut Me Off** interruptions, WebSocket streaming STT, and **Pronunciation Dictionary** rules with loaded PDF term quick-tests.*

### 7. Progress Tracker & Longitudinal Habits
![Progress Tracker and Habit Trends](public/assets/readme/07-progress-dashboard.jpg)
*Starts completely blank for first-time visitors. Tracks daily streaks, 7-day cadence, SVG trend lines (`Time-to-Point`, `Crutches/Min`, `Sarvam Prism`) with white label halos, Indic crutch heatmaps, and session exports (`.md` notes and Share Card re-links) locally in IndexedDB.*

### 8. Editorial Share Card Studio (`1200×630`, `1080×1080`, `1080×1350`)
![Editorial Share Card Studio](public/assets/readme/08-share-card-studio.jpg)
*Client-side 2× hi-DPI Canvas export in **Noir**, **Ivory Paper**, and **Clear Overlay** (with custom photo backdrop + scrim slider), showing real Attempt 1 vs. Attempt 2 waveforms, 7-day habit dots, WPM, corner QR code, platform caption tabs, and portable `#d=` share URLs.*

---

## Why Sarvam AI Is Essential to Fluency Mirror

Removing Sarvam AI does not simply degrade phrasing — it breaks the core mechanics of the application.

```mermaid
flowchart LR
    Doc["PDF, Pitch Deck, or Note Photo"] --> DocAI["Document AI (Sarvam Vision)"]
    DocAI --> Terms["50 Custom Keyterms + 3 Tailored Drills"]
    Mic["16 kHz AudioWorklet WAV (Hostel Whisper 3.2x)"] --> Saaras["Saaras v4 STT (Verbatim + Timestamps)"]
    Terms --> Saaras
    Saaras --> LLM["Sarvam 105B (Beats + Tightened Script)"]
    Saaras --> Prism["Sarvam Prism (Calibrated Rubric)"]
    Saaras --> Dictate["Sarvam Dictate (Clean Notes .md)"]
    Saaras --> TF["Token Factory V2 (Open-Weight Critique)"]
    LLM --> Clone["Instant Voice Cloning (Own-Voice Mirror)"]
    LLM --> Mayura["Mayura / Sarvam Translate (11+ Languages)"]
    Mic --> Clone
    Saaras --> Agent["Voice Agent (105B Conversations + TTS + dict_id)"]
    Agent --> Prism
    Dict["Pronunciation Dictionary (dict_id)"] --> Agent
```

| Sarvam Capability | Model / Transport | Exact Role in Fluency Mirror |
|---|---|---|
| **Saaras v4 STT** | `saaras:v4` (`/api/sarvam/stt`) | Preserves verbatim fillers and Hinglish crutches (`matlab`, `toh`, `yaar`) instead of erasing them, returns word-level timestamps for 3-second stumble replay, and consumes up to `50` Document AI `keyterms`. |
| **Saaras v4 Streaming** | WebSocket (`saaras:v4-streaming`) | Low-latency live streaming transcription toggle inside **Voice Agent Sparring** and Engine Settings. |
| **Instant Voice Cloning** | `/api/sarvam/voice-clone` | Trims clean vocal frames from Attempt 1 WAV (`server/lib/wavHelper.js`) and speaks the tightened 30-second answer in the speaker's own voice (**Hear Your Crisp Self**), falling back cleanly to `bulbul:v4-flash` when audio is too short. |
| **Sarvam's Latest TTS Model** | `/api/sarvam/tts`, `/api/sarvam/interrupt` | Powers expressive counterpart personas for live **Cut Me Off** interruptions, follow-up probes, Pronunciation Dictionary A/B previews, and Voice Agent replies. |
| **Bulbul v4 Flash** | `/api/sarvam/tts-stream` | Fast selectable streaming TTS option for low-latency spoken feedback and turn synthesis. |
| **Pronunciation Dictionary** | `/api/sarvam/pronunciation-dict` (`dict_id`) | Registers phonetic overrides for Indian names, company names, and acronyms (`LPA`, `PostgreSQL`) and lets users verify **Baseline vs. With Dict** audio side by side. |
| **Voice Agents** | `/api/sarvam/voice-agent/turn` | Executes stateful 3-turn live sparring rounds combining `saaras:v4`, `sarvam-105b-conversations`, counterpart TTS + `dict_id`, and a final **Sarvam Prism** pressure verdict. |
| **Sarvam 105B** | `sarvam-105b` (`/api/analyze`, `/api/resume-context`) | Computes Time-to-Point diagnostics, evidence-grounded 3 Anchor Beats (`Lead`, `Proof`, `Impact`), tightened 30-second scripts, tailored drills, and counterpart follow-up probes without inventing facts. |
| **Sarvam 105B Conversations** | `sarvam-105b-conversations` | Generates concise spoken interruptions when rambling exceeds `15s` or silence hits `2.4s`, plus adaptive multi-turn pushback during Voice Agent sparring. |
| **Sarvam Prism** | `POST /v2/systemone` (`sarvam-prism`) | Produces deterministic rubric scores across `directness`, `structure`, `filler_control`, and `pressure_recovery`, enabling objective Attempt 1 → Attempt 2 deltas. |
| **Document AI (Sarvam Vision)** | `docAi.parse` → `getStatus` → `getResults` | Parses digital PDFs, scanned decks, and handwritten note photos into `50` `saaras:v4` `keyterms`, 3 tailored drills, and the Keyterms Hit Tracker. |
| **Mayura & Sarvam Translate** | `mayura:v1`, `sarvam-translate:v1` (`/api/sarvam/translate`) | Localizes prompts before capture and translates tightened scripts + Anchor Beats after capture across regional scripts or Romanized text with Colloquial, Code-Mixed, or Formal tone. |
| **Sarvam Dictate** | `dictate-v1` (`/api/sarvam/dictate`) | Synthesizes raw filler-heavy spoken audio into crisp Markdown summary bullets while preserving spoken numbers. |
| **Token Factory V2** | `gemma4`, `qwen38-27b`, `glm5.3-flash` (`/api/sarvam/second-opinion`) | Provides an independent open-weight hiring-manager critique (strength, sharpest fix, 1-sentence opener rewrite) beside `sarvam-105b`. |

---

## Two-Minute Walkthrough

1. **Open the live site:** [fluencymirrorsarvam.onrender.com](https://fluencymirrorsarvam.onrender.com/). Visit `/dashboard` first — new visitors start completely blank (`0 days` streak, `0` sessions).
2. **Try a live recording *or* instant Sample Mode:**
   - **Live microphone path:** Go to `/app`, pick any scenario (or `+ Custom Topic`), click **Start Speaking**, speak for 15–45 seconds with live captions hidden, and stop to run the live Sarvam pipeline.
   - **No-mic path:** Open `/app?sample=1` (defaults to **Campus Placement** — `placement-project`). A paced **Sample Preview** progress bar (`saaras:v4` → `sarvam-105b` → `sarvam-prism`) loads one of three flagship packs (`placement-project`, `salary-negotiation`, `sixty-second-pitch`) pre-generated live from Sarvam AI — complete with Attempt 2 deltas, Hindi Mayura translation + audio, `dictate-v1` notes, `gemma4` critiques, and 9 probe MP3 clips.
3. **Explore the Mirror screen:**
   - Click any row in **Crutch & Pause Map** to smoothly jump straight up to that exact spot on the **Track 1** waveform and replay 3 seconds.
   - Play **Track 2 · Hear Your Crisp Self**, translate into Hindi (or any target language), extract **Sarvam Dictate** notes, run a **Token Factory V2** critique, and listen to follow-up probes.
   - Click **Preview Sample Attempt 2** to inspect the delta matrix. Browser storage remains blank during Sample Mode until you explicitly click **Save Sample to Progress**.
4. **Test Document AI, Voice Agent & Share Cards:**
   - Drop a resume PDF or clear photo of printed/handwritten notes into **Document AI & Context Sync** (or click **Load Demo**) to watch the live scanning modal extract keyterms and generate 3 tailored drills.
   - Launch **Start 3-Turn Voice Agent** to complete 3 live sparring rounds and unlock the dark **Counterpart Pressure Scorecard**.
   - Open `/share/demo` (or click **Create Shareable Delta Card**) to export Noir, Ivory Paper, or Clear Overlay cards across Wide, Square, and Story sizes.

---

## Backend API Endpoints (`server/index.js`)

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/health` | Reports server status, active `SARVAM_API_KEY` presence, product list, and v4 speakers |
| `POST` | `/api/sarvam/stt` | Runs `saaras:v4` dual-mode verbatim + cleaned transcription with keyterms and word timestamps |
| `POST` | `/api/sarvam/voice-clone` | Extracts clean vocal frames and synthesizes Track 2 tightened script in the user's voice |
| `POST` | `/api/sarvam/tts` | Synthesizes follow-up probes, dictionary A/B previews, and coach audio |
| `POST` | `/api/sarvam/tts-stream` | Streams low-latency Bulbul TTS MP3 chunks |
| `POST` | `/api/sarvam/interrupt` | Generates and voices spoken **Cut Me Off** coaching interruptions |
| `POST` | `/api/sarvam/pronunciation-dict` | Creates and syncs Sarvam Pronunciation Dictionary (`dict_id`) rules |
| `POST` | `/api/sarvam/translate` | Translates scripts and Anchor Beats via `mayura:v1` / `sarvam-translate:v1` |
| `POST` | `/api/sarvam/dictate` | Converts spoken audio into structured bullet notes via `dictate-v1` |
| `POST` | `/api/sarvam/second-opinion` | Runs open-weight critique via Token Factory V2 (`gemma4`, `qwen38-27b`, `glm5.3-flash`) |
| `POST` | `/api/job-context` | Fetches public job-description / brief URLs for grounded coaching |
| `POST` | `/api/resume-context` | Runs Document AI (Sarvam Vision), extracts `50` keyterms, and drafts 3 tailored drills |
| `POST` | `/api/analyze` | Executes full diagnostic pass (`saaras` stats + `sarvam-105b` + `sarvam-prism` rubric) |
| `POST` | `/api/sarvam/voice-agent/turn` | Executes one live multi-turn Voice Agent sparring round or final scorecard |

---

## Run Locally on Your Machine

### Prerequisites
- **Node.js 22+** and **npm**
- A **Sarvam AI (Indus) API key** from [indus.sarvam.ai/key-management](https://indus.sarvam.ai/key-management) for live API calls (you can also paste a key inside the app under **Engine Settings**, stored only in browser `localStorage`)

### Option 1 — Standard Node.js Setup

```bash
git clone https://github.com/haapuchu/fluencymirrorsarvam.git
cd fluencymirrorsarvam
npm install

# Copy the template and set your SARVAM_API_KEY
cp .env.example .env
# Windows PowerShell: Copy-Item .env.example .env
```

Edit `.env`:

```env
PORT=3000
SARVAM_API_KEY=your_indus_sarvam_api_key_here
```

Build, verify, and run the production server:

```bash
npm run build
npm run test:smoke
npm start
# Open http://localhost:3000
```

For development with hot module reload (Vite client on `5173` proxying `/api` to Express on `3000`):

```bash
npm run dev
```

*(Browser microphone access requires `http://localhost` or HTTPS. Allow microphone permission when prompted to record live audio.)*

### Option 2 — Docker (Single Command)

Multi-stage Node 22 Alpine container defined in [`Dockerfile`](Dockerfile) and [`docker-compose.yml`](docker-compose.yml):

```bash
docker compose up --build
# Open http://localhost:3000
```

### Verification Commands

| Command | What It Checks |
|---|---|
| `npm run build` | Builds the Vite React bundle into `dist/` |
| `npm run test:smoke` | Runs offline deterministic assertions and mocked `sarvamai` SDK checks covering all 14 product entries, WAV trimming, Devanagari/Hinglish word timestamps, Sarvam Prism rubric mapping, Document AI `getStatus`/`getResults`, Voice Cloning fallback, Pronunciation Dictionary `dict_id`, Mayura Translate, Dictate, Token Factory V2, 3-turn Voice Agents, WebSocket streaming STT, and Open Graph metadata |
| `npm run test:live` | Optional live API sanity check against your configured `SARVAM_API_KEY` |

---

## Language Coverage, Privacy & Craft

- **12 Core Studio & Voice Presets:** EN + Hinglish (`codemix`), Indian English (`en-IN`), Hindi (`hi-IN`), Tamil (`ta-IN`), Telugu (`te-IN`), Kannada (`kn-IN`), Bengali (`bn-IN`), Marathi (`mr-IN`), Gujarati (`gu-IN`), Malayalam (`ml-IN`), Punjabi (`pa-IN`), and Odia (`od-IN`), plus extended regional script translation via `sarvam-translate:v1` and 13 languages in Voice Cloning.
- **Typography & Accessibility:** `Geist` + `Geist Mono` (`tabular-nums`) paired with italic `Instrument Serif` for spoken quotes, 9 `Noto Sans Indic` fallbacks loaded via `unicode-range` subsetting, WCAG 2.2 AA muted-text contrast (`#5c6b7e`), `11px` type floor, SVG label halos, mobile touch targets (`360px`–`1440px+`) with iOS anti-zoom input sizing, keyboard navigation, and `prefers-reduced-motion` support.
- **Social Sharing & Link Previews:** Express injects route-aware Open Graph metadata (`og:url`, `og:title`, `og:description`, `og:locale: en_IN`) directly in raw HTML for `/`, `/app`, `/scenarios`, `/dashboard`, and `/share/*`, paired with a `1200×630` baseline JPEG preview card (`public/assets/share.jpg`, `150.5 KB`) and `180×180` Apple touch icon.
- **Privacy & Security:** Server-side `SARVAM_API_KEY` stays strictly inside Express (`server/`). Practice history, crutch memory, custom scenarios, and audio records remain local inside browser IndexedDB / `localStorage`. Shareable `#d=` URLs encode card summaries in UTF-8 without requiring a central database. A lightweight sliding-window rate guard protects shared demo quotas.

---

## Active Hackathon Build Status (Day 4 of 5 — Dec 28, 2026)

Fluency Mirror is actively being refined during the **Sarvam AI Year-End Hackathon (Dec 25–30, 2026)**. Further polish based on tester feedback, remaining edge-case hardening, and final demo video packaging are scoped through Day 5 (Dec 30, 2026).

Built by **Yumnam Adit Singh** for the **Sarvam AI Year-End Hackathon**.
