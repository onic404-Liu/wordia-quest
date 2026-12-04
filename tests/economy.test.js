import { describe, expect, it } from 'vitest';
import { achievementGold, cumulativeStoryGold, shopItems } from '../src/data/economy.js';
import { WARDROBE_ITEMS } from '../src/data/itemsAndPets.js';

// Design goal: every chapter gives gold a new thing to want, and the whole
// shop is only finished by the end with the help of achievements and minigames.
const story = cumulativeStoryGold();
const items = shopItems();
const prices = items.map((i) => i.price).sort((a, b) => a - b);
const affordableAt = (gold) => items.filter((i) => i.price <= gold).length;

describe('shop prices follow the story economy', () => {
  it('a new player with the starting gold can buy something right away', () => {
    expect(prices[0]).toBeLessThanOrEqual(60);
  });

  it('after chapter 1 the player can afford some items but not most', () => {
    const n = affordableAt(story[0]);
    expect(n).toBeGreaterThanOrEqual(4);
    expect(n).toBeLessThanOrEqual(8);
  });

  it('buying cheapest first, each chapter pays for at least one more item than the last', () => {
    const boughtWith = (gold) => {
      let left = gold;
      return prices.filter((p) => (left >= p ? ((left -= p), true) : false)).length;
    };
    const bought = story.map(boughtWith);
    for (let i = 1; i < bought.length; i += 1) expect(bought[i]).toBeGreaterThan(bought[i - 1]);
    expect(bought.at(-1)).toBeLessThan(prices.length);
  });

  it('the two most expensive items are out of reach until after chapter 2', () => {
    expect(prices.at(-1)).toBeGreaterThan(story[1]);
    expect(prices.at(-2)).toBeGreaterThan(story[1]);
  });

  it('the whole shop costs more than the story pays, but less than story plus achievements plus 700', () => {
    const total = prices.reduce((a, b) => a + b, 0);
    expect(total).toBeGreaterThan(story.at(-1));
    expect(total).toBeLessThan(story.at(-1) + achievementGold() + 700);
  });

  it('gear that is only for sale is never free, and starter or achievement gear is never sold', () => {
    for (const item of WARDROBE_ITEMS) {
      const free = item.price === 0;
      const notForSale = item.starter || item.exclusive || /ach_/.test(item.id);
      expect(free).toBe(Boolean(notForSale));
    }
  });
});
