import { WORDS, SENTENCES } from '../data/curriculum.js';
import {
  EXTRA_LOW_SENTENCES,
  SAFE_CATEGORY_GROUPS,
  ULTIMATE_SCRAMBLE_SENTENCES,
} from '../data/curriculumExtra.js';

const ALL_SENTENCES = [...SENTENCES, ...EXTRA_LOW_SENTENCES];

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function filterFresh(pool, recentIds = []) {
  if (!Array.isArray(recentIds) || recentIds.length === 0 || pool.length <= 1) {
    return pool;
  }
  const recentSet = new Set(recentIds);
  const fresh = pool.filter((item) => !recentSet.has(item.id));
  if (fresh.length > 0) return fresh;
  const lastId = recentIds[recentIds.length - 1];
  const notLast = pool.filter((item) => item.id !== lastId);
  return notLast.length > 0 ? notLast : pool;
}

function getExcludedCategories(targetCat) {
  const excluded = new Set([targetCat]);
  for (const group of Object.values(SAFE_CATEGORY_GROUPS || {})) {
    if (Array.isArray(group) && group.includes(targetCat)) {
      for (const cat of group) excluded.add(cat);
    }
  }
  return excluded;
}

function getChapterWords(chapterId, difficulty) {
  const chapWords = WORDS.filter((w) => w.chapterId === chapterId);
  if (difficulty === 'low') {
    const easy = chapWords.filter((w) => w.grade === 'low' || w.word.length <= 5);
    return easy.length >= 6 ? easy : chapWords;
  }
  return chapWords;
}

function pickTargetWord(chapterId, difficulty, wrongWords = [], recentIds = []) {
  const pool = getChapterWords(chapterId, difficulty);
  const freshPool = filterFresh(pool, recentIds);
  const wrongInPool = freshPool.filter((w) => wrongWords.includes(w.id));
  if (wrongInPool.length > 0 && Math.random() < 0.25) {
    return pickRandom(wrongInPool);
  }
  return pickRandom(freshPool);
}

export function genListenQuestion(chapterId, difficulty, wrongWords = [], recentIds = []) {
  const target = pickTargetWord(chapterId, difficulty, wrongWords, recentIds);
  const choiceCount = difficulty === 'low' ? 3 : 4;
  const pool = WORDS.filter((w) => w.id !== target.id && (w.chapterId === chapterId || difficulty === 'high'));
  const distractors = shuffle(pool).slice(0, choiceCount - 1);
  const options = shuffle([target, ...distractors]);
  return {
    type: 'listen',
    target,
    options,
    promptZh: '聽英文發音，選出正確的圖案與意思！',
  };
}

export function genSpellQuestion(chapterId, difficulty, wrongWords = [], recentIds = []) {
  let pool = getChapterWords(chapterId, difficulty);
  if (difficulty === 'low') {
    const short = pool.filter((w) => w.word.length <= 5);
    if (short.length > 0) pool = short;
  }
  const freshPool = filterFresh(pool, recentIds);
  const wrongInPool = freshPool.filter((w) => wrongWords.includes(w.id));
  const target =
    wrongInPool.length > 0 && Math.random() < 0.25 ? pickRandom(wrongInPool) : pickRandom(freshPool);
  const letters = target.word.split('');

  // In low-grade mode, pre-fill index 0 as a helpful anchor
  const prefilledIndex = difficulty === 'low' ? 0 : -1;
  const remaining = letters
    .map((ch, idx) => ({ id: `${target.id}-${idx}-${ch}`, ch, origIdx: idx }))
    .filter((_, idx) => idx !== prefilledIndex);

  // Add gentle decoy letter in high-grade mode
  const decoys = [];
  if (difficulty === 'high') {
    const alphabet = 'aeiourstlmn';
    const d1 = alphabet[Math.floor(Math.random() * alphabet.length)];
    decoys.push({ id: `decoy-1-${d1}`, ch: d1, isDecoy: true });
  }

  return {
    type: 'spell',
    target,
    letters,
    prefilledIndex,
    tiles: shuffle([...remaining, ...decoys]),
    promptZh: '看圖聽音，點擊字母磚拼出英文單字！',
  };
}

export function genSentenceQuestion(chapterId, difficulty, wrongWordsOrRecent = [], maybeRecentIds) {
  const recentIds = Array.isArray(maybeRecentIds) ? maybeRecentIds : wrongWordsOrRecent;
  const chapSents = ALL_SENTENCES.filter((s) => s.chapterId === chapterId);
  const filtered = difficulty === 'low' ? chapSents.filter((s) => s.grade === 'low') : chapSents;
  const basePool = filtered.length > 0 ? filtered : chapSents;
  const freshPool = filterFresh(basePool, recentIds);
  const target = pickRandom(freshPool);
  const choiceCount = difficulty === 'low' ? 2 : target.choices.length;
  const wrongChoices = target.choices.filter((c) => c !== target.answer);
  const options = shuffle([target.answer, ...shuffle(wrongChoices).slice(0, choiceCount - 1)]);
  return {
    type: 'sentence',
    sentence: target,
    options,
    promptZh: '選出正確的單字填入句子空格！',
  };
}

export function genCategoryQuestion(chapterId, difficulty, wrongWords = [], recentIds = []) {
  const chapWords = getChapterWords(chapterId, difficulty);
  const freshPool = filterFresh(chapWords, recentIds);
  const wrongInPool = freshPool.filter((w) => wrongWords.includes(w.id));

  let target;
  if (wrongInPool.length > 0 && Math.random() < 0.25) {
    target = pickRandom(wrongInPool);
  } else {
    const categories = [...new Set(freshPool.map((w) => w.category))];
    const targetCat = pickRandom(categories);
    const matching = freshPool.filter((w) => w.category === targetCat);
    target = pickRandom(matching);
  }

  const choiceCount = difficulty === 'low' ? 3 : 4;
  const excludedCats = getExcludedCategories(target.category);
  const safePool = WORDS.filter((w) => !excludedCats.has(w.category));
  const fallbackPool = WORDS.filter((w) => w.category !== target.category);
  const othersPool = safePool.length >= choiceCount - 1 ? safePool : fallbackPool;
  const others = shuffle(othersPool).slice(0, choiceCount - 1);
  const options = shuffle([target, ...others]);
  return {
    type: 'category',
    target,
    categoryZh: target.categoryZh,
    options,
    promptZh: `挑出屬於「${target.categoryZh}」的英文單字來補血！`,
  };
}

export function genUltimateScrambleQuestion(difficulty, recentIds = []) {
  const gradeKey = difficulty === 'low' ? 'low' : 'high';
  const pool = ULTIMATE_SCRAMBLE_SENTENCES.filter((s) => s.grade === gradeKey);
  const freshPool = filterFresh(pool.length > 0 ? pool : ULTIMATE_SCRAMBLE_SENTENCES, recentIds);
  const item = pickRandom(freshPool);

  const answerBlocks = item.words.map((w, idx) => ({
    id: `${item.id}-w-${idx}`,
    word: w,
    isDecoy: false,
  }));
  const decoyBlocks = (item.decoys || []).map((w, idx) => ({
    id: `${item.id}-d-${idx}`,
    word: w,
    isDecoy: true,
  }));

  return {
    type: 'ultimate_scramble',
    id: item.id,
    zh: item.zh,
    targetWords: item.words,
    punct: item.punct || '.',
    fullSentence: `${item.words.join(' ')}${item.punct || '.'}`,
    blocks: shuffle([...answerBlocks, ...decoyBlocks]),
    promptZh: '【彩虹終結技詠唱試煉】依中文語意點擊英文單字塊，拼出完整句子發動大絕招！（注意有多餘干擾字喔）',
  };
}

