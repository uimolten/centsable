
'use server';
/**
 * @fileOverview A server-side flow for awarding XP and Cents based on minigame performance, with a global daily rate limit.
 */

import { verifyCaller, NOT_SIGNED_IN_MESSAGE, type Authed } from '@/lib/server-auth';
import { ai } from '@/ai/genkit';
import { Timestamp, FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase-admin";
import { AwardGameRewardsInputSchema, AwardGameRewardsOutputSchema, AwardGameRewardsInput, AwardGameRewardsOutput } from '@/types/actions';
import type { UserData } from '@/types/user';
import {
  REWARD_THRESHOLDS,
  MAX_PLAUSIBLE_SCORES,
  REWARD_LIMIT,
  XP_AWARD,
  CENTS_AWARD,
  countClaimsSinceReset,
} from '@/lib/minigame-rewards';

export async function awardGameRewards(input: Authed<AwardGameRewardsInput>): Promise<AwardGameRewardsOutput> {
  const { idToken, ...rest } = input;
  const userId = await verifyCaller(idToken);
  if (!userId) return { success: false, xpAwarded: 0, centsAwarded: 0, message: NOT_SIGNED_IN_MESSAGE };
  return awardGameRewardsFlow({ ...rest, userId });
}

const awardGameRewardsFlow = ai.defineFlow(
  {
    name: 'awardGameRewardsFlow',
    inputSchema: AwardGameRewardsInputSchema,
    outputSchema: AwardGameRewardsOutputSchema,
  },
  async ({ userId, gameId, score }) => {
    
    const maxScore = MAX_PLAUSIBLE_SCORES[gameId] ?? Infinity;
    if (!Number.isFinite(score) || score < 0 || score > maxScore) {
        return { success: false, xpAwarded: 0, centsAwarded: 0, message: "Invalid score." };
    }

    const scoreThreshold = REWARD_THRESHOLDS[gameId] ?? Infinity;
    if (score < scoreThreshold) {
        return { success: false, xpAwarded: 0, centsAwarded: 0, message: "Score did not meet threshold for reward." };
    }
    
    try {
        const userDocRef = adminDb.collection("users").doc(userId);

        const result = await adminDb.runTransaction(async (transaction) => {
            const userDoc = await transaction.get(userDocRef);
            if (!userDoc.exists) {
              throw new Error("User not found.");
            }
            
            const userData = userDoc.data() as UserData;
            const rewardHistory = (userData.dailyRewardClaims ?? []).map(t => t.toDate());

            // Shared daily pool across ALL minigames, reset at 5 AM Pacific.
            const recentRewardCount = countClaimsSinceReset(rewardHistory);

            if (recentRewardCount >= REWARD_LIMIT) {
              return { success: false, xpAwarded: 0, centsAwarded: 0, message: 'Daily reward limit reached.' };
            }

            // If we are here, we can award points.
            transaction.update(userDocRef, {
                xp: FieldValue.increment(XP_AWARD),
                cents: FieldValue.increment(CENTS_AWARD),
                dailyRewardClaims: FieldValue.arrayUnion(Timestamp.now())
            });

            return { success: true, xpAwarded: XP_AWARD, centsAwarded: CENTS_AWARD, message: 'Reward claimed!' };
        });

        return result;

    } catch (error) {
        console.error("Error awarding game rewards:", error);
        const message = error instanceof Error ? error.message : 'Failed to award game rewards.';
        return { success: false, xpAwarded: 0, centsAwarded: 0, message };
    }
  }
);
