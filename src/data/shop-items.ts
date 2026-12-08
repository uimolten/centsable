import type { CosmeticSlot } from '@/types/user';

/**
 * The shop catalog. Prices here are the source of truth: the purchase flow
 * looks items up on the server, so the client can never choose a price.
 */

export type ShopCategory = 'power-up' | 'avatar' | 'frame' | 'banner' | 'title';
export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';

export interface ShopItem {
  id: string;
  name: string;
  description: string;
  price: number;
  category: ShopCategory;
  slot?: CosmeticSlot;
  rarity: Rarity;
  /** Minimum level needed to buy it. */
  minLevel?: number;
  /** avatar: image path */
  image?: string;
  /** frame / banner: CSS class from globals.css */
  className?: string;
  /** title: the text shown under your name */
  titleText?: string;
}

export const STREAK_FREEZE_ID = 'streak-freeze';

export const RARITY_STYLES: Record<Rarity, { label: string; text: string; border: string; bg: string }> = {
  common: { label: 'Common', text: 'text-zinc-300', border: 'border-zinc-500/40', bg: 'bg-zinc-500/15' },
  rare: { label: 'Rare', text: 'text-sky-300', border: 'border-sky-400/50', bg: 'bg-sky-500/15' },
  epic: { label: 'Epic', text: 'text-purple-300', border: 'border-purple-400/50', bg: 'bg-purple-500/15' },
  legendary: { label: 'Legendary', text: 'text-yellow-300', border: 'border-yellow-400/60', bg: 'bg-yellow-500/15' },
};

export const SHOP_ITEMS: ShopItem[] = [
  // --- Power-ups ---
  {
    id: STREAK_FREEZE_ID,
    name: 'Streak Freeze',
    description: 'Protects your streak for one missed day. It is used automatically the next time you come back.',
    price: 150,
    category: 'power-up',
    rarity: 'rare',
  },

  // --- Avatars ---
  { id: 'avatar-piggy', name: 'Piggy Bank', description: 'A classic saver.', price: 150, category: 'avatar', slot: 'avatar', rarity: 'common', image: '/images/shop/avatar-piggy.webp' },
  { id: 'avatar-backpack', name: 'Student Saver', description: 'Ready for class and compound interest.', price: 150, category: 'avatar', slot: 'avatar', rarity: 'common', image: '/images/shop/avatar-backpack.webp' },
  { id: 'avatar-money-tree', name: 'Money Tree', description: 'Proof that money does grow on trees, slowly.', price: 250, category: 'avatar', slot: 'avatar', rarity: 'rare', image: '/images/shop/avatar-money-tree.webp' },
  { id: 'avatar-bank', name: 'The Vault', description: 'Solid as a bank.', price: 250, category: 'avatar', slot: 'avatar', rarity: 'rare', image: '/images/shop/avatar-bank.webp' },
  { id: 'avatar-detective', name: 'Money Detective', description: 'Finds every hidden fee.', price: 400, category: 'avatar', slot: 'avatar', rarity: 'epic', image: '/images/shop/avatar-detective.webp' },
  { id: 'avatar-gamer', name: 'Future Gamer', description: 'Plays the long game.', price: 400, category: 'avatar', slot: 'avatar', rarity: 'epic', image: '/images/shop/avatar-gamer.webp' },
  { id: 'avatar-shield', name: 'Emergency Shield', description: 'Fully funded emergency fund energy.', price: 600, category: 'avatar', slot: 'avatar', rarity: 'legendary', image: '/images/shop/avatar-shield.webp', minLevel: 5 },
  { id: 'avatar-sword', name: 'Blade of Interest', description: 'Cuts debt down to size.', price: 600, category: 'avatar', slot: 'avatar', rarity: 'legendary', image: '/images/shop/avatar-sword.webp', minLevel: 5 },
  { id: 'avatar-mascot', name: 'Centsable Mascot', description: 'The coin that started it all.', price: 1000, category: 'avatar', slot: 'avatar', rarity: 'legendary', image: '/images/shop/avatar-mascot.webp', minLevel: 10 },

  // --- Frames ---
  { id: 'frame-emerald', name: 'Emerald Glow', description: 'A soft green halo.', price: 100, category: 'frame', slot: 'frame', rarity: 'common', className: 'cosmetic-frame-emerald' },
  { id: 'frame-silver', name: 'Sterling', description: 'Polished silver, like a fresh quarter.', price: 150, category: 'frame', slot: 'frame', rarity: 'common', className: 'cosmetic-frame-silver' },
  { id: 'frame-gold', name: 'Gold Rush', description: 'Shiny gold for big savers.', price: 300, category: 'frame', slot: 'frame', rarity: 'rare', className: 'cosmetic-frame-gold' },
  { id: 'frame-neon', name: 'Neon Pulse', description: 'An animated neon ring.', price: 500, category: 'frame', slot: 'frame', rarity: 'epic', className: 'cosmetic-frame-neon' },
  { id: 'frame-inferno', name: 'Hot Streak', description: 'For people whose streaks are on fire.', price: 500, category: 'frame', slot: 'frame', rarity: 'epic', className: 'cosmetic-frame-inferno' },
  { id: 'frame-diamond', name: 'Diamond Hands', description: 'A shimmering, spinning prism.', price: 900, category: 'frame', slot: 'frame', rarity: 'legendary', className: 'cosmetic-frame-diamond', minLevel: 8 },

  // --- Banners ---
  { id: 'banner-midnight', name: 'Midnight Grid', description: 'Clean lines, calm mind.', price: 150, category: 'banner', slot: 'banner', rarity: 'common', className: 'cosmetic-banner-midnight' },
  { id: 'banner-bull', name: 'Bull Market', description: 'Charts only go up (in this banner).', price: 300, category: 'banner', slot: 'banner', rarity: 'rare', className: 'cosmetic-banner-bull' },
  { id: 'banner-sunset', name: 'Payday Sunset', description: 'Warm colors for a good day.', price: 300, category: 'banner', slot: 'banner', rarity: 'rare', className: 'cosmetic-banner-sunset' },
  { id: 'banner-aurora', name: 'Aurora', description: 'Slowly shifting northern lights.', price: 550, category: 'banner', slot: 'banner', rarity: 'epic', className: 'cosmetic-banner-aurora' },
  { id: 'banner-vault', name: 'Gold Vault', description: 'Gleaming gold bars.', price: 900, category: 'banner', slot: 'banner', rarity: 'legendary', className: 'cosmetic-banner-vault', minLevel: 8 },

  // --- Titles ---
  { id: 'title-penny', name: 'Penny Pincher', description: 'Shown under your name.', price: 100, category: 'title', slot: 'title', rarity: 'common', titleText: 'Penny Pincher' },
  { id: 'title-budget', name: 'Budget Boss', description: 'Shown under your name.', price: 200, category: 'title', slot: 'title', rarity: 'common', titleText: 'Budget Boss' },
  { id: 'title-compound', name: 'Compound Kid', description: 'Shown under your name.', price: 300, category: 'title', slot: 'title', rarity: 'rare', titleText: 'Compound Kid' },
  { id: 'title-credit', name: 'Credit Wizard', description: 'Shown under your name.', price: 400, category: 'title', slot: 'title', rarity: 'epic', titleText: 'Credit Wizard' },
  { id: 'title-diamond', name: 'Diamond Hands', description: 'Shown under your name.', price: 600, category: 'title', slot: 'title', rarity: 'epic', titleText: 'Diamond Hands' },
  { id: 'title-master', name: 'Money Master', description: 'Shown under your name.', price: 1500, category: 'title', slot: 'title', rarity: 'legendary', titleText: 'Money Master', minLevel: 12 },
];

export const getShopItem = (id: string | null | undefined): ShopItem | undefined =>
  id ? SHOP_ITEMS.find(item => item.id === id) : undefined;
