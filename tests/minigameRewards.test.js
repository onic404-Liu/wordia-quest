import { describe, expect, it } from 'vitest';
import {
  CAPPED_GOLD,
  DAILY_HIGH_REWARD_LIMIT,
  applyMinigameResult,
  applyWordProgress,
  rewardAmounts,
} from '../src/utils/minigameRewards.js';

const baseSave = () => ({
  gold: 100,
  berries: 2,
  collectedWords: ['apple', 'banana'],
  wrongWords: ['grape', 'mango'],
  wordMastery: { apple: 1 },
  activePetId: 'pip',
  pets: { pip: { unlocked: true, xp: 10, affection: 0 } },
  dailyMinigame: { date: '', count: 0 },
  stats: { fixedWrongCount: 0, minigamesPlayed: 0 },
});
const round = { baseGold: 20, baseBerries: 1, petXp: 5, todayKey: '2026-12-04' };

describe('daily reward cap', () => {
  it('pays full rewards until the daily limit, then only a little gold', () => {
    expect(rewardAmounts({ playedToday: DAILY_HIGH_REWARD_LIMIT - 1, baseGold: 20, baseBerries: 1, petXp: 5 }))
      .toEqual({ withinCap: true, gold: 20, berries: 1, petXp: 5 });
    expect(rewardAmounts({ playedToday: DAILY_HIGH_REWARD_LIMIT, baseGold: 20, baseBerries: 1, petXp: 5 }))
      .toEqual({ withinCap: false, gold: CAPPED_GOLD, berries: 0, petXp: 0 });
  });

  it('counts rounds per day and starts over on a new day', () => {
    let save = baseSave();
    for (let i = 0; i < 3; i += 1) save = applyMinigameResult(save, { ...round, firstTryIds: [] });
    expect(save.dailyMinigame).toEqual({ date: '2026-12-04', count: 3 });
    save = applyMinigameResult(save, { ...round, firstTryIds: [], todayKey: '2026-12-05' });
    expect(save.dailyMinigame).toEqual({ date: '2026-12-05', count: 1 });
  });

  it('pays the capped amount after five rounds in one day', () => {
    let save = baseSave();
    for (let i = 0; i < 5; i += 1) save = applyMinigameResult(save, { ...round, firstTryIds: [] });
    const goldBefore = save.gold;
    save = applyMinigameResult(save, { ...round, firstTryIds: [] });
    expect(save.gold - goldBefore).toBe(CAPPED_GOLD);
    expect(save.pets.pip.xp).toBe(10 + 5 * 5);
  });
});

describe('word progress (A2-4, A2-5)', () => {
  it('a wrong word answered right on the first try is fixed and gains mastery', () => {
    const r = applyWordProgress(baseSave(), ['grape']);
    expect(r.wrongWords).toEqual(['mango']);
    expect(r.wordMastery.grape).toBe(1);
    expect(r.fixedWrongCount).toBe(1);
    expect(r.collectedWords).toContain('grape');
  });

  it('a wrong word missed on the way stays in the wrong list', () => {
    const r = applyWordProgress(baseSave(), ['apple']);
    expect(r.wrongWords).toEqual(['grape', 'mango']);
    expect(r.wordMastery.grape).toBeUndefined();
    expect(r.fixedWrongCount).toBe(0);
  });

  it('a collected word gains mastery without changing the wrong list', () => {
    const r = applyWordProgress(baseSave(), ['apple']);
    expect(r.wordMastery.apple).toBe(2);
  });

  it('filler words the player never met are not collected and gain no mastery', () => {
    const r = applyWordProgress(baseSave(), ['red', 'five', 'apple']);
    expect(r.collectedWords).toEqual(['apple', 'banana']);
    expect(r.wordMastery.red).toBeUndefined();
    expect(r.wordMastery.five).toBeUndefined();
  });

  it('counts a word once even if it is listed twice', () => {
    expect(applyWordProgress(baseSave(), ['apple', 'apple']).wordMastery.apple).toBe(2);
  });

  it('does not change the save it was given', () => {
    const save = baseSave();
    const copy = structuredClone(save);
    applyMinigameResult(save, { ...round, firstTryIds: ['grape', 'red'] });
    expect(save).toEqual(copy);
  });
});

describe('round result', () => {
  it('adds gold, berries and pet XP and counts the round', () => {
    const r = applyMinigameResult(baseSave(), { ...round, firstTryIds: ['grape'] });
    expect([r.gold, r.berries, r.pets.pip.xp]).toEqual([120, 3, 15]);
    expect(r.stats).toEqual({ fixedWrongCount: 1, minigamesPlayed: 1 });
  });

  it('skips pet XP when the active pet is not unlocked', () => {
    const save = { ...baseSave(), pets: { pip: { unlocked: false, xp: 0 } } };
    expect(applyMinigameResult(save, { ...round, firstTryIds: [] }).pets.pip.xp).toBe(0);
  });
});
