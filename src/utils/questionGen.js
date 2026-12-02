import { BALANCE_CONFIG, calcWordSpawnWeight } from '../data/balanceConfig.js';
import { WORDS, SENTENCES } from '../data/curriculum.js';
import { EXTRA_LOW_SENTENCES, SAFE_CATEGORY_GROUPS } from '../data/curriculumExtra.js';

const ALL_SENTENCES = [...SENTENCES, ...EXTRA_LOW_SENTENCES];
const WORD_BY_ID = new Map(WORDS.map((w) => [w.id, w]));

const SENTENCE_FALLBACK_WORD_ID = {
  s1: 'apple',
  s4: 'apple',
  s6: 'grape',
  s14: 'rain',
  s20: 'ear',
};

// Unambiguous word-order sentences for Rainbow Ultimate Scramble Challenge
const ULTIMATE_SCRAMBLES = [
  // Orchard (Ch.1)
  { id: 'us_1', chapterId: 'orchard', grade: 'low', tokens: ['I', 'like', 'red', 'apples.'], zh: '我喜歡紅蘋果。', wordId: 'apple' },
  { id: 'us_2', chapterId: 'orchard', grade: 'low', tokens: ['Drink', 'some', 'warm', 'milk.'], zh: '喝一些溫牛奶吧。', wordId: 'milk' },
  { id: 'us_3', chapterId: 'orchard', grade: 'low', tokens: ['She', 'eats', 'sweet', 'cake.'], zh: '她吃香甜的蛋糕。', wordId: 'cake' },
  { id: 'us_4', chapterId: 'orchard', grade: 'high', tokens: ['We', 'have', 'five', 'yellow', 'bananas.'], zh: '我們有五根黃色香蕉。', wordId: 'banana' },
  { id: 'us_5', chapterId: 'orchard', grade: 'high', tokens: ['Please', 'eat', 'fresh', 'bread', 'today.'], zh: '今天請吃新鮮的麵包。', wordId: 'bread' },
  // Forest (Ch.2)
  { id: 'us_6', chapterId: 'forest', grade: 'low', tokens: ['The', 'bird', 'can', 'fly.'], zh: '小鳥會飛翔。', wordId: 'bird' },
  { id: 'us_7', chapterId: 'forest', grade: 'low', tokens: ['Look', 'at', 'that', 'rabbit!'], zh: '看那隻小兔子！', wordId: 'rabbit' },
  { id: 'us_8', chapterId: 'forest', grade: 'high', tokens: ['A', 'happy', 'dog', 'runs', 'fast.'], zh: '快樂的小狗跑得很快。', wordId: 'dog' },
  { id: 'us_9', chapterId: 'forest', grade: 'high', tokens: ['Big', 'elephants', 'walk', 'near', 'trees.'], zh: '大象在大樹旁散步。', wordId: 'elephant' },
  // Academy (Ch.3)
  { id: 'us_10', chapterId: 'academy', grade: 'low', tokens: ['Open', 'your', 'new', 'book.'], zh: '打開你的新書本。', wordId: 'book' },
  { id: 'us_11', chapterId: 'academy', grade: 'low', tokens: ['Wash', 'your', 'two', 'hands.'], zh: '洗洗你的雙手。', wordId: 'hand' },
  { id: 'us_12', chapterId: 'academy', grade: 'high', tokens: ['Write', 'words', 'with', 'your', 'pencil.'], zh: '用你的鉛筆寫下單字。', wordId: 'pencil' },
  { id: 'us_13', chapterId: 'academy', grade: 'high', tokens: ['Students', 'sing', 'songs', 'in', 'class.'], zh: '學生們在教室裡唱歌。', wordId: 'sing' },
  // Town (Ch.4)
  { id: 'us_14', chapterId: 'town', grade: 'low', tokens: ['My', 'mother', 'loves', 'me.'], zh: '我的媽媽愛我。', wordId: 'mother' },
  { id: 'us_15', chapterId: 'town', grade: 'low', tokens: ['Take', 'the', 'school', 'bus.'], zh: '搭乘校車去上學。', wordId: 'bus' },
  { id: 'us_16', chapterId: 'town', grade: 'high', tokens: ['The', 'kind', 'doctor', 'helps', 'people.'], zh: '親切的醫生幫助大家。', wordId: 'doctor' },
  { id: 'us_17', chapterId: 'town', grade: 'high', tokens: ['Our', 'teacher', 'walks', 'to', 'school.'], zh: '我們的老師走路去學校。', wordId: 'teacher' },
  // Castle (Ch.5)
  { id: 'us_18', chapterId: 'castle', grade: 'low', tokens: ['Be', 'a', 'brave', 'friend!'], zh: '當個勇敢的好朋友！', wordId: 'brave' },
  { id: 'us_19', chapterId: 'castle', grade: 'low', tokens: ['Shine', 'like', 'a', 'star!'], zh: '像星星一樣閃耀吧！', wordId: 'star' },
  { id: 'us_20', chapterId: 'castle', grade: 'high', tokens: ['Every', 'kind', 'friend', 'brings', 'magic.'], zh: '每位善良的朋友都帶來魔法。', wordId: 'magic' },
  { id: 'us_21', chapterId: 'castle', grade: 'high', tokens: ['Bright', 'music', 'fills', 'the', 'castle.'], zh: '明亮的音樂充滿整座城堡。', wordId: 'music' },
];

export function resolveSentenceTargetWordId(sentence) {
  if (!sentence) return null;
  if (sentence.targetWordId && WORD_BY_ID.has(sentence.targetWordId)) {
    return sentence.targetWordId;
  }
  const ans = String(sentence.answer || '').toLowerCase();
  if (WORD_BY_ID.has(ans)) return ans;
  if (ans.endsWith('s') && WORD_BY_ID.has(ans.slice(0, -1))) return ans.slice(0, -1);
  if (SENTENCE_FALLBACK_WORD_ID[sentence.id]) return SENTENCE_FALLBACK_WORD_ID[sentence.id];

  const chapWords = WORDS.filter((w) => w.chapterId === sentence.chapterId);
  const lowerFull = String(sentence.fullSentence || sentence.prompt || '').toLowerCase();
  const found = chapWords.find((w) => new RegExp(`\\b${w.word}\\b`).test(lowerFull));
  return found ? found.id : null;
}

function pickRandom(arr, rng = Math.random) {
  if (!arr || arr.length === 0) return null;
  return arr[Math.floor(rng() * arr.length)];
}

function pickWeighted(items, getWeight, rng = Math.random) {
  if (!items || items.length === 0) return null;
  const weights = items.map((item) => Math.max(0.02, Number(getWeight(item)) || 0.02));
  const total = weights.reduce((a, b) => a + b, 0);
  let roll = rng() * total;
  for (let i = 0; i < items.length; i += 1) {
    roll -= weights[i];
    if (roll <= 0) return items[i];
  }
  return items[items.length - 1];
}

export function shuffle(arr, rng = Math.random) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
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

export function getExcludedCategories(targetCat) {
  const excluded = new Set([targetCat]);
  for (const group of Object.values(SAFE_CATEGORY_GROUPS || {})) {
    if (Array.isArray(group) && group.includes(targetCat)) {
      for (const cat of group) excluded.add(cat);
    }
  }
  return excluded;
}

export function getChapterWords(chapterId, { isBoss = false, rng = Math.random } = {}) {
  if (
    chapterId === 'castle' &&
    isBoss &&
    rng() < BALANCE_CONFIG.curriculum.castleBossCrossChapterMixChance
  ) {
    return WORDS;
  }
  const chapWords = WORDS.filter((w) => w.chapterId === chapterId);
  return chapWords.length > 0 ? chapWords : WORDS;
}

function pickTargetWord(
  chapterId,
  difficulty,
  wrongWords = [],
  recentIds = [],
  {
    collectedWords = [],
    wordMastery = {},
    preferUnseen = false,
    isBoss = false,
    rng = Math.random,
  } = {}
) {
  const basePool = getChapterWords(chapterId, { isBoss, rng });
  const freshPool = filterFresh(basePool, recentIds);
  const wrongSet = new Set(wrongWords || []);
  const collectedSet = new Set(collectedWords || []);

  // Ticky's "Reroll Fresh Word" prioritizes unseen/low-mastery words immediately!
  if (preferUnseen) {
    const unseen = freshPool.filter((w) => (wordMastery?.[w.id] || 0) === 0 || !collectedSet.has(w.id));
    if (unseen.length > 0) return pickRandom(unseen, rng);
  }

  // 1. Spaced repetition for wrong words
  const wrongInChapter = freshPool.filter((w) => wrongSet.has(w.id));
  if (wrongInChapter.length > 0 && rng() < BALANCE_CONFIG.curriculum.wrongWordReviewChance) {
    return pickRandom(wrongInChapter, rng);
  }
  if (wrongSet.size > 0 && rng() < BALANCE_CONFIG.curriculum.crossChapterWrongChance) {
    const crossWrong = filterFresh(
      WORDS.filter((w) => wrongSet.has(w.id)),
      recentIds
    );
    if (crossWrong.length > 0) return pickRandom(crossWrong, rng);
  }

  // 2. Uncollected priority (keeps all 100 words reachable in both low & high grade)
  const uncollected = freshPool.filter((w) => !collectedSet.has(w.id));
  if (uncollected.length > 0 && rng() < BALANCE_CONFIG.curriculum.uncollectedPriorityChance) {
    if (difficulty === 'low') {
      const easyUncollected = uncollected.filter((w) => w.grade === 'low' || w.word.length <= 5);
      if (easyUncollected.length > 0) return pickRandom(easyUncollected, rng);
    }
    return pickRandom(uncollected, rng);
  }

  // 3. Mastery-weighted draw: mastered words (mastery >= 3) drop to ~0.22 weight so kids don't grind known words!
  return pickWeighted(
    freshPool,
    (w) => {
      const m = wordMastery?.[w.id] || 0;
      let wt = calcWordSpawnWeight({
        masteryCount: m,
        isWrong: wrongSet.has(w.id),
        isCollected: collectedSet.has(w.id),
      });
      if (difficulty === 'low' && (w.grade === 'low' || w.word.length <= 5)) {
        wt *= 1.25;
      }
      return wt;
    },
    rng
  );
}

export function genListenQuestion(
  chapterId,
  difficulty,
  wrongWords = [],
  recentIds = [],
  extraOpts = {}
) {
  const rng = extraOpts.rng || Math.random;
  const target = pickTargetWord(chapterId, difficulty, wrongWords, recentIds, extraOpts);
  const choiceCount = difficulty === 'low' ? 3 : 4;
  const pool = WORDS.filter(
    (w) => w.id !== target.id && (w.chapterId === target.chapterId || difficulty === 'high')
  );
  const distractors = shuffle(pool, rng).slice(0, choiceCount - 1);
  const options = shuffle([target, ...distractors], rng);
  return {
    type: 'listen',
    target,
    options,
    promptZh: '聽英文發音，選出正確的圖案與意思！',
  };
}

export function genSpellQuestion(
  chapterId,
  difficulty,
  wrongWords = [],
  recentIds = [],
  extraOpts = {}
) {
  const rng = extraOpts.rng || Math.random;
  const target = pickTargetWord(chapterId, difficulty, wrongWords, recentIds, extraOpts);
  const letters = target.word.split('');

  const lockedIndices = new Set();
  if (difficulty === 'low') {
    lockedIndices.add(0);
    if (letters.length >= 6) {
      for (let i = 2; i < letters.length && letters.length - lockedIndices.size > 4; i += 2) {
        lockedIndices.add(i);
      }
    }
  }

  const remaining = letters
    .map((ch, idx) => ({ id: `${target.id}-${idx}-${ch}`, ch, origIdx: idx }))
    .filter((_, idx) => !lockedIndices.has(idx));

  const decoys = [];
  if (difficulty === 'high') {
    const alphabet = 'aeiourstlmn';
    const d1 = alphabet[Math.floor(rng() * alphabet.length)];
    decoys.push({ id: `decoy-1-${d1}`, ch: d1, isDecoy: true });
  }

  return {
    type: 'spell',
    target,
    letters,
    prefilledIndex: difficulty === 'low' ? 0 : -1,
    lockedIndices: [...lockedIndices],
    tiles: shuffle([...remaining, ...decoys], rng),
    promptZh: '看圖聽音，點擊字母磚拼出英文單字！',
  };
}

export function genSentenceQuestion(
  chapterId,
  difficulty,
  wrongWords = [],
  recentIds = [],
  extraOpts = {}
) {
  const rng = extraOpts.rng || Math.random;
  const isCastleBossMix =
    chapterId === 'castle' &&
    extraOpts.isBoss &&
    rng() < BALANCE_CONFIG.curriculum.castleBossCrossChapterMixChance;

  const chapSents = isCastleBossMix
    ? ALL_SENTENCES
    : ALL_SENTENCES.filter((s) => s.chapterId === chapterId);
  const filtered =
    difficulty === 'low' ? chapSents.filter((s) => s.grade === 'low') : chapSents;
  const basePool = filtered.length > 0 ? filtered : chapSents;
  const freshPool = filterFresh(basePool, Array.isArray(recentIds) ? recentIds : []);

  const wordMastery = extraOpts.wordMastery || {};
  const collectedSet = new Set(extraOpts.collectedWords || []);
  const wrongSet = new Set(Array.isArray(wrongWords) ? wrongWords : []);

  const target = pickWeighted(
    freshPool,
    (s) => {
      const wid = resolveSentenceTargetWordId(s);
      if (!wid) return 1;
      return calcWordSpawnWeight({
        masteryCount: wordMastery[wid] || 0,
        isWrong: wrongSet.has(wid),
        isCollected: collectedSet.has(wid),
      });
    },
    rng
  );

  const choiceCount = difficulty === 'low' ? 3 : target.choices.length;
  const wrongChoices = target.choices.filter((c) => c !== target.answer);
  const options = shuffle(
    [target.answer, ...shuffle(wrongChoices, rng).slice(0, choiceCount - 1)],
    rng
  );
  const targetWordId = resolveSentenceTargetWordId(target);
  const targetWord = targetWordId ? WORD_BY_ID.get(targetWordId) || null : null;

  return {
    type: 'sentence',
    sentence: target,
    targetWordId,
    target: targetWord,
    options,
    promptZh: '選出正確單字張開魔法護盾（純防禦・最高疊加 +3 層）！',
  };
}

export function genCategoryQuestion(
  chapterId,
  difficulty,
  wrongWords = [],
  recentIds = [],
  extraOpts = {}
) {
  const rng = extraOpts.rng || Math.random;
  const target = pickTargetWord(chapterId, difficulty, wrongWords, recentIds, extraOpts);

  const choiceCount = difficulty === 'low' ? 3 : 4;
  const excludedCats = getExcludedCategories(target.category);
  const safePool = WORDS.filter((w) => !excludedCats.has(w.category));
  const fallbackPool = WORDS.filter((w) => w.category !== target.category);
  const othersPool = safePool.length >= choiceCount - 1 ? safePool : fallbackPool;
  const others = shuffle(othersPool, rng).slice(0, choiceCount - 1);
  const options = shuffle([target, ...others], rng);
  return {
    type: 'category',
    target,
    categoryZh: target.categoryZh,
    options,
    promptZh: `挑出屬於「${target.categoryZh}」的英文單字來補血！（滑鼠移到卡片可聽發音）`,
  };
}

// Rainbow Ultimate High-Difficulty Challenge: alternates randomly between
// (1) Sentence Scramble (排句子魔法陣) and (2) Dual-Keyword Listening (聽完整句子抓 2 個單字)!
export function genUltimateQuestion(chapterId, difficulty, extraOpts = {}) {
  const rng = extraOpts.rng || Math.random;
  const mode = extraOpts.forceMode || (rng() < 0.5 ? 'scramble' : 'dual_listen');

  if (mode === 'scramble') {
    const chapPool = ULTIMATE_SCRAMBLES.filter((s) => s.chapterId === chapterId);
    const gradePool =
      difficulty === 'low'
        ? chapPool.filter((s) => s.grade === 'low')
        : chapPool.filter((s) => s.grade === 'high');
    const pool = gradePool.length > 0 ? gradePool : chapPool.length > 0 ? chapPool : ULTIMATE_SCRAMBLES;
    const item = pickRandom(pool, rng);
    const cards = item.tokens.map((tok, idx) => ({
      id: `${item.id}-tok-${idx}`,
      token: tok,
      origIdx: idx,
    }));
    // Ensure shuffled order differs from original order
    let shuffled = shuffle(cards, rng);
    if (shuffled.every((c, i) => c.origIdx === i) && shuffled.length >= 2) {
      shuffled = [...shuffled.slice(1), shuffled[0]];
    }
    return {
      type: 'ult_scramble',
      id: item.id,
      tokens: item.tokens,
      fullSentence: item.tokens.join(' '),
      zh: item.zh,
      targetWordId: item.wordId,
      cards: shuffled,
      promptZh: '彩虹終結技詠唱：依序點擊單字卡，排出正確的英文句子！',
    };
  }

  // Mode 2: Dual-Keyword Listening Challenge
  const chapWords = getChapterWords(chapterId, { isBoss: true, rng });
  const pickedPair = shuffle(chapWords, rng).slice(0, 2);
  const [w1, w2] = pickedPair;
  const spokenSentence = `Look! Here is the ${w1.word}, and over there is the ${w2.word}!`;
  const hintZh = `仔細聽完整英文句子，找出句子裡提到的「2 個單字」！`;
  const totalOptions = difficulty === 'low' ? 5 : 6;
  const distractorPool = WORDS.filter((w) => w.id !== w1.id && w.id !== w2.id);
  const distractors = shuffle(distractorPool, rng).slice(0, totalOptions - 2);
  const options = shuffle([w1, w2, ...distractors], rng);

  return {
    type: 'ult_dual_listen',
    targets: [w1, w2],
    targetIds: [w1.id, w2.id],
    targetWordId: w1.id,
    spokenSentence,
    hintZh,
    options,
    promptZh: '彩虹終結技詠唱：聽英文長句，選出句子中出現的 2 個單字！',
  };
}
