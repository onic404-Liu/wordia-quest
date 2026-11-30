const SAVE_KEY = 'wordia_quest_save_v1';

export const DEFAULT_SAVE = {
  heroName: '拼字小勇者',
  level: 1,
  xp: 0,
  hp: 100,
  baseMaxHp: 100,
  baseAtk: 22,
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
  stats: {
    totalCorrect: 0,
    totalWrong: 0,
    battlesWon: 0,
  },
};

export function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return structuredClone(DEFAULT_SAVE);
    const parsed = JSON.parse(raw);
    return {
      ...structuredClone(DEFAULT_SAVE),
      ...parsed,
      chapterPositions: { ...(parsed.chapterPositions || {}) },
      equipped: { ...DEFAULT_SAVE.equipped, ...(parsed.equipped || {}) },
      pets: { ...DEFAULT_SAVE.pets, ...(parsed.pets || {}) },
      stats: { ...DEFAULT_SAVE.stats, ...(parsed.stats || {}) },
    };
  } catch {
    return structuredClone(DEFAULT_SAVE);
  }
}

export function writeSave(save) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetSave() {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // Ignore
  }
  return structuredClone(DEFAULT_SAVE);
}

export function xpForNextLevel(level) {
  return 60 + (level - 1) * 40;
}
