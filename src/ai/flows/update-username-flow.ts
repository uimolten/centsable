
'use server';
/**
 * @fileOverview A server-side flow for securely updating a user's display name.
 * 
 * - updateUsername - A function that validates a new username for profanity and updates it in Firestore.
 */

import { verifyCaller, NOT_SIGNED_IN_MESSAGE, type Authed } from '@/lib/server-auth';
import { ai } from '@/ai/genkit';
import { z } from 'genkit';
import { adminDb } from "@/lib/firebase-admin";
import { UpdateUsernameInputSchema, UpdateUsernameOutputSchema, type UpdateUsernameInput, type UpdateUsernameOutput } from '@/types/actions';


// This is a simple placeholder for a real profanity filter.
// In a production app, you would use a dedicated library or API.
const isProfane = (text: string) => {
    const blocklist = ['admin', 'root', 'moderator', 'cunt', 'shit', 'fuck'];
    const lowercasedText = text.toLowerCase();
    return blocklist.some(word => lowercasedText.includes(word));
}

const profanityCheckTool = ai.defineTool(
    {
      name: 'profanityCheck',
      description: 'Checks if a given text contains profane or inappropriate words.',
      inputSchema: z.object({ text: z.string() }),
      outputSchema: z.object({ isProfane: z.boolean() }),
    },
    async (input) => {
      return { isProfane: isProfane(input.text) };
    }
);

export async function updateUsername(input: Authed<UpdateUsernameInput>): Promise<UpdateUsernameOutput> {
  const { idToken, ...rest } = input;
  const userId = await verifyCaller(idToken);
  if (!userId) return { success: false, message: NOT_SIGNED_IN_MESSAGE };
  return updateUsernameFlow({ ...rest, userId });
}

const updateUsernameFlow = ai.defineFlow(
  {
    name: 'updateUsernameFlow',
    inputSchema: UpdateUsernameInputSchema,
    outputSchema: UpdateUsernameOutputSchema,
  },
  async ({ userId, newUsername }) => {
    
    const llmResponse = await ai.generate({
        prompt: `Evaluate the following username for appropriateness for a financial education app for teens. Consider profanity, slurs, and generally inappropriate content. Username: "${newUsername}"`,
        tools: [profanityCheckTool],
        model: 'googleai/gemini-pro'
    });

    const toolOutput = llmResponse.toolRequest?.output?.parts.find(part => part.toolResponse?.name === 'profanityCheck');
    const isProfaneByTool = toolOutput?.toolResponse?.response.isProfane;

    if (isProfaneByTool) {
        return { success: false, message: 'This username is not appropriate. Please choose another.' };
    }

    try {
      const userDocRef = adminDb.collection("users").doc(userId);
      await userDocRef.update({
        displayName: newUsername
      });
      return { success: true };
    } catch (error) {
      console.error("Error updating username:", error);
      return { success: false, message: 'Failed to update username in the database.' };
    }
  }
);
