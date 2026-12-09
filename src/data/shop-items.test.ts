import { describe, it, expect } from '@jest/globals';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SHOP_ITEMS, STREAK_FREEZE_ID, getShopItem } from './shop-items';
import { getBestStreak } from '@/lib/streak';

const root = join(__dirname, '..', '..');
const css = readFileSync(join(root, 'src/app/globals.css'), 'utf8');

describe('shop catalog', () => {
  it('has unique ids', () => {
    const ids = SHOP_ITEMS.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('puts every cosmetic in the slot that matches its category', () => {
    for (const item of SHOP_ITEMS) {
      if (item.category === 'power-up') expect(item.slot).toBeUndefined();
      else expect(item.slot).toBe(item.category);
    }
  });

  it('has a positive whole-number price for everything', () => {
    for (const item of SHOP_ITEMS) {
      expect(Number.isInteger(item.price)).toBe(true);
      expect(item.price).toBeGreaterThan(0);
    }
  });

  it('points every avatar at an image that exists', () => {
    for (const item of SHOP_ITEMS.filter((i) => i.category === 'avatar')) {
      expect(item.image).toMatch(/^\/images\/shop\/.+\.webp$/);
      expect(existsSync(join(root, 'public', item.image!))).toBe(true);
    }
  });

  it('gives every frame and banner a CSS class defined in globals.css', () => {
    for (const item of SHOP_ITEMS.filter((i) => i.category === 'frame' || i.category === 'banner')) {
      expect(item.className).toBeDefined();
      expect(css).toContain(`.${item.className}`);
    }
  });

  it('gives every title its text', () => {
    for (const item of SHOP_ITEMS.filter((i) => i.category === 'title')) {
      expect(item.titleText?.trim()).toBeTruthy();
    }
  });

  it('keeps the Streak Freeze a power-up', () => {
    expect(getShopItem(STREAK_FREEZE_ID)?.category).toBe('power-up');
  });

  it('uses positive whole numbers for level and streak locks', () => {
    for (const item of SHOP_ITEMS) {
      for (const lock of [item.minLevel, item.minStreak]) {
        if (lock !== undefined) {
          expect(Number.isInteger(lock)).toBe(true);
          expect(lock).toBeGreaterThan(0);
        }
      }
    }
  });
});

describe('getBestStreak', () => {
  it('uses the longest streak ever reached', () => {
    expect(getBestStreak({ streak: 2, longestStreak: 31 })).toBe(31);
  });
  it('covers accounts from before longest streaks were tracked', () => {
    expect(getBestStreak({ streak: 9 })).toBe(9);
    expect(getBestStreak({})).toBe(0);
  });
});
