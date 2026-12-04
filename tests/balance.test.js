import { describe, expect, it } from 'vitest';
import {
  applyXpGain,
  attackDamage,
  categoryDamage,
  enemyHitDamage,
  getPetStage,
  heroAttack,
  heroMaxHp,
  petAffectionBonus,
  ultimateDamage,
  xpForNextLevel,
} from '../src/data/balance.js';

// Acceptance numbers for a level-1 hero with no gear (attack 22, HP 100).
describe('battle numbers', () => {
  const hero = { baseAtk: 22, baseMaxHp: 100, level: 1 };
  const noGear = { atk: 0, maxHp: 0 };

  it('derives attack and HP from level and gear', () => {
    expect(heroAttack(hero, noGear)).toBe(22);
    expect(heroAttack({ ...hero, level: 3 }, { atk: 4, maxHp: 0 })).toBe(32);
    expect(heroMaxHp(hero, { atk: 0, maxHp: 15 })).toBe(115);
  });

  it('listen slash deals 26 and spell fireball 32 at combo 1', () => {
    expect(attackDamage({ heroAtk: 22, skillKind: 'listen', combo: 1, boosted: false })).toBe(26);
    expect(attackDamage({ heroAtk: 22, skillKind: 'spell', combo: 1, boosted: false })).toBe(32);
  });

  it('combo adds 15% per extra correct answer in a row', () => {
    expect(attackDamage({ heroAtk: 22, skillKind: 'listen', combo: 3, boosted: false })).toBe(34);
  });

  it('pet magic boost adds 12 before the combo bonus', () => {
    expect(attackDamage({ heroAtk: 22, skillKind: 'spell', combo: 1, boosted: true })).toBe(44);
  });

  it('category heal hits for half attack', () => {
    expect(categoryDamage(22)).toBe(11);
  });

  it('a wrong answer costs 75% of the monster attack, at least 5', () => {
    expect(enemyHitDamage(10, false)).toBe(8);
    expect(enemyHitDamage(4, false)).toBe(5);
  });

  it('the sentence shield cuts damage to 40%, at least 2', () => {
    expect(enemyHitDamage(20, true)).toBe(6);
    expect(enemyHitDamage(4, true)).toBe(2);
  });

  it('a perfect ultimate hits harder than a normal one', () => {
    expect(ultimateDamage(22, false)).toBe(48);
    expect(ultimateDamage(22, true)).toBe(62);
  });
});

describe('levels', () => {
  it('needs 60 XP for level 2, then 40 more per level', () => {
    expect(xpForNextLevel(1)).toBe(60);
    expect(xpForNextLevel(2)).toBe(100);
  });

  it('carries leftover XP and can gain several levels at once', () => {
    expect(applyXpGain(1, 50, 20)).toEqual({ level: 2, xp: 10, levelsGained: 1 });
    expect(applyXpGain(1, 0, 160)).toEqual({ level: 3, xp: 0, levelsGained: 2 });
    expect(applyXpGain(4, 5, 0)).toEqual({ level: 4, xp: 5, levelsGained: 0 });
  });
});

describe('pet stages and affection bonus', () => {
  it('evolves at 30 and 80 XP', () => {
    expect([0, 29, 30, 79, 80, 500].map(getPetStage)).toEqual([1, 1, 2, 2, 3, 3]);
  });

  it('grants +2 bonus heal per 5 affection points, capped at +12 at 30 affection', () => {
    expect(petAffectionBonus(0)).toBe(0);
    expect(petAffectionBonus(4)).toBe(0);
    expect(petAffectionBonus(5)).toBe(2);
    expect(petAffectionBonus(15)).toBe(6);
    expect(petAffectionBonus(30)).toBe(12);
    expect(petAffectionBonus(99)).toBe(12);
  });
});
