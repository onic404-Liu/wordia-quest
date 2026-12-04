// Content integrity checks shown in the admin panel. Each check returns a
// list of problems; an empty list means the check passed.
import { ACHIEVEMENTS } from './achievements.js';
import { CHAPTERS, SENTENCES, WORDS } from './curriculum.js';
import { EXTRA_LOW_SENTENCES, ULTIMATE_SCRAMBLE_SENTENCES } from './curriculumExtra.js';
import { PETS, WARDROBE_ITEMS } from './itemsAndPets.js';
import { CHAPTER_STORIES, EPILOGUE_SCRIPT, PROLOGUE_SCRIPT } from './storyData.js';

const WORD_FIELDS = ['id', 'chapterId', 'word', 'syllables', 'zh', 'category', 'grade', 'example', 'exampleZh'];
const WORDS_PER_CHAPTER = 20;

function duplicates(ids) {
  const seen = new Set();
  return ids.filter((id) => (seen.has(id) ? true : (seen.add(id), false)));
}

// Every story string, including NPC lines, monster quips and easter eggs.
function storyTexts() {
  const texts = [];
  const walk = (node) => {
    if (typeof node === 'string') texts.push(node);
    else if (Array.isArray(node)) node.forEach(walk);
    else if (node && typeof node === 'object') Object.values(node).forEach(walk);
  };
  walk([PROLOGUE_SCRIPT, EPILOGUE_SCRIPT, CHAPTER_STORIES]);
  return texts;
}

export function runContentChecks(manifest) {
  const wordIds = new Set(WORDS.map((w) => w.id));
  const chapterIds = new Set(CHAPTERS.map((c) => c.id));
  const itemIds = new Set(WARDROBE_ITEMS.map((i) => i.id));
  const allSentences = [...SENTENCES, ...EXTRA_LOW_SENTENCES];

  const checks = [
    {
      name: `每章 ${WORDS_PER_CHAPTER} 個單字`,
      problems: CHAPTERS.map((c) => [c, WORDS.filter((w) => w.chapterId === c.id).length])
        .filter(([, n]) => n !== WORDS_PER_CHAPTER)
        .map(([c, n]) => `${c.name}：${n} 個`),
    },
    {
      name: '單字 id 不重複',
      problems: duplicates(WORDS.map((w) => w.id)).map((id) => `重複：${id}`),
    },
    {
      name: '單字欄位完整',
      problems: WORDS.flatMap((w) =>
        WORD_FIELDS.filter((f) => !w[f]).map((f) => `${w.id} 缺少 ${f}`)
      ),
    },
    {
      name: '單字所屬章節存在',
      problems: WORDS.filter((w) => !chapterIds.has(w.chapterId)).map((w) => `${w.id} → ${w.chapterId}`),
    },
    {
      name: '句型題答案在選項中',
      problems: allSentences
        .filter((s) => !s.choices?.includes(s.answer))
        .map((s) => `${s.id}：答案 ${s.answer} 不在選項`),
    },
    {
      name: '句型題 id 不重複',
      problems: duplicates(allSentences.map((s) => s.id)).map((id) => `重複：${id}`),
    },
    {
      name: '大絕招造句有中文與單字塊',
      problems: ULTIMATE_SCRAMBLE_SENTENCES.filter((s) => !s.zh || !s.words?.length).map((s) => s.id),
    },
    {
      name: '劇情 {{單字}} 標記都存在於單字庫',
      problems: storyTexts()
        .flatMap((text) => [...text.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]))
        .filter((id) => !wordIds.has(id))
        .map((id) => `找不到 {{${id}}}`),
    },
    {
      name: '成就獎勵的裝備存在',
      problems: ACHIEVEMENTS.filter((a) => a.reward?.itemId && !itemIds.has(a.reward.itemId)).map(
        (a) => `${a.name} → ${a.reward.itemId}`
      ),
    },
    {
      name: '章節獎勵精靈存在',
      problems: CHAPTERS.filter((c) => c.petRewardId && !PETS.some((p) => p.id === c.petRewardId)).map(
        (c) => `${c.name} → ${c.petRewardId}`
      ),
    },
  ];

  if (manifest) {
    const monsterSprites = new Set(Object.keys(manifest.monsters || {}));
    const npcSprites = new Set(Object.keys(manifest.npcs || {}));
    const iconWords = new Set(Object.keys(manifest.wordAtlas?.words || {}));
    checks.push(
      {
        name: '怪物與魔王都有圖檔',
        problems: CHAPTERS.flatMap((c) => [...c.monsters, c.boss])
          .filter((m) => !monsterSprites.has(m.spriteId))
          .map((m) => `${m.name}（${m.spriteId}）`),
      },
      {
        name: '章節 NPC 都有圖檔',
        problems: CHAPTERS.filter((c) => c.npc && !npcSprites.has(c.npc.id)).map((c) => `${c.npc.name}（${c.npc.id}）`),
      },
      {
        name: '每個單字都有圖示',
        problems: WORDS.filter((w) => !iconWords.has(w.id)).map((w) => w.id),
      },
      {
        name: '精靈都有三階段圖檔',
        problems: PETS.filter((p) => {
          const s = manifest.pets?.[p.id];
          return !s?.s1 || !s?.s2 || !s?.s3;
        }).map((p) => p.name),
      }
    );
  }

  return checks;
}
