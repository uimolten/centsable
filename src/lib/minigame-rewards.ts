/**
 * Shared minigame reward rules. Used by the server flow that grants rewards
 * (award-game-rewards-flow) and by the client "Rewards Active" status UI, so
 * both always agree on thresholds, limits and the daily reset time.
 *
 * Anti-farming rules (apply to EVERY minigame):
 *  - A round only pays out if its score reaches the game's threshold.
 *  - All games share ONE daily pool of REWARD_LIMIT payouts.
 *  - The pool resets every day at DAILY_RESET_HOUR in Pacific time.
 */
import { toZonedTime } from 'date-fns-tz';
import { startOfDay, isBefore, subDays, addDays } from 'date-fns';

export const REWARD_LIMIT = 2;
export const XP_AWARD = 50;
export const CENTS_AWARD = 10;
export const PACIFIC_TIMEZONE = 'America/Los_Angeles';
export const DAILY_RESET_HOUR = 5;

/** Minimum score a single round must reach to earn the reward. */
export const REWARD_THRESHOLDS: Record<string, number> = {
  'credit-swipe': 1250,
  'budget-busters': 1000,
  'savings-sorter': 2000,
  'diversify-dash': 3000,
  'nest-egg-runner': 400000,
};

/**
 * Upper bound on a believable score per game. Scores above this are rejected
 * outright, so a hand-crafted request can't claim an absurd value.
 */
export const MAX_PLAUSIBLE_SCORES: Record<string, number> = {
  'diversify-dash': 40000,
  'nest-egg-runner': 5000000,
};

/** The start of the current reward day (5 AM Pacific), expressed in zoned time. */
export function getLastResetTime(now: Date = new Date()): Date {
  const nowInPacific = toZonedTime(now, PACIFIC_TIMEZONE);
  let lastReset = startOfDay(nowInPacific);
  lastReset.setHours(DAILY_RESET_HOUR);
  if (isBefore(nowInPacific, lastReset)) {
    lastReset = subDays(lastReset, 1);
  }
  return lastReset;
}

export function getNextResetTime(now: Date = new Date()): Date {
  return addDays(getLastResetTime(now), 1);
}

/** Counts reward claims made since the last daily reset. */
export function countClaimsSinceReset(claims: Date[], now: Date = new Date()): number {
  const lastReset = getLastResetTime(now);
  return claims.filter(ts => isBefore(lastReset, toZonedTime(ts, PACIFIC_TIMEZONE))).length;
}
