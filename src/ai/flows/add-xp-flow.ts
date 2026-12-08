
'use server';
/**
 * @fileOverview A server-side flow for securely adding XP, handling level-ups, and awarding cents.
 */

import { ai } from '@/ai/genkit';
import { adminDb } from "@/lib/firebase-admin";
import { FieldValue } from "firebase-admin/firestore";
import { LEVEL_THRESHOLDS } from '@/lib/level-config';
import type { UserData } from '@/types/user';
import { applyActivity, getAppDayKey } from '@/lib/streak';
import { AddXpInputSchema, AddXpOutputSchema, type AddXpOutput } from '@/types/actions';
import { verifyCaller, NOT_SIGNED_IN_MESSAGE } from '@/lib/server-auth';
import { getLessonRewards, ACCURACY_BONUS_XP } from '@/data/lessons';

export interface CompleteLessonInput {
  idToken: string;
  lessonId: string;
  /** The player finished with at least 90% accuracy. Worth a small, fixed bonus. */
  accuracyBonus?: boolean;
}

/**
 * Grants a lesson's XP and cents the first time the caller completes it.
 * The amounts come from the server-side lesson data, never from the browser.
 */
export async function addXp(input: CompleteLessonInput): Promise<AddXpOutput> {
  const userId = await verifyCaller(input.idToken);
  if (!userId) return { success: false, leveledUp: false, message: NOT_SIGNED_IN_MESSAGE };

  const rewards = typeof input.lessonId === 'string' ? getLessonRewards(input.lessonId) : null;
  if (!rewards) return { success: false, leveledUp: false, message: 'Unknown lesson.' };

  const amount = rewards.xp + (input.accuracyBonus === true ? ACCURACY_BONUS_XP : 0);
  return addXpFlow({ userId, amount: Math.max(1, amount), cents: rewards.cents, lessonId: input.lessonId });
}

const addXpFlow = ai.defineFlow(
  {
    name: 'addXpFlow',
    inputSchema: AddXpInputSchema,
    outputSchema: AddXpOutputSchema,
  },
  async ({ userId, amount, cents, lessonId }) => {
    try {
      const userDocRef = adminDb.collection("users").doc(userId);
      
      const result = await adminDb.runTransaction(async (transaction) => {
        const userDoc = await transaction.get(userDocRef);
        if (!userDoc.exists) {
          throw new Error('User not found.');
        }

        const userData = userDoc.data() as UserData;
        
        // Prevent re-awarding XP for the same lesson
        if (lessonId && userData.completedLessons?.includes(lessonId)) {
          return { success: true, leveledUp: false, message: 'XP for this lesson already awarded.' };
        }

        const currentXp = userData.xp ?? 0;
        const currentLevel = userData.level ?? 1;
        const newXp = currentXp + amount;
        
        let newLevel = currentLevel;
        let leveledUp = false;
        let totalCentsReward = cents ?? 0;
        let levelUpRewardCents = 0;

        // Check for level up
        const nextLevelThreshold = LEVEL_THRESHOLDS.find(t => t.level === currentLevel + 1);
        
        if (nextLevelThreshold && newXp >= nextLevelThreshold.totalXPNeeded) {
            leveledUp = true;
            newLevel = currentLevel + 1;
            levelUpRewardCents = nextLevelThreshold.rewardCents;
            totalCentsReward += levelUpRewardCents;
            // In a more complex system, you could handle multiple level-ups in one go here
        }

        const updates: any = {
          xp: FieldValue.increment(amount),
        };

        if (totalCentsReward > 0) {
            updates.cents = FieldValue.increment(totalCentsReward);
        }

        if (lessonId) {
          updates.completedLessons = FieldValue.arrayUnion(lessonId);
          updates.lessonsCompleted = FieldValue.increment(1);

          // Completing a lesson counts as daily activity for the streak.
          const streakUpdate = applyActivity(userData, getAppDayKey());
          if (streakUpdate.changed) {
            updates.streak = streakUpdate.streak;
            updates.lastActiveDay = streakUpdate.lastActiveDay;
            updates.streakFreezes = streakUpdate.streakFreezes;
            updates.longestStreak = streakUpdate.longestStreak;
          }
        }

        if (leveledUp) {
          updates.level = newLevel;
        }

        transaction.update(userDocRef, updates);

        if (leveledUp) {
            return { success: true, leveledUp: true, newLevel, rewardCents: levelUpRewardCents };
        }
        
        return { success: true, leveledUp: false };
      });
      
      return result;

    } catch (error) {
      console.error("Error adding XP:", error);
      const message = error instanceof Error ? error.message : 'Failed to add XP in the database.';
      return { success: false, leveledUp: false, message };
    }
  }
);
