"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Egg, Coins, TrendingUp, TrendingDown, ShieldAlert, Star, Heart, ChevronLeft, ChevronRight, History, Hand, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/use-auth';
import { useMinigameCompletion } from '@/hooks/use-minigame-completion';
import { RewardStatus } from '@/components/minigames/reward-status';
import { REWARD_THRESHOLDS } from '@/lib/minigame-rewards';
import { playClickSound, playCoinSound, playCorrectSound, playIncorrectSound } from '@/lib/audio-utils';
import type { GameSummary } from '@/types/user';
import {
  createRunner, stepRunner, moveLane, netWorth,
  START_AGE, END_AGE, MAX_LIVES, GATE_META, MARKET_RETURN, INFLATION, COIN_VALUE,
  type RunnerState, type RunnerStats,
} from './engine';
import { createRunnerScene, type RunnerScene } from './scene';

const GAME_ID = 'nest-egg-runner';
const THRESHOLD = REWARD_THRESHOLDS[GAME_ID];

type Phase = 'start' | 'playing' | 'end';

interface Hud {
  age: number;
  cash: number;
  invested: number;
  lives: number;
  recession: RunnerState['recession'];
}

interface Toast {
  id: number;
  text: string;
  tone: 'good' | 'bad' | 'info';
}

interface RunnerSummary extends GameSummary {
  stats?: RunnerStats;
  retired?: boolean;
  finalAge?: number;
  finalInvested?: number;
  finalCash?: number;
}

const usd = (n: number) => `$${Math.round(n).toLocaleString()}`;
const usdShort = (n: number) => {
  const abs = Math.abs(n);
  if (abs >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
  if (abs >= 10_000) return `$${(n / 1000).toFixed(1)}k`;
  return usd(n);
};

export function NestEggRunnerGame() {
  const { userData } = useAuth();
  const finishRound = useMinigameCompletion(GAME_ID);

  const [phase, setPhase] = useState<Phase>('start');
  const [hud, setHud] = useState<Hud | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [result, setResult] = useState<RunnerSummary | null>(null);
  const [highScore, setHighScore] = useState(0);
  const [webglError, setWebglError] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef<RunnerState | null>(null);
  const finishedRef = useRef(false);
  const highScoreRef = useRef(0);
  const toastId = useRef(0);

  const saved = userData?.gameSummaries?.[GAME_ID];
  useEffect(() => {
    const best = saved?.bestAttempt?.score ?? 0;
    setHighScore(prev => Math.max(prev, best));
  }, [saved?.bestAttempt?.score]);
  useEffect(() => { highScoreRef.current = highScore; }, [highScore]);

  const pushToast = useCallback((text: string, tone: Toast['tone']) => {
    const id = ++toastId.current;
    setToasts(prev => [...prev.slice(-2), { id, text, tone }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 1800);
  }, []);

  const endGame = useCallback((state: RunnerState) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    const score = netWorth(state);
    const previousBest = highScoreRef.current;
    const isNewHighScore = score > previousBest;
    const summary: RunnerSummary = {
      score,
      isNewHighScore,
      highScore: Math.max(score, previousBest),
      stats: { ...state.stats },
      retired: state.retired,
      finalAge: Math.floor(state.age),
      finalInvested: Math.round(state.invested),
      finalCash: Math.round(state.cash),
    };
    if (isNewHighScore) setHighScore(score);
    setResult(summary);
    setPhase('end');
    if (state.retired) playCorrectSound(); else playIncorrectSound();
    finishRound(summary);
  }, [finishRound]);

  const startGame = () => {
    playClickSound();
    finishedRef.current = false;
    stateRef.current = createRunner();
    setToasts([]);
    setResult(null);
    setWebglError(false);
    setPhase('playing');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // --- Game loop ---
  useEffect(() => {
    if (phase !== 'playing') return;
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;

    let scene: RunnerScene;
    try {
      scene = createRunnerScene(canvas);
    } catch (err) {
      console.error('WebGL unavailable:', err);
      setWebglError(true);
      return;
    }

    const resize = () => scene.resize(wrap.clientWidth, wrap.clientHeight);
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    let raf = 0;
    let last = performance.now();
    let hudTimer = 0;

    const frame = (now: number) => {
      const state = stateRef.current;
      if (!state) return;
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;

      const events = stepRunner(state, dt);
      for (const e of events) {
        if (e.type === 'coin') playCoinSound();
        else if (e.type === 'gate') {
          const meta = GATE_META[e.gate];
          if (meta.good) {
            playCorrectSound();
            pushToast(e.amount > 0 ? `${meta.label}: ${usdShort(e.amount)} invested` : `${meta.label}: no cash to invest yet`, 'good');
          } else {
            playIncorrectSound();
            pushToast(`${meta.label}: ${usdShort(e.amount)}`, 'bad');
          }
        } else if (e.type === 'debt') {
          playIncorrectSound();
          pushToast(e.amount > 0 ? `Debt! -${usdShort(e.amount)} and a life` : 'Debt! -1 life', 'bad');
        } else if (e.type === 'recession') {
          playIncorrectSound();
          pushToast(`Recession! Market -30% (${usdShort(-e.loss)})`, 'bad');
        } else if (e.type === 'recovered') {
          pushToast('The market recovered! 📈', 'good');
        }
      }

      scene.sync(state, dt);

      hudTimer -= dt;
      if (hudTimer <= 0 || state.over) {
        hudTimer = 0.1;
        setHud({ age: state.age, cash: state.cash, invested: state.invested, lives: state.lives, recession: state.recession });
      }

      if (state.over) {
        endGame(state);
        return;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || !stateRef.current) return;
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a') { moveLane(stateRef.current, -1); e.preventDefault(); }
      if (k === 'arrowright' || k === 'd') { moveLane(stateRef.current, 1); e.preventDefault(); }
    };
    window.addEventListener('keydown', onKey);

    // Swipe (touch) or click left/right half (mouse)
    let startX: number | null = null;
    const onDown = (e: PointerEvent) => { startX = e.clientX; };
    const onUp = (e: PointerEvent) => {
      if (startX === null || !stateRef.current) return;
      const dx = e.clientX - startX;
      startX = null;
      if (Math.abs(dx) > 30) moveLane(stateRef.current, dx > 0 ? 1 : -1);
      else {
        const rect = canvas.getBoundingClientRect();
        moveLane(stateRef.current, e.clientX - rect.left < rect.width / 2 ? -1 : 1);
      }
    };
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointerup', onUp);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('keydown', onKey);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointerup', onUp);
      scene.dispose();
    };
  }, [phase, endGame, pushToast]);

  // --- Start screen ---
  if (phase === 'start') {
    const last = saved?.lastAttempt as RunnerSummary | undefined;
    return (
      <Card className="bg-card/50 backdrop-blur-lg border-border/20 text-center">
        <CardHeader>
          <CardTitle className="text-3xl font-bold flex items-center justify-center gap-2">
            <Egg className="w-8 h-8 text-primary" /> Nest Egg Runner
          </CardTitle>
          <CardDescription className="text-lg">Run from age {START_AGE} to {END_AGE}. How big can your nest egg grow?</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-4 text-left p-4 bg-background/50 rounded-lg">
            <div className="flex items-start gap-3"><Hand className="w-6 h-6 text-primary flex-shrink-0 mt-1" /><p><b>How to Play:</b> Switch lanes with ← → (or A/D), swipe, or tap the left/right side. Every 1.5 seconds is one year of your life.</p></div>
            <div className="flex items-start gap-3"><Coins className="w-6 h-6 text-yellow-400 flex-shrink-0 mt-1" /><p><b>Paychecks:</b> Coins add cash, but cash loses {Math.round(INFLATION * 100)}% a year to inflation.</p></div>
            <div className="flex items-start gap-3"><TrendingUp className="w-6 h-6 text-primary flex-shrink-0 mt-1" /><p><b>Gates:</b> Run through <span className="text-green-400 font-semibold">INVEST</span> or <span className="text-green-400 font-semibold">401(k) MATCH</span> to move your cash into investments that grow {Math.round(MARKET_RETURN * 100)}% a year. Avoid <span className="text-red-400 font-semibold">IMPULSE BUY</span> and <span className="text-red-400 font-semibold">LIFESTYLE CREEP</span>.</p></div>
            <div className="flex items-start gap-3"><ShieldAlert className="w-6 h-6 text-red-400 flex-shrink-0 mt-1" /><p><b>Watch out:</b> Debt walls cost money and one of your {MAX_LIVES} lives. When a recession hits, will you panic sell or stay the course?</p></div>
            <div className="flex items-start gap-3"><Star className="w-6 h-6 text-yellow-400 flex-shrink-0 mt-1" /><p><b>Best Nest Egg:</b> {usd(highScore)}</p></div>
            <RewardStatus threshold={THRESHOLD} unit="$" />
          </div>
          <div className="flex flex-col sm:flex-row gap-4">
            <Button size="lg" className="w-full text-xl font-bold shadow-glow" onClick={startGame}>Start Running</Button>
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

  // --- Retirement report ---
  if (phase === 'end' && result) {
    const s = result.stats;
    const growth = s ? Math.max(0, (result.finalInvested ?? 0) - s.contributed - s.matched) : 0;
    const reachedThreshold = result.score >= THRESHOLD;
    const rows = s ? [
      { label: 'Paychecks collected', value: usd(s.coins * COIN_VALUE), icon: Coins, tone: 'text-yellow-300' },
      { label: `You invested${s.firstInvestAge ? ` (from age ${s.firstInvestAge})` : ''}`, value: usd(s.contributed), icon: TrendingUp, tone: 'text-foreground' },
      { label: 'Free employer match', value: usd(s.matched), icon: Sparkles, tone: 'text-primary' },
      { label: 'Compound growth earned', value: usd(growth), icon: TrendingUp, tone: 'text-primary' },
      { label: 'Lost to inflation', value: `-${usd(s.lostToInflation)}`, icon: TrendingDown, tone: 'text-orange-300' },
      { label: 'Lost to bad choices & debt', value: `-${usd(s.lostToBadChoices + s.lostToDebt)}`, icon: ShieldAlert, tone: 'text-red-400' },
    ] : [];
    return (
      <Card className="bg-card/50 backdrop-blur-lg border-border/20 text-center">
        <CardHeader>
          <CardTitle className="text-3xl font-bold">{result.retired === false ? `Out of lives at age ${result.finalAge}` : 'Happy Retirement! 🎉'}</CardTitle>
          <CardDescription className="text-lg">Your nest egg{result.retired === false ? ' when the run ended' : ` at age ${END_AGE}`}:</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {result.isNewHighScore && result.score > 0 && (
            <motion.div initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="text-2xl font-bold text-yellow-400 p-3 bg-yellow-400/10 rounded-lg">
              🎉 New Best Nest Egg! 🎉
            </motion.div>
          )}
          <div className="text-5xl sm:text-6xl font-black text-primary tabular-nums">{usd(result.score)}</div>
          <p className={cn('text-sm', reachedThreshold ? 'text-green-400' : 'text-muted-foreground')}>
            {reachedThreshold ? 'Reward threshold reached!' : `Retire with ${usd(THRESHOLD)}+ to earn a reward.`} Best: {usd(highScore)}
          </p>
          {s && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
              {rows.map(r => (
                <div key={r.label} className="flex items-center justify-between gap-3 p-3 rounded-lg bg-background/50 border border-border/10">
                  <span className="flex items-center gap-2 text-sm text-muted-foreground"><r.icon className="w-4 h-4" />{r.label}</span>
                  <span className={cn('font-bold tabular-nums', r.tone)}>{r.value}</span>
                </div>
              ))}
            </div>
          )}
          <div className="text-left p-4 rounded-lg bg-primary/10 border border-primary/20 text-sm space-y-2">
            <p><b>Money lesson:</b> At 7% a year, $1 invested at 25 grows to about $15 by 65. The same $1 invested at 45 only grows to about $4. Starting early is your biggest advantage.</p>
            {s?.sawRecession && (s.panicSold
              ? <p className="text-red-300">You panic sold during the recession, which locked in your losses right before the market recovered. Historically, markets have always bounced back over time.</p>
              : <p className="text-green-300">You stayed invested through the recession, so you were there for the recovery. That&apos;s exactly what long-term investors do.</p>)}
          </div>
          <div className="flex flex-col sm:flex-row justify-center gap-4">
            <Button size="lg" className="text-lg shadow-glow" onClick={startGame}>Run Again</Button>
            <Button size="lg" variant="outline" className="text-lg" onClick={() => setPhase('start')}>Close Report</Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  // --- Playing ---
  const age = hud?.age ?? START_AGE;
  const total = (hud?.cash ?? 0) + (hud?.invested ?? 0);
  return (
    <div className="w-full max-w-4xl mx-auto select-none">
      <div className="grid grid-cols-3 items-center gap-2 mb-3 p-3 bg-card/50 rounded-lg border border-border/10">
        <div>
          <div className="text-xs text-muted-foreground">Age</div>
          <div className="text-2xl font-black tabular-nums">{Math.floor(age)}</div>
          <Progress value={((age - START_AGE) / (END_AGE - START_AGE)) * 100} className="h-1.5 mt-1" />
        </div>
        <div className="text-center">
          <div className="text-xs text-muted-foreground">Nest Egg</div>
          <div className="text-2xl sm:text-3xl font-black text-primary tabular-nums">{usdShort(total)}</div>
        </div>
        <div className="flex justify-end gap-1" aria-label={`${hud?.lives ?? MAX_LIVES} lives left`}>
          {Array.from({ length: MAX_LIVES }).map((_, i) => (
            <Heart key={i} className={cn('w-6 h-6 transition-all', i < (hud?.lives ?? MAX_LIVES) ? 'fill-red-500 text-red-500' : 'text-muted-foreground/40 scale-90')} />
          ))}
        </div>
      </div>

      <div ref={wrapRef} className="relative w-full h-[60vh] min-h-[360px] max-h-[560px] rounded-xl overflow-hidden border border-border/20 shadow-glow bg-black">
        <canvas ref={canvasRef} className="block w-full h-full touch-none" aria-label="Nest Egg Runner 3D game" />
        {webglError && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center">
            <p className="text-lg font-semibold">Your browser couldn&apos;t start 3D graphics (WebGL).</p>
            <p className="text-muted-foreground text-sm">Try enabling hardware acceleration or using a different browser.</p>
            <Button variant="outline" onClick={() => setPhase('start')}>Back</Button>
          </div>
        )}

        {/* Money panel */}
        <div className="absolute top-3 left-3 space-y-1.5 text-sm pointer-events-none">
          <div className="px-3 py-1.5 rounded-lg bg-black/60 backdrop-blur border border-yellow-400/30">
            <span className="text-muted-foreground">Cash </span>
            <span className="font-bold text-yellow-300 tabular-nums">{usdShort(hud?.cash ?? 0)}</span>
            <span className="text-[10px] text-orange-300 ml-1.5">-{Math.round(INFLATION * 100)}%/yr</span>
          </div>
          <div className="px-3 py-1.5 rounded-lg bg-black/60 backdrop-blur border border-primary/30">
            <span className="text-muted-foreground">Invested </span>
            <span className="font-bold text-primary tabular-nums">{usdShort(hud?.invested ?? 0)}</span>
            <span className={cn('text-[10px] ml-1.5', hud?.recession === 'active' ? 'text-red-400' : 'text-green-300')}>
              {hud?.recession === 'active' ? 'recession' : hud?.recession === 'recovering' ? '+16%/yr recovery' : `+${Math.round(MARKET_RETURN * 100)}%/yr`}
            </span>
          </div>
        </div>

        {/* Event toasts */}
        <div className="absolute top-3 right-3 flex flex-col items-end gap-1.5 pointer-events-none max-w-[55%]">
          <AnimatePresence>
            {toasts.map(t => (
              <motion.div
                key={t.id}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0 }}
                className={cn(
                  'px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold backdrop-blur border',
                  t.tone === 'good' && 'bg-green-500/20 border-green-400/50 text-green-100',
                  t.tone === 'bad' && 'bg-red-500/20 border-red-400/50 text-red-100',
                  t.tone === 'info' && 'bg-black/60 border-border/20',
                )}
              >
                {t.text}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 mt-4 md:hidden">
        <Button variant="secondary" className="h-16 touch-none" onPointerDown={(e) => { e.preventDefault(); if (stateRef.current) moveLane(stateRef.current, -1); }}><ChevronLeft className="w-8 h-8" /></Button>
        <Button variant="secondary" className="h-16 touch-none" onPointerDown={(e) => { e.preventDefault(); if (stateRef.current) moveLane(stateRef.current, 1); }}><ChevronRight className="w-8 h-8" /></Button>
      </div>
      <p className="hidden md:block text-center text-xs text-muted-foreground mt-3">← → or A / D to switch lanes · click the left or right side of the track</p>
    </div>
  );
}
