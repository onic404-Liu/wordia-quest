import { HERO_START } from '../data/balance.js';

const LEGACY_SAVE_KEY = 'wordia_quest_save_v1';
const ACCOUNTS_KEY = 'wordia_quest_accounts_v2';
export const SLOT_IDS = ['slot_1', 'slot_2', 'slot_3'];

const DEFAULT_SLOT_LABELS = {
  slot_1: '冒險檔案 1',
  slot_2: '冒險檔案 2',
  slot_3: '冒險檔案 3',
};

function getSystemReduceMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export const DEFAULT_SAVE = {
  heroName: '拼字小勇者',
  level: 1,
  xp: 0,
  hp: HERO_START.maxHp,
  baseMaxHp: HERO_START.maxHp,
  baseAtk: HERO_START.atk,
  gold: 60,
  berries: 3,
  difficulty: 'high', // 'low' (1-2年級) | 'high' (3-6年級)
  speechSlow: false,
  sfxMuted: false,
  bgmEnabled: false,
  reduceMotion: false,
  freeExploreAll: false,
  currentChapter: 'orchard',
  chapterPositions: {},
  unlockedChapters: ['orchard'],
  defeatedNodes: [],
  openedChests: [],
  collectedWords: [],
  wrongWords: [],
  wordMastery: {},
  seenStories: [],
  equipped: {
    hat: 'hat_straw',
    outfit: 'outfit_green',
    weapon: 'weapon_pencil',
    style: 'style_brown',
  },
  ownedItems: ['hat_straw', 'outfit_green', 'weapon_pencil', 'style_brown'],
  activePetId: 'pip',
  pets: {
    pip: { unlocked: true, xp: 0, affection: 1 },
  },
  achievements: {
    unlocked: [],
    claimed: [],
    unlockedAt: {},
  },
  dailyMinigame: {
    date: '',
    count: 0,
  },
  stats: {
    totalCorrect: 0,
    totalWrong: 0,
    battlesWon: 0,
    maxCombo: 0,
    ultimatesUsed: 0,
    fixedWrongCount: 0,
    minigamesPlayed: 0,
  },
};

function slotStorageKey(slotId) {
  const safeId = SLOT_IDS.includes(slotId) ? slotId : SLOT_IDS[0];
  return `wordia_quest_slot_${safeId}_v2`;
}

export function createFreshSave() {
  const base = structuredClone(DEFAULT_SAVE);
  base.reduceMotion = getSystemReduceMotion();
  return base;
}

export function normalizeSave(parsed) {
  const fresh = createFreshSave();
  if (!parsed || typeof parsed !== 'object') return fresh;
  return {
    ...fresh,
    ...parsed,
    chapterPositions: { ...(parsed.chapterPositions || {}) },
    unlockedChapters: Array.isArray(parsed.unlockedChapters) && parsed.unlockedChapters.length > 0
      ? [...parsed.unlockedChapters]
      : [...fresh.unlockedChapters],
    defeatedNodes: Array.isArray(parsed.defeatedNodes) ? [...parsed.defeatedNodes] : [],
    openedChests: Array.isArray(parsed.openedChests) ? [...parsed.openedChests] : [],
    collectedWords: Array.isArray(parsed.collectedWords) ? [...parsed.collectedWords] : [],
    wrongWords: Array.isArray(parsed.wrongWords) ? [...parsed.wrongWords] : [],
    wordMastery: { ...(parsed.wordMastery || {}) },
    seenStories: Array.isArray(parsed.seenStories) ? [...parsed.seenStories] : [],
    equipped: { ...fresh.equipped, ...(parsed.equipped || {}) },
    ownedItems: Array.isArray(parsed.ownedItems) && parsed.ownedItems.length > 0
      ? [...new Set([...fresh.ownedItems, ...parsed.ownedItems])]
      : [...fresh.ownedItems],
    pets: { ...fresh.pets, ...(parsed.pets || {}) },
    achievements: {
      unlocked: Array.isArray(parsed.achievements?.unlocked) ? [...parsed.achievements.unlocked] : [],
      claimed: Array.isArray(parsed.achievements?.claimed) ? [...parsed.achievements.claimed] : [],
      unlockedAt: { ...(parsed.achievements?.unlockedAt || {}) },
    },
    dailyMinigame: {
      date: typeof parsed.dailyMinigame?.date === 'string' ? parsed.dailyMinigame.date : '',
      count: Number.isFinite(parsed.dailyMinigame?.count) ? parsed.dailyMinigame.count : 0,
    },
    stats: {
      ...fresh.stats,
      ...(parsed.stats || {}),
    },
  };
}

function safeGetItem(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetItem(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota errors
  }
}

function safeRemoveItem(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    // Ignore storage errors
  }
}

function createDefaultMeta(migratedFromV1 = false) {
  const now = new Date().toISOString();
  return {
    version: 2,
    activeSlotId: SLOT_IDS[0],
    migratedFromV1,
    slots: SLOT_IDS.map((id) => ({
      id,
      label: DEFAULT_SLOT_LABELS[id],
      createdAt: id === SLOT_IDS[0] ? now : '',
      lastPlayedAt: id === SLOT_IDS[0] ? now : '',
    })),
  };
}

function normalizeMeta(rawMeta) {
  const fallback = createDefaultMeta(false);
  if (!rawMeta || typeof rawMeta !== 'object') return fallback;
  const activeSlotId = SLOT_IDS.includes(rawMeta.activeSlotId) ? rawMeta.activeSlotId : SLOT_IDS[0];
  const byId = new Map((Array.isArray(rawMeta.slots) ? rawMeta.slots : []).map((s) => [s.id, s]));
  return {
    version: 2,
    activeSlotId,
    migratedFromV1: Boolean(rawMeta.migratedFromV1),
    slots: SLOT_IDS.map((id) => {
      const existing = byId.get(id);
      return {
        id,
        label: existing?.label || DEFAULT_SLOT_LABELS[id],
        createdAt: existing?.createdAt || '',
        lastPlayedAt: existing?.lastPlayedAt || '',
      };
    }),
  };
}

export function isSlotStarted(save) {
  if (!save) return false;
  return (
    save.defeatedNodes?.length > 0 ||
    save.collectedWords?.length > 0 ||
    (save.level || 1) > 1 ||
    (save.stats?.minigamesPlayed || 0) > 0 ||
    (save.seenStories?.length || 0) > 0 ||
    (save.heroName && save.heroName !== DEFAULT_SAVE.heroName)
  );
}

export function loadSlotSave(slotId) {
  const raw = safeGetItem(slotStorageKey(slotId));
  if (!raw) return createFreshSave();
  try {
    return normalizeSave(JSON.parse(raw));
  } catch {
    return createFreshSave();
  }
}

export function writeSlotSave(slotId, save) {
  const safeId = SLOT_IDS.includes(slotId) ? slotId : SLOT_IDS[0];
  const normalized = normalizeSave(save);
  safeSetItem(slotStorageKey(safeId), JSON.stringify(normalized));

  const rawMeta = safeGetItem(ACCOUNTS_KEY);
  let meta = fallbackMetaSafe(rawMeta);
  const now = new Date().toISOString();
  meta = {
    ...meta,
    slots: meta.slots.map((s) =>
      s.id === safeId
        ? { ...s, createdAt: s.createdAt || now, lastPlayedAt: now }
        : s
    ),
  };
  safeSetItem(ACCOUNTS_KEY, JSON.stringify(meta));
  return normalized;
}

function fallbackMetaSafe(rawMeta) {
  if (!rawMeta) return createDefaultMeta(false);
  try {
    return normalizeMeta(JSON.parse(rawMeta));
  } catch {
    return createDefaultMeta(false);
  }
}

function ensureAccountSystemInitialized() {
  const rawMeta = safeGetItem(ACCOUNTS_KEY);
  if (rawMeta) {
    try {
      const parsed = normalizeMeta(JSON.parse(rawMeta));
      return parsed;
    } catch {
      // Fall through to re-initialize
    }
  }

  // Painless migration from legacy single-slot v1 save (keep v1 untouched as backup)
  let migrated = false;
  const legacyRaw = safeGetItem(LEGACY_SAVE_KEY);
  let slot1Save = createFreshSave();
  if (legacyRaw) {
    try {
      slot1Save = normalizeSave(JSON.parse(legacyRaw));
      migrated = true;
    } catch {
      slot1Save = createFreshSave();
    }
  }

  const meta = createDefaultMeta(migrated);
  safeSetItem(ACCOUNTS_KEY, JSON.stringify(meta));
  if (migrated || !safeGetItem(slotStorageKey(SLOT_IDS[0]))) {
    safeSetItem(slotStorageKey(SLOT_IDS[0]), JSON.stringify(slot1Save));
  }
  return meta;
}

export function getAccountsMeta() {
  return ensureAccountSystemInitialized();
}

export function listSlotSummaries() {
  const meta = ensureAccountSystemInitialized();
  return meta.slots.map((slot) => {
    const raw = safeGetItem(slotStorageKey(slot.id));
    const save = loadSlotSave(slot.id);
    return {
      ...slot,
      isActive: meta.activeSlotId === slot.id,
      initialized: Boolean(raw),
      hasProgress: isSlotStarted(save),
      save,
    };
  });
}

export function loadAccountSystem() {
  const meta = ensureAccountSystemInitialized();
  const activeSlotId = meta.activeSlotId;
  const save = loadSlotSave(activeSlotId);
  return { meta, activeSlotId, save };
}

export function switchActiveSlot(slotId) {
  const meta = ensureAccountSystemInitialized();
  const targetId = SLOT_IDS.includes(slotId) ? slotId : SLOT_IDS[0];
  const now = new Date().toISOString();
  const raw = safeGetItem(slotStorageKey(targetId));
  const save = raw ? loadSlotSave(targetId) : createFreshSave();
  if (!raw) {
    safeSetItem(slotStorageKey(targetId), JSON.stringify(save));
  }
  const nextMeta = {
    ...meta,
    activeSlotId: targetId,
    slots: meta.slots.map((s) =>
      s.id === targetId
        ? { ...s, createdAt: s.createdAt || now, lastPlayedAt: now }
        : s
    ),
  };
  safeSetItem(ACCOUNTS_KEY, JSON.stringify(nextMeta));
  return { meta: nextMeta, activeSlotId: targetId, save };
}

export function resetSlotSave(slotId) {
  const meta = ensureAccountSystemInitialized();
  const targetId = SLOT_IDS.includes(slotId) ? slotId : meta.activeSlotId;
  safeRemoveItem(slotStorageKey(targetId));
  const fresh = createFreshSave();
  if (meta.activeSlotId === targetId) {
    safeSetItem(slotStorageKey(targetId), JSON.stringify(fresh));
  }
  const nextMeta = {
    ...meta,
    slots: meta.slots.map((s) =>
      s.id === targetId
        ? { ...s, lastPlayedAt: meta.activeSlotId === targetId ? new Date().toISOString() : '' }
        : s
    ),
  };
  safeSetItem(ACCOUNTS_KEY, JSON.stringify(nextMeta));
  return { meta: nextMeta, save: fresh };
}

// Backward-compatible single-save helpers
export function loadSave() {
  return loadAccountSystem().save;
}

export function writeSave(save) {
  const meta = ensureAccountSystemInitialized();
  return writeSlotSave(meta.activeSlotId, save);
}

export function resetSave() {
  const meta = ensureAccountSystemInitialized();
  return resetSlotSave(meta.activeSlotId).save;
}
