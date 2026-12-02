// Centralized data-driven balance configuration & deterministic seeded PRNG (CCGS gameplay-code standard)

export const BALANCE_CONFIG = {
  hero: {
    baseHp: 100,
    baseAtk: 18,
    baseDef: 3,
    hpPerLevel: 12,
    atkPerLevel: 2,
    defPerLevel: 1,
    xpBase: 60,
    xpPerLevel: 42,
    minPostBattleHp: 28,
  },
  combo: {
    stepBonus: 0.08,
    maxMultiplier: 1.45, // Smooth combo bonus without runaway late-game one-shots
    persistAcrossBattles: true,
  },
  mastery: {
    newWordDamageMult: 1.28,
    learningDamageMult: 1.08,
    steadyDamageMult: 1.0,
    repeatDecayBase: 0.85,
    repeatDecayStep: 0.1,
    minDamageMult: 0.55,
    spawnWeights: {
      wrong: 3.6,
      unseen: 2.8,
      learning: 1.5,
      steady: 0.85,
      mastered: 0.22, // Mastered words appear ~80% less frequently so students practice fresh vocabulary
    },
  },
  skills: {
    listen: {
      atkMult: 1.0,
      flatBonus: 4,
      ultChargeGain: 1,
      triggersCounter: true,
    },
    spell: {
      atkMult: 1.35,
      flatBonus: 8,
      ultChargeGain: 2,
      triggersCounter: true,
    },
    sentence: {
      atkMult: 0, // Pure protective barrier — zero attack damage!
      flatBonus: 0,
      ultChargeGain: 1,
      shieldCharges: 1,
      maxShieldLayers: 3,
      shieldBlockRatioNormal: 1.0, // Completely absorbs normal monster attack!
      shieldBlockRatioBoss: 0.8, // Absorbs 80% of heavy Boss strike!
      triggersCounter: false, // Casting barrier fortifies Hero without provoking immediate counterattack
    },
    category: {
      atkMult: 0, // Dedicated pure healing — zero attack damage!
      flatBonus: 0,
      healBase: 30,
      healMaxHpRatio: 0.18,
      ultChargeGain: 1,
      triggersCounter: false,
    },
    ultimate: {
      atkMult: 2.35,
      flatBonus: 16,
      requiredCharge: 3,
      failRefundCharge: 2, // Wrong ultimate quiz keeps 2/3 charge so it's exciting, not punishing
      triggersCounter: true,
    },
  },
  enemy: {
    counterAtkRatio: 0.92,
    minCounterDmg: 3,
    bossPhase2HpRatio: 0.5,
    bossPhase2BarrierRatio: 0.18,
  },
  pets: {
    cooldownTurns: 2,
    maxPatsPerCycle: 3, // Hide numeric affection; allow up to 3 pats before resting until next battle
    stage2Xp: 30,
    stage3Xp: 80,
    berryFeedXp: 15,
    maxStageFeedBonusGold: 12,
    battleWinPetXp: 6,
    pipOrchardBossBonusXp: 20,
    earlyHatchBossBonusXp: 25,
    earlyHatchGoldRefundRatio: 0.5,
    hootyMinRemainingChoices: 2,
    echoAmpMultByStage: [1.45, 1.45, 1.6, 1.8],
    echoAmpUltBonusByStage: [1, 1, 1, 2],
    tickyVulnBonusByStage: [0.2, 0.2, 0.3, 0.4],
    lumiShieldByStage: [1, 1, 2, 3],
    lumiGoldByStage: [8, 8, 12, 15],
    lumiMaxGoldPerBattle: 30,
  },
  curriculum: {
    wrongWordReviewChance: 0.28,
    crossChapterWrongChance: 0.14,
    uncollectedPriorityChance: 0.68,
    castleBossCrossChapterMixChance: 0.5,
  },
  minigames: {
    dailyHighRewardLimit: 5,
    postCapGold: 5,
    flipPetXp: 4,
    catchPetXp: 5,
  },
};

export function createSeededRng(seed = 123456789) {
  let state = (Number(seed) >>> 0) || 1;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function xpForLevel(level) {
  return BALANCE_CONFIG.hero.xpBase + (Math.max(1, level) - 1) * BALANCE_CONFIG.hero.xpPerLevel;
}

export function calcHeroStats(save, equippedOverride) {
  const level = Math.max(1, save?.level || 1);
  const baseMaxHp = save?.baseMaxHp || BALANCE_CONFIG.hero.baseHp;
  const baseAtk = save?.baseAtk || BALANCE_CONFIG.hero.baseAtk;
  const baseDef = save?.baseDef ?? BALANCE_CONFIG.hero.baseDef;
  const eq = equippedOverride || save?.equipped || {};
  return {
    level,
    baseMaxHp,
    baseAtk,
    baseDef,
    equipped: eq,
  };
}

export function calcComboMultiplier(comboCount) {
  if (comboCount <= 1) return 1;
  return Math.min(
    BALANCE_CONFIG.combo.maxMultiplier,
    1 + (comboCount - 1) * BALANCE_CONFIG.combo.stepBonus
  );
}

// New unseen words deal high bonus damage; mastered or repeatedly seen words decay in power
export function calcWordMasteryFactor(masteryCount = 0, sessionRepeatCount = 0) {
  const mCfg = BALANCE_CONFIG.mastery;
  if (masteryCount <= 0 && sessionRepeatCount <= 0) {
    return {
      mult: mCfg.newWordDamageMult,
      tier: 'new',
      label: '新字加成 x1.28',
    };
  }
  if (masteryCount === 1 && sessionRepeatCount <= 0) {
    return {
      mult: mCfg.learningDamageMult,
      tier: 'learning',
      label: '練習加成 x1.08',
    };
  }
  if (masteryCount === 2 && sessionRepeatCount <= 0) {
    return {
      mult: mCfg.steadyDamageMult,
      tier: 'steady',
      label: '',
    };
  }
  const extraRepeats = Math.max(0, masteryCount - 3) + Math.max(0, sessionRepeatCount);
  const mult = Math.max(
    mCfg.minDamageMult,
    Number((mCfg.repeatDecayBase - extraRepeats * mCfg.repeatDecayStep).toFixed(2))
  );
  return {
    mult,
    tier: 'mastered',
    label: `熟練字威力 x${mult}`,
  };
}

export function calcWordSpawnWeight({ masteryCount = 0, isWrong = false, isCollected = false } = {}) {
  const wCfg = BALANCE_CONFIG.mastery.spawnWeights;
  if (isWrong) return wCfg.wrong;
  if (!isCollected || masteryCount <= 0) return wCfg.unseen;
  if (masteryCount === 1) return wCfg.learning;
  if (masteryCount === 2) return wCfg.steady;
  return wCfg.mastered;
}

export function calcSkillOutcome({
  skillKind,
  heroAtk,
  maxHp,
  comboCount,
  masteryCount = 0,
  sessionRepeatCount = 0,
  echoAmpMult = 1,
  enemyVulnBonus = 0,
}) {
  const comboMult = calcComboMultiplier(comboCount);
  const masteryInfo = calcWordMasteryFactor(masteryCount, sessionRepeatCount);

  if (skillKind === 'sentence') {
    const cfg = BALANCE_CONFIG.skills.sentence;
    return {
      dmg: 0,
      healAmt: 0,
      shieldGain: cfg.shieldCharges,
      ultGain: cfg.ultChargeGain,
      triggersCounter: cfg.triggersCounter,
      masteryInfo,
    };
  }

  if (skillKind === 'category') {
    const cfg = BALANCE_CONFIG.skills.category;
    const healAmt = cfg.healBase + Math.round(maxHp * cfg.healMaxHpRatio);
    return {
      dmg: 0,
      healAmt,
      shieldGain: 0,
      ultGain: cfg.ultChargeGain,
      triggersCounter: cfg.triggersCounter,
      masteryInfo,
    };
  }

  const cfg = BALANCE_CONFIG.skills[skillKind] || BALANCE_CONFIG.skills.listen;
  const rawBase = heroAtk * cfg.atkMult + (cfg.flatBonus || 0);
  const wordMult = skillKind === 'ultimate' ? 1 : masteryInfo.mult;
  const totalMult = comboMult * wordMult * echoAmpMult * (1 + enemyVulnBonus);
  const dmg = Math.max(1, Math.round(rawBase * totalMult));

  return {
    dmg,
    healAmt: 0,
    shieldGain: 0,
    ultGain: cfg.ultChargeGain || 0,
    triggersCounter: cfg.triggersCounter !== false,
    masteryInfo,
  };
}

export function calcEnemyCounterDamage({
  enemyAtk,
  heroDef = 0,
  shieldCharges = 0,
  isBoss = false,
  evadeCharges = 0,
  enemyWeakened = false,
}) {
  if (evadeCharges > 0) {
    return {
      damage: 0,
      evaded: true,
      shieldConsumed: false,
      preserveCombo: true,
    };
  }

  const atkEff = enemyWeakened ? enemyAtk * 0.55 : enemyAtk;
  const rawAfterDef = Math.max(
    BALANCE_CONFIG.enemy.minCounterDmg,
    Math.round(atkEff * BALANCE_CONFIG.enemy.counterAtkRatio - heroDef * 0.85)
  );

  if (shieldCharges > 0) {
    const blockRatio = isBoss
      ? BALANCE_CONFIG.skills.sentence.shieldBlockRatioBoss
      : BALANCE_CONFIG.skills.sentence.shieldBlockRatioNormal;
    const reduced = Math.max(0, Math.round(rawAfterDef * (1 - blockRatio)));
    return {
      damage: reduced,
      evaded: false,
      shieldConsumed: true,
      preserveCombo: true,
    };
  }

  return {
    damage: rawAfterDef,
    evaded: false,
    shieldConsumed: false,
    preserveCombo: false,
  };
}
