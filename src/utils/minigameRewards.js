// Pure rules for what a finished minigame round gives the player.
// MinigameModal calls these and only handles screens and timers.

export const DAILY_HIGH_REWARD_LIMIT = 5;
export const CAPPED_GOLD = 5;

// Gold, berries and pet XP for a round, given how many rounds were already
// played today. After the daily limit only a small amount of gold is paid.
export function rewardAmounts({ playedToday, baseGold, baseBerries, petXp = 0 }) {
  const withinCap = playedToday < DAILY_HIGH_REWARD_LIMIT;
  return {
    withinCap,
    gold: withinCap ? baseGold : CAPPED_GOLD,
    berries: withinCap ? baseBerries : 0,
    petXp: withinCap ? petXp : 0,
  };
}

// Word-book changes. Only words answered right on the first try that the
// player already knew (collected or in the wrong list) gain mastery. Filler
// words added to reach the round size are practice only.
export function applyWordProgress(save, firstTryIds) {
  const collected = save.collectedWords || [];
  const wrong = save.wrongWords || [];
  const isKnown = (id) => collected.includes(id) || wrong.includes(id);
  const fixedIds = [...new Set(firstTryIds)].filter(isKnown);
  const fixedSet = new Set(fixedIds);

  const wordMastery = { ...(save.wordMastery || {}) };
  for (const id of fixedIds) wordMastery[id] = (wordMastery[id] || 0) + 1;

  return {
    wordMastery,
    collectedWords: [...collected, ...fixedIds.filter((id) => !collected.includes(id))],
    wrongWords: wrong.filter((id) => !fixedSet.has(id)),
    fixedWrongCount: fixedIds.filter((id) => wrong.includes(id)).length,
  };
}

// Full save update for a finished round.
export function applyMinigameResult(save, { firstTryIds, baseGold, baseBerries, petXp = 0, todayKey }) {
  const playedToday = save.dailyMinigame?.date === todayKey ? save.dailyMinigame.count : 0;
  const reward = rewardAmounts({ playedToday, baseGold, baseBerries, petXp });
  const words = applyWordProgress(save, firstTryIds);

  const pets = { ...(save.pets || {}) };
  const activeId = save.activePetId || 'pip';
  if (reward.petXp > 0 && pets[activeId]?.unlocked) {
    pets[activeId] = { ...pets[activeId], xp: (pets[activeId].xp || 0) + reward.petXp };
  }

  return {
    ...save,
    gold: (save.gold || 0) + reward.gold,
    berries: (save.berries || 0) + reward.berries,
    collectedWords: words.collectedWords,
    wrongWords: words.wrongWords,
    wordMastery: words.wordMastery,
    pets,
    dailyMinigame: { date: todayKey, count: playedToday + 1 },
    stats: {
      ...save.stats,
      fixedWrongCount: (save.stats?.fixedWrongCount || 0) + words.fixedWrongCount,
      minigamesPlayed: (save.stats?.minigamesPlayed || 0) + 1,
    },
  };
}
