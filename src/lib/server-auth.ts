/**
 * Server-side identity checks for server actions.
 *
 * Server actions are public HTTP endpoints: anyone can call them with any
 * arguments. So an action must never trust a `userId` sent by the browser.
 * Instead the browser sends its Firebase ID token, and we verify it here with
 * the Admin SDK to learn who is really calling.
 */
import { adminAuth, adminDb } from '@/lib/firebase-admin';

/** The public input of an action: the internal input with `userId` swapped for `idToken`. */
export type Authed<T extends { userId: string }> = Omit<T, 'userId'> & { idToken: string };

export const NOT_SIGNED_IN_MESSAGE = 'Your session has expired. Please sign in again.';

/**
 * Returns the uid the ID token belongs to, or null if the token is missing,
 * malformed, expired or signed for another project.
 */
export async function verifyCaller(idToken: unknown, options: { checkRevoked?: boolean } = {}): Promise<string | null> {
  if (typeof idToken !== 'string' || idToken.length === 0 || idToken.length > 4096) return null;
  try {
    const decoded = await adminAuth.verifyIdToken(idToken, options.checkRevoked ?? false);
    return decoded.uid;
  } catch {
    return null;
  }
}

/** Returns the caller's uid only if their user document has role "admin". */
export async function verifyAdminCaller(idToken: unknown): Promise<string | null> {
  const uid = await verifyCaller(idToken, { checkRevoked: true });
  if (!uid) return null;
  const snap = await adminDb.collection('users').doc(uid).get();
  return snap.exists && snap.data()?.role === 'admin' ? uid : null;
}
