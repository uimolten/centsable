'use server';
/**
 * @fileOverview Server-side flows for the shop: buying items and equipping cosmetics.
 * Prices and rules come from the server-side catalog, never from the client.
 */

import { verifyCaller, NOT_SIGNED_IN_MESSAGE, type Authed } from '@/lib/server-auth';
import { ai } from '@/ai/genkit';
import { z } from 'zod';
import { FieldValue } from 'firebase-admin/firestore';
import { adminDb } from '@/lib/firebase-admin';
import { getShopItem, STREAK_FREEZE_ID } from '@/data/shop-items';
import { MAX_STREAK_FREEZES, getBestStreak } from '@/lib/streak';
import { getLevelFromXP } from '@/lib/level-config';
import type { UserData, CosmeticSlot } from '@/types/user';

const PurchaseInputSchema = z.object({
  userId: z.string(),
  itemId: z.string(),
});
export type PurchaseShopItemInput = z.infer<typeof PurchaseInputSchema>;

const ShopOutputSchema = z.object({
  success: z.boolean(),
  message: z.string(),
});
export type ShopOutput = z.infer<typeof ShopOutputSchema>;

const EquipInputSchema = z.object({
  userId: z.string(),
  slot: z.enum(['avatar', 'frame', 'banner', 'title']),
  itemId: z.string().nullable(), // null unequips the slot
});
export type EquipShopItemInput = z.infer<typeof EquipInputSchema>;

export async function purchaseShopItem(input: Authed<PurchaseShopItemInput>): Promise<ShopOutput> {
  const { idToken, ...rest } = input;
  const userId = await verifyCaller(idToken);
  if (!userId) return { success: false, message: NOT_SIGNED_IN_MESSAGE };
  return purchaseShopItemFlow({ ...rest, userId });
}

export async function equipShopItem(input: Authed<EquipShopItemInput>): Promise<ShopOutput> {
  const { idToken, ...rest } = input;
  const userId = await verifyCaller(idToken);
  if (!userId) return { success: false, message: NOT_SIGNED_IN_MESSAGE };
  return equipShopItemFlow({ ...rest, userId });
}

const purchaseShopItemFlow = ai.defineFlow(
  { name: 'purchaseShopItemFlow', inputSchema: PurchaseInputSchema, outputSchema: ShopOutputSchema },
  async ({ userId, itemId }) => {
    const item = getShopItem(itemId);
    if (!item) return { success: false, message: 'That item does not exist.' };

    try {
      const userRef = adminDb.collection('users').doc(userId);
      return await adminDb.runTransaction(async (tx) => {
        const snap = await tx.get(userRef);
        if (!snap.exists) throw new Error('User not found.');
        const data = snap.data() as UserData;
        const cents = data.cents ?? 0;

        if (item.minLevel && getLevelFromXP(data.xp ?? 0) < item.minLevel) {
          return { success: false, message: `Reach level ${item.minLevel} to unlock ${item.name}.` };
        }
        if (item.minStreak && getBestStreak(data) < item.minStreak) {
          return { success: false, message: `Reach a ${item.minStreak}-day streak to unlock ${item.name}.` };
        }
        if (cents < item.price) {
          return { success: false, message: `You need ${item.price - cents} more Cents.` };
        }

        if (item.id === STREAK_FREEZE_ID) {
          if ((data.streakFreezes ?? 0) >= MAX_STREAK_FREEZES) {
            return { success: false, message: `You can hold up to ${MAX_STREAK_FREEZES} Streak Freezes at a time.` };
          }
          tx.update(userRef, {
            cents: FieldValue.increment(-item.price),
            streakFreezes: FieldValue.increment(1),
          });
          return { success: true, message: 'Streak Freeze equipped. Your streak is protected!' };
        }

        if ((data.ownedItems ?? []).includes(item.id)) {
          return { success: false, message: `You already own ${item.name}.` };
        }

        const updates: Record<string, unknown> = {
          cents: FieldValue.increment(-item.price),
          ownedItems: FieldValue.arrayUnion(item.id),
        };
        // New cosmetics are equipped right away.
        if (item.slot) updates[`equipped.${item.slot}`] = item.id;
        tx.update(userRef, updates);
        return { success: true, message: `${item.name} unlocked and equipped!` };
      });
    } catch (error) {
      console.error('Error purchasing shop item:', error);
      return { success: false, message: 'Purchase failed. Please try again.' };
    }
  }
);

const equipShopItemFlow = ai.defineFlow(
  { name: 'equipShopItemFlow', inputSchema: EquipInputSchema, outputSchema: ShopOutputSchema },
  async ({ userId, slot, itemId }) => {
    try {
      const userRef = adminDb.collection('users').doc(userId);
      const snap = await userRef.get();
      if (!snap.exists) throw new Error('User not found.');
      const data = snap.data() as UserData;

      if (itemId !== null) {
        const item = getShopItem(itemId);
        if (!item || item.slot !== (slot as CosmeticSlot)) return { success: false, message: 'That item does not go in this slot.' };
        if (!(data.ownedItems ?? []).includes(itemId)) return { success: false, message: "You don't own that item yet." };
      }

      await userRef.update({ [`equipped.${slot}`]: itemId });
      return { success: true, message: itemId ? 'Equipped!' : 'Unequipped.' };
    } catch (error) {
      console.error('Error equipping shop item:', error);
      return { success: false, message: 'Could not update your profile. Please try again.' };
    }
  }
);
