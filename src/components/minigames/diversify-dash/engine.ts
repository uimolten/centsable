/**
 * Diversify Dash: pure game state + simulation + canvas rendering.
 * No React in here, so the rules can be unit tested.
 */

export const WORLD_W = 600;
export const WORLD_H = 450;
export const GAME_DURATION = 45; // seconds
export const MAX_LIVES = 3;
export const WINDOW_SIZE = 10; // catches that make up "your portfolio"
export const COMBO_SIZE = 4; // the multiplier looks at your last few catches
export const BASE_POINTS = 40;
/** Multiplier by number of distinct classes in your last COMBO_SIZE catches. A full set pays big. */
export const MULTIPLIERS = [1, 1, 1.5, 3, 8];
export const HYPE_POINTS = 150;
export const SCAM_PENALTY = 250;
export const SHOCK_SEVERITY = 0.9; // a 100%-concentrated portfolio loses 70%
export const SHOCK_GOOD_LOSS = 0.1; // losing <=10% counts as surviving a shock
export const SHOCK_WARNING_SECONDS = 2.5;
export const HOT_SECTOR_SECONDS = 5;
export const HOT_SECTOR_WEIGHT = 0.6;
export const OVEREXPOSED_SHARE = 0.4; // above this share, a class pays half // share of asset spawns that come from the hot sector

export type AssetClass = 'stocks' | 'bonds' | 'realestate' | 'cash';
export type ItemKind = AssetClass | 'hype' | 'scam';

export const ASSET_CLASSES: AssetClass[] = ['stocks', 'bonds', 'realestate', 'cash'];

export const KIND_META: Record<ItemKind, { label: string; color: string; glow: string }> = {
  stocks: { label: 'Stocks', color: '#60a5fa', glow: 'rgba(96,165,250,0.55)' },
  bonds: { label: 'Bonds', color: '#4ade80', glow: 'rgba(74,222,128,0.55)' },
  realestate: { label: 'Real Estate', color: '#fb923c', glow: 'rgba(251,146,60,0.55)' },
  cash: { label: 'Cash', color: '#facc15', glow: 'rgba(250,204,21,0.55)' },
  hype: { label: 'Hype Coin', color: '#c084fc', glow: 'rgba(192,132,252,0.6)' },
  scam: { label: 'Scam', color: '#f87171', glow: 'rgba(248,113,113,0.6)' },
};

const SHOCK_HEADLINES: Record<AssetClass | 'hype', { warn: string; hit: string }> = {
  stocks: { warn: 'Tech stocks look overheated…', hit: 'Stock market crash!' },
  bonds: { warn: 'Interest rates are about to jump…', hit: 'Bond prices tumble!' },
  realestate: { warn: 'Rumors of a housing slump…', hit: 'Housing market slump!' },
  cash: { warn: 'Inflation is heating up…', hit: 'Inflation eats your cash!' },
  hype: { warn: 'Hype Coin influencers are going quiet…', hit: 'Hype Coin collapses!' },
};

export interface FallingItem {
  id: number;
  kind: ItemKind;
  x: number;
  y: number;
  vy: number;
  phase: number;
  r: number;
}

export interface FloatText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

export interface Shock {
  at: number; // elapsed seconds when it hits
  target: AssetClass | 'hype';
  warned: boolean;
  resolved: boolean;
}

export interface Banner {
  text: string;
  sub?: string;
  tone: 'warn' | 'bad' | 'good';
  life: number;
}

export interface GameStats {
  caught: Record<ItemKind, number>;
  shocksSurvived: number;
  shockPointsLost: number;
  bestMultiplier: number;
  overexposedCatches: number;
}

export interface DashState {
  elapsed: number;
  score: number;
  lives: number;
  basketX: number;
  targetX: number | null;
  items: FallingItem[];
  floats: FloatText[];
  window: ItemKind[];
  shocks: Shock[];
  banner: Banner | null;
  spawnTimer: number;
  /** The "hot sector" that is currently rallying (spawning far more often). */
  hot: AssetClass;
  hotTimer: number;
  nextId: number;
  over: boolean;
  hitFlash: number;
  stats: GameStats;
  rng: () => number;
}

export interface InputState {
  left: boolean;
  right: boolean;
}

export const BASKET_W = 112;
export const BASKET_H = 26;
export const BASKET_Y = WORLD_H - 46;
const KEY_SPEED = 560;

/** Small seeded PRNG so tests (and replays) are deterministic. */
export function mulberry32(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createState(rng: () => number = Math.random): DashState {
  const shockTimes = [12, 24, 36].map(t => t + (rng() * 3 - 1.5));
  return {
    elapsed: 0,
    score: 0,
    lives: MAX_LIVES,
    basketX: WORLD_W / 2,
    targetX: null,
    items: [],
    floats: [],
    window: [],
    shocks: shockTimes.map(at => ({ at, target: ASSET_CLASSES[Math.floor(rng() * 4)], warned: false, resolved: false })),
    banner: null,
    spawnTimer: 0.6,
    hot: ASSET_CLASSES[Math.floor(rng() * 4)],
    hotTimer: HOT_SECTOR_SECONDS,
    nextId: 1,
    over: false,
    hitFlash: 0,
    stats: {
      caught: { stocks: 0, bonds: 0, realestate: 0, cash: 0, hype: 0, scam: 0 },
      shocksSurvived: 0,
      shockPointsLost: 0,
      bestMultiplier: 1,
      overexposedCatches: 0,
    },
    rng,
  };
}

/** Number of distinct real asset classes among your last COMBO_SIZE catches (0–4). */
export function getDistinctCount(window: ItemKind[]): number {
  const recent = window.slice(-COMBO_SIZE);
  return new Set(recent.filter(k => k !== 'hype' && k !== 'scam')).size;
}

/** Score multiplier for your current mix (index = distinct classes). A full set pays big. */
export function getMultiplier(window: ItemKind[]): number {
  return MULTIPLIERS[getDistinctCount(window)];
}

/** Share (0–1) of the portfolio window held in `target`. Small windows count as if padded to WINDOW_SIZE. */
export function getShare(window: ItemKind[], target: ItemKind): number {
  const count = window.filter(k => k === target).length;
  return count / Math.max(WINDOW_SIZE, window.length);
}

/** Fraction (0–1) of your score a shock wipes out: proportional to your exposure. */
export function getShockLossRate(window: ItemKind[], target: AssetClass | 'hype'): number {
  const share = getShare(window, target);
  const severity = target === 'hype' ? 0.95 : SHOCK_SEVERITY;
  return share * severity;
}

export function getShockPenalty(score: number, window: ItemKind[], target: AssetClass | 'hype'): number {
  return Math.round(score * getShockLossRate(window, target));
}

function pushWindow(state: DashState, kind: ItemKind) {
  state.window.push(kind);
  while (state.window.length > WINDOW_SIZE) state.window.shift();
}

function pickKind(state: DashState): ItemKind {
  const roll = state.rng();
  const t = state.elapsed / GAME_DURATION;
  const scamChance = 0.08 + t * 0.07;
  const hypeChance = 0.08;
  if (roll < scamChance) return 'scam';
  if (roll < scamChance + hypeChance) return 'hype';
  if (state.rng() < HOT_SECTOR_WEIGHT) return state.hot;
  return ASSET_CLASSES[Math.floor(state.rng() * ASSET_CLASSES.length)];
}

function spawn(state: DashState) {
  const kind = pickKind(state);
  const speedUp = 1 + (state.elapsed / GAME_DURATION) * 0.9;
  state.items.push({
    id: state.nextId++,
    kind,
    x: 34 + state.rng() * (WORLD_W - 68),
    y: -30,
    vy: (130 + state.rng() * 50) * speedUp * (kind === 'hype' ? 1.25 : 1),
    phase: state.rng() * Math.PI * 2,
    r: kind === 'hype' ? 20 : 22,
  });
}

export type GameEvent =
  | { type: 'catch'; kind: AssetClass | 'hype'; points: number; overexposed: boolean }
  | { type: 'scam' }
  | { type: 'shock'; penalty: number; target: AssetClass | 'hype' }
  | { type: 'warn' };

/** Advances the simulation by dt seconds. Returns events for sound effects. */
export function step(state: DashState, dt: number, input: InputState): GameEvent[] {
  const events: GameEvent[] = [];
  if (state.over) return events;
  dt = Math.min(dt, 0.05);
  state.elapsed += dt;

  // --- Basket movement ---
  if (input.left || input.right) {
    state.targetX = null;
    state.basketX += (input.right ? 1 : 0) * KEY_SPEED * dt - (input.left ? 1 : 0) * KEY_SPEED * dt;
  } else if (state.targetX !== null) {
    state.basketX += (state.targetX - state.basketX) * Math.min(1, dt * 18);
  }
  state.basketX = Math.max(BASKET_W / 2, Math.min(WORLD_W - BASKET_W / 2, state.basketX));

  // --- Hot sector rotation ---
  state.hotTimer -= dt;
  if (state.hotTimer <= 0) {
    const others = ASSET_CLASSES.filter(c => c !== state.hot);
    state.hot = others[Math.floor(state.rng() * others.length)];
    state.hotTimer = HOT_SECTOR_SECONDS;
  }

  // --- Spawning ---
  state.spawnTimer -= dt;
  if (state.spawnTimer <= 0) {
    spawn(state);
    const t = state.elapsed / GAME_DURATION;
    state.spawnTimer = 0.62 - t * 0.22 + state.rng() * 0.15;
  }

  // --- Items ---
  const basketTop = BASKET_Y - BASKET_H / 2;
  const survivors: FallingItem[] = [];
  for (const item of state.items) {
    item.y += item.vy * dt;
    if (item.kind === 'hype') item.x += Math.sin(state.elapsed * 6 + item.phase) * 60 * dt;

    const withinX = Math.abs(item.x - state.basketX) < BASKET_W / 2 + item.r * 0.35;
    const touching = item.y + item.r * 0.6 >= basketTop && item.y - item.r < basketTop + BASKET_H;

    if (withinX && touching) {
      if (item.kind === 'scam') {
        state.lives -= 1;
        state.score = Math.max(0, state.score - SCAM_PENALTY);
        state.stats.caught.scam += 1;
        state.hitFlash = 0.35;
        state.floats.push({ x: item.x, y: basketTop - 10, text: `Scam! -${SCAM_PENALTY}`, color: KIND_META.scam.color, life: 1 });
        events.push({ type: 'scam' });
        if (state.lives <= 0) state.over = true;
      } else {
        pushWindow(state, item.kind);
        const mult = getMultiplier(state.window);
        const base = item.kind === 'hype' ? HYPE_POINTS : BASE_POINTS;
        const overexposed = item.kind !== 'hype' && getShare(state.window, item.kind) > OVEREXPOSED_SHARE;
        const points = Math.round(base * mult * (overexposed ? 0.5 : 1));
        state.score += points;
        if (overexposed) state.stats.overexposedCatches += 1;
        state.stats.caught[item.kind] += 1;
        state.stats.bestMultiplier = Math.max(state.stats.bestMultiplier, mult);
        state.floats.push({ x: item.x, y: basketTop - 10, text: overexposed ? `+${points} overexposed` : `+${points}${mult > 1 ? ` ×${mult}` : ''}`, color: overexposed ? '#a3a3a3' : KIND_META[item.kind].color, life: 1 });
        events.push({ type: 'catch', kind: item.kind, points, overexposed });
      }
      continue;
    }
    if (item.y - item.r > WORLD_H) continue;
    survivors.push(item);
  }
  state.items = survivors;

  // --- Market shocks ---
  for (const shock of state.shocks) {
    if (shock.resolved) continue;
    if (!shock.warned && state.elapsed >= shock.at - SHOCK_WARNING_SECONDS) {
      shock.warned = true;
      // Bubbles pop: shocks usually hit whatever has been rallying.
      // If you've been chasing Hype Coins, the market may punish that instead.
      if (getShare(state.window, 'hype') >= 0.3 && state.rng() < 0.6) shock.target = 'hype';
      else if (state.rng() < 0.65) shock.target = state.hot;
      state.banner = { text: SHOCK_HEADLINES[shock.target].warn, sub: `Market shock incoming: ${KIND_META[shock.target].label}`, tone: 'warn', life: SHOCK_WARNING_SECONDS };
      events.push({ type: 'warn' });
    }
    if (state.elapsed >= shock.at) {
      shock.resolved = true;
      const lossRate = getShockLossRate(state.window, shock.target);
      const penalty = getShockPenalty(state.score, state.window, shock.target);
      const pct = Math.round(lossRate * 100);
      state.score -= penalty;
      state.stats.shockPointsLost += penalty;
      const survived = lossRate <= SHOCK_GOOD_LOSS;
      if (survived) state.stats.shocksSurvived += 1;
      state.banner = survived
        ? { text: SHOCK_HEADLINES[shock.target].hit, sub: penalty > 0 ? `Diversified! You only lost ${pct}% (-${penalty})` : 'No exposure. Your portfolio is safe!', tone: 'good', life: 2.4 }
        : { text: SHOCK_HEADLINES[shock.target].hit, sub: `Too concentrated! Portfolio -${pct}% (-${penalty})`, tone: 'bad', life: 2.4 };
      if (penalty > 0) state.hitFlash = Math.max(state.hitFlash, 0.25);
      events.push({ type: 'shock', penalty, target: shock.target });
      // Remove the shocked asset's holdings from your portfolio window.
      state.window = state.window.filter(k => k !== shock.target);
    }
  }

  // --- Effects ---
  for (const f of state.floats) { f.life -= dt; f.y -= 40 * dt; }
  state.floats = state.floats.filter(f => f.life > 0);
  if (state.banner) { state.banner.life -= dt; if (state.banner.life <= 0) state.banner = null; }
  state.hitFlash = Math.max(0, state.hitFlash - dt);

  if (state.elapsed >= GAME_DURATION) state.over = true;
  return events;
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawGlyph(ctx: CanvasRenderingContext2D, kind: ItemKind, r: number) {
  ctx.strokeStyle = '#0b0b0b';
  ctx.fillStyle = '#0b0b0b';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const s = r * 0.5;
  switch (kind) {
    case 'stocks':
      ctx.beginPath();
      ctx.moveTo(-s, s * 0.6); ctx.lineTo(-s * 0.3, -s * 0.1); ctx.lineTo(s * 0.1, s * 0.3); ctx.lineTo(s, -s * 0.6);
      ctx.stroke();
      ctx.beginPath(); ctx.moveTo(s * 0.45, -s * 0.65); ctx.lineTo(s, -s * 0.6); ctx.lineTo(s * 0.95, -s * 0.05); ctx.stroke();
      break;
    case 'bonds':
      roundRect(ctx, -s * 0.75, -s, s * 1.5, s * 2, 3); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-s * 0.4, -s * 0.4); ctx.lineTo(s * 0.4, -s * 0.4); ctx.moveTo(-s * 0.4, 0); ctx.lineTo(s * 0.4, 0); ctx.moveTo(-s * 0.4, s * 0.4); ctx.lineTo(s * 0.1, s * 0.4); ctx.stroke();
      break;
    case 'realestate':
      ctx.beginPath();
      ctx.moveTo(-s, -s * 0.05); ctx.lineTo(0, -s); ctx.lineTo(s, -s * 0.05);
      ctx.moveTo(-s * 0.7, -s * 0.3); ctx.lineTo(-s * 0.7, s * 0.85); ctx.lineTo(s * 0.7, s * 0.85); ctx.lineTo(s * 0.7, -s * 0.3);
      ctx.stroke();
      ctx.fillRect(-s * 0.2, s * 0.25, s * 0.4, s * 0.6);
      break;
    case 'cash':
      ctx.font = `800 ${r * 1.1}px Sora, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('$', 0, r * 0.06);
      break;
    case 'hype':
      // rocket
      ctx.beginPath();
      ctx.moveTo(0, -s * 1.1); ctx.quadraticCurveTo(s * 0.7, -s * 0.3, s * 0.4, s * 0.6); ctx.lineTo(-s * 0.4, s * 0.6); ctx.quadraticCurveTo(-s * 0.7, -s * 0.3, 0, -s * 1.1);
      ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -s * 0.2, s * 0.22, 0, Math.PI * 2); ctx.fill();
      break;
    case 'scam':
      ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s, s * 0.8); ctx.lineTo(-s, s * 0.8); ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -s * 0.3); ctx.lineTo(0, s * 0.2); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, s * 0.5, 1.8, 0, Math.PI * 2); ctx.fill();
      break;
  }
}

function drawItem(ctx: CanvasRenderingContext2D, item: FallingItem, t: number) {
  const meta = KIND_META[item.kind];
  ctx.save();
  ctx.translate(item.x, item.y);
  const wobble = item.kind === 'scam' ? Math.sin(t * 10 + item.phase) * 0.12 : Math.sin(t * 2 + item.phase) * 0.08;
  ctx.rotate(wobble);
  ctx.shadowColor = meta.glow;
  ctx.shadowBlur = 18;
  ctx.fillStyle = meta.color;
  ctx.beginPath();
  if (item.kind === 'scam') {
    // spiky
    const spikes = 8;
    for (let i = 0; i < spikes * 2; i++) {
      const a = (i / (spikes * 2)) * Math.PI * 2;
      const rad = i % 2 === 0 ? item.r : item.r * 0.78;
      ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
  } else {
    ctx.arc(0, 0, item.r, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  drawGlyph(ctx, item.kind, item.r);
  ctx.restore();
}

export function render(ctx: CanvasRenderingContext2D, state: DashState) {
  const t = state.elapsed;
  ctx.clearRect(0, 0, WORLD_W, WORLD_H);

  // Background
  const bg = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  bg.addColorStop(0, '#101411');
  bg.addColorStop(1, '#0a0a0a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  // Grid
  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 1;
  const gridOffset = (t * 20) % 40;
  for (let x = 0; x <= WORLD_W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, WORLD_H); ctx.stroke(); }
  for (let y = -40 + gridOffset; y <= WORLD_H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(WORLD_W, y); ctx.stroke(); }

  // Ticker line in the background
  ctx.strokeStyle = 'rgba(74,222,128,0.12)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = 0; x <= WORLD_W; x += 10) {
    const y = WORLD_H * 0.55 + Math.sin((x + t * 60) * 0.02) * 30 + Math.sin((x + t * 90) * 0.051) * 14 - x * 0.12;
    if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();

  for (const item of state.items) drawItem(ctx, item, t);

  // Basket (your portfolio), filled with the colors of your current mix
  const bx = state.basketX - BASKET_W / 2;
  const by = BASKET_Y - BASKET_H / 2;
  ctx.save();
  ctx.shadowColor = 'rgba(74,222,128,0.45)';
  ctx.shadowBlur = 20;
  roundRect(ctx, bx, by, BASKET_W, BASKET_H, 10);
  ctx.fillStyle = '#161a17';
  ctx.fill();
  ctx.restore();
  ctx.save();
  roundRect(ctx, bx, by, BASKET_W, BASKET_H, 10);
  ctx.clip();
  const segW = BASKET_W / WINDOW_SIZE;
  state.window.forEach((k, i) => {
    ctx.fillStyle = KIND_META[k].color;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(bx + i * segW, by + 6, segW - 1, BASKET_H - 6);
  });
  ctx.restore();
  ctx.globalAlpha = 1;
  roundRect(ctx, bx, by, BASKET_W, BASKET_H, 10);
  ctx.strokeStyle = 'hsl(145, 63%, 59%)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Floating score text
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const f of state.floats) {
    ctx.globalAlpha = Math.max(0, f.life);
    ctx.font = '800 18px Sora, sans-serif';
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;

  // Hit flash
  if (state.hitFlash > 0) {
    ctx.fillStyle = `rgba(248,113,113,${state.hitFlash * 0.5})`;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  }
}
