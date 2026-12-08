"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Shuffle, Target, Star, Skull, Rocket, Zap, Heart, ChevronLeft, ChevronRight, Flame, History } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/use-auth';
import { useMinigameCompletion } from '@/hooks/use-minigame-completion';
import { RewardStatus } from '@/components/minigames/reward-status';
import { REWARD_THRESHOLDS } from '@/lib/minigame-rewards';
import { playClickSound, playCoinSound, playCorrectSound, playIncorrectSound } from '@/lib/audio-utils';
import type { GameSummary } from '@/types/user';
import {
  ASSET_CLASSES, KIND_META, GAME_DURATION, MAX_LIVES, WORLD_W, WORLD_H, MULTIPLIERS,
  createState, step, render, getMultiplier, getDistinctCount,
  type DashState, type InputState, type ItemKind, type Banner, type GameStats,
} from './engine';

const GAME_ID = 'diversify-dash';
const THRESHOLD = REWARD_THRESHOLDS[GAME_ID];

type Phase = 'start' | 'playing' | 'end';

interface Hud {
  score: number;
  timeLeft: number;
  lives: number;
  window: ItemKind[];
  hot: string;
  banner: Banner | null;
}

interface DashSummary extends GameSummary {
  stats?: GameStats;
}

const KindDot = ({ kind, className }: { kind: ItemKind; className?: string }) => (
  <span className={cn('inline-block w-3 h-3 rounded-full flex-shrink-0', className)} style={{ background: KIND_META[kind].color, boxShadow: `0 0 8px ${KIND_META[kind].glow}` }} />
);

export function DiversifyDashGame() {
  const { userData } = useAuth();
  const finishRound = useMinigameCompletion(GAME_ID);

  const [phase, setPhase] = useState<Phase>('start');
  const [hud, setHud] = useState<Hud | null>(null);
  const [result, setResult] = useState<DashSummary | null>(null);
  const [highScore, setHighScore] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef<DashState | null>(null);
  const inputRef = useRef<InputState>({ left: false, right: false });
  const finishedRef = useRef(false);
  const highScoreRef = useRef(0);

  const saved = userData?.gameSummaries?.[GAME_ID];
  useEffect(() => {
    const best = saved?.bestAttempt?.score ?? 0;
    setHighScore(prev => Math.max(prev, best));
  }, [saved?.bestAttempt?.score]);
  useEffect(() => { highScoreRef.current = highScore; }, [highScore]);

  const endGame = useCallback((state: DashState) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    const score = Math.round(state.score);
    const previousBest = highScoreRef.current;
    const isNewHighScore = score > previousBest;
    const summary: DashSummary = {
      score,
      isNewHighScore,
      highScore: Math.max(score, previousBest),
      stats: state.stats,
    };
    if (isNewHighScore) setHighScore(score);
    setResult(summary);
    setPhase('end');
    if (isNewHighScore && score > 0) playCorrectSound(); else playClickSound();
    finishRound(summary);
  }, [finishRound]);

  const startGame = () => {
    playClickSound();
    finishedRef.current = false;
    inputRef.current = { left: false, right: false };
    stateRef.current = createState();
    setResult(null);
    setPhase('playing');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // --- Game loop ---
  useEffect(() => {
    if (phase !== 'playing') return;
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !wrap || !ctx) return;

    let scale = 1;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = wrap.clientWidth;
      const h = (w * WORLD_H) / WORLD_W;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      scale = (w / WORLD_W) * dpr;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    let raf = 0;
    let last = performance.now();
    let hudTimer = 0;

    const frame = (now: number) => {
      const state = stateRef.current;
      if (!state) return;
      const dt = (now - last) / 1000;
      last = now;

      const events = step(state, dt, inputRef.current);
      for (const e of events) {
        if (e.type === 'catch') playCoinSound();
        else if (e.type === 'scam') playIncorrectSound();
        else if (e.type === 'shock' && e.penalty > 0) playIncorrectSound();
        else if (e.type === 'warn') playClickSound();
      }

      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      render(ctx, state);

      hudTimer -= dt;
      if (hudTimer <= 0 || state.over) {
        hudTimer = 0.08;
        setHud({
          score: Math.round(state.score),
          timeLeft: Math.max(0, Math.ceil(GAME_DURATION - state.elapsed)),
          lives: state.lives,
          window: [...state.window],
          hot: state.hot,
          banner: state.banner ? { ...state.banner } : null,
        });
      }

      if (state.over) {
        endGame(state);
        return;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    // Keyboard
    const setKey = (e: KeyboardEvent, down: boolean) => {
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a') { inputRef.current.left = down; e.preventDefault(); }
      if (k === 'arrowright' || k === 'd') { inputRef.current.right = down; e.preventDefault(); }
    };
    const onDown = (e: KeyboardEvent) => setKey(e, true);
    const onUp = (e: KeyboardEvent) => setKey(e, false);
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);

    // Pointer / touch: the basket follows your finger or mouse.
    const toWorldX = (clientX: number) => {
      const rect = canvas.getBoundingClientRect();
      return ((clientX - rect.left) / rect.width) * WORLD_W;
    };
    const onPointer = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' || e.buttons > 0 || e.type === 'pointerdown') {
        if (stateRef.current) stateRef.current.targetX = toWorldX(e.clientX);
      }
    };
    canvas.addEventListener('pointermove', onPointer);
    canvas.addEventListener('pointerdown', onPointer);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      canvas.removeEventListener('pointermove', onPointer);
      canvas.removeEventListener('pointerdown', onPointer);
    };
  }, [phase, endGame]);

  const holdButton = (dir: 'left' | 'right') => ({
    onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); inputRef.current[dir] = true; },
    onPointerUp: () => { inputRef.current[dir] = false; },
    onPointerLeave: () => { inputRef.current[dir] = false; },
    onPointerCancel: () => { inputRef.current[dir] = false; },
  });

  // --- Start screen ---
  if (phase === 'start') {
    const last = saved?.lastAttempt as DashSummary | undefined;
    return (
      <Card className="bg-card/50 backdrop-blur-lg border-border/20 text-center">
        <CardHeader>
          <CardTitle className="text-3xl font-bold flex items-center justify-center gap-2">
            <Shuffle className="w-8 h-8 text-primary" /> Diversify Dash
          </CardTitle>
          <CardDescription className="text-lg">Don&apos;t put all your eggs in one basket. Literally.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-4 text-left p-4 bg-background/50 rounded-lg">
            <div className="flex items-start gap-3"><Target className="w-6 h-6 text-primary flex-shrink-0 mt-1" /><p><b>How to Play:</b> Move your portfolio basket with your mouse, finger, or the arrow keys to catch falling investments.</p></div>
            <div className="flex items-start gap-3"><Zap className="w-6 h-6 text-primary flex-shrink-0 mt-1" />
              <div>
                <p><b>Diversify:</b> Your multiplier depends on how many <i>different</i> asset classes are in your last 4 catches, up to <span className="font-bold text-yellow-300">×8</span> for all four.</p>
                <div className="flex flex-wrap gap-3 mt-2 text-sm text-muted-foreground">
                  {ASSET_CLASSES.map(k => <span key={k} className="flex items-center gap-1.5"><KindDot kind={k} />{KIND_META[k].label}</span>)}
                </div>
              </div>
            </div>
            <div className="flex items-start gap-3"><Flame className="w-6 h-6 text-orange-400 flex-shrink-0 mt-1" /><p><b>Market Shocks:</b> Hot sectors rally, then crash. When a shock hits, you lose points in proportion to how much of your portfolio is in that asset. Owning more than 40% of one class also halves its points.</p></div>
            <div className="flex items-start gap-3"><Rocket className="w-6 h-6 text-purple-400 flex-shrink-0 mt-1" /><p><b>Hype Coins</b> pay big but don&apos;t count toward diversification. <b>Scams</b> <Skull className="inline w-4 h-4 text-red-400" /> cost a life ({MAX_LIVES} total).</p></div>
            <div className="flex items-start gap-3"><Star className="w-6 h-6 text-yellow-400 flex-shrink-0 mt-1" /><p><b>High Score:</b> {highScore.toLocaleString()} points</p></div>
            <RewardStatus threshold={THRESHOLD} />
          </div>
          <div className="flex flex-col sm:flex-row gap-4">
            <Button size="lg" className="w-full text-xl font-bold shadow-glow" onClick={startGame}>Start Game</Button>
            {last && (
              <Button size="lg" variant="secondary" className="w-full text-xl font-bold" onClick={() => { setResult({ ...last, isNewHighScore: false }); setPhase('end'); }}>
                <History className="mr-2" /> View Last Report
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    );
  }

  // --- Results ---
  if (phase === 'end' && result) {
    const stats = result.stats;
    const reachedThreshold = result.score >= THRESHOLD;
    return (
      <Card className="bg-card/50 backdrop-blur-lg border-border/20 text-center">
        <CardHeader>
          <CardTitle className="text-3xl font-bold">Market Closed!</CardTitle>
          <CardDescription className="text-lg">Here&apos;s how your portfolio did:</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {result.isNewHighScore && result.score > 0 && (
            <motion.div initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="text-2xl font-bold text-yellow-400 p-3 bg-yellow-400/10 rounded-lg">
              🎉 New High Score! 🎉
            </motion.div>
          )}
          <div className="text-6xl font-black text-primary tabular-nums">{result.score.toLocaleString()}</div>
          <p className={cn('text-sm', reachedThreshold ? 'text-green-400' : 'text-muted-foreground')}>
            {reachedThreshold ? 'Reward threshold reached!' : `Score ${THRESHOLD.toLocaleString()}+ to earn a reward.`} High score: {highScore.toLocaleString()}
          </p>
          {stats && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-left">
              {ASSET_CLASSES.map(k => (
                <div key={k} className="p-3 rounded-lg bg-background/50 border border-border/10">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground"><KindDot kind={k} />{KIND_META[k].label}</div>
                  <div className="text-2xl font-bold tabular-nums">{stats.caught[k]}</div>
                </div>
              ))}
              <div className="p-3 rounded-lg bg-background/50 border border-border/10">
                <div className="text-xs text-muted-foreground">Best multiplier</div>
                <div className="text-2xl font-bold text-yellow-300">×{stats.bestMultiplier}</div>
              </div>
              <div className="p-3 rounded-lg bg-background/50 border border-border/10">
                <div className="text-xs text-muted-foreground">Shocks weathered</div>
                <div className="text-2xl font-bold">{stats.shocksSurvived}</div>
              </div>
              <div className="p-3 rounded-lg bg-background/50 border border-border/10">
                <div className="text-xs text-muted-foreground">Lost to crashes</div>
                <div className="text-2xl font-bold text-red-400 tabular-nums">-{stats.shockPointsLost.toLocaleString()}</div>
              </div>
              <div className="p-3 rounded-lg bg-background/50 border border-border/10">
                <div className="text-xs text-muted-foreground">Hype / Scams</div>
                <div className="text-2xl font-bold">{stats.caught.hype} / {stats.caught.scam}</div>
              </div>
            </div>
          )}
          <div className="text-left p-4 rounded-lg bg-primary/10 border border-primary/20 text-sm">
            <b>Money lesson:</b> Diversification means spreading your money across different types of investments. When one crashes, the others cushion the fall. That&apos;s why many investors use index funds, which hold hundreds of companies at once.
          </div>
          <div className="flex flex-col sm:flex-row justify-center gap-4">
            <Button size="lg" className="text-lg shadow-glow" onClick={startGame}>Play Again</Button>
            <Button size="lg" variant="outline" className="text-lg" onClick={() => setPhase('start')}>Close Report</Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  // --- Playing ---
  const mult = hud ? getMultiplier(hud.window) : 1;
  const distinct = hud ? getDistinctCount(hud.window) : 0;
  const hotKind = (hud?.hot ?? 'stocks') as ItemKind;
  return (
    <div className="w-full max-w-3xl mx-auto select-none">
      <div className="grid grid-cols-3 items-center mb-3 p-3 bg-card/50 rounded-lg border border-border/10">
        <div className="text-xl sm:text-2xl font-bold">Score: <span className="text-primary tabular-nums">{(hud?.score ?? 0).toLocaleString()}</span></div>
        <div className="flex justify-center gap-1" aria-label={`${hud?.lives ?? MAX_LIVES} lives left`}>
          {Array.from({ length: MAX_LIVES }).map((_, i) => (
            <Heart key={i} className={cn('w-6 h-6 transition-all', i < (hud?.lives ?? MAX_LIVES) ? 'fill-red-500 text-red-500' : 'text-muted-foreground/40 scale-90')} />
          ))}
        </div>
        <div className="text-xl sm:text-2xl font-bold text-right">Time: <span className={cn('tabular-nums', (hud?.timeLeft ?? GAME_DURATION) <= 10 && 'text-destructive animate-pulse')}>{hud?.timeLeft ?? GAME_DURATION}s</span></div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 mb-3 text-sm">
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground">Mix:</span>
          <div className="flex gap-1">
            {ASSET_CLASSES.map(k => {
              const inMix = hud?.window.slice(-4).includes(k);
              return <KindDot key={k} kind={k} className={cn('w-4 h-4 transition-opacity', inMix ? 'opacity-100' : 'opacity-20')} />;
            })}
          </div>
          <motion.span
            key={mult}
            initial={{ scale: 1.5 }}
            animate={{ scale: 1 }}
            className={cn('ml-1 px-2 py-0.5 rounded-md font-black tabular-nums', mult >= MULTIPLIERS[4] ? 'bg-yellow-400/20 text-yellow-300' : 'bg-primary/15 text-primary')}
          >
            ×{mult}
          </motion.span>
          <span className="text-muted-foreground hidden sm:inline">({distinct}/4 classes)</span>
        </div>
        <div className="flex items-center gap-1.5 text-orange-300">
          <Flame className="w-4 h-4" />
          <span><b className="text-orange-300" style={{ textShadow: 'none' }}>{KIND_META[hotKind].label}</b> rally</span>
        </div>
      </div>

      <div ref={wrapRef} className="relative w-full rounded-xl overflow-hidden border border-border/20 shadow-glow" style={{ aspectRatio: `${WORLD_W} / ${WORLD_H}` }}>
        <canvas ref={canvasRef} className="block w-full h-full touch-none cursor-none" aria-label="Diversify Dash game area" />
        <div className="absolute inset-x-0 top-3 flex justify-center px-3 pointer-events-none">
          <AnimatePresence>
            {hud?.banner && (
              <motion.div
                key={hud.banner.text + hud.banner.tone}
                initial={{ opacity: 0, y: -16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -16 }}
                role="status"
                className={cn(
                  'w-full max-w-md text-center px-4 py-2 rounded-lg border backdrop-blur-md',
                  hud.banner.tone === 'warn' && 'bg-yellow-500/15 border-yellow-400/50 text-yellow-200',
                  hud.banner.tone === 'bad' && 'bg-red-500/20 border-red-400/60 text-red-200',
                  hud.banner.tone === 'good' && 'bg-green-500/15 border-green-400/50 text-green-200',
                )}
              >
                <div className="font-bold">{hud.banner.tone === 'warn' ? '⚠️ ' : ''}{hud.banner.text}</div>
                {hud.banner.sub && <div className="text-xs opacity-90">{hud.banner.sub}</div>}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 mt-4 md:hidden">
        <Button variant="secondary" className="h-16 text-lg touch-none" {...holdButton('left')}><ChevronLeft className="w-8 h-8" /></Button>
        <Button variant="secondary" className="h-16 text-lg touch-none" {...holdButton('right')}><ChevronRight className="w-8 h-8" /></Button>
      </div>
      <p className="hidden md:block text-center text-xs text-muted-foreground mt-3">Move with your mouse or ← → / A D keys</p>
    </div>
  );
}
