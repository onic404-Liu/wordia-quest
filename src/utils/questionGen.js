import { WORDS, SENTENCES } from '../data/curriculum.js';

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

function getChapterWords(chapterId, difficulty) {
  const chapWords = WORDS.filter((w) => w.chapterId === chapterId);
  if (difficulty === 'low') {
    const easy = chapWords.filter((w) => w.grade === 'low' || w.word.length <= 5);
    return easy.length >= 6 ? easy : chapWords;
  }
  return chapWords;
}

function pickTargetWord(chapterId, difficulty, wrongWords = []) {
  const pool = getChapterWords(chapterId, difficulty);
  const wrongInPool = pool.filter((w) => wrongWords.includes(w.id));
  if (wrongInPool.length > 0 && Math.random() < 0.25) {
    return pickRandom(wrongInPool);
  }
  return pickRandom(pool);
}

export function genListenQuestion(chapterId, difficulty, wrongWords = []) {
  const target = pickTargetWord(chapterId, difficulty, wrongWords);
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

export function genSpellQuestion(chapterId, difficulty, wrongWords = []) {
  let pool = getChapterWords(chapterId, difficulty);
  if (difficulty === 'low') {
    const short = pool.filter((w) => w.word.length <= 5);
    if (short.length > 0) pool = short;
  }
  const wrongInPool = pool.filter((w) => wrongWords.includes(w.id));
  const target = wrongInPool.length > 0 && Math.random() < 0.25 ? pickRandom(wrongInPool) : pickRandom(pool);
  const letters = target.word.split('');

  // In low-grade mode, pre-fill index 0 as a helpful anchor
  const prefilledIndex = difficulty === 'low' ? 0 : -1;
  const remaining = letters
    .map((ch, idx) => ({ id: `${target.id}-${idx}-${ch}`, ch, origIdx: idx }))
    .filter((_, idx) => idx !== prefilledIndex);

  // Add 1 or 2 gentle decoy letters in high-grade mode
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

export function genSentenceQuestion(chapterId, difficulty) {
  const chapSents = SENTENCES.filter((s) => s.chapterId === chapterId);
  const filtered = difficulty === 'low' ? chapSents.filter((s) => s.grade === 'low') : chapSents;
  const target = pickRandom(filtered.length > 0 ? filtered : chapSents);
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

export function genCategoryQuestion(chapterId, difficulty) {
  const chapWords = getChapterWords(chapterId, difficulty);
  const categories = [...new Set(chapWords.map((w) => w.category))];
  const targetCat = pickRandom(categories);
  const matching = chapWords.filter((w) => w.category === targetCat);
  const target = pickRandom(matching);
  const choiceCount = difficulty === 'low' ? 3 : 4;
  const others = shuffle(WORDS.filter((w) => w.category !== targetCat)).slice(0, choiceCount - 1);
  const options = shuffle([target, ...others]);
  return {
    type: 'category',
    target,
    categoryZh: target.categoryZh,
    options,
    promptZh: `挑出屬於「${target.categoryZh}」的英文單字來補血！`,
  };
}
