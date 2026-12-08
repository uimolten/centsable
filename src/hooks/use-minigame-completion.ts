"use client";

import { callAuthed } from '@/lib/call-authed';
import { useCallback } from 'react';
import { useAuth } from '@/hooks/use-auth';
import { useToast } from '@/hooks/use-toast';
import { saveGameSummary } from '@/ai/flows/save-game-summary-flow';
import { awardGameRewards } from '@/ai/flows/award-game-rewards-flow';
import { updateQuestProgress } from '@/ai/flows/update-quest-progress-flow';
import type { GameSummary } from '@/types/user';

/**
 * The end-of-round pipeline every minigame shares: save the summary (which
 * also records streak activity), request the reward (the server enforces the
 * score threshold and the shared daily limit), advance quests, and play the
 * reward animation.
 */
export function useMinigameCompletion(gameId: string) {
  const { user, triggerRewardAnimation } = useAuth();
  const { toast } = useToast();
  const uid = user?.uid;

  return useCallback(async (summary: GameSummary) => {
    if (!uid) return;
    try {
      await callAuthed(saveGameSummary, { gameId, summaryData: summary });

      const quests = [callAuthed(updateQuestProgress, { actionType: 'play_minigame_round' })];
      if (summary.isNewHighScore) {
        quests.push(callAuthed(updateQuestProgress, { actionType: 'beat_high_score' }));
      }

      const [reward] = await Promise.all([
        callAuthed(awardGameRewards, { gameId, score: summary.score }),
        ...quests,
      ]);

      if (reward.success) {
        triggerRewardAnimation({ xp: reward.xpAwarded, cents: reward.centsAwarded });
      } else {
        toast({ title: 'No Reward This Time', description: reward.message });
      }
    } catch (error) {
      console.error(`Failed to finish ${gameId} round:`, error);
      toast({ variant: 'destructive', title: 'Could not save your round', description: 'Please check your connection and try again.' });
    }
  }, [uid, gameId, triggerRewardAnimation, toast]);
}
