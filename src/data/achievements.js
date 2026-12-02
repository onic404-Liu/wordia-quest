import { CHAPTERS } from './curriculum.js';
import { PETS, WARDROBE_ITEMS } from './itemsAndPets.js';

export const ACHIEVEMENT_CATEGORIES = [
  { key: 'all', label: '全部獎盃' },
  { key: 'collect', label: '單字收集' },
  { key: 'combo', label: '連擊戰鬥' },
  { key: 'pet', label: '精靈夥伴' },
  { key: 'quest', label: '換裝與冒險' },
];

function getMaxPetXp(save) {
  const pets = save?.pets || {};
  let best = 0;
  for (const p of Object.values(pets)) {
    if (p?.unlocked && (p.xp || 0) > best) {
      best = p.xp || 0;
    }
  }
  return best;
}

export const ACHIEVEMENTS = [
  {
    id: 'ach_first_word',
    category: 'collect',
    categoryZh: '單字收集',
    name: '初聲小勇者',
    desc: '成功收集第 1 個英文單字進圖鑑',
    icon: 'trophy_sprout',
    target: 1,
    unit: '字',
    getProgress: (save) => Math.min(1, save?.collectedWords?.length || 0),
    reward: { gold: 30, berries: 2 },
  },
  {
    id: 'ach_word_25',
    category: 'collect',
    categoryZh: '單字收集',
    name: '詞彙探險家',
    desc: '在單字圖鑑累計收集 25 個單字',
    icon: 'trophy_book',
    target: 25,
    unit: '字',
    getProgress: (save) => Math.min(25, save?.collectedWords?.length || 0),
    reward: { gold: 60, berries: 3 },
  },
  {
    id: 'ach_word_60',
    category: 'collect',
    categoryZh: '單字收集',
    name: '單字小博士',
    desc: '在單字圖鑑累計收集 60 個單字',
    icon: 'trophy_owl',
    target: 60,
    unit: '字',
    getProgress: (save) => Math.min(60, save?.collectedWords?.length || 0),
    reward: { gold: 100, berries: 5 },
  },
  {
    id: 'ach_word_100',
    category: 'collect',
    categoryZh: '單字收集',
    name: '王國全圖鑑大師',
    desc: '集滿全王國 5 大章節共 100 個單字',
    icon: 'trophy_rainbow',
    target: 100,
    unit: '字',
    getProgress: (save) => Math.min(100, save?.collectedWords?.length || 0),
    reward: { gold: 200, berries: 0, itemId: 'hat_ach_prism' },
  },
  {
    id: 'ach_wrong_clear',
    category: 'collect',
    categoryZh: '單字收集',
    name: '錯題克星',
    desc: '在戰鬥或小遊戲中成功訂正 5 次錯題',
    icon: 'trophy_eraser',
    target: 5,
    unit: '次',
    getProgress: (save) => Math.min(5, save?.stats?.fixedWrongCount || 0),
    reward: { gold: 50, berries: 3 },
  },
  {
    id: 'ach_combo_5',
    category: 'combo',
    categoryZh: '連擊戰鬥',
    name: '五連擊閃電手',
    desc: '連續答對達成 COMBO x5 連擊（可跨戰鬥延續）',
    icon: 'trophy_bolt',
    target: 5,
    unit: '連擊',
    getProgress: (save) => Math.min(5, save?.stats?.maxCombo || 0),
    reward: { gold: 45, berries: 2 },
  },
  {
    id: 'ach_combo_10',
    category: 'combo',
    categoryZh: '連擊戰鬥',
    name: '十連擊不敗傳說',
    desc: '連續答對達成 COMBO x10 不敗連擊（可跨戰鬥延續）',
    icon: 'trophy_flame',
    target: 10,
    unit: '連擊',
    getProgress: (save) => Math.min(10, save?.stats?.maxCombo || 0),
    reward: { gold: 120, berries: 0, itemId: 'weapon_ach_twin' },
  },
  {
    id: 'ach_ult_3',
    category: 'combo',
    categoryZh: '連擊戰鬥',
    name: '彩虹終結者',
    desc: '累計施放 3 次「彩虹單字終結技」',
    icon: 'trophy_starburst',
    target: 3,
    unit: '次',
    getProgress: (save) => Math.min(3, save?.stats?.ultimatesUsed || 0),
    reward: { gold: 65, berries: 3 },
  },
  {
    id: 'ach_pet_evolve2',
    category: 'pet',
    categoryZh: '精靈夥伴',
    name: '夥伴初成長',
    desc: '任一隻精靈成長至 Lv.2 進階形態（30 XP）',
    icon: 'trophy_leaf',
    target: 30,
    unit: 'XP',
    getProgress: (save) => Math.min(30, getMaxPetXp(save)),
    reward: { gold: 40, berries: 4 },
  },
  {
    id: 'ach_pet_evolve3',
    category: 'pet',
    categoryZh: '精靈夥伴',
    name: '黃金羈絆夥伴',
    desc: '任一隻精靈進化至 Lv.3 滿階形態（80 XP）',
    icon: 'trophy_heart',
    target: 80,
    unit: 'XP',
    getProgress: (save) => Math.min(80, getMaxPetXp(save)),
    reward: { gold: 120, berries: 6 },
  },
  {
    id: 'ach_pet_all5',
    category: 'pet',
    categoryZh: '精靈夥伴',
    name: '精靈大集合',
    desc: '解鎖全部 5 隻單字精靈夥伴',
    icon: 'trophy_egg5',
    target: PETS.length,
    unit: '隻',
    getProgress: (save) =>
      Math.min(PETS.length, PETS.filter((p) => save?.pets?.[p.id]?.unlocked).length),
    reward: { gold: 150, berries: 0, itemId: 'outfit_ach_guardian' },
  },
  {
    id: 'ach_wardrobe_8',
    category: 'quest',
    categoryZh: '換裝與冒險',
    name: '像素時尚達人',
    desc: '在衣櫃中收集 8 件以上造型裝備',
    icon: 'trophy_ribbon',
    target: 8,
    unit: '件',
    getProgress: (save) => Math.min(8, save?.ownedItems?.length || 0),
    reward: { gold: 70, berries: 0, itemId: 'style_ach_candy' },
  },
  {
    id: 'ach_minigame_10',
    category: 'quest',
    categoryZh: '換裝與冒險',
    name: '快樂複習王',
    desc: '完成 10 局單字複習小遊戲',
    icon: 'trophy_game',
    target: 10,
    unit: '局',
    getProgress: (save) => Math.min(10, save?.stats?.minigamesPlayed || 0),
    reward: { gold: 80, berries: 4 },
  },
  {
    id: 'ach_all_clear',
    category: 'quest',
    categoryZh: '換裝與冒險',
    name: '單字王國救世主',
    desc: '擊敗 5 大章節 Boss 並開啟全部 5 座寶箱',
    icon: 'trophy_crown',
    target: CHAPTERS.length * 2,
    unit: '項',
    getProgress: (save) => {
      const defeated = save?.defeatedNodes || [];
      const chests = save?.openedChests || [];
      const bossCount = CHAPTERS.filter((c) => defeated.includes(c.boss.id)).length;
      const chestCount = CHAPTERS.filter((c) => chests.includes(c.chest.id)).length;
      return Math.min(CHAPTERS.length * 2, bossCount + chestCount);
    },
    reward: { gold: 250, berries: 8 },
  },
];

export function evaluateAchievements(save) {
  if (!save) return { nextSave: save, newlyUnlocked: [] };
  const currentAch = save.achievements || { unlocked: [], claimed: [], unlockedAt: {} };
  const unlockedSet = new Set(currentAch.unlocked || []);
  const nextUnlockedAt = { ...(currentAch.unlockedAt || {}) };
  const newlyUnlocked = [];
  const now = new Date().toISOString();

  for (const ach of ACHIEVEMENTS) {
    if (unlockedSet.has(ach.id)) continue;
    const progress = ach.getProgress(save);
    if (progress >= ach.target) {
      unlockedSet.add(ach.id);
      nextUnlockedAt[ach.id] = now;
      newlyUnlocked.push(ach);
    }
  }

  if (newlyUnlocked.length === 0) {
    return { nextSave: save, newlyUnlocked };
  }

  return {
    nextSave: {
      ...save,
      achievements: {
        unlocked: [...unlockedSet],
        claimed: [...(currentAch.claimed || [])],
        unlockedAt: nextUnlockedAt,
      },
    },
    newlyUnlocked,
  };
}

export function claimAchievement(save, achId) {
  if (!save) return null;
  const ach = ACHIEVEMENTS.find((a) => a.id === achId);
  if (!ach) return null;

  const currentAch = save.achievements || { unlocked: [], claimed: [], unlockedAt: {} };
  const unlocked = currentAch.unlocked || [];
  const claimed = currentAch.claimed || [];
  if (!unlocked.includes(achId) || claimed.includes(achId)) {
    return null;
  }

  const rewardGold = ach.reward?.gold || 0;
  const rewardBerries = ach.reward?.berries || 0;
  const rewardItemId = ach.reward?.itemId || null;
  const rewardItem = rewardItemId
    ? WARDROBE_ITEMS.find((item) => item.id === rewardItemId) || null
    : null;

  const ownedItems = save.ownedItems || [];
  const nextOwned =
    rewardItemId && !ownedItems.includes(rewardItemId)
      ? [...ownedItems, rewardItemId]
      : ownedItems;

  const nextSave = {
    ...save,
    gold: (save.gold || 0) + rewardGold,
    berries: (save.berries || 0) + rewardBerries,
    ownedItems: nextOwned,
    achievements: {
      unlocked: [...unlocked],
      claimed: [...claimed, achId],
      unlockedAt: { ...(currentAch.unlockedAt || {}) },
    },
  };

  return { nextSave, claimedAch: ach, rewardItem };
}
