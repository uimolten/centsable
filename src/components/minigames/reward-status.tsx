"use client";

import { useEffect, useState } from 'react';
import { ShieldCheck, Timer } from 'lucide-react';
import { intervalToDuration } from 'date-fns';
import { toZonedTime } from 'date-fns-tz';
import { useAuth } from '@/hooks/use-auth';
import {
  REWARD_LIMIT,
  PACIFIC_TIMEZONE,
  countClaimsSinceReset,
  getNextResetTime,
} from '@/lib/minigame-rewards';

const pad = (n?: number) => (n ?? 0).toString().padStart(2, '0');

/**
 * Shows how many of today's shared minigame rewards are left, or a countdown
 * to the 5 AM Pacific reset once they are used up.
 */
export function RewardStatus({ threshold, unit = 'points' }: { threshold?: number; unit?: string }) {
  const { userData } = useAuth();
  const [rewardsLeft, setRewardsLeft] = useState(REWARD_LIMIT);
  const [cooldown, setCooldown] = useState('');

  useEffect(() => {
    if (!userData) return;
    const claims = (userData.dailyRewardClaims ?? []).map(t => t.toDate());

    const tick = () => {
      const left = Math.max(0, REWARD_LIMIT - countClaimsSinceReset(claims));
      setRewardsLeft(left);
      if (left > 0) {
        setCooldown('');
        return;
      }
      const zonedNow = toZonedTime(new Date(), PACIFIC_TIMEZONE);
      const d = intervalToDuration({ start: zonedNow, end: getNextResetTime() });
      setCooldown(`${pad(d.hours)}:${pad(d.minutes)}:${pad(d.seconds)}`);
    };

    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [userData]);

  const thresholdText = threshold !== undefined
    ? ` Score ${unit === '$' ? `$${threshold.toLocaleString()}` : `${threshold.toLocaleString()} ${unit}`}+ to earn one.`
    : '';

  if (rewardsLeft > 0) {
    return (
      <div className="flex items-start gap-3 text-green-400">
        <ShieldCheck className="w-6 h-6 flex-shrink-0 mt-0.5" />
        <p><b>Rewards Active:</b> {rewardsLeft}/{REWARD_LIMIT} available today.{thresholdText}</p>
      </div>
    );
  }

  return (
    <div className="flex items-start gap-3 text-[#FFEEBC]">
      <Timer className="w-6 h-6 flex-shrink-0 mt-0.5" />
      <p><b>Next Reward In:</b> <span className="font-semibold tabular-nums">{cooldown}</span> <span className="text-muted-foreground">(you can still play for fun & high scores)</span></p>
    </div>
  );
}
