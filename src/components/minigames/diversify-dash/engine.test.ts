import { describe, it, expect } from '@jest/globals';
import {
  createState, step, mulberry32, getMultiplier, getShare, getShockLossRate,
  GAME_DURATION, BASKET_Y, MAX_LIVES, type ItemKind,
} from './engine';

describe('Diversify Dash rules', () => {
  it('multiplier rewards a full set of different asset classes', () => {
    expect(getMultiplier([])).toBe(1);
    expect(getMultiplier(['stocks', 'stocks', 'stocks', 'stocks'])).toBe(1);
    expect(getMultiplier(['stocks', 'bonds', 'stocks', 'bonds'])).toBe(1.5);
    expect(getMultiplier(['stocks', 'bonds', 'cash', 'bonds'])).toBe(3);
    expect(getMultiplier(['stocks', 'bonds', 'cash', 'realestate'])).toBe(8);
    // Only the most recent 4 catches count; hype doesn't count as a class.
    expect(getMultiplier(['cash', 'stocks', 'stocks', 'stocks', 'hype'])).toBe(1);
  });

  it('shocks hurt concentrated portfolios far more than diversified ones', () => {
    const concentrated: ItemKind[] = Array(10).fill('stocks');
    const diversified: ItemKind[] = ['stocks', 'bonds', 'cash', 'realestate', 'stocks', 'bonds', 'cash', 'realestate', 'bonds', 'cash'];
    expect(getShockLossRate(concentrated, 'stocks')).toBeGreaterThan(0.8);
    expect(getShockLossRate(diversified, 'stocks')).toBeLessThan(0.2);
    expect(getShare(['stocks'], 'stocks')).toBe(0.1); // small windows are padded
  });

  it('always ends by the time limit, never with a negative score', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const s = createState(mulberry32(seed));
      let frames = 0;
      while (!s.over && frames < 60 * (GAME_DURATION + 5)) {
        // Simple bot: chase the lowest item, including scams sometimes.
        const lowest = [...s.items].sort((a, b) => b.y - a.y)[0];
        s.targetX = lowest ? lowest.x : null;
        step(s, 1 / 60, { left: false, right: false });
        expect(s.score).toBeGreaterThanOrEqual(0);
        frames++;
      }
      expect(s.over).toBe(true);
      expect(s.elapsed).toBeLessThanOrEqual(GAME_DURATION + 0.05);
    }
  });

  it('catching a scam costs a life', () => {
    const s = createState(mulberry32(3));
    s.items.push({ id: 999, kind: 'scam', x: s.basketX, y: BASKET_Y - 20, vy: 100, phase: 0, r: 22 });
    const events = step(s, 1 / 60, { left: false, right: false });
    expect(events.some(e => e.type === 'scam')).toBe(true);
    expect(s.lives).toBe(MAX_LIVES - 1);
  });
});
