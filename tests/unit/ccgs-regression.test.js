import { beforeEach, describe, expect, it } from 'vitest';
import {
  BALANCE_CONFIG,
  calcEnemyCounterDamage,
  calcSkillOutcome,
  calcWordMasteryFactor,
  calcWordSpawnWeight,
  createSeededRng,
} from '../../src/data/balanceConfig.js';
import { CHAPTERS, SENTENCES, WORDS } from '../../src/data/curriculum.js';
import { EXTRA_LOW_SENTENCES } from '../../src/data/curriculumExtra.js';
import { PETS, getHeroCombatStats } from '../../src/data/itemsAndPets.js';
import {
  applySaveTransition,
  computeBattleDefeatPatch,
  computeBattleVictoryResult,
  computeWordResultPatch,
} from '../../src/gameplay/saveUpdater.js';
import {
  genCategoryQuestion,
  genListenQuestion,
  genSentenceQuestion,
  genSpellQuestion,
  genUltimateQuestion,
  resolveSentenceTargetWordId,
} from '../../src/utils/questionGen.js';
import {
  createFreshSave,
  loadSlotSave,
  slotCorruptBackupKey,
  slotStorageKey,
} from '../../src/utils/storage.js';

const memoryStore = new Map();
globalThis.localStorage = {
  getItem: (k) => (memoryStore.has(k) ? memoryStore.get(k) : null),
  setItem: (k, v) => memoryStore.set(k, String(v)),
  removeItem: (k) => memoryStore.delete(k),
  clear: () => memoryStore.clear(),
};

describe('CCGS Regression & 2.1 Playtest Overhaul Suite — Wordia Quest', () => {
  beforeEach(() => {
    memoryStore.clear();
  });

  it('[P0-2] preserves killing-blow totalCorrect, fixedWrongCount, skillStats & ultimatesUsed on victory commit', () => {
    let save = createFreshSave();
    save.wrongWords = ['apple'];
    save.wordMastery = { apple: 1 };

    ({ nextSave: save } = applySaveTransition(save, (prev) => ({
      stats: { ...prev.stats, ultimatesUsed: prev.stats.ultimatesUsed + 1 },
    })));

    ({ nextSave: save } = applySaveTransition(save, (prev) =>
      computeWordResultPatch(prev, { wordId: 'apple', isCorrect: true, skillKind: 'listen' })
    ));

    expect(save.stats.totalCorrect).toBe(1);
    expect(save.stats.fixedWrongCount).toBe(1);
    expect(save.stats.ultimatesUsed).toBe(1);
    expect(save.stats.skillStats.listen.ok).toBe(1);
    expect(save.wrongWords).not.toContain('apple');

    const enemy = CHAPTERS[0].monsters[0];
    const { nextSave: afterVictory, newlyUnlocked } = applySaveTransition(save, (prev) => {
      const { patch } = computeBattleVictoryResult(prev, {
        enemy,
        chapterId: 'orchard',
        finalHp: 92,
        bonusGold: 0,
        activePetId: 'pip',
        nextCombo: 5,
      });
      return patch;
    });

    expect(afterVictory.stats.totalCorrect).toBe(1);
    expect(afterVictory.stats.fixedWrongCount).toBe(1);
    expect(afterVictory.stats.ultimatesUsed).toBe(1);
    expect(afterVictory.stats.battlesWon).toBe(1);
    expect(afterVictory.currentCombo).toBe(5);
    expect(newlyUnlocked.map((a) => a.id)).toContain('ach_combo_5');
  });

  it('[P1-2] emits newlyUnlocked achievements uniformly on minigame reward commit', () => {
    let save = createFreshSave();
    save.stats.minigamesPlayed = 9;

    const { nextSave, newlyUnlocked } = applySaveTransition(save, (prev) => ({
      collectedWords: ['apple'],
      stats: {
        ...prev.stats,
        minigamesPlayed: prev.stats.minigamesPlayed + 1,
      },
    }));

    const unlockedIds = newlyUnlocked.map((a) => a.id);
    expect(unlockedIds).toContain('ach_first_word');
    expect(unlockedIds).toContain('ach_minigame_10');
    expect(nextSave.achievements.unlocked).toContain('ach_minigame_10');
  });

  it('[P0-1] makes all 100 words reachable in low-grade mode and caps spelling blanks to <= 4', () => {
    const rng = createSeededRng(42);
    const collected = [];

    for (const ch of CHAPTERS) {
      const chapWords = WORDS.filter((w) => w.chapterId === ch.id);
      expect(chapWords).toHaveLength(20);

      let recent = [];
      for (let step = 0; step < 48; step += 1) {
        const q = genListenQuestion(ch.id, 'low', [], recent, {
          collectedWords: collected,
          rng,
        });
        expect(q.options).toHaveLength(3);
        if (!collected.includes(q.target.id)) {
          collected.push(q.target.id);
        }
        recent = [...recent, q.target.id].slice(-6);

        const spellQ = genSpellQuestion(ch.id, 'low', [], [], {
          collectedWords: collected,
          rng,
        });
        const blankCount = spellQ.letters.length - spellQ.lockedIndices.length;
        expect(blankCount).toBeLessThanOrEqual(4);
      }
    }

    expect(collected).toHaveLength(100);
  });

  it('[P0-3] maps all 60 sentences to valid WORDS ids and enforces category mutual exclusion', () => {
    const wordIds = new Set(WORDS.map((w) => w.id));
    for (const s of [...SENTENCES, ...EXTRA_LOW_SENTENCES]) {
      const wid = resolveSentenceTargetWordId(s);
      expect(wid, `Sentence ${s.id} should resolve to a valid wordId`).toBeTruthy();
      expect(wordIds.has(wid)).toBe(true);
    }

    const rng = createSeededRng(2026);
    for (let i = 0; i < 40; i += 1) {
      const catQ = genCategoryQuestion('castle', 'high', [], [], { rng });
      const wrongOpts = catQ.options.filter((o) => o.id !== catQ.target.id);
      if (catQ.target.category === 'sky') {
        expect(wrongOpts.some((o) => o.category === 'feeling')).toBe(false);
      }
      if (catQ.target.category === 'feeling') {
        expect(wrongOpts.some((o) => o.category === 'sky')).toBe(false);
      }
    }

    const sentQ = genSentenceQuestion('orchard', 'low', [], [], { rng });
    expect(sentQ.options).toHaveLength(3);
    expect(sentQ.targetWordId).toBeTruthy();
  });

  it('[2.1 Combat] enforces 0-damage pure Shield & Heal, DEF mitigation, Hooty evade & Spell dominance', () => {
    const listenOut = calcSkillOutcome({ skillKind: 'listen', heroAtk: 30, maxHp: 140, comboCount: 2 });
    const spellOut = calcSkillOutcome({ skillKind: 'spell', heroAtk: 30, maxHp: 140, comboCount: 2 });
    const sentOut = calcSkillOutcome({ skillKind: 'sentence', heroAtk: 30, maxHp: 140, comboCount: 2 });
    const catOut = calcSkillOutcome({ skillKind: 'category', heroAtk: 30, maxHp: 140, comboCount: 2 });

    expect(spellOut.dmg).toBeGreaterThan(listenOut.dmg + 10);
    expect(spellOut.ultGain).toBe(2);
    expect(sentOut.dmg).toBe(0);
    expect(sentOut.shieldGain).toBe(1);
    expect(sentOut.triggersCounter).toBe(false);
    expect(catOut.dmg).toBe(0);
    expect(catOut.healAmt).toBeGreaterThanOrEqual(45);
    expect(catOut.triggersCounter).toBe(false);

    const lowDefHit = calcEnemyCounterDamage({ enemyAtk: 24, heroDef: 2, shieldCharges: 0 });
    const highDefHit = calcEnemyCounterDamage({ enemyAtk: 24, heroDef: 12, shieldCharges: 0 });
    expect(highDefHit.damage).toBeLessThan(lowDefHit.damage);

    const shieldedNormal = calcEnemyCounterDamage({ enemyAtk: 24, heroDef: 4, shieldCharges: 2, isBoss: false });
    expect(shieldedNormal.shieldConsumed).toBe(true);
    expect(shieldedNormal.damage).toBe(0);

    const evaded = calcEnemyCounterDamage({ enemyAtk: 35, heroDef: 4, shieldCharges: 2, evadeCharges: 1 });
    expect(evaded.evaded).toBe(true);
    expect(evaded.damage).toBe(0);
    expect(evaded.shieldConsumed).toBe(false);
  });

  it('[2.1 Mastery & Ultimate] boosts unseen words, decays repeated mastered words & builds dual Ultimate quizzes', () => {
    const newFactor = calcWordMasteryFactor(0, 0);
    const masteredFactor = calcWordMasteryFactor(4, 1);
    expect(newFactor.mult).toBeGreaterThan(1.2);
    expect(masteredFactor.mult).toBeLessThan(0.8);

    const unseenWt = calcWordSpawnWeight({ masteryCount: 0, isCollected: false });
    const masteredWt = calcWordSpawnWeight({ masteryCount: 5, isCollected: true });
    expect(masteredWt).toBeLessThan(unseenWt * 0.15);

    const rng = createSeededRng(777);
    const scramble = genUltimateQuestion('orchard', 'low', { forceMode: 'scramble', rng });
    expect(scramble.type).toBe('ult_scramble');
    expect(scramble.cards.length).toBeGreaterThanOrEqual(3);
    expect(scramble.fullSentence).toBe(scramble.tokens.join(' '));

    const dual = genUltimateQuestion('forest', 'high', { forceMode: 'dual_listen', rng });
    expect(dual.type).toBe('ult_dual_listen');
    expect(dual.targetIds).toHaveLength(2);
    expect(dual.options).toHaveLength(6);
  });

  it('[2.1 Eggs, Pats, DEF Stats & Economy] starts with only starter pet, drops chapter egg in battle & resets patCount', () => {
    const save = createFreshSave();
    expect(save.pets.pip.unlocked).toBe(true);
    expect(save.pets.hooty).toBeUndefined();
    expect(PETS).toHaveLength(5);

    const heroStats = getHeroCombatStats(save);
    expect(heroStats.atk).toBeGreaterThan(0);
    expect(heroStats.def).toBeGreaterThan(0);

    save.pets.pip.patCount = 3;
    const forestM3 = CHAPTERS.find((c) => c.id === 'forest').monsters[2];
    const { patch: m3Patch, rewardsSummary: m3Summary } = computeBattleVictoryResult(save, {
      enemy: forestM3,
      chapterId: 'forest',
      finalHp: 90,
      activePetId: 'pip',
      nextCombo: 3,
    });

    expect(m3Summary.droppedEggPet?.id).toBe('hooty');
    expect(m3Patch.pets.hooty.eggObtained).toBe(true);
    expect(m3Patch.pets.hooty.unlocked).toBe(false);
    expect(m3Patch.pets.pip.patCount).toBe(0);

    const savePreHatched = createFreshSave();
    savePreHatched.pets.hooty = { unlocked: true, eggObtained: true, xp: 10, affection: 2, patCount: 0 };
    const forestBoss = CHAPTERS.find((c) => c.id === 'forest').boss;
    const { patch, rewardsSummary } = computeBattleVictoryResult(savePreHatched, {
      enemy: forestBoss,
      chapterId: 'forest',
      finalHp: 80,
      activePetId: 'pip',
      nextCombo: 4,
    });

    expect(rewardsSummary.extraGoldRefund).toBe(45);
    expect(patch.pets.hooty.xp).toBe(10 + BALANCE_CONFIG.pets.earlyHatchBossBonusXp);

    const defeatPatch = computeBattleDefeatPatch(
      { ...save, currentCombo: 7, chapterPositions: { forest: 1600 } },
      { chapterId: 'forest' }
    );
    expect(defeatPatch.currentCombo).toBe(0);
    expect(defeatPatch.chapterPositions.forest).toBe(170);
  });

  it('[P1-4] backs up corrupted JSON before recovering slot save', () => {
    localStorage.setItem(slotStorageKey('slot_1'), '{broken_json_payload');
    const recovered = loadSlotSave('slot_1');
    expect(recovered._corruptBackupSaved).toBe(true);
    expect(localStorage.getItem(slotCorruptBackupKey('slot_1'))).toBe('{broken_json_payload');
  });
});
