import { beforeEach, describe, expect, it } from 'vitest';

class MemoryStorage {
  constructor() { this.map = new Map(); }
  getItem(k) { return this.map.has(k) ? this.map.get(k) : null; }
  setItem(k, v) { this.map.set(k, String(v)); }
  removeItem(k) { this.map.delete(k); }
  clear() { this.map.clear(); }
}
globalThis.localStorage = new MemoryStorage();

const storage = await import('../src/utils/storage.js');

describe('save files', () => {
  beforeEach(() => localStorage.clear());

  it('keeps chapter, level and review words after closing and reopening', () => {
    const save = {
      ...storage.createFreshSave(),
      level: 4,
      currentChapter: 'academy',
      unlockedChapters: ['orchard', 'forest', 'academy'],
      wrongWords: ['grape', 'owl'],
      wordMastery: { apple: 3 },
    };
    storage.writeSlotSave('slot_2', save);
    const reopened = storage.loadSlotSave('slot_2');
    expect(reopened.level).toBe(4);
    expect(reopened.currentChapter).toBe('academy');
    expect(reopened.unlockedChapters).toEqual(['orchard', 'forest', 'academy']);
    expect(reopened.wrongWords).toEqual(['grape', 'owl']);
    expect(reopened.wordMastery).toEqual({ apple: 3 });
  });

  it('keeps the three slots separate', () => {
    storage.writeSlotSave('slot_1', { ...storage.createFreshSave(), gold: 111 });
    storage.writeSlotSave('slot_3', { ...storage.createFreshSave(), gold: 333 });
    expect(storage.loadSlotSave('slot_1').gold).toBe(111);
    expect(storage.loadSlotSave('slot_3').gold).toBe(333);
    expect(storage.loadSlotSave('slot_2').gold).toBe(storage.DEFAULT_SAVE.gold);
  });

  it('starts a fresh save instead of crashing on a corrupted one', () => {
    localStorage.setItem('wordia_quest_slot_slot_1_v2', '{not json');
    expect(storage.loadSlotSave('slot_1').level).toBe(1);
  });

  it('fills fields that an older save does not have', () => {
    const old = storage.normalizeSave({ level: 2, gold: 90 });
    expect(old.level).toBe(2);
    expect(old.wrongWords).toEqual([]);
    expect(old.stats.totalCorrect).toBe(0);
    expect(old.equipped.weapon).toBeTruthy();
  });
});
