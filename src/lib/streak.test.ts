import { describe, it, expect } from '@jest/globals';
import { applyActivity, getDisplayStreak, getAppDayKey } from './streak';

describe('applyActivity', () => {
  it('starts a streak at 1 for a first-time user', () => {
    const r = applyActivity({ streak: 0 }, '2026-12-08');
    expect(r).toMatchObject({ streak: 1, lastActiveDay: '2026-12-08', changed: true, freezesUsed: 0 });
  });

  it('does nothing when already active today', () => {
    const r = applyActivity({ streak: 4, lastActiveDay: '2026-12-08' }, '2026-12-08');
    expect(r).toMatchObject({ streak: 4, changed: false });
  });

  it('increments on consecutive days', () => {
    const r = applyActivity({ streak: 4, lastActiveDay: '2026-12-07' }, '2026-12-08');
    expect(r.streak).toBe(5);
    expect(r.longestStreak).toBe(5);
  });

  it('consumes one freeze per missed day to save the streak', () => {
    const r = applyActivity({ streak: 10, lastActiveDay: '2026-12-05', streakFreezes: 2 }, '2026-12-08');
    expect(r).toMatchObject({ streak: 11, streakFreezes: 0, freezesUsed: 2 });
  });

  it('resets to 1 and keeps freezes when there are not enough to cover the gap', () => {
    const r = applyActivity({ streak: 10, lastActiveDay: '2026-12-04', streakFreezes: 2, longestStreak: 10 }, '2026-12-08');
    expect(r).toMatchObject({ streak: 1, streakFreezes: 2, freezesUsed: 0, longestStreak: 10 });
  });

  it('handles month and year boundaries', () => {
    expect(applyActivity({ streak: 3, lastActiveDay: '2026-12-31' }, '2027-01-01').streak).toBe(4);
  });
});

describe('getDisplayStreak', () => {
  it('reports active / at-risk / frozen / broken', () => {
    expect(getDisplayStreak({ streak: 5, lastActiveDay: '2026-12-08' }, '2026-12-08').status).toBe('active');
    expect(getDisplayStreak({ streak: 5, lastActiveDay: '2026-12-07' }, '2026-12-08').status).toBe('at-risk');
    expect(getDisplayStreak({ streak: 5, lastActiveDay: '2026-12-06', streakFreezes: 1 }, '2026-12-08')).toMatchObject({ status: 'frozen', streak: 5, freezesNeeded: 1 });
    expect(getDisplayStreak({ streak: 5, lastActiveDay: '2026-12-05', streakFreezes: 1 }, '2026-12-08')).toMatchObject({ status: 'broken', streak: 0 });
  });
});

describe('getAppDayKey', () => {
  it('rolls over at 5 AM Pacific, not midnight', () => {
    // 4:30 AM PST on Dec 8 (12:30 UTC) still belongs to Dec 7.
    expect(getAppDayKey(new Date('2026-12-08T12:30:00Z'))).toBe('2026-12-07');
    // 5:30 AM PST on Dec 8 (13:30 UTC) is Dec 8.
    expect(getAppDayKey(new Date('2026-12-08T13:30:00Z'))).toBe('2026-12-08');
  });
});
