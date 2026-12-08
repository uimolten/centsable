import { describe, it, expect } from '@jest/globals';
import { createRunner, stepRunner, mulberry32, netWorth, GAME_DURATION, END_AGE, MAX_LIVES, type RunnerState } from './engine';

const runToEnd = (s: RunnerState, onFrame?: (s: RunnerState) => void) => {
  let frames = 0;
  while (!s.over && frames < 60 * (GAME_DURATION + 5)) {
    onFrame?.(s);
    stepRunner(s, 1 / 60);
    frames++;
  }
};

describe('Nest Egg Runner money rules', () => {
  it('compounds invested money at 7% a year and erodes cash with inflation', () => {
    const s = createRunner(mulberry32(1));
    s.recession = 'done'; // isolate normal growth
    s.invested = 1000;
    s.cash = 1000;
    s.entities = [];
    s.distanceToChunk = Infinity;
    const events = stepRunner(s, 0.05);
    // advance exactly one year
    for (let t = 0.05; t < 1.5 - 1e-9; t += 0.05) events.push(...stepRunner(s, 0.05));
    expect(events.filter(e => e.type === 'year')).toHaveLength(1);
    expect(s.invested).toBeCloseTo(1070, 0);
    expect(s.cash).toBeCloseTo(970, 0);
  });

  it('a run reaches retirement at 65 when you dodge every debt wall', () => {
    const s = createRunner(mulberry32(7));
    runToEnd(s, st => { st.entities = st.entities.filter(e => e.type !== 'debt'); });
    expect(s.retired).toBe(true);
    expect(Math.round(s.age)).toBe(END_AGE);
    expect(s.lives).toBe(MAX_LIVES);
  });

  it('investing beats hoarding cash by a wide margin', () => {
    const invest = createRunner(mulberry32(42));
    const hoard = createRunner(mulberry32(42));
    // Same coins, but one runner auto-invests and the other never does.
    runToEnd(invest, st => { st.entities = st.entities.filter(e => e.type !== 'debt'); if (st.cash > 0) { st.stats.contributed += st.cash; st.invested += st.cash; st.cash = 0; } st.lane = st.entities.find(e => e.type === 'coin' && e.z < 0 && e.z > -6)?.lane ?? st.lane; });
    runToEnd(hoard, st => { st.entities = st.entities.filter(e => e.type !== 'debt' && e.type !== 'gate'); st.lane = st.entities.find(e => e.type === 'coin' && e.z < 0 && e.z > -6)?.lane ?? st.lane; });
    expect(netWorth(invest)).toBeGreaterThan(netWorth(hoard) * 2);
  });

  it('three debt hits end the run early', () => {
    const s = createRunner(mulberry32(3));
    for (let i = 0; i < 3; i++) {
      s.entities.push({ id: 1000 + i, type: 'debt', lane: s.lane, z: 0, done: false });
      stepRunner(s, 1 / 60);
    }
    expect(s.lives).toBe(0);
    expect(s.over).toBe(true);
    expect(s.retired).toBe(false);
  });
});
