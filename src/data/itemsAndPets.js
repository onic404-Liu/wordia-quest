export const WARDROBE_ITEMS = [
  // Hair / Styles (4)
  { id: 'style_brown', slot: 'style', name: '栗子見習髮型', enName: 'Chestnut Bob', price: 0, starter: true, bonus: {}, desc: '清爽好整理的勇者見習生髮型' },
  { id: 'style_pink', slot: 'style', name: '草莓雙馬尾', enName: 'Berry Twintails', price: 35, bonus: { maxHp: 10 }, desc: '綁上金色髮圈，生命值 +10' },
  { id: 'style_navy', slot: 'style', name: '星空藍短髮', enName: 'Starry Navy Hair', price: 45, bonus: { atk: 2 }, desc: '散發學院智者氣息，攻擊 +2' },
  { id: 'style_gold', slot: 'style', name: '太陽金呆毛', enName: 'Sunbeam Gold', price: 60, bonus: { maxHp: 12, atk: 2 }, desc: '閃閃發亮的勇者金髮，生命 +12 攻擊 +2' },

  // Hats (5)
  { id: 'hat_straw', slot: 'hat', name: '陽光草帽', enName: 'Sunny Straw Hat', price: 0, starter: true, bonus: {}, desc: '果園新手村的經典草帽' },
  { id: 'hat_wizard', slot: 'hat', name: '星空魔法帽', enName: 'Wizard Star Hat', price: 50, bonus: { atk: 3 }, desc: '魔法學院特製，攻擊 +3' },
  { id: 'hat_bunny', slot: 'hat', name: '軟萌兔耳帽', enName: 'Cozy Bunny Hood', price: 65, bonus: { maxHp: 20 }, desc: '暖呼呼的兔耳兜帽，生命 +20' },
  { id: 'hat_crown', slot: 'hat', name: '黃金單字皇冠', enName: 'Wordia Crown', price: 110, bonus: { atk: 4, goldBonus: 5 }, desc: '每次勝利額外獲得 +5 金幣，攻擊 +4' },
  { id: 'hat_dragon', slot: 'hat', name: '翡翠飛龍頭巾', enName: 'Dragon Hood', price: 140, bonus: { maxHp: 25, atk: 5 }, desc: '傳說級勇者頭飾，生命 +25 攻擊 +5' },

  // Outfits (5)
  { id: 'outfit_green', slot: 'outfit', name: '森林見習服', enName: 'Sprout Tunic', price: 0, starter: true, bonus: {}, desc: '輕便舒適的綠色披風與冒險服' },
  { id: 'outfit_berry', slot: 'outfit', name: '莓果紅斗篷', enName: 'Berry Cape', price: 55, bonus: { maxHp: 15, atk: 2 }, desc: '活力滿滿的紅披風，生命 +15 攻擊 +2' },
  { id: 'outfit_star', slot: 'outfit', name: '星藍學院袍', enName: 'Academy Robe', price: 80, bonus: { atk: 5 }, desc: '拼字老師讚賞的學院制服，攻擊 +5' },
  { id: 'outfit_sun', slot: 'outfit', name: '金陽騎士甲', enName: 'Sunbeam Armor', price: 120, bonus: { maxHp: 30, atk: 4 }, desc: '時光小鎮打造的金色輕甲，生命 +30 攻擊 +4' },
  { id: 'outfit_rainbow', slot: 'outfit', name: '彩虹聖光披風', enName: 'Rainbow Cloak', price: 170, bonus: { maxHp: 35, atk: 7, goldBonus: 8 }, desc: '最強終極禮服！生命 +35 攻擊 +7 金幣 +8' },

  // Weapons (5)
  { id: 'weapon_pencil', slot: 'weapon', name: '大黃鉛筆劍', enName: 'Pencil Blade', price: 0, starter: true, bonus: {}, desc: '拼寫單字最有手感的鉛筆劍' },
  { id: 'weapon_crayon', slot: 'weapon', name: '天空蠟筆杖', enName: 'Sky Crayon Wand', price: 45, bonus: { atk: 3 }, desc: '畫出藍色魔法軌跡，攻擊 +3' },
  { id: 'weapon_apple', slot: 'weapon', name: '紅蘋果魔杖', enName: 'Apple Orb Staff', price: 75, bonus: { maxHp: 15, atk: 4 }, desc: '甜香果實魔杖，生命 +15 攻擊 +4' },
  { id: 'weapon_quill', slot: 'weapon', name: '金羽魔法筆', enName: 'Golden Quill', price: 115, bonus: { atk: 7 }, desc: '連擊發音超準確！攻擊 +7' },
  { id: 'weapon_saber', slot: 'weapon', name: '星光彩虹劍', enName: 'Starlight Saber', price: 165, bonus: { maxHp: 20, atk: 10 }, desc: '擊退沈默魔王的傳說光劍！生命 +20 攻擊 +10' },

  // Achievement-Exclusive Gear (4)
  { id: 'hat_ach_prism', slot: 'hat', name: '彩虹星徽帽', enName: 'Prism Star Cap', price: 0, exclusive: true, unlockByAchId: 'ach_word_100', bonus: { atk: 5, goldBonus: 6 }, desc: '成就「王國全圖鑑大師」限定獎勵！攻擊 +5 金幣 +6' },
  { id: 'weapon_ach_twin', slot: 'weapon', name: '星光雙色筆劍', enName: 'Twin Star Blade', price: 0, exclusive: true, unlockByAchId: 'ach_combo_10', bonus: { maxHp: 15, atk: 6 }, desc: '成就「十連擊不敗傳說」限定獎勵！生命 +15 攻擊 +6' },
  { id: 'outfit_ach_guardian', slot: 'outfit', name: '精靈守護披風', enName: 'Sprite Guardian Cloak', price: 0, exclusive: true, unlockByAchId: 'ach_pet_all5', bonus: { maxHp: 25, atk: 4 }, desc: '成就「精靈大集合」限定獎勵！生命 +25 攻擊 +4' },
  { id: 'style_ach_candy', slot: 'style', name: '星辰糖果捲', enName: 'Starlight Candy Curls', price: 0, exclusive: true, unlockByAchId: 'ach_wardrobe_8', bonus: { maxHp: 15, atk: 2 }, desc: '成就「像素時尚達人」限定獎勵！生命 +15 攻擊 +2' },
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
    name: '小蘋果精靈 Pip',
    enName: 'Pip the Apple Sprite',
    species: '果園精靈',
    eggPrice: 0,
    starter: true,
    skillName: '首字蘋果提示',
    skillDesc: '戰鬥中可自動提示當前單字的「第一個字母或讀音線索」並小幅補血！',
    skillType: 'hint_letter',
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
    name: '智慧貓頭鷹 Hooty',
    enName: 'Hooty the Forest Owl',
    species: '森林貓頭鷹',
    eggPrice: 90,
    skillName: '火眼金睛排除',
    skillDesc: '在選擇題中幫你刪掉一個錯誤選項，答對率瞬間飆升！',
    skillType: 'remove_wrong',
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
    name: '星雲法師喵 Puff',
    enName: 'Puff the Magic Cloud',
    species: '魔法雲朵貓',
    eggPrice: 120,
    skillName: '魔法拼字爆擊',
    skillDesc: '替你自動填入拼字火球的一顆字母並提升本回合魔法傷害！',
    skillType: 'spell_crit',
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
    name: '發條小雞 Ticky',
    enName: 'Ticky the Clock Chick',
    species: '時光發條精靈',
    eggPrice: 150,
    skillName: '發條守護治癒',
    skillDesc: '替勇者回復 28 點生命值，並帶來額外 +1 連擊能量！',
    skillType: 'shield_heal',
    stages: ['發條雛雞 Ticky Lv.1', '雙翼齒輪雞 Lv.2', '時光領航鳥 Lv.3'],
    cheers: [
      { en: 'Tick-tock! Right on time!', zh: '滴答滴答！剛剛好準時！' },
      { en: 'Stay calm and smile!', zh: '保持冷靜，微笑面對挑戰！' },
      { en: 'Healing gears turning!', zh: '治癒齒輪轉動中！' },
      { en: 'You get better every minute!', zh: '你每一分鐘都在進步喔！' },
    ],
  },
  {
    id: 'lumi',
    chapterId: 'castle',
    name: '星光龍狐 Lumi',
    enName: 'Lumi the Star Dragon',
    species: '星光幻獸',
    eggPrice: 200,
    skillName: '星光終極共鳴',
    skillDesc: '直接對敵人造成強大星光傷害並補滿護盾與金幣加成！',
    skillType: 'gold_combo',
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
  let goldBonus = 0;
  for (const itemId of Object.values(equipped || {})) {
    const item = WARDROBE_ITEMS.find((i) => i.id === itemId);
    if (item?.bonus) {
      maxHp += item.bonus.maxHp || 0;
      atk += item.bonus.atk || 0;
      goldBonus += item.bonus.goldBonus || 0;
    }
  }
  return { maxHp, atk, goldBonus };
}
