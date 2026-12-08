
'use server';
/**
 * @fileOverview An administrative flow to reset all users' learning progress.
 */

import { ai } from '@/ai/genkit';
import { z } from 'zod';
import { adminDb } from "@/lib/firebase-admin";
import { verifyAdminCaller } from '@/lib/server-auth';

const ResetAllUsersProgressInputSchema = z.object({
  adminUserId: z.string().describe("The UID of the user attempting to run this flow, for verification."),
});
type ResetAllUsersProgressInput = z.infer<typeof ResetAllUsersProgressInputSchema>;

const ResetAllUsersProgressOutputSchema = z.object({
  success: z.boolean(),
  usersReset: z.number(),
  message: z.string().optional(),
});
type ResetAllUsersProgressOutput = z.infer<typeof ResetAllUsersProgressOutputSchema>;

/**
 * The caller is identified from their Firebase ID token (never from a uid the
 * browser sends), and must have role "admin" on their user document.
 */
export async function resetAllUsersProgress(input: { idToken: string }): Promise<ResetAllUsersProgressOutput> {
  const adminUserId = await verifyAdminCaller(input.idToken);
  if (!adminUserId) {
    return { success: false, usersReset: 0, message: 'Missing or insufficient permissions.' };
  }
  return resetAllUsersProgressFlow({ adminUserId });
}

const resetAllUsersProgressFlow = ai.defineFlow(
  {
    name: 'resetAllUsersProgressFlow',
    inputSchema: ResetAllUsersProgressInputSchema,
    outputSchema: ResetAllUsersProgressOutputSchema,

  },
  async ({ adminUserId }) => {
    try {
      // The exported wrapper has already verified that adminUserId is an admin.
      console.log(`Admin ${adminUserId} is resetting all users' progress.`);
      const usersRef = adminDb.collection("users");
      const userDocsSnapshot = await usersRef.get();

      if (userDocsSnapshot.empty) {
        return { success: true, usersReset: 0, message: 'No users found to reset.' };
      }

      const batch = adminDb.batch();

      userDocsSnapshot.forEach(userDoc => {
        batch.update(userDoc.ref, {
          completedLessons: [],
          lessonsCompleted: 0,
          xp: 0,
          level: 1,
          // We keep cents, quests, and other non-learning data intact
        });
      });

      await batch.commit();

      return { success: true, usersReset: userDocsSnapshot.size };
    } catch (error) {
      console.error("Error resetting user progress:", error);
      const message = error instanceof Error ? error.message : 'An unexpected error occurred.';
      return { success: false, usersReset: 0, message };
    }
  }
);
