// Pure domain state transitions for save updates, combat victory/defeat, egg drops, and central achievement unlocking.
// Eliminates stale-closure overwrites (P0-2) and swallowed achievement toasts (P1-2).

import { evaluateAchievements } from '../data/achievements.js';
import { BALANCE_CONFIG, xpForLevel } from '../data/balanceConfig.js';
import { CHAPTERS } from '../data/curriculum.js';
import { PETS, getHeroBonusStats } from '../data/itemsAndPets.js';
import { normalizeSave } from '../utils/storage.js';

export function applySaveTransition(prevSave, patchOrUpdater) {
  const base = normalizeSave(prevSave);
  const delta = typeof patchOrUpdater === 'function' ? patchOrUpdater(base) : patchOrUpdater;
  if (!delta || typeof delta !== 'object') {
    return { nextSave: base, newlyUnlocked: [] };
  }
  const merged = normalizeSave({
    ...base,
    ...delta,
    stats: delta.stats ? { ...base.stats, ...delta.stats } : base.stats,
  });
  return evaluateAchievements(merged);
}

export function computeWordResultPatch(prevSave, { wordId, isCorrect, skillKind }) {
  const nextSkillStats = structuredClone(prevSave.stats?.skillStats || {});
  if (skillKind && nextSkillStats[skillKind]) {
    nextSkillStats[skillKind] = {
      ok: (nextSkillStats[skillKind].ok || 0) + (isCorrect ? 1 : 0),
      wrong: (nextSkillStats[skillKind].wrong || 0) + (isCorrect ? 0 : 1),
    };
  }

  if (!wordId) {
    return {
      stats: {
        ...prevSave.stats,
        totalCorrect: (prevSave.stats?.totalCorrect || 0) + (isCorrect ? 1 : 0),
        totalWrong: (prevSave.stats?.totalWrong || 0) + (isCorrect ? 0 : 1),
        skillStats: nextSkillStats,
      },
    };
  }

  const wasWrong = prevSave.wrongWords.includes(wordId);
  const prevMastery = prevSave.wordMastery?.[wordId] || 0;
  const nextMastery = isCorrect ? prevMastery + 1 : prevMastery;
  const nextCollected =
    isCorrect && !prevSave.collectedWords.includes(wordId)
      ? [...prevSave.collectedWords, wordId]
      : prevSave.collectedWords;

  const shouldClearWrong = isCorrect && wasWrong && nextMastery >= 2;
  const nextWrong = shouldClearWrong
    ? prevSave.wrongWords.filter((id) => id !== wordId)
    : !isCorrect && !wasWrong
      ? [...prevSave.wrongWords, wordId]
      : prevSave.wrongWords;

  return {
    collectedWords: nextCollected,
    wrongWords: nextWrong,
    wordMastery: { ...prevSave.wordMastery, [wordId]: nextMastery },
    stats: {
      ...prevSave.stats,
      totalCorrect: (prevSave.stats?.totalCorrect || 0) + (isCorrect ? 1 : 0),
      totalWrong: (prevSave.stats?.totalWrong || 0) + (isCorrect ? 0 : 1),
      fixedWrongCount: (prevSave.stats?.fixedWrongCount || 0) + (isCorrect && wasWrong ? 1 : 0),
      skillStats: nextSkillStats,
    },
  };
}

export function computeBattleVictoryResult(
  prevSave,
  {
    enemy,
    chapterId,
    finalHp,
    bonusGold = 0,
    bonusBerries = 0,
    activePetId,
    nextCombo = 0,
  }
) {
  const chapter = CHAPTERS.find((c) => c.id === chapterId) || CHAPTERS[0];
  const bonuses = getHeroBonusStats(prevSave.equipped);

  let extraGoldRefund = 0;
  let unlockedNextChapter = null;
  let unlockedPet = null;
  let droppedEggPet = null;
  let bonusPetXp = 0;
  let bonusPetTargetId = null;

  const unlockedChapters = [...(prevSave.unlockedChapters || ['orchard'])];
  const rewardPetId = chapter.petRewardId;
  const rewardPetDef = PETS.find((p) => p.id === rewardPetId);

  // Monsters in Ch.2-5 drop the chapter's Mysterious Pet Egg when defeated (guaranteed on 3rd monster if not yet obtained!)
  if (
    !enemy.isBoss &&
    rewardPetDef &&
    rewardPetDef.id !== 'pip' &&
    !prevSave.pets?.[rewardPetId]?.eggObtained &&
    !prevSave.pets?.[rewardPetId]?.unlocked
  ) {
    const prevClearedMonsters = chapter.monsters.filter((m) =>
      prevSave.defeatedNodes.includes(m.id)
    ).length;
    if (enemy.dropsChapterEgg || prevClearedMonsters >= 1) {
      droppedEggPet = rewardPetDef;
    }
  }

  if (enemy.isBoss) {
    const chapIdx = CHAPTERS.findIndex((c) => c.id === chapter.id);
    if (chapIdx >= 0 && chapIdx + 1 < CHAPTERS.length) {
      const nextChap = CHAPTERS[chapIdx + 1];
      if (!unlockedChapters.includes(nextChap.id)) {
        unlockedChapters.push(nextChap.id);
        unlockedNextChapter = nextChap.name;
      }
    }

    const alreadyClearedBoss = prevSave.defeatedNodes.includes(enemy.id);

    if (rewardPetDef && !prevSave.pets?.[rewardPetId]?.unlocked) {
      unlockedPet = rewardPetDef;
    } else if (rewardPetId === 'pip' && !alreadyClearedBoss) {
      bonusPetXp = BALANCE_CONFIG.pets.pipOrchardBossBonusXp;
      bonusPetTargetId = 'pip';
    } else if (rewardPetDef && !alreadyClearedBoss && rewardPetDef.eggPrice > 0) {
      bonusPetXp = BALANCE_CONFIG.pets.earlyHatchBossBonusXp;
      bonusPetTargetId = rewardPetId;
      extraGoldRefund = Math.round(
        rewardPetDef.eggPrice * BALANCE_CONFIG.pets.earlyHatchGoldRefundRatio
      );
    }
  }

  const goldEarned = enemy.gold + bonuses.goldBonus + bonusGold + extraGoldRefund;
  const xpEarned = enemy.xp;
  const berriesEarned = enemy.berries + bonusBerries;

  let newLevel = prevSave.level || 1;
  let newXp = (prevSave.xp || 0) + xpEarned;
  let levelsGained = 0;
  while (newXp >= xpForLevel(newLevel)) {
    newXp -= xpForLevel(newLevel);
    newLevel += 1;
    levelsGained += 1;
  }

  const nextBaseMaxHp =
    (prevSave.baseMaxHp || BALANCE_CONFIG.hero.baseHp) +
    levelsGained * BALANCE_CONFIG.hero.hpPerLevel;
  const nextTotalMaxHp = nextBaseMaxHp + bonuses.maxHp;
  const savedHp =
    levelsGained > 0
      ? nextTotalMaxHp
      : Math.min(nextTotalMaxHp, Math.max(BALANCE_CONFIG.hero.minPostBattleHp, finalHp));

  const defeatedNodes = prevSave.defeatedNodes.includes(enemy.id)
    ? prevSave.defeatedNodes
    : [...prevSave.defeatedNodes, enemy.id];

  const petId = activePetId || prevSave.activePetId || 'pip';
  const nextPets = {};
  // Reset patCount after each victorious battle so pets are eager to be patted again!
  for (const [k, v] of Object.entries(prevSave.pets || {})) {
    nextPets[k] = { ...v, patCount: 0 };
  }

  if (droppedEggPet) {
    nextPets[droppedEggPet.id] = {
      unlocked: false,
      eggObtained: true,
      xp: 0,
      affection: 1,
      patCount: 0,
    };
  }

  if (unlockedPet) {
    nextPets[unlockedPet.id] = {
      unlocked: true,
      eggObtained: true,
      xp: 0,
      affection: 1,
      patCount: 0,
    };
  }

  if (nextPets[petId]?.unlocked) {
    nextPets[petId] = {
      ...nextPets[petId],
      xp:
        (nextPets[petId].xp || 0) +
        BALANCE_CONFIG.pets.battleWinPetXp +
        (bonusPetTargetId === petId ? bonusPetXp : 0),
    };
  }
  if (bonusPetTargetId && bonusPetTargetId !== petId && nextPets[bonusPetTargetId]?.unlocked) {
    nextPets[bonusPetTargetId] = {
      ...nextPets[bonusPetTargetId],
      xp: (nextPets[bonusPetTargetId].xp || 0) + bonusPetXp,
    };
  }

  const patch = {
    hp: savedHp,
    baseMaxHp: nextBaseMaxHp,
    gold: (prevSave.gold || 0) + goldEarned,
    berries: (prevSave.berries || 0) + berriesEarned,
    level: newLevel,
    xp: newXp,
    currentCombo: BALANCE_CONFIG.combo.persistAcrossBattles ? nextCombo : 0,
    defeatedNodes,
    unlockedChapters,
    pets: nextPets,
    stats: {
      ...prevSave.stats,
      battlesWon: (prevSave.stats?.battlesWon || 0) + 1,
      maxCombo: Math.max(prevSave.stats?.maxCombo || 0, nextCombo),
    },
  };

  const rewardsSummary = {
    goldEarned,
    extraGoldRefund,
    xpEarned,
    berriesEarned,
    leveledUp: levelsGained > 0,
    newLevel,
    unlockedNextChapter,
    unlockedPet,
    droppedEggPet,
    bonusPetXp,
    bonusPetTargetId,
  };

  return { patch, rewardsSummary };
}

export function computeBattleDefeatPatch(prevSave, { chapterId }) {
  const chapter = CHAPTERS.find((c) => c.id === chapterId) || CHAPTERS[0];
  const bonuses = getHeroBonusStats(prevSave.equipped);
  const fullHp = (prevSave.baseMaxHp || BALANCE_CONFIG.hero.baseHp) + bonuses.maxHp;
  const restX = chapter.restBuilding?.x ?? 170;

  return {
    hp: fullHp,
    currentCombo: 0,
    chapterPositions: {
      ...(prevSave.chapterPositions || {}),
      [chapter.id]: restX,
    },
  };
}
