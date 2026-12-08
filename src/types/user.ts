
import type { Timestamp } from "firebase/firestore";
import type { Quest } from './quests';

export interface GameSummary {
  score: number;
  highScore: number;
  budget?: number;
  spentOnNeeds?: number;
  spentOnWants?: number;
  incurredConsequences?: string[];
  isNewHighScore: boolean;
  spentTooLittleOnWants?: boolean;
  missedSavingsGoal?: boolean;
  scorePenalty?: number;
  initialBudget?: number;
}

export type CosmeticSlot = 'avatar' | 'frame' | 'banner' | 'title';
export type EquippedCosmetics = Partial<Record<CosmeticSlot, string | null>>;

export interface UserData {
  uid: string;
  email: string;
  displayName: string | null;
  photoURL: string | null;
  role: 'user' | 'admin';
  xp: number;
  level: number;
  cents: number;
  streak: number;
  /** App day (yyyy-MM-dd, 5 AM Pacific reset) of the last lesson/minigame activity. */
  lastActiveDay?: string | null;
  longestStreak?: number;
  /** Streak freezes owned; each one protects the streak for one missed day. */
  streakFreezes?: number;
  /** IDs of shop cosmetics the user owns. */
  ownedItems?: string[];
  /** Equipped cosmetic per slot. */
  equipped?: EquippedCosmetics;
  lessonsCompleted: number;
  achievements: string[];
  completedLessons: string[];
  lastQuestGenerated?: Timestamp;
  createdAt: Timestamp;
  dailyQuests?: Quest[];
  dailyQuestsCompleted?: boolean;
  dailyRewardClaims?: Timestamp[];
  gameSummaries?: {
    [gameId: string]: {
      lastAttempt?: GameSummary;
      bestAttempt?: GameSummary;
    };
  };
}
