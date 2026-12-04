import { describe, expect, it } from 'vitest';
import { CHAPTERS } from '../src/data/curriculum.js';
import {
  genCategoryQuestion,
  genListenQuestion,
  genSentenceQuestion,
  genSpellQuestion,
  genUltimateScrambleQuestion,
} from '../src/utils/questionGen.js';

const RUNS = 60;
const cases = CHAPTERS.flatMap((c) => ['low', 'high'].map((d) => [c.id, d]));

describe.each(cases)('chapter %s, difficulty %s', (chapterId, difficulty) => {
  const choiceCount = difficulty === 'low' ? 3 : 4;

  it('listen: the answer is one of the options, with no duplicates', () => {
    for (let i = 0; i < RUNS; i += 1) {
      const q = genListenQuestion(chapterId, difficulty);
      const ids = q.options.map((o) => o.id);
      expect(ids).toContain(q.target.id);
      expect(new Set(ids).size).toBe(choiceCount);
      expect(q.target.chapterId).toBe(chapterId);
    }
  });

  it('spell: the tiles can spell the word exactly', () => {
    for (let i = 0; i < RUNS; i += 1) {
      const q = genSpellQuestion(chapterId, difficulty);
      expect(q.letters.join('')).toBe(q.target.word);
      const pool = q.tiles.filter((t) => !t.isDecoy).map((t) => t.ch);
      const needed = q.letters.filter((_, idx) => idx !== q.prefilledIndex);
      expect(pool.sort()).toEqual([...needed].sort());
    }
  });

  it('sentence: the answer is one of the options', () => {
    for (let i = 0; i < RUNS; i += 1) {
      const q = genSentenceQuestion(chapterId, difficulty);
      expect(q.options).toContain(q.sentence.answer);
      expect(new Set(q.options).size).toBe(q.options.length);
    }
  });

  it('category: only the answer belongs to the asked category', () => {
    for (let i = 0; i < RUNS; i += 1) {
      const q = genCategoryQuestion(chapterId, difficulty);
      const sameCategory = q.options.filter((o) => o.category === q.target.category);
      expect(sameCategory.map((o) => o.id)).toEqual([q.target.id]);
    }
  });
});

describe.each(['low', 'high'])('ultimate scramble, difficulty %s', (difficulty) => {
  it('contains every word of the sentence among the blocks', () => {
    for (let i = 0; i < RUNS; i += 1) {
      const q = genUltimateScrambleQuestion(difficulty);
      const answerBlocks = q.blocks.filter((b) => !b.isDecoy).map((b) => b.word);
      expect(answerBlocks).toEqual(expect.arrayContaining(q.targetWords));
      expect(q.fullSentence.startsWith(q.targetWords.join(' '))).toBe(true);
    }
  });

  it('provides chapter-themed sentences for all 5 chapters', () => {
    for (const ch of CHAPTERS) {
      const q = genUltimateScrambleQuestion(difficulty, [], ch.id);
      expect(q.chapterId).toBe(ch.id);
      expect(q.targetWords.length).toBeGreaterThanOrEqual(4);
    }
  });
});
