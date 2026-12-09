/**
 * Daily streak rules, shared by the server (which records activity) and the
 * client (which displays the current streak).
 *
 * A "day" follows the same 5 AM Pacific reset as daily quests and minigame
 * rewards. Completing a lesson or a minigame round counts as activity.
 *
 * Streak freezes: if you miss days, each missed day consumes one freeze.
 * If you own enough freezes to cover every missed day the streak survives;
 * otherwise it resets to 1 and your freezes are kept (never wasted).
 */
import { format, differenceInCalendarDays, parseISO } from 'date-fns';
import { getLastResetTime } from './minigame-rewards';

export const MAX_STREAK_FREEZES = 2;

export interface StreakState {
  streak: number;
  lastActiveDay?: string | null;
  streakFreezes?: number;
  longestStreak?: number;
}

export interface StreakUpdate {
  streak: number;
  lastActiveDay: string;
  streakFreezes: number;
  longestStreak: number;
  freezesUsed: number;
  changed: boolean;
}

/** The app day ("yyyy-MM-dd") that `now` falls in, using the 5 AM Pacific reset. */
export function getAppDayKey(now: Date = new Date()): string {
  return format(getLastResetTime(now), 'yyyy-MM-dd');
}

function daysBetween(fromKey: string, toKey: string): number {
  return differenceInCalendarDays(parseISO(toKey), parseISO(fromKey));
}

/** Computes the new streak state after the user is active on `todayKey`. */
export function applyActivity(state: StreakState, todayKey: string): StreakUpdate {
  const freezes = Math.max(0, state.streakFreezes ?? 0);
  const longest = Math.max(state.longestStreak ?? 0, state.streak ?? 0);
  const last = state.lastActiveDay;

  if (last === todayKey) {
    return { streak: state.streak, lastActiveDay: todayKey, streakFreezes: freezes, longestStreak: longest, freezesUsed: 0, changed: false };
  }

  let streak = 1;
  let freezesUsed = 0;

  if (last) {
    const gap = daysBetween(last, todayKey);
    if (gap === 1) {
      streak = (state.streak ?? 0) + 1;
    } else if (gap > 1) {
      const missed = gap - 1;
      if (freezes >= missed) {
        freezesUsed = missed;
        streak = (state.streak ?? 0) + 1;
      }
    } else {
      // Clock skew / bad data (last day is in the future): keep the streak as-is.
      streak = Math.max(1, state.streak ?? 0);
    }
  }

  return {
    streak,
    lastActiveDay: todayKey,
    streakFreezes: freezes - freezesUsed,
    longestStreak: Math.max(longest, streak),
    freezesUsed,
    changed: true,
  };
}

export type StreakStatus = 'active' | 'at-risk' | 'frozen' | 'broken' | 'none';

/**
 * What the streak looks like *right now*, without recording activity.
 * - active:  already active today
 * - at-risk: active yesterday, needs activity today
 * - frozen:  missed day(s), but owned freezes will cover them on next activity
 * - broken:  missed too many days, streak will reset
 */
export function getDisplayStreak(state: StreakState, todayKey: string): { streak: number; status: StreakStatus; freezesNeeded: number } {
  const last = state.lastActiveDay;
  const streak = state.streak ?? 0;
  if (!last || streak <= 0) return { streak: 0, status: 'none', freezesNeeded: 0 };

  const gap = daysBetween(last, todayKey);
  if (gap <= 0) return { streak, status: 'active', freezesNeeded: 0 };
  if (gap === 1) return { streak, status: 'at-risk', freezesNeeded: 0 };

  const missed = gap - 1;
  if ((state.streakFreezes ?? 0) >= missed) {
    return { streak, status: 'frozen', freezesNeeded: missed };
  }
  return { streak: 0, status: 'broken', freezesNeeded: missed };
}

/**
 * The best streak a player has ever reached. Streak-locked shop items use this,
 * so an item stays unlocked after a streak ends.
 */
export function getBestStreak(state: { streak?: number; longestStreak?: number }): number {
  return Math.max(state.streak ?? 0, state.longestStreak ?? 0);
}
