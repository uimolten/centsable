import { describe, it, expect } from '@jest/globals';
import { units } from './learn-data';
import { getLessonData, getLessonRewards } from './lessons';

describe('server-side lesson rewards', () => {
  const lessonIds = units.flatMap((unit) => unit.activities.map((activity) => activity.id));

  it('finds lesson content for every lesson on the learn path', () => {
    const missing = lessonIds.filter((id) => getLessonData(id) === null);
    expect(missing).toEqual([]);
  });

  it('gives every lesson a positive XP reward from its final step', () => {
    for (const id of lessonIds) {
      const rewards = getLessonRewards(id);
      expect(rewards).not.toBeNull();
      expect(rewards!.xp).toBeGreaterThan(0);
      expect(rewards!.cents).toBeGreaterThanOrEqual(0);
    }
  });

  it('pays nothing for unknown lessons', () => {
    expect(getLessonRewards('not-a-lesson')).toBeNull();
    expect(getLessonRewards('__proto__')).toBeNull();
  });
});
