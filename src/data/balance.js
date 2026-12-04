// Single source of truth for game balance numbers.
// The game and the admin panel both read from here, so a number changed here
// changes what players experience and what the admin panel reports.

// Review rule: wrong words come back more often, and a word answered right
// many times shows up less and less (but never disappears).
export const REVIEW = {
  wrongWordWeight: 3,
  masteryDecay: 0.6,
  minWeight: 0.2,
};

export function wordPickWeight(wordId, { wrongWords = [], mastery = {} } = {}) {
  if (wrongWords.includes(wordId)) return REVIEW.wrongWordWeight;
  const level = mastery[wordId] || 0;
  return Math.max(REVIEW.minWeight, REVIEW.masteryDecay ** level);
}

export const HERO_START = { maxHp: 100, atk: 22 };

export const LEVEL = {
  atkPerLevel: 3,
  maxHpPerLevel: 10,
  xpBase: 60,
  xpPerLevel: 40,
};

export function xpForNextLevel(level) {
  return LEVEL.xpBase + (level - 1) * LEVEL.xpPerLevel;
}

// Applies earned XP; returns the new level, leftover XP and levels gained.
export function applyXpGain(level, xp, gainedXp) {
  let nextLevel = level;
  let nextXp = xp + gainedXp;
  while (nextXp >= xpForNextLevel(nextLevel)) {
    nextXp -= xpForNextLevel(nextLevel);
    nextLevel += 1;
  }
  return { level: nextLevel, xp: nextXp, levelsGained: nextLevel - level };
}

export function heroMaxHp(save, bonuses) {
  return save.baseMaxHp + bonuses.maxHp;
}

export function heroAttack(save, bonuses) {
  return save.baseAtk + bonuses.atk + (save.level - 1) * LEVEL.atkPerLevel;
}

export const SKILLS = {
  listen: { flatBonus: 4 },
  spell: { flatBonus: 10 },
  comboStep: 0.15,
  spellBoost: 12,
  category: { atkMult: 0.5, heal: 24 },
  sentence: { shieldTurns: 3, heal: 8, damageTakenMult: 0.4 },
};

// Damage of a correct answer with the listen or spell skill.
export function attackDamage({ heroAtk, skillKind, combo, boosted }) {
  const flat = skillKind === 'spell' ? SKILLS.spell.flatBonus : SKILLS.listen.flatBonus;
  const boost = boosted ? SKILLS.spellBoost : 0;
  return Math.round((heroAtk + flat + boost) * (1 + (combo - 1) * SKILLS.comboStep));
}

export function categoryDamage(heroAtk) {
  return Math.round(heroAtk * SKILLS.category.atkMult);
}

export const ENEMY = { hitMult: 0.75, minHit: 5, minShieldedHit: 2 };

// Damage the hero takes after a wrong answer.
export function enemyHitDamage(enemyAtk, shielded) {
  const raw = Math.max(ENEMY.minHit, Math.round(enemyAtk * ENEMY.hitMult));
  if (!shielded) return raw;
  return Math.max(ENEMY.minShieldedHit, Math.round(raw * SKILLS.sentence.damageTakenMult));
}

export const ULTIMATE = { chargeNeeded: 3, mult: 2.2, perfectMult: 2.8, perfectHeal: 20 };

export function ultimateDamage(heroAtk, perfectFirstTry) {
  return Math.round(heroAtk * (perfectFirstTry ? ULTIMATE.perfectMult : ULTIMATE.mult));
}

export const PET_STAGE_XP = { stage2: 30, stage3: 80 };

export function getPetStage(xp = 0) {
  if (xp >= PET_STAGE_XP.stage3) return 3;
  if (xp >= PET_STAGE_XP.stage2) return 2;
  return 1;
}

export const PET_SKILL = {
  cooldownTurns: 2,
  baseHeal: 12,
  healPerStage: 3,
  shieldHealBase: 28,
  shieldHealPerStage: 4,
  starHeal: 16,
  starGold: 10,
  starAtkMult: 0.9,
};

export function petSkillHeal(petStage) {
  return PET_SKILL.baseHeal + petStage * PET_SKILL.healPerStage;
}

export const PET_GROWTH = {
  feedXp: 15,
  victoryXp: 6,
  pipBossBonusXp: 20,
};

export const PET_AFFECTION = {
  max: 30,
  step: 5,
  healPerStep: 2,
  maxBonusHeal: 12,
};

export function petAffectionBonus(affection = 0) {
  const clamped = Math.min(PET_AFFECTION.max, Math.max(0, affection));
  return Math.min(
    PET_AFFECTION.maxBonusHeal,
    Math.floor(clamped / PET_AFFECTION.step) * PET_AFFECTION.healPerStep
  );
}

export const LOW_FRUSTRATION = {
  rescueHpRatio: 0.3,
  rescueHeal: 25,
  defeatEncourageGold: 10,
};
