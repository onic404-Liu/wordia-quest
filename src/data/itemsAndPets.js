export const WARDROBE_ITEMS = [
  // Hair / Styles (4)
  { id: 'style_brown', slot: 'style', name: '栗子見習髮型', enName: 'Chestnut Bob', price: 0, starter: true, bonus: {}, desc: '清爽好整理的勇者見習生髮型' },
  { id: 'style_pink', slot: 'style', name: '草莓雙馬尾', enName: 'Berry Twintails', price: 35, bonus: { maxHp: 12, def: 1 }, desc: '綁上金色髮圈，生命 +12 防禦 +1' },
  { id: 'style_navy', slot: 'style', name: '星空藍短髮', enName: 'Starry Navy Hair', price: 45, bonus: { atk: 2, def: 1 }, desc: '散發學院智者氣息，攻擊 +2 防禦 +1' },
  { id: 'style_gold', slot: 'style', name: '太陽金呆毛', enName: 'Sunbeam Gold', price: 60, bonus: { maxHp: 15, atk: 2, def: 1 }, desc: '閃閃發亮的勇者金髮，生命 +15 攻擊 +2 防禦 +1' },

  // Hats (5)
  { id: 'hat_straw', slot: 'hat', name: '陽光草帽', enName: 'Sunny Straw Hat', price: 0, starter: true, bonus: { def: 1 }, desc: '果園新手村的經典草帽，防禦 +1' },
  { id: 'hat_wizard', slot: 'hat', name: '星空魔法帽', enName: 'Wizard Star Hat', price: 50, bonus: { atk: 2, def: 1 }, desc: '魔法學院特製，攻擊 +2 防禦 +1' },
  { id: 'hat_bunny', slot: 'hat', name: '軟萌兔耳帽', enName: 'Cozy Bunny Hood', price: 65, bonus: { maxHp: 22, def: 2 }, desc: '暖呼呼的兔耳兜帽，生命 +22 防禦 +2' },
  { id: 'hat_crown', slot: 'hat', name: '黃金單字皇冠', enName: 'Wordia Crown', price: 110, bonus: { atk: 3, def: 2, goldBonus: 5 }, desc: '每次勝利額外 +5 金幣，攻擊 +3 防禦 +2' },
  { id: 'hat_dragon', slot: 'hat', name: '翡翠飛龍頭巾', enName: 'Dragon Hood', price: 140, bonus: { maxHp: 28, atk: 4, def: 3 }, desc: '傳說級勇者頭飾，生命 +28 攻擊 +4 防禦 +3' },

  // Outfits (5)
  { id: 'outfit_green', slot: 'outfit', name: '森林見習服', enName: 'Sprout Tunic', price: 0, starter: true, bonus: { def: 1 }, desc: '輕便舒適的綠色披風與冒險服，防禦 +1' },
  { id: 'outfit_berry', slot: 'outfit', name: '莓果紅斗篷', enName: 'Berry Cape', price: 55, bonus: { maxHp: 16, atk: 1, def: 2 }, desc: '活力滿滿的紅披風，生命 +16 攻擊 +1 防禦 +2' },
  { id: 'outfit_star', slot: 'outfit', name: '星藍學院袍', enName: 'Academy Robe', price: 80, bonus: { atk: 3, def: 3 }, desc: '拼字老師讚賞的學院制服，攻擊 +3 防禦 +3' },
  { id: 'outfit_sun', slot: 'outfit', name: '金陽騎士甲', enName: 'Sunbeam Armor', price: 120, bonus: { maxHp: 32, atk: 3, def: 5 }, desc: '時光小鎮打造的金色輕甲，生命 +32 攻擊 +3 防禦 +5' },
  { id: 'outfit_rainbow', slot: 'outfit', name: '彩虹聖光披風', enName: 'Rainbow Cloak', price: 170, bonus: { maxHp: 40, atk: 4, def: 6, goldBonus: 8 }, desc: '最強終極禮服！生命 +40 攻擊 +4 防禦 +6 金幣 +8' },

  // Weapons (5)
  { id: 'weapon_pencil', slot: 'weapon', name: '大黃鉛筆劍', enName: 'Pencil Blade', price: 0, starter: true, bonus: { atk: 1 }, desc: '拼寫單字最有手感的鉛筆劍，攻擊 +1' },
  { id: 'weapon_crayon', slot: 'weapon', name: '天空蠟筆杖', enName: 'Sky Crayon Wand', price: 45, bonus: { atk: 3 }, desc: '畫出藍色魔法軌跡，攻擊 +3' },
  { id: 'weapon_apple', slot: 'weapon', name: '紅蘋果魔杖', enName: 'Apple Orb Staff', price: 75, bonus: { maxHp: 15, atk: 4, def: 1 }, desc: '甜香果實魔杖，生命 +15 攻擊 +4 防禦 +1' },
  { id: 'weapon_quill', slot: 'weapon', name: '金羽魔法筆', enName: 'Golden Quill', price: 115, bonus: { atk: 5, def: 1 }, desc: '連擊發音超準確！攻擊 +5 防禦 +1' },
  { id: 'weapon_saber', slot: 'weapon', name: '星光彩虹劍', enName: 'Starlight Saber', price: 165, bonus: { maxHp: 22, atk: 7, def: 2 }, desc: '擊退沈默魔王的傳說光劍！生命 +22 攻擊 +7 防禦 +2' },

  // Achievement-Exclusive Gear (4)
  { id: 'hat_ach_prism', slot: 'hat', name: '彩虹星徽帽', enName: 'Prism Star Cap', price: 0, exclusive: true, unlockByAchId: 'ach_word_100', bonus: { atk: 4, def: 3, goldBonus: 6 }, desc: '成就「王國全圖鑑大師」限定獎勵！攻擊 +4 防禦 +3 金幣 +6' },
  { id: 'weapon_ach_twin', slot: 'weapon', name: '星光雙色筆劍', enName: 'Twin Star Blade', price: 0, exclusive: true, unlockByAchId: 'ach_combo_10', bonus: { maxHp: 15, atk: 5, def: 2 }, desc: '成就「十連擊不敗傳說」限定獎勵！生命 +15 攻擊 +5 防禦 +2' },
  { id: 'outfit_ach_guardian', slot: 'outfit', name: '精靈守護披風', enName: 'Sprite Guardian Cloak', price: 0, exclusive: true, unlockByAchId: 'ach_pet_all5', bonus: { maxHp: 28, atk: 3, def: 5 }, desc: '成就「精靈大集合」限定獎勵！生命 +28 攻擊 +3 防禦 +5' },
  { id: 'style_ach_candy', slot: 'style', name: '星辰糖果捲', enName: 'Starlight Candy Curls', price: 0, exclusive: true, unlockByAchId: 'ach_wardrobe_8', bonus: { maxHp: 16, atk: 2, def: 2 }, desc: '成就「像素時尚達人」限定獎勵！生命 +16 攻擊 +2 防禦 +2' },
];

export const WARDROBE_TABS = [
  { key: 'hat', label: '帽子' },
  { key: 'outfit', label: '服裝' },
  { key: 'weapon', label: '武器' },
  { key: 'style', label: '髮型' },
];

export const PETS = [
  {
    id: 'pip',
    chapterId: 'orchard',
    chapterOrder: 1,
    name: '小蘋果精靈 Pip',
    enName: 'Pip the Apple Sprite',
    species: '果園精靈',
    eggPrice: 0,
    starter: true,
    skillName: '魔力透視鏡',
    skillDesc: '不佔用補血定位！選擇題幫你戳破錯誤選項並提示音節；拼字題直接鎖定填入正確字母磚！',
    stageBonuses: [
      'Lv.1：排除 1 個錯誤選項／自動填入 1 顆正確字母',
      'Lv.2：排除 1 個錯誤選項＋顯示首字母音節線索',
      'Lv.3：排除最多 2 個錯誤選項／自動填入 2 顆正確字母！',
    ],
    skillType: 'hint_lens',
    stages: ['紅果小精靈 Lv.1', '嫩葉飛翔果 Lv.2', '皇冠果王 Pip Lv.3'],
    cheers: [
      { en: 'You can do it! Go, hero!', zh: '你一定做得到的！勇者加油！' },
      { en: 'Apples make us super strong!', zh: '蘋果讓我們充滿力量！' },
      { en: 'Great spelling, best friend!', zh: '拼得太棒了，好朋友！' },
      { en: 'Let us read that word again!', zh: '我們再唸一次那個單字吧！' },
    ],
  },
  {
    id: 'hooty',
    chapterId: 'forest',
    chapterOrder: 2,
    name: '智慧貓頭鷹 Hooty',
    enName: 'Hooty the Forest Owl',
    species: '森林貓頭鷹',
    eggPrice: 90,
    skillName: '迷霧閃避斗篷',
    skillDesc: '張開森林守護迷霧，讓怪物接下來的攻擊 100% 揮空 MISS（0 傷害、不耗護盾、保住連擊）！',
    stageBonuses: [
      'Lv.1：賦予 1 次絕對閃避迷霧',
      'Lv.2：賦予 1 次絕對閃避迷霧 ＋ 彩虹終結技蓄力 +1',
      'Lv.3：賦予 2 次絕對閃避迷霧 ＋ 彩虹終結技蓄力 +1！',
    ],
    skillType: 'mist_evade',
    stages: ['小毛球貓頭鷹 Lv.1', '展翼巡守鷹 Lv.2', '星冠智者貓頭鷹 Lv.3'],
    cheers: [
      { en: 'Hoo-hoo! Listen carefully!', zh: '呼呼！張大耳朵仔細聽喔！' },
      { en: 'So smart! What a sharp eye!', zh: '太聰明了！眼神真銳利！' },
      { en: 'The forest sings with you!', zh: '整座森林都在為你歡呼！' },
      { en: 'Keep going, brave explorer!', zh: '繼續前進吧，勇敢的探險家！' },
    ],
  },
  {
    id: 'puff',
    chapterId: 'academy',
    chapterOrder: 3,
    name: '星雲法師喵 Puff',
    enName: 'Puff the Magic Cloud',
    species: '魔法雲朵貓',
    eggPrice: 120,
    skillName: '雙重回音增幅',
    skillDesc: '為武器附魔星雲雙重回音，大幅提升下一次攻擊威力並加速累積彩虹終結技！',
    stageBonuses: [
      'Lv.1：下一次攻擊威力 x1.45 ＋ 彩虹蓄力 +1',
      'Lv.2：下一次攻擊威力 x1.60 ＋ 彩虹蓄力 +1',
      'Lv.3：下一次攻擊威力 x1.80 ＋ 彩虹蓄力 +2！',
    ],
    skillType: 'echo_amp',
    stages: ['軟綿雲朵貓 Lv.1', '帽帽學徒 Puff Lv.2', '星環大法師 Puff Lv.3'],
    cheers: [
      { en: 'Meow-gical job! Abracadabra!', zh: '魔法喵！施法大成功！' },
      { en: 'Words are the best magic!', zh: '英文單字是最棒的魔法！' },
      { en: 'Sparkle power ready!', zh: '星光能量準備好了！' },
      { en: 'Spelling is fun with you!', zh: '跟你一起拼字真好玩！' },
    ],
  },
  {
    id: 'ticky',
    chapterId: 'town',
    chapterOrder: 4,
    name: '發條小雞 Ticky',
    enName: 'Ticky the Clock Chick',
    species: '時光發條精靈',
    eggPrice: 150,
    skillName: '發條重抽破甲',
    skillDesc: '免費刷新換一道「高威力新單字題」（不觸發怪物反擊），同時敲暈怪物使其破甲易傷並降攻！',
    stageBonuses: [
      'Lv.1：免費換題 ＋ 怪物受到傷害 +20%',
      'Lv.2：免費換題 ＋ 怪物受傷 +30% 且下次攻擊力減半',
      'Lv.3：免費換題 ＋ 怪物受傷 +40% 且下次攻擊力減半！',
    ],
    skillType: 'reroll_armor_break',
    stages: ['發條雛雞 Ticky Lv.1', '雙翼齒輪雞 Lv.2', '時光領航鳥 Lv.3'],
    cheers: [
      { en: 'Tick-tock! Right on time!', zh: '滴答滴答！剛剛好準時！' },
      { en: 'Stay calm and smile!', zh: '保持冷靜，微笑面對挑戰！' },
      { en: 'Golden gears turning!', zh: '發條齒輪全力轉動中！' },
      { en: 'You get better every minute!', zh: '你每一分鐘都在進步喔！' },
    ],
  },
  {
    id: 'lumi',
    chapterId: 'castle',
    chapterOrder: 5,
    name: '星光龍狐 Lumi',
    enName: 'Lumi the Star Dragon',
    species: '星光幻獸',
    eggPrice: 200,
    skillName: '星塵聚寶聖盾',
    skillDesc: '立即為勇者疊加發光魔法護盾，並撒下聚寶星塵，答對時額外噴出金幣與果實獎勵！',
    stageBonuses: [
      'Lv.1：立即獲得 +1 層護盾 ＋ 勝利金幣 +8 G',
      'Lv.2：立即獲得 +2 層護盾 ＋ 勝利金幣 +12 G',
      'Lv.3：立即疊滿 +3 層護盾 ＋ 勝利金幣 +15 G 與單字果實！',
    ],
    skillType: 'star_shield_gold',
    stages: ['微光幼龍狐 Lv.1', '水晶雙翼 Lumi Lv.2', '彩虹星龍神 Lv.3'],
    cheers: [
      { en: 'Shine like the brightest star!', zh: '像最亮的星星一樣閃耀吧！' },
      { en: 'Nothing can silence our words!', zh: '沒有什麼能奪走我們的聲音！' },
      { en: 'Brave heart, bright mind!', zh: '勇敢的心加上聰明的頭腦！' },
      { en: 'Victory belongs to us!', zh: '勝利一定屬於我們！' },
    ],
  },
];

export function getPetStage(xp = 0) {
  if (xp >= 80) return 3;
  if (xp >= 30) return 2;
  return 1;
}

export function getHeroBonusStats(equipped) {
  let maxHp = 0;
  let atk = 0;
  let def = 0;
  let goldBonus = 0;
  for (const itemId of Object.values(equipped || {})) {
    const item = WARDROBE_ITEMS.find((i) => i.id === itemId);
    if (item?.bonus) {
      maxHp += item.bonus.maxHp || 0;
      atk += item.bonus.atk || 0;
      def += item.bonus.def || 0;
      goldBonus += item.bonus.goldBonus || 0;
    }
  }
  return { maxHp, atk, def, goldBonus };
}

export function getHeroCombatStats(save, equippedOverride) {
  const eq = equippedOverride || save?.equipped || {};
  const bonuses = getHeroBonusStats(eq);
  const level = Math.max(1, save?.level || 1);
  const maxHp = (save?.baseMaxHp || 100) + bonuses.maxHp;
  const atk = (save?.baseAtk || 18) + bonuses.atk + (level - 1) * 2;
  const def = (save?.baseDef ?? 3) + bonuses.def + (level - 1) * 1;
  return {
    maxHp,
    atk,
    def,
    goldBonus: bonuses.goldBonus,
    bonuses,
  };
}
