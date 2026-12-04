// Data-driven, kid-friendly reward-based Boss Gimmicks (B3).
// Every gimmick rewards good habits (combo, switching skills, quick thinking)
// without punishing the player with extra HP damage.

export const BOSS_GIMMICKS = {
  slime_king: {
    id: 'slime_king',
    name: '果園應援祝福',
    badge: '果香應援',
    desc: '每連對 2 題，果園精靈會替勇者回復 +6 HP！',
    type: 'fruit_cheer',
    comboInterval: 2,
    healAmount: 6,
  },
  bear_king: {
    id: 'bear_king',
    name: '森林迷霧破散',
    badge: '迷霧破散 +25%',
    desc: '迷霧出現時答對任一題即可吹散迷霧，造成 1.25 倍破霧傷害！',
    type: 'mist_clear',
    bonusMult: 1.25,
    mistReturnInterval: 2,
  },
  chalk_boss: {
    id: 'chalk_boss',
    name: '魔法雙修考驗',
    badge: '換招加成 +20%',
    desc: '切換與上一題不同的招式並答對，造成 1.2 倍傷害並額外 +1 大絕能量！',
    type: 'skill_switch',
    bonusMult: 1.2,
    extraUltCharge: 1,
  },
  clock_guard: {
    id: 'clock_guard',
    name: '黃金時鐘快答',
    badge: '12秒黃金獎勵',
    desc: '12 秒內答對獲得 1.25 倍傷害與 +3 金幣！超時也不會扣血，請安心作答！',
    type: 'quick_bonus',
    windowMs: 12000,
    bonusMult: 1.25,
    bonusGold: 3,
  },
  lord_mute: {
    id: 'lord_mute',
    name: '星光雙階段覺醒',
    badge: '五水晶祝福',
    desc: '魔王 HP 降至 50% 以下時進入星光覺醒，五顆詞彙水晶為勇者補血 +25 HP 並補滿大絕！',
    type: 'starlight_phase2',
    triggerRatio: 0.5,
    blessingHeal: 25,
    blessingShieldTurns: 1,
  },
};

export function getBossGimmick(spriteId) {
  return BOSS_GIMMICKS[spriteId] || null;
}

export function applyBossBonusDamage(baseDmg, multiplier = 1) {
  if (!multiplier || multiplier <= 1) return baseDmg;
  return Math.round(baseDmg * multiplier);
}

export function shouldTriggerLordMutePhase2(prevHp, nextHp, maxHp, alreadyTriggered) {
  if (alreadyTriggered || maxHp <= 0 || nextHp <= 0) return false;
  const threshold = maxHp * BOSS_GIMMICKS.lord_mute.triggerRatio;
  return prevHp > threshold && nextHp <= threshold;
}
