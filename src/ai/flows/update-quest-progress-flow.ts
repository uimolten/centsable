
'use server';

import { verifyCaller, NOT_SIGNED_IN_MESSAGE, type Authed } from '@/lib/server-auth';
import { ai } from '@/ai/genkit';
import { z } from 'zod';
import { adminDb } from "@/lib/firebase-admin";
import { FieldValue } from 'firebase-admin/firestore';
import type { QuestActionType, Quest } from '@/types/quests';
import type { UserData } from '@/types/user';

const UpdateQuestProgressInputSchema = z.object({
  userId: z.string(),
  actionType: z.custom<QuestActionType>(),
});
type UpdateQuestProgressInput = z.infer<typeof UpdateQuestProgressInputSchema>;

const UpdateQuestProgressOutputSchema = z.object({
  success: z.boolean(),
  questsUpdated: z.number(),
});
type UpdateQuestProgressOutput = z.infer<typeof UpdateQuestProgressOutputSchema>;


const actionToQuestMap: Record<QuestActionType, string[]> = {
    complete_quiz_question: ['quiz_whiz'],
    complete_lesson_step: ['lesson_learner'],
    start_new_lesson: ['topic_starter'],
    complete_unit: ['unit_finisher'],
    complete_practice_session: ['practice_perfect'],
    play_minigame_round: ['game_on', 'budget_buster_champ'],
    beat_high_score: ['high_scorer'],
    login: ['login_streak'],
    update_profile: ['profile_updater'],
    visit_page: ['explorer'],
    create_goal: [], // No quest for this action currently
};

export async function updateQuestProgress(input: Authed<UpdateQuestProgressInput>): Promise<UpdateQuestProgressOutput> {
  const { idToken, ...rest } = input;
  const userId = await verifyCaller(idToken);
  if (!userId) return { success: false, questsUpdated: 0 };
  return updateQuestProgressFlow({ ...rest, userId });
}

const updateQuestProgressFlow = ai.defineFlow(
  {
    name: 'updateQuestProgressFlow',
    inputSchema: UpdateQuestProgressInputSchema,
    outputSchema: UpdateQuestProgressOutputSchema,
  },
  async ({ userId, actionType }) => {
    try {
      const relevantQuestIds = actionToQuestMap[actionType];
      if (!relevantQuestIds || relevantQuestIds.length === 0) {
        return { success: true, questsUpdated: 0 };
      }

      const userDocRef = adminDb.collection("users").doc(userId);
      const questsRef = userDocRef.collection("daily_quests");
      
      const q = questsRef
        .where('questId', 'in', relevantQuestIds)
        .where('isCompleted', '==', false);

      const questsToUpdateSnapshot = await q.get();
      if (questsToUpdateSnapshot.empty) {
        return { success: true, questsUpdated: 0 };
      }

      const batch = adminDb.batch();
      let updatedCount = 0;
      let justCompletedQuests: string[] = [];

      questsToUpdateSnapshot.forEach(questDoc => {
        const quest = { id: questDoc.id, ...questDoc.data() } as Quest;
        const newProgress = quest.currentProgress + 1;

        batch.update(questDoc.ref, { currentProgress: FieldValue.increment(1) });
        
        if (newProgress >= quest.targetAmount) {
          batch.update(questDoc.ref, { isCompleted: true });
          batch.update(userDocRef, {
            xp: FieldValue.increment(quest.rewardXP),
            cents: FieldValue.increment(quest.rewardCents)
          });
          justCompletedQuests.push(questDoc.id);
        }
        updatedCount++;
      });
      
      // We only want to check for the grand bonus if at least one quest was just completed.
      if (justCompletedQuests.length > 0) {
        const allQuestsSnapshot = await questsRef.get();
        const allQuests = allQuestsSnapshot.docs.map(doc => doc.data() as Quest);

        // This checks if ALL quests are now complete.
        // It's important to do this check outside the forEach loop to have the full picture.
        const allDailyQuestsCompleted = allQuests.every(q => 
            q.isCompleted || justCompletedQuests.includes((q as any).id)
        );
        
        const userDoc = await userDocRef.get();
        const userData = userDoc.data() as UserData;

        // Give bonus only if all quests are done and bonus hasn't been given yet
        if (allDailyQuestsCompleted && allQuests.length === 3 && !userData.dailyQuestsCompleted) {
           batch.update(userDocRef, {
             xp: FieldValue.increment(25),
             cents: FieldValue.increment(15),
             dailyQuestsCompleted: true, // Set flag to prevent giving bonus again
           });
        }
      }

      await batch.commit();

      return { success: true, questsUpdated: updatedCount };
    } catch (error) {
      console.error("Error updating quest progress:", error);
      return { success: false, questsUpdated: 0 };
    }
  }
);
