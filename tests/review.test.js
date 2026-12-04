import { describe, expect, it } from 'vitest';
import { REVIEW, wordPickWeight } from '../src/data/balance.js';
import { WORDS } from '../src/data/curriculum.js';
import { genListenQuestion, pickWeighted } from '../src/utils/questionGen.js';

describe('review weights', () => {
  it('wrong words come up more than new words', () => {
    expect(wordPickWeight('apple', { wrongWords: ['apple'] })).toBeGreaterThan(wordPickWeight('apple'));
  });

  it('each extra correct answer lowers the weight, never below the floor', () => {
    const weights = [0, 1, 2, 3, 5, 20].map((m) => wordPickWeight('apple', { mastery: { apple: m } }));
    for (let i = 1; i < weights.length; i += 1) expect(weights[i]).toBeLessThanOrEqual(weights[i - 1]);
    expect(weights[1]).toBeLessThan(weights[0]);
    expect(weights.at(-1)).toBe(REVIEW.minWeight);
  });

  it('a word that is wrong again is prioritised even if it was mastered', () => {
    expect(wordPickWeight('apple', { wrongWords: ['apple'], mastery: { apple: 9 } })).toBe(REVIEW.wrongWordWeight);
  });
});

describe('pickWeighted', () => {
  it('picks according to the weights', () => {
    const items = ['a', 'b'];
    const weight = (x) => (x === 'a' ? 3 : 1);
    expect(pickWeighted(items, weight, () => 0)).toBe('a');
    expect(pickWeighted(items, weight, () => 0.74)).toBe('a');
    expect(pickWeighted(items, weight, () => 0.76)).toBe('b');
  });
});

describe('listen questions follow the review rule', () => {
  const orchard = WORDS.filter((w) => w.chapterId === 'orchard').map((w) => w.id);
  const count = (review, runs = 4000) => {
    const hits = {};
    for (let i = 0; i < runs; i += 1) {
      const id = genListenQuestion('orchard', 'high', review).target.id;
      hits[id] = (hits[id] || 0) + 1;
    }
    return hits;
  };

  it('a mastered word is asked much less than an unseen word', () => {
    const mastery = { apple: 5 };
    const hits = count({ mastery });
    const unseenAvg = orchard.filter((id) => id !== 'apple').reduce((s, id) => s + (hits[id] || 0), 0) / (orchard.length - 1);
    expect(hits.apple || 0).toBeLessThan(unseenAvg * 0.5);
    expect(hits.apple || 0).toBeGreaterThan(0);
  });

  it('a wrong word is asked more than an unseen word', () => {
    const hits = count({ wrongWords: ['grape'] });
    const unseenAvg = orchard.filter((id) => id !== 'grape').reduce((s, id) => s + (hits[id] || 0), 0) / (orchard.length - 1);
    expect(hits.grape).toBeGreaterThan(unseenAvg * 2);
  });

  it('never repeats a word asked in the last few questions', () => {
    const recentIds = orchard.slice(0, 5);
    for (let i = 0; i < 500; i += 1) {
      expect(recentIds).not.toContain(genListenQuestion('orchard', 'high', { recentIds }).target.id);
    }
  });
});
