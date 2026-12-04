// Gold the story hands out, shared by the admin panel and the economy tests.
import { ACHIEVEMENTS } from './achievements.js';
import { CHAPTERS } from './curriculum.js';
import { WARDROBE_ITEMS } from './itemsAndPets.js';
import { DEFAULT_SAVE } from '../utils/storage.js';

// Gold from every monster, the boss and the chest of one chapter.
export function chapterGold(chapter) {
  const fights = [...chapter.monsters, chapter.boss].reduce((sum, m) => sum + m.gold, 0);
  return fights + (chapter.chest?.gold || 0);
}

// Total gold held after finishing each chapter, nothing spent.
export function cumulativeStoryGold(startGold = DEFAULT_SAVE.gold) {
  let gold = startGold;
  return CHAPTERS.map((chapter) => {
    gold += chapterGold(chapter);
    return gold;
  });
}

export const achievementGold = () => ACHIEVEMENTS.reduce((sum, a) => sum + (a.reward?.gold || 0), 0);

// Items sold in the wardrobe stall (starters are free, achievement gear is not sold).
export const shopItems = () => WARDROBE_ITEMS.filter((i) => i.price > 0);
