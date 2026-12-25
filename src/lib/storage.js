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
  SESSIONS: 'fm_sessions_v2',
  SHARES: 'fm_shares_v2',
};

export const DEFAULT_SETTINGS = {
  sarvamApiKey: '',
  ttsModel: 'bulbul:v4-pro',
  speaker: 'simran_en_customer',
  languageCode: 'codemix',
  cutMeOff: true,
  whisperMode: true,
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

export function clearSessions() {
  if (typeof window === 'undefined') return [];
  window.localStorage.removeItem(KEYS.SESSIONS);
  idbClearStore(STORE_SESSIONS).catch(() => {});
  return [];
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
  window.localStorage.setItem(KEYS.SESSIONS, JSON.stringify(merged));

  const localShares = safeParse(window.localStorage.getItem(KEYS.SHARES), {});
  const remoteShares = await idbGetAll(STORE_SHARES);
  const mergedShares = { ...localShares };
  for (const sh of remoteShares) {
    if (sh?.id && !mergedShares[sh.id]) mergedShares[sh.id] = sh;
  }
  for (const sh of Object.values(localShares)) {
    if (sh?.id) idbPutRecord(STORE_SHARES, sh).catch(() => {});
  }
  window.localStorage.setItem(KEYS.SHARES, JSON.stringify(mergedShares));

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
  attempt1: {
    durationSec: 38,
    timeToPointSec: 15.2,
    crutchesPerMin: 11.4,
    freezeCount: 2,
    prismScore: 46,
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
    prismScore: 91,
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

export function saveShareCard(payload) {
  if (typeof window === 'undefined') return 'demo';
  const id = payload.id || `fm_${Date.now().toString(36)}`;
  const shares = safeParse(window.localStorage.getItem(KEYS.SHARES), {});
  const record = { ...payload, id, createdAt: payload.createdAt || new Date().toISOString() };
  shares[id] = record;
  window.localStorage.setItem(KEYS.SHARES, JSON.stringify(shares));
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
