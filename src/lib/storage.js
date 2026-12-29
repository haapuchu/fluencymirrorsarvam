import {
  STORE_SESSIONS,
  STORE_SHARES,
  idbClearStore,
  idbGetAll,
  idbGetOne,
  idbPutRecord,
  isIndexedDbAvailable,
} from './idbStore.js';

const KEYS = {
  SETTINGS: 'fm_sarvam_settings_v2',
  ROLE_PROFILE: 'fm_role_profile_v2',
  CRUTCH_MEMORY: 'fm_crutch_memory_v2',
  ONBOARDING: 'fm_onboarding_dismissed_v2',
  SITE_TOUR_SEEN: 'fm_site_tour_seen_v1',
  SESSIONS: 'fm_sessions_v2',
  SHARES: 'fm_shares_v2',
  SPEAKER_HANDLE: 'fm_speaker_handle_v2',
  CUSTOM_SCENARIOS: 'fm_custom_scenarios_v2',
};

export const DEFAULT_SETTINGS = {
  sarvamApiKey: '',
  ttsModel: 'bulbul:v4-pro',
  speaker: 'simran_en_customer',
  languageCode: 'codemix',
  cutMeOff: true,
  whisperMode: true,
  streamingStt: true,
  pronunciationRules: {
    Sarvam: 'Sahr-vuhm',
    Saaras: 'Sah-rus',
    LPA: 'L P A',
  },
  pronunciationDictId: '',
};

export const DEFAULT_ROLE_PROFILE = {
  jobUrl: '',
  jobText: '',
  resumeText: '',
  contextSummary: '',
  dictionaryContext: [],
  customQuestions: [],
  docMeta: null,
};

function safeParse(raw, fallback) {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function localDateKey(dateInput = new Date()) {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return new Date().toLocaleDateString('en-CA');
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function loadSettings() {
  if (typeof window === 'undefined') return { ...DEFAULT_SETTINGS };
  const parsed = safeParse(window.localStorage.getItem(KEYS.SETTINGS), {});
  return { ...DEFAULT_SETTINGS, ...(parsed || {}) };
}

export function saveSettings(next) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(KEYS.SETTINGS, JSON.stringify({ ...DEFAULT_SETTINGS, ...next }));
}

export function getSarvamHeaders(settings = loadSettings()) {
  const headers = { 'Content-Type': 'application/json' };
  const key = (settings?.sarvamApiKey || '').trim();
  if (key) headers['x-sarvam-key'] = key;
  return headers;
}

export function loadRoleProfile() {
  if (typeof window === 'undefined') return { ...DEFAULT_ROLE_PROFILE };
  const parsed = safeParse(window.localStorage.getItem(KEYS.ROLE_PROFILE), {});
  return { ...DEFAULT_ROLE_PROFILE, ...(parsed || {}) };
}

export function saveRoleProfile(profile) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(
    KEYS.ROLE_PROFILE,
    JSON.stringify({ ...DEFAULT_ROLE_PROFILE, ...(profile || {}) })
  );
}

export function loadCustomScenarios() {
  if (typeof window === 'undefined') return [];
  const parsed = safeParse(window.localStorage.getItem(KEYS.CUSTOM_SCENARIOS), []);
  return Array.isArray(parsed) ? parsed : [];
}

export function saveCustomScenarios(list = []) {
  if (typeof window === 'undefined') return [];
  const clean = (Array.isArray(list) ? list : []).slice(0, 12);
  window.localStorage.setItem(KEYS.CUSTOM_SCENARIOS, JSON.stringify(clean));
  return clean;
}

export function clearRoleProfile() {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(KEYS.ROLE_PROFILE);
}

export function loadOnboardingDismissed() {
  if (typeof window === 'undefined') return false;
  return window.localStorage.getItem(KEYS.ONBOARDING) === 'true';
}

export function saveOnboardingDismissed(val) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(KEYS.ONBOARDING, val ? 'true' : 'false');
}

export function loadSiteTourSeen() {
  if (typeof window === 'undefined') return false;
  return window.localStorage.getItem(KEYS.SITE_TOUR_SEEN) === 'true';
}

export function saveSiteTourSeen(val) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(KEYS.SITE_TOUR_SEEN, val ? 'true' : 'false');
}

export function loadSpeakerHandle() {
  if (typeof window === 'undefined') return '';
  return window.localStorage.getItem(KEYS.SPEAKER_HANDLE) || '';
}

export function saveSpeakerHandle(handle = '') {
  if (typeof window === 'undefined') return '';
  const clean = String(handle || '').trim().slice(0, 36);
  if (clean) window.localStorage.setItem(KEYS.SPEAKER_HANDLE, clean);
  else window.localStorage.removeItem(KEYS.SPEAKER_HANDLE);
  return clean;
}

export function loadCrutchMemory() {
  if (typeof window === 'undefined') return { sessionsCompleted: 0, topCrutches: {} };
  const parsed = safeParse(window.localStorage.getItem(KEYS.CRUTCH_MEMORY), null);
  return parsed && typeof parsed.topCrutches === 'object'
    ? parsed
    : { sessionsCompleted: 0, topCrutches: {} };
}

export function recordCrutchesToMemory(events = []) {
  if (typeof window === 'undefined') return loadCrutchMemory();
  const current = loadCrutchMemory();
  const counts = { ...(current.topCrutches || {}) };
  for (const ev of events) {
    if (!ev || ev.kind === 'freeze') continue;
    const word = String(ev.word || '').toLowerCase().trim();
    if (!word) continue;
    counts[word] = (counts[word] || 0) + 1;
  }
  const next = {
    sessionsCompleted: (current.sessionsCompleted || 0) + 1,
    topCrutches: counts,
  };
  window.localStorage.setItem(KEYS.CRUTCH_MEMORY, JSON.stringify(next));
  return next;
}

export function clearCrutchMemory() {
  if (typeof window === 'undefined') return { sessionsCompleted: 0, topCrutches: {} };
  window.localStorage.removeItem(KEYS.CRUTCH_MEMORY);
  return { sessionsCompleted: 0, topCrutches: {} };
}

export function loadSessions() {
  if (typeof window === 'undefined') return [];
  const list = safeParse(window.localStorage.getItem(KEYS.SESSIONS), []);
  return Array.isArray(list) ? list : [];
}

export function recordPracticeSession(session) {
  if (typeof window === 'undefined' || !session) return [];
  const existing = loadSessions();
  const createdAt = session.createdAt || new Date().toISOString();
  const entry = {
    id: session.id || `sess_${Date.now().toString(36)}`,
    createdAt,
    dayKey: session.dayKey || localDateKey(new Date(createdAt)),
    scenarioId: session.scenarioId || 'custom',
    scenarioTitle: session.scenarioTitle || 'Practice Drill',
    category: session.category || 'Daily Clarity',
    languageCode: session.languageCode || 'codemix',
    shareId: session.shareId || null,
    anchorBeats: Array.isArray(session.anchorBeats) ? session.anchorBeats.slice(0, 6) : [],
    tightenedScript: String(session.tightenedScript || ''),
    dictateNotes: String(session.dictateNotes || ''),
    dictateModel: String(session.dictateModel || ''),
    attempt1: session.attempt1,
    attempt2: session.attempt2 || null,
  };

  const withoutDup = existing.filter((item) => item.id !== entry.id);
  const updated = [entry, ...withoutDup]
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
    .slice(0, 60);
  window.localStorage.setItem(KEYS.SESSIONS, JSON.stringify(updated));
  idbPutRecord(STORE_SESSIONS, entry).catch(() => {});
  return updated;
}

export function attachShareIdToSession(sessionId, shareId) {
  if (typeof window === 'undefined' || !sessionId || !shareId) return loadSessions();
  const existing = loadSessions();
  let changed = null;
  const updated = existing.map((s) => {
    if (s.id === sessionId) {
      changed = { ...s, shareId };
      return changed;
    }
    return s;
  });
  window.localStorage.setItem(KEYS.SESSIONS, JSON.stringify(updated));
  if (changed) idbPutRecord(STORE_SESSIONS, changed).catch(() => {});
  return updated;
}

export function updateSessionNotes(sessionId, patch = {}) {
  if (typeof window === 'undefined' || !sessionId) return loadSessions();
  const existing = loadSessions();
  let changed = null;
  const updated = existing.map((s) => {
    if (s.id === sessionId) {
      changed = { ...s, ...patch };
      return changed;
    }
    return s;
  });
  if (changed) {
    safeSetLocalItem(KEYS.SESSIONS, JSON.stringify(updated));
    idbPutRecord(STORE_SESSIONS, changed).catch(() => {});
  }
  return updated;
}

export function buildSessionNotesMarkdown(record = {}) {
  const title = record.scenarioTitle || record.category || 'Fluency Mirror Drill';
  const category = record.category || 'Daily Clarity';
  const day =
    record.dayKey ||
    (record.createdAt ? String(record.createdAt).slice(0, 10) : localDateKey(new Date()));
  const a1 = record.attempt1 || {};
  const a2 = record.attempt2 || null;

  const lines = [`# ${title}`, '', `- **Category:** ${category}`, `- **Date:** ${day}`];

  if (a2) {
    lines.push(
      `- **Time-to-Point:** ${a1.timeToPointSec ?? '-'}s -> ${a2.timeToPointSec ?? '-'}s`
    );
    lines.push(
      `- **Crutches/min:** ${a1.crutchesPerMin ?? '-'} -> ${a2.crutchesPerMin ?? '-'}`
    );
    lines.push(
      `- **Sarvam Prism Clarity:** ${a1.prismScore ?? '-'}/100 -> ${a2.prismScore ?? '-'}/100`
    );
  } else {
    lines.push(`- **Time-to-Point:** ${a1.timeToPointSec ?? '-'}s`);
    lines.push(`- **Crutches/min:** ${a1.crutchesPerMin ?? '-'}`);
    lines.push(`- **Sarvam Prism Clarity:** ${a1.prismScore ?? '-'}/100`);
  }

  const dictateNotes = String(record.dictateNotes || '').trim();
  const tightenedScript = String(
    record.tightenedScript || a2?.cleanedTranscript || a1?.cleanedTranscript || ''
  ).trim();
  const anchorBeats = Array.isArray(record.anchorBeats)
    ? record.anchorBeats.map((b) => String(b || '').trim()).filter(Boolean)
    : [];

  if (dictateNotes) {
    const modelTag = record.dictateModel ? ` (${record.dictateModel})` : '';
    lines.push('', `## Clean Bullet Notes · Sarvam Dictate${modelTag}`, '', dictateNotes);
  } else if (tightenedScript) {
    lines.push('', '## Crisp Script (Tightened)', '', tightenedScript);
  }

  if (anchorBeats.length > 0) {
    lines.push('', '## 3 Anchor Beats', '');
    anchorBeats.slice(0, 3).forEach((beat, idx) => {
      lines.push(`${idx + 1}. ${beat}`);
    });
  }

  lines.push('', '---', '*Exported from Fluency Mirror · Powered by Sarvam AI*');
  return lines.join('\n');
}

export function clearSessions() {
  if (typeof window === 'undefined') return [];
  window.localStorage.removeItem(KEYS.SESSIONS);
  idbClearStore(STORE_SESSIONS).catch(() => {});
  return [];
}

export function clearShareCards() {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(KEYS.SHARES);
  idbClearStore(STORE_SHARES).catch(() => {});
}

export function clearAllLocalData({ includeApiKey = false } = {}) {
  if (typeof window === 'undefined') return;
  clearSessions();
  clearShareCards();
  clearCrutchMemory();
  clearRoleProfile();
  window.localStorage.removeItem(KEYS.CUSTOM_SCENARIOS);
  window.localStorage.removeItem(KEYS.SPEAKER_HANDLE);
  window.localStorage.removeItem(KEYS.ONBOARDING);
  window.localStorage.removeItem(KEYS.SITE_TOUR_SEEN);
  if (includeApiKey) {
    const current = loadSettings();
    saveSettings({ ...current, sarvamApiKey: '' });
  }
}

function capSharesForLocalStorage(sharesObj = {}, maxLocal = 25) {
  const entries = Object.values(sharesObj || {}).filter((s) => s && s.id);
  entries.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  const capped = {};
  for (const item of entries.slice(0, maxLocal)) {
    capped[item.id] = item;
  }
  return capped;
}

function safeSetLocalItem(key, val) {
  try {
    window.localStorage.setItem(key, val);
  } catch {
    // Graceful when localStorage quota is full; IndexedDB retains full history
  }
}

export async function hydrateStorageFromIndexedDb() {
  if (typeof window === 'undefined') {
    return { sessions: [], idbActive: false };
  }
  const idbActive = await isIndexedDbAvailable();
  const local = loadSessions();
  if (!idbActive) {
    return { sessions: local, idbActive: false };
  }

  const remote = await idbGetAll(STORE_SESSIONS);
  const byId = new Map();
  for (const s of [...remote, ...local]) {
    if (s?.id) byId.set(s.id, s);
  }
  for (const row of local) {
    idbPutRecord(STORE_SESSIONS, row).catch(() => {});
  }
  const merged = Array.from(byId.values())
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
    .slice(0, 60);
  safeSetLocalItem(KEYS.SESSIONS, JSON.stringify(merged));

  const localShares = safeParse(window.localStorage.getItem(KEYS.SHARES), {});
  const remoteShares = await idbGetAll(STORE_SHARES);
  const mergedShares = { ...localShares };
  for (const sh of remoteShares) {
    if (sh?.id && !mergedShares[sh.id]) mergedShares[sh.id] = sh;
  }
  for (const sh of Object.values(localShares)) {
    if (sh?.id) idbPutRecord(STORE_SHARES, sh).catch(() => {});
  }
  safeSetLocalItem(KEYS.SHARES, JSON.stringify(capSharesForLocalStorage(mergedShares, 25)));

  return { sessions: merged, idbActive: true };
}

export function computeDailyStreak(sessions = loadSessions()) {
  if (!sessions.length) return { currentStreak: 0, totalSessions: 0, practicedToday: false };
  const uniqueDays = Array.from(new Set(sessions.map((s) => s.dayKey).filter(Boolean)))
    .sort()
    .reverse();
  const today = localDateKey(new Date());
  const yesterday = localDateKey(new Date(Date.now() - 86400000));
  const practicedToday = uniqueDays[0] === today;

  let streak = 0;
  let expected = practicedToday ? today : uniqueDays[0] === yesterday ? yesterday : null;
  if (!expected) {
    return { currentStreak: 0, totalSessions: sessions.length, practicedToday: false };
  }

  for (const day of uniqueDays) {
    if (day === expected) {
      streak += 1;
      const d = new Date(`${day}T12:00:00`);
      d.setDate(d.getDate() - 1);
      expected = localDateKey(d);
    } else if (day < expected) {
      break;
    }
  }
  return { currentStreak: streak, totalSessions: sessions.length, practicedToday };
}

export function buildLast7DayActivity(sessions = loadSessions()) {
  const dayCounts = new Map();
  for (const s of sessions) {
    if (!s?.dayKey) continue;
    dayCounts.set(s.dayKey, (dayCounts.get(s.dayKey) || 0) + 1);
  }
  const days = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const dt = new Date(Date.now() - offset * 86400000);
    const key = localDateKey(dt);
    days.push({
      key,
      shortLabel: dt.toLocaleDateString('en-US', { weekday: 'short' }),
      count: dayCounts.get(key) || 0,
      isToday: offset === 0,
    });
  }
  return days;
}

export const DEMO_SHARE_CARD = {
  id: 'demo',
  createdAt: '2026-12-25T09:30:00.000Z',
  scenarioTitle: 'Salary & Rate Negotiation',
  category: 'Salary & Rate Negotiation',
  languageCode: 'codemix',
  streakDays: 3,
  attempt1: {
    durationSec: 38,
    timeToPointSec: 15.2,
    crutchesPerMin: 11.4,
    freezeCount: 2,
    wordsPerMin: 118,
    prismScore: 46,
    events: [
      { kind: 'filler', timestampSec: 1.5, word: 'uh' },
      { kind: 'filler', timestampSec: 3.2, word: 'actually' },
      { kind: 'hinglish', timestampSec: 6.4, word: 'matlab' },
      { kind: 'freeze', timestampSec: 10.5, word: '1.8s freeze' },
      { kind: 'hinglish', timestampSec: 13.8, word: 'bas' },
      { kind: 'hinglish', timestampSec: 18.2, word: 'yaar' },
      { kind: 'freeze', timestampSec: 23.0, word: '1.5s freeze' },
    ],
    prism: {
      directness: { score: 2.1 },
      structure: { score: 2.4 },
      filler_control: { score: 1.8 },
      pressure_recovery: { recovered: false },
    },
    rawTranscript:
      'Uh hi, actually thanks for sending the offer, matlab I really appreciate it. Bas I was checking market bands and yaar given my backend caching work, like, I wanted to ask if we could revisit the base compensation.',
  },
  attempt2: {
    durationSec: 27,
    timeToPointSec: 2.1,
    crutchesPerMin: 0.0,
    freezeCount: 0,
    wordsPerMin: 142,
    prismScore: 91,
    keytermCoverage: {
      total: 6,
      hitCount: 5,
      hitRatePct: 83,
      hitTerms: ['24 LPA', 'API latency', '40 percent', 'checkout', 'base'],
      missedTerms: ['p95 SLA'],
    },
    prism: {
      directness: { score: 4.8 },
      structure: { score: 4.6 },
      filler_control: { score: 4.9 },
      pressure_recovery: { recovered: true },
    },
    cleanedTranscript:
      'Thank you for the offer. Based on three years cutting checkout API latency by 40 percent, I am targeting 24 LPA base and ready to sign this week once we align there.',
  },
  anchorBeats: [
    'Lead: Thank the team and state your target 24 LPA base in sentence one.',
    'Proof: Cite reducing checkout API latency by 40 percent in production.',
    'Impact: Commit clearly to signing this week once base aligns.',
  ],
};

export function computeEarnedTier(card) {
  const a1 = card?.attempt1 || {};
  const a2 = card?.attempt2 || {};
  const prism1 = Number(a1.prismScore || 0);
  const prism2 = Number(a2.prismScore || 0);
  const prismDelta = Math.round(prism2 - prism1);
  const ttp2 = Number(a2.timeToPointSec || 0);
  const freezes2 = Number(a2.freezeCount || 0);
  const cpm2 = Number(a2.crutchesPerMin || 0);

  if (prism2 >= 88 && ttp2 > 0 && ttp2 <= 3.0 && freezes2 === 0 && cpm2 <= 0.5) {
    return {
      tierCode: 'TIER S',
      tierLabel: 'RAZOR SHARP',
      headline: 'Direct Under 3s · Zero Freezes',
      tone: 'emerald',
    };
  }
  if (prismDelta >= 20) {
    return {
      tierCode: 'TIER A+',
      tierLabel: `BREAKTHROUGH +${prismDelta}`,
      headline: `+${prismDelta} pts Calibrated Prism Swing`,
      tone: 'blue',
    };
  }
  if (prism2 >= 75) {
    return {
      tierCode: 'TIER A',
      tierLabel: 'VERIFIED CLARITY',
      headline: 'Structured Under Pressure',
      tone: 'emerald',
    };
  }
  return {
    tierCode: 'ACTIVE REP',
    tierLabel: 'CLARITY LOGGED',
    headline: '90-Second Daily Drill Completed',
    tone: 'neutral',
  };
}

export function saveShareCard(payload) {
  if (typeof window === 'undefined') return 'demo';
  const id = payload.id || `fm_${Date.now().toString(36)}`;
  const shares = safeParse(window.localStorage.getItem(KEYS.SHARES), {});
  const record = { ...payload, id, createdAt: payload.createdAt || new Date().toISOString() };
  shares[id] = record;
  safeSetLocalItem(KEYS.SHARES, JSON.stringify(capSharesForLocalStorage(shares, 25)));
  idbPutRecord(STORE_SHARES, record).catch(() => {});
  return id;
}

export function loadShareCard(id) {
  if (!id || id === 'demo') return DEMO_SHARE_CARD;
  if (typeof window === 'undefined') return null;
  const shares = safeParse(window.localStorage.getItem(KEYS.SHARES), {});
  return shares[id] || null;
}

export async function loadShareCardAsync(id) {
  const sync = loadShareCard(id);
  if (sync) return sync;
  if (!id || id === 'demo') return DEMO_SHARE_CARD;
  return idbGetOne(STORE_SHARES, id);
}

function bytesToBase64Url(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  const b64 =
    typeof btoa === 'function' ? btoa(binary) : Buffer.from(bytes).toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(b64u) {
  const norm = String(b64u || '').replace(/-/g, '+').replace(/_/g, '/');
  const pad = norm.length % 4 === 0 ? '' : '='.repeat(4 - (norm.length % 4));
  const full = `${norm}${pad}`;
  if (typeof atob === 'function') {
    const bin = atob(full);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
    return out;
  }
  return new Uint8Array(Buffer.from(full, 'base64'));
}

export function encodeShareCardToHash(
  card,
  { hideTranscript = false, speakerHandle = '', heroStat = 'prism' } = {}
) {
  if (!card) return '';
  const a1 = card.attempt1 || {};
  const a2 = card.attempt2 || {};
  const compactWeek = Array.isArray(card.weekActivity)
    ? card.weekActivity.slice(-7).map((d) => (d && Number(d.count || 0) > 0 ? 1 : 0))
    : [];

  const payload = {
    v: 1,
    id: String(card.id || 'shared').slice(0, 32),
    t: String(card.scenarioTitle || card.category || 'Practice Drill').slice(0, 80),
    c: String(card.category || 'Daily Clarity').slice(0, 50),
    l: String(card.languageCode || 'codemix').slice(0, 16),
    d: String(card.createdAt || new Date().toISOString()).slice(0, 32),
    s: Math.max(1, Number(card.streakDays || 1)),
    r: Math.max(1, Number(card.repNumber || card.streakDays || 1)),
    w: compactWeek,
    h: String(speakerHandle || '').trim().slice(0, 36),
    hs: ['prism', 'time', 'fillers'].includes(heroStat) ? heroStat : 'prism',
    pt: hideTranscript ? 1 : 0,
    a1: {
      du: Number(a1.durationSec || 0),
      tp: Number(a1.timeToPointSec || 0),
      cp: Number(a1.crutchesPerMin || 0),
      fr: Number(a1.freezeCount || 0),
      wp: Number(a1.wordsPerMin || 0),
      ps: Number(a1.prismScore || 0),
      ev: Array.isArray(a1.events)
        ? a1.events.slice(0, 10).map((e) => [
            e?.kind === 'freeze' ? 'f' : e?.kind === 'hinglish' ? 'h' : 'x',
            Number(e?.timestampSec || 0),
            String(e?.word || '').slice(0, 20),
          ])
        : [],
      pr: a1.prism || null,
      raw: hideTranscript ? '' : String(a1.rawTranscript || '').slice(0, 260),
    },
    a2: {
      du: Number(a2.durationSec || 0),
      tp: Number(a2.timeToPointSec || 0),
      cp: Number(a2.crutchesPerMin || 0),
      fr: Number(a2.freezeCount || 0),
      wp: Number(a2.wordsPerMin || 0),
      ps: Number(a2.prismScore || 0),
      pr: a2.prism || null,
      kc: a2.keytermCoverage
        ? {
            hitCount: Number(a2.keytermCoverage.hitCount || 0),
            total: Number(a2.keytermCoverage.total || 0),
            hitRatePct: Number(a2.keytermCoverage.hitRatePct || 0),
          }
        : null,
      cln: hideTranscript ? '' : String(a2.cleanedTranscript || '').slice(0, 260),
    },
    b:
      !hideTranscript && Array.isArray(card.anchorBeats)
        ? card.anchorBeats.slice(0, 3).map((b) => String(b || '').slice(0, 110))
        : [],
  };

  try {
    const json = JSON.stringify(payload);
    const bytes = new TextEncoder().encode(json);
    return bytesToBase64Url(bytes);
  } catch {
    return '';
  }
}

export function decodeShareCardFromHash(hashString = '') {
  const rawHash = String(hashString || '').replace(/^#/, '');
  if (!rawHash) return null;
  const params = new URLSearchParams(rawHash);
  const encoded = params.get('d');
  if (!encoded || encoded.length > 6000) return null;
  try {
    const bytes = base64UrlToBytes(encoded);
    const parsed = JSON.parse(new TextDecoder().decode(bytes));
    if (!parsed || parsed.v !== 1 || !parsed.a1 || !parsed.a2) return null;

    const weekBits = Array.isArray(parsed.w) ? parsed.w.slice(0, 7) : [];
    const fallbackLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const weekActivity =
      weekBits.length === 7
        ? weekBits.map((bit, i) => ({
            shortLabel: fallbackLabels[i],
            count: bit ? 1 : 0,
            isToday: i === 6,
          }))
        : null;

    return {
      id: parsed.id || 'shared',
      scenarioTitle: parsed.t || 'Practice Drill',
      category: parsed.c || 'Daily Clarity',
      languageCode: parsed.l || 'codemix',
      createdAt: parsed.d || new Date().toISOString(),
      streakDays: Math.max(1, Number(parsed.s || 1)),
      repNumber: Math.max(1, Number(parsed.r || 1)),
      weekActivity,
      sharedMeta: {
        speakerHandle: parsed.h || '',
        heroStat: ['prism', 'time', 'fillers'].includes(parsed.hs) ? parsed.hs : 'prism',
        hideTranscript: Boolean(parsed.pt),
      },
      attempt1: {
        durationSec: Number(parsed.a1.du || 0),
        timeToPointSec: Number(parsed.a1.tp || 0),
        crutchesPerMin: Number(parsed.a1.cp || 0),
        freezeCount: Number(parsed.a1.fr || 0),
        wordsPerMin: Number(parsed.a1.wp || 0),
        prismScore: Number(parsed.a1.ps || 0),
        prism: parsed.a1.pr || null,
        events: Array.isArray(parsed.a1.ev)
          ? parsed.a1.ev.map((row) => ({
              kind: row[0] === 'f' ? 'freeze' : row[0] === 'h' ? 'hinglish' : 'filler',
              timestampSec: Number(row[1] || 0),
              word: String(row[2] || ''),
            }))
          : [],
        rawTranscript: String(parsed.a1.raw || ''),
      },
      attempt2: {
        durationSec: Number(parsed.a2.du || 0),
        timeToPointSec: Number(parsed.a2.tp || 0),
        crutchesPerMin: Number(parsed.a2.cp || 0),
        freezeCount: Number(parsed.a2.fr || 0),
        wordsPerMin: Number(parsed.a2.wp || 0),
        prismScore: Number(parsed.a2.ps || 0),
        prism: parsed.a2.pr || null,
        keytermCoverage: parsed.a2.kc || null,
        cleanedTranscript: String(parsed.a2.cln || ''),
      },
      anchorBeats: Array.isArray(parsed.b) ? parsed.b : [],
      isSharedSnapshot: true,
    };
  } catch {
    return null;
  }
}
