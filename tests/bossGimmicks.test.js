import { describe, expect, it } from 'vitest';
import {
  BOSS_GIMMICKS,
  applyBossBonusDamage,
  getBossGimmick,
  shouldTriggerLordMutePhase2,
} from '../src/data/bossGimmicks.js';

describe('boss gimmicks (B3)', () => {
  it('defines reward-based gimmicks for all 5 chapter bosses', () => {
    const expectedIds = ['slime_king', 'bear_king', 'chalk_boss', 'clock_guard', 'lord_mute'];
    for (const id of expectedIds) {
      const g = getBossGimmick(id);
      expect(g).not.toBeNull();
      expect(g.id).toBe(id);
      expect(g.name).toBeTruthy();
      expect(g.desc).toBeTruthy();
    }
    expect(getBossGimmick('slime')).toBeNull();
  });

  it('applies bonus damage multiplier cleanly', () => {
    expect(applyBossBonusDamage(20, 1)).toBe(20);
    expect(applyBossBonusDamage(20, BOSS_GIMMICKS.bear_king.bonusMult)).toBe(25);
    expect(applyBossBonusDamage(25, BOSS_GIMMICKS.chalk_boss.bonusMult)).toBe(30);
    expect(applyBossBonusDamage(24, BOSS_GIMMICKS.clock_guard.bonusMult)).toBe(30);
  });

  it('triggers Lord Mute Phase 2 exactly once when HP crosses <= 50% and boss is still alive', () => {
    expect(shouldTriggerLordMutePhase2(260, 140, 260, false)).toBe(false);
    expect(shouldTriggerLordMutePhase2(140, 130, 260, false)).toBe(true);
    expect(shouldTriggerLordMutePhase2(140, 130, 260, true)).toBe(false);
    expect(shouldTriggerLordMutePhase2(100, 0, 260, false)).toBe(false);
  });
});
