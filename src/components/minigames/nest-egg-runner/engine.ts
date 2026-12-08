/**
 * Nest Egg Runner: pure simulation (no three.js, no React) so the money
 * rules can be unit tested and balanced.
 *
 * Teaching goals:
 *  - Money invested early compounds the most (7% a year, roughly the long-run stock market average).
 *  - Cash left sitting around slowly loses value to inflation.
 *  - Employer 401(k) matches are free money.
 *  - In a recession, panic selling locks in losses; staying invested recovers.
 */

export const START_AGE = 25;
export const END_AGE = 65;
export const SECONDS_PER_YEAR = 1.5;
export const GAME_DURATION = (END_AGE - START_AGE) * SECONDS_PER_YEAR; // 60s
export const MAX_LIVES = 3;
export const LANES = [-2.2, 0, 2.2];
export const MARKET_RETURN = 0.07;
export const RECOVERY_RETURN = 0.16;
export const INFLATION = 0.03;
export const COIN_VALUE = 400;
export const DEBT_HIT = 2500;
export const SPAWN_Z = -95;
export const DESPAWN_Z = 8;
export const HIT_Z = 0.9;

export type GateKind = 'invest' | 'match' | 'impulse' | 'creep' | 'panic' | 'hold';
export type EntityType = 'coin' | 'gate' | 'debt';

export const GATE_META: Record<GateKind, { label: string; sub: string; good: boolean }> = {
  invest: { label: 'INVEST', sub: 'cash → index fund', good: true },
  match: { label: '401(k) MATCH', sub: '+50% free money', good: true },
  hold: { label: 'STAY THE COURSE', sub: 'keep investing', good: true },
  impulse: { label: 'IMPULSE BUY', sub: '-50% cash', good: false },
  creep: { label: 'LIFESTYLE CREEP', sub: '-35% cash', good: false },
  panic: { label: 'PANIC SELL', sub: 'sell low: -35%', good: false },
};

export interface Entity {
  id: number;
  type: EntityType;
  lane: number; // 0..2
  z: number;
  gate?: GateKind;
  /** Gates in the same row share a rowId; passing one consumes the row. */
  rowId?: number;
  done: boolean;
}

export type RunnerEvent =
  | { type: 'coin'; amount: number }
  | { type: 'gate'; gate: GateKind; amount: number }
  | { type: 'debt'; amount: number }
  | { type: 'year'; age: number; growth: number }
  | { type: 'recession'; loss: number }
  | { type: 'recovered' };

export interface RunnerStats {
  contributed: number; // cash moved into investments by the player
  matched: number; // free employer match
  coins: number;
  lostToInflation: number;
  lostToBadChoices: number;
  lostToDebt: number;
  panicSold: boolean;
  sawRecession: boolean;
  firstInvestAge: number | null;
  goodGates: number;
  badGates: number;
}

export interface RunnerState {
  elapsed: number;
  age: number;
  cash: number;
  invested: number;
  lives: number;
  lane: number; // target lane 0..2
  x: number; // current visual x
  speed: number;
  entities: Entity[];
  nextId: number;
  nextRow: number;
  distanceToChunk: number;
  yearTimer: number;
  recessionAge: number;
  recession: 'pending' | 'active' | 'recovering' | 'done';
  recoveryYears: number;
  over: boolean;
  retired: boolean; // reached 65 (vs. ran out of lives)
  hitTimer: number;
  stats: RunnerStats;
  rng: () => number;
}

export function mulberry32(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createRunner(rng: () => number = Math.random): RunnerState {
  return {
    elapsed: 0,
    age: START_AGE,
    cash: 0,
    invested: 0,
    lives: MAX_LIVES,
    lane: 1,
    x: LANES[1],
    speed: 24,
    entities: [],
    nextId: 1,
    nextRow: 1,
    distanceToChunk: 30,
    yearTimer: SECONDS_PER_YEAR,
    recessionAge: 38 + Math.floor(rng() * 10),
    recession: 'pending',
    recoveryYears: 0,
    over: false,
    retired: false,
    hitTimer: 0,
    stats: {
      contributed: 0, matched: 0, coins: 0, lostToInflation: 0, lostToBadChoices: 0,
      lostToDebt: 0, panicSold: false, sawRecession: false, firstInvestAge: null, goodGates: 0, badGates: 0,
    },
    rng,
  };
}

export function netWorth(s: RunnerState): number {
  return Math.round(s.cash + s.invested);
}

export function moveLane(s: RunnerState, dir: -1 | 1) {
  if (s.over) return;
  s.lane = Math.max(0, Math.min(2, s.lane + dir));
}

function add(s: RunnerState, e: Omit<Entity, 'id' | 'done'>) {
  s.entities.push({ ...e, id: s.nextId++, done: false });
}

function shuffled<T>(arr: T[], rng: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Spawns the next "chunk" of the track at SPAWN_Z. Returns the length of the chunk. */
function spawnChunk(s: RunnerState): number {
  const r = s.rng();
  const z = SPAWN_Z;

  // During a recession, always offer the panic-sell vs. stay-the-course choice once.
  if (s.recession === 'active' && !s.entities.some(e => e.gate === 'panic')) {
    const row = s.nextRow++;
    const kinds = shuffled<GateKind>(['panic', 'hold', 'panic'], s.rng);
    kinds.forEach((gate, lane) => add(s, { type: 'gate', lane, z, gate, rowId: row }));
    return 26;
  }

  if (r < 0.3) {
    // Gate row: one or two good options, at least one bad option.
    const row = s.nextRow++;
    const good: GateKind = s.rng() < 0.3 ? 'match' : 'invest';
    const bad1: GateKind = s.rng() < 0.5 ? 'impulse' : 'creep';
    const third: GateKind = s.rng() < 0.35 ? 'invest' : (bad1 === 'impulse' ? 'creep' : 'impulse');
    const kinds = shuffled<GateKind>([good, bad1, third], s.rng);
    kinds.forEach((gate, lane) => add(s, { type: 'gate', lane, z, gate, rowId: row }));
    // A few coins after the gates so you can keep building cash
    const lane = Math.floor(s.rng() * 3);
    for (let i = 0; i < 3; i++) add(s, { type: 'coin', lane, z: z - 8 - i * 3 });
    return 30;
  }

  if (r < 0.55) {
    // Debt wall blocking one or two lanes, coins through the gap.
    const blocked = shuffled([0, 1, 2], s.rng).slice(0, s.rng() < 0.55 ? 2 : 1);
    blocked.forEach(lane => add(s, { type: 'debt', lane, z }));
    const open = [0, 1, 2].filter(l => !blocked.includes(l));
    const lane = open[Math.floor(s.rng() * open.length)];
    for (let i = 0; i < 4; i++) add(s, { type: 'coin', lane, z: z + 6 - i * 3 });
    return 22;
  }

  // Coin trail, sometimes zig-zagging between lanes.
  let lane = Math.floor(s.rng() * 3);
  const count = 5 + Math.floor(s.rng() * 4);
  for (let i = 0; i < count; i++) {
    add(s, { type: 'coin', lane, z: z - i * 3 });
    if (i === Math.floor(count / 2) && s.rng() < 0.5) lane = Math.max(0, Math.min(2, lane + (s.rng() < 0.5 ? -1 : 1)));
  }
  return count * 3 + 8;
}

function applyGate(s: RunnerState, gate: GateKind): number {
  switch (gate) {
    case 'invest':
    case 'hold': {
      const amount = s.cash;
      if (amount > 0 && s.stats.firstInvestAge === null) s.stats.firstInvestAge = Math.floor(s.age);
      s.invested += amount;
      s.stats.contributed += amount;
      s.cash = 0;
      return amount;
    }
    case 'match': {
      const amount = s.cash;
      if (amount > 0 && s.stats.firstInvestAge === null) s.stats.firstInvestAge = Math.floor(s.age);
      const bonus = amount * 0.5;
      s.invested += amount + bonus;
      s.stats.contributed += amount;
      s.stats.matched += bonus;
      s.cash = 0;
      return amount + bonus;
    }
    case 'impulse': {
      const loss = s.cash * 0.5;
      s.cash -= loss;
      s.stats.lostToBadChoices += loss;
      return -loss;
    }
    case 'creep': {
      const loss = s.cash * 0.35;
      s.cash -= loss;
      s.stats.lostToBadChoices += loss;
      return -loss;
    }
    case 'panic': {
      // Selling after a crash locks in the loss and misses the recovery.
      const loss = s.invested * 0.35;
      s.invested -= loss;
      s.stats.lostToBadChoices += loss;
      s.stats.panicSold = true;
      return -loss;
    }
  }
}

/** Advance the run by dt seconds. */
export function stepRunner(s: RunnerState, dt: number): RunnerEvent[] {
  const events: RunnerEvent[] = [];
  if (s.over) return events;
  dt = Math.min(dt, 0.05);
  s.elapsed += dt;
  s.age = Math.min(END_AGE, START_AGE + s.elapsed / SECONDS_PER_YEAR);
  s.speed = 24 + (s.elapsed / GAME_DURATION) * 12;
  s.hitTimer = Math.max(0, s.hitTimer - dt);

  // Smooth lane movement
  s.x += (LANES[s.lane] - s.x) * Math.min(1, dt * 14);

  // --- Yearly compounding ---
  s.yearTimer -= dt;
  while (s.yearTimer <= 0 && !s.over) {
    s.yearTimer += SECONDS_PER_YEAR;
    const age = Math.round(s.age);
    const rate = s.recession === 'recovering' ? RECOVERY_RETURN : (s.recession === 'active' ? 0 : MARKET_RETURN);
    const growth = s.invested * rate;
    s.invested += growth;
    const inflationLoss = s.cash * INFLATION;
    s.cash -= inflationLoss;
    s.stats.lostToInflation += inflationLoss;
    events.push({ type: 'year', age, growth });

    if (s.recession === 'pending' && age >= s.recessionAge) {
      const loss = s.invested * 0.3;
      s.invested -= loss;
      s.recession = 'active';
      s.stats.sawRecession = true;
      events.push({ type: 'recession', loss });
    } else if (s.recession === 'active') {
      s.recession = 'recovering';
      s.recoveryYears = 4;
    } else if (s.recession === 'recovering') {
      s.recoveryYears -= 1;
      if (s.recoveryYears <= 0) {
        s.recession = 'done';
        events.push({ type: 'recovered' });
      }
    }
  }

  // --- Spawning ---
  const travel = s.speed * dt;
  s.distanceToChunk -= travel;
  if (s.distanceToChunk <= 0 && s.elapsed < GAME_DURATION - 3) {
    s.distanceToChunk = spawnChunk(s);
  }

  // --- Move & collide ---
  const playerLane = LANES.reduce((best, x, i) => (Math.abs(x - s.x) < Math.abs(LANES[best] - s.x) ? i : best), 0);
  for (const e of s.entities) {
    e.z += travel;
    if (e.done || Math.abs(e.z) > HIT_Z || e.lane !== playerLane) continue;

    if (e.type === 'coin') {
      e.done = true;
      s.cash += COIN_VALUE;
      s.stats.coins += 1;
      events.push({ type: 'coin', amount: COIN_VALUE });
    } else if (e.type === 'gate' && e.gate) {
      // Passing through one gate uses up the whole row.
      for (const other of s.entities) if (other.rowId === e.rowId) other.done = true;
      const amount = applyGate(s, e.gate);
      if (GATE_META[e.gate].good) s.stats.goodGates += 1; else s.stats.badGates += 1;
      events.push({ type: 'gate', gate: e.gate, amount });
    } else if (e.type === 'debt') {
      e.done = true;
      const fromCash = Math.min(s.cash, DEBT_HIT);
      const fromInvested = Math.min(s.invested, DEBT_HIT - fromCash);
      s.cash -= fromCash;
      s.invested -= fromInvested;
      s.stats.lostToDebt += fromCash + fromInvested;
      s.lives -= 1;
      s.hitTimer = 0.5;
      events.push({ type: 'debt', amount: fromCash + fromInvested });
      if (s.lives <= 0) s.over = true;
    }
  }
  s.entities = s.entities.filter(e => e.z < DESPAWN_Z && !(e.done && e.type !== 'gate'));
  // Keep consumed gates visible (they render as "used") until they pass the camera.

  if (s.elapsed >= GAME_DURATION) {
    s.over = true;
    s.retired = true;
    s.age = END_AGE;
  }
  return events;
}
