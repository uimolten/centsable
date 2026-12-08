/**
 * Calls a server action as the signed-in user.
 *
 * Server actions verify the caller from a Firebase ID token (see
 * src/lib/server-auth.ts), so every call needs a fresh one. The Firebase SDK
 * caches the token and refreshes it shortly before it expires.
 *
 *   await callAuthed(updateQuestProgress, { actionType: 'login' });
 */
import { auth } from '@/lib/firebase';

export async function getIdToken(): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new Error('You need to be signed in to do that.');
  return user.getIdToken();
}

export async function callAuthed<T extends { idToken: string }, R>(
  action: (input: T) => Promise<R>,
  input: Omit<T, 'idToken'>,
): Promise<R> {
  const idToken = await getIdToken();
  return action({ ...input, idToken } as T);
}
