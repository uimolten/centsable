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
  /** Day streak needed to buy it (your best streak counts, so it stays unlocked). */
  minStreak?: number;
  /** Part of the latest shop drop; shows a "New" badge. */
  isNew?: boolean;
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
  { id: 'avatar-broke-era', name: 'Broke Era', description: 'We\'ve all been there.', price: 50, category: 'avatar', slot: 'avatar', rarity: 'common', image: '/images/shop/avatar-broke-era.webp', isNew: true },
  { id: 'avatar-piggy', name: 'Piggy Bank', description: 'A classic saver.', price: 150, category: 'avatar', slot: 'avatar', rarity: 'common', image: '/images/shop/avatar-piggy.webp' },
  { id: 'avatar-backpack', name: 'Student Saver', description: 'Ready for class and compound interest.', price: 150, category: 'avatar', slot: 'avatar', rarity: 'common', image: '/images/shop/avatar-backpack.webp' },
  { id: 'avatar-latte', name: 'Latte Factor', description: 'Small treats add up fast.', price: 150, category: 'avatar', slot: 'avatar', rarity: 'common', image: '/images/shop/avatar-latte.webp', isNew: true },
  { id: 'avatar-player-one', name: 'Player One', description: 'Press start on your savings.', price: 150, category: 'avatar', slot: 'avatar', rarity: 'common', image: '/images/shop/avatar-player-one.webp', isNew: true },
  { id: 'avatar-money-tree', name: 'Money Tree', description: 'Proof that money does grow on trees, slowly.', price: 250, category: 'avatar', slot: 'avatar', rarity: 'rare', image: '/images/shop/avatar-money-tree.webp' },
  { id: 'avatar-bank', name: 'The Vault', description: 'Solid as a bank.', price: 250, category: 'avatar', slot: 'avatar', rarity: 'rare', image: '/images/shop/avatar-bank.webp' },
  { id: 'avatar-nest-egg', name: 'Nest Egg', description: 'Building it one egg at a time.', price: 250, category: 'avatar', slot: 'avatar', rarity: 'rare', image: '/images/shop/avatar-nest-egg.webp', isNew: true },
  { id: 'avatar-front-row', name: 'Front Row', description: 'Saved up for the good seats.', price: 250, category: 'avatar', slot: 'avatar', rarity: 'rare', image: '/images/shop/avatar-front-row.webp', isNew: true },
  { id: 'avatar-buckets', name: 'Bucket Budgeter', description: 'Lives by the 50/30/20 rule.', price: 300, category: 'avatar', slot: 'avatar', rarity: 'rare', image: '/images/shop/avatar-buckets.webp', isNew: true },
  { id: 'avatar-detective', name: 'Money Detective', description: 'Finds every hidden fee.', price: 400, category: 'avatar', slot: 'avatar', rarity: 'epic', image: '/images/shop/avatar-detective.webp' },
  { id: 'avatar-gamer', name: 'Future Gamer', description: 'Plays the long game.', price: 400, category: 'avatar', slot: 'avatar', rarity: 'epic', image: '/images/shop/avatar-gamer.webp' },
  { id: 'avatar-bullseye', name: 'Bullseye', description: 'Sets goals. Hits them.', price: 400, category: 'avatar', slot: 'avatar', rarity: 'epic', image: '/images/shop/avatar-bullseye.webp', isNew: true },
  { id: 'avatar-seesaw', name: 'Risk Balancer', description: 'Weighs every risk against its reward.', price: 400, category: 'avatar', slot: 'avatar', rarity: 'epic', image: '/images/shop/avatar-seesaw.webp', isNew: true },
  { id: 'avatar-high-score', name: 'High Score', description: 'Chasing a perfect credit score.', price: 450, category: 'avatar', slot: 'avatar', rarity: 'epic', image: '/images/shop/avatar-high-score.webp', minLevel: 6, isNew: true },
  { id: 'avatar-shield', name: 'Emergency Shield', description: 'Fully funded emergency fund energy.', price: 600, category: 'avatar', slot: 'avatar', rarity: 'legendary', image: '/images/shop/avatar-shield.webp', minLevel: 5 },
  { id: 'avatar-sword', name: 'Blade of Interest', description: 'Cuts debt down to size.', price: 600, category: 'avatar', slot: 'avatar', rarity: 'legendary', image: '/images/shop/avatar-sword.webp', minLevel: 5 },
  { id: 'avatar-exponential', name: 'Exponential', description: 'Compound growth, in avatar form.', price: 800, category: 'avatar', slot: 'avatar', rarity: 'legendary', image: '/images/shop/avatar-exponential.webp', minLevel: 8, isNew: true },
  { id: 'avatar-mascot', name: 'Centsable Mascot', description: 'The coin that started it all.', price: 1000, category: 'avatar', slot: 'avatar', rarity: 'legendary', image: '/images/shop/avatar-mascot.webp', minLevel: 10 },

  // --- Frames ---
  { id: 'frame-emerald', name: 'Emerald Glow', description: 'A soft green halo.', price: 100, category: 'frame', slot: 'frame', rarity: 'common', className: 'cosmetic-frame-emerald' },
  { id: 'frame-silver', name: 'Sterling', description: 'Polished silver, like a fresh quarter.', price: 150, category: 'frame', slot: 'frame', rarity: 'common', className: 'cosmetic-frame-silver' },
  { id: 'frame-ruby', name: 'Ruby', description: 'A deep red gemstone ring.', price: 250, category: 'frame', slot: 'frame', rarity: 'rare', className: 'cosmetic-frame-ruby', isNew: true },
  { id: 'frame-gold', name: 'Gold Rush', description: 'Shiny gold for big savers.', price: 300, category: 'frame', slot: 'frame', rarity: 'rare', className: 'cosmetic-frame-gold' },
  { id: 'frame-frost', name: 'Frostbite', description: 'Icy and cool, like a frozen streak.', price: 300, category: 'frame', slot: 'frame', rarity: 'rare', className: 'cosmetic-frame-frost', isNew: true },
  { id: 'frame-ocean', name: 'Deep Ocean', description: 'Slow, calm currents.', price: 300, category: 'frame', slot: 'frame', rarity: 'rare', className: 'cosmetic-frame-ocean', isNew: true },
  { id: 'frame-minted', name: 'Freshly Minted', description: 'The ridged edge of a brand-new coin.', price: 450, category: 'frame', slot: 'frame', rarity: 'epic', className: 'cosmetic-frame-minted', isNew: true },
  { id: 'frame-neon', name: 'Neon Pulse', description: 'An animated neon ring.', price: 500, category: 'frame', slot: 'frame', rarity: 'epic', className: 'cosmetic-frame-neon' },
  { id: 'frame-inferno', name: 'Hot Streak', description: 'For people whose streaks are on fire.', price: 500, category: 'frame', slot: 'frame', rarity: 'epic', className: 'cosmetic-frame-inferno' },
  { id: 'frame-bull-run', name: 'Bull Run', description: 'A green comet chasing new highs.', price: 500, category: 'frame', slot: 'frame', rarity: 'epic', className: 'cosmetic-frame-bull-run', isNew: true },
  { id: 'frame-eternal-flame', name: 'Eternal Flame', description: 'Blue fire for streaks that refuse to die.', price: 600, category: 'frame', slot: 'frame', rarity: 'epic', className: 'cosmetic-frame-eternal-flame', minStreak: 14, isNew: true },
  { id: 'frame-diamond', name: 'Diamond Hands', description: 'A shimmering, spinning prism.', price: 900, category: 'frame', slot: 'frame', rarity: 'legendary', className: 'cosmetic-frame-diamond', minLevel: 8 },
  { id: 'frame-supernova', name: 'Supernova', description: 'A spinning, pulsing burst of color.', price: 1000, category: 'frame', slot: 'frame', rarity: 'legendary', className: 'cosmetic-frame-supernova', minLevel: 10, isNew: true },

  // --- Banners ---
  { id: 'banner-evergreen', name: 'Evergreen', description: 'Quiet forest greens.', price: 100, category: 'banner', slot: 'banner', rarity: 'common', className: 'cosmetic-banner-evergreen', isNew: true },
  { id: 'banner-midnight', name: 'Midnight Grid', description: 'Clean lines, calm mind.', price: 150, category: 'banner', slot: 'banner', rarity: 'common', className: 'cosmetic-banner-midnight' },
  { id: 'banner-bull', name: 'Bull Market', description: 'Charts only go up (in this banner).', price: 300, category: 'banner', slot: 'banner', rarity: 'rare', className: 'cosmetic-banner-bull' },
  { id: 'banner-sunset', name: 'Payday Sunset', description: 'Warm colors for a good day.', price: 300, category: 'banner', slot: 'banner', rarity: 'rare', className: 'cosmetic-banner-sunset' },
  { id: 'banner-candles', name: 'Candlesticks', description: 'A trader\'s favorite chart.', price: 300, category: 'banner', slot: 'banner', rarity: 'rare', className: 'cosmetic-banner-candles', isNew: true },
  { id: 'banner-deep-sea', name: 'Deep Sea', description: 'Sunlight filtering down through the water.', price: 300, category: 'banner', slot: 'banner', rarity: 'rare', className: 'cosmetic-banner-deep-sea', isNew: true },
  { id: 'banner-first-snow', name: 'First Snow', description: 'Snow falling on a quiet night.', price: 450, category: 'banner', slot: 'banner', rarity: 'epic', className: 'cosmetic-banner-first-snow', isNew: true },
  { id: 'banner-ticker', name: 'Ticker Tape', description: 'Market prices scrolling by.', price: 500, category: 'banner', slot: 'banner', rarity: 'epic', className: 'cosmetic-banner-ticker', isNew: true },
  { id: 'banner-aurora', name: 'Aurora', description: 'Slowly shifting northern lights.', price: 550, category: 'banner', slot: 'banner', rarity: 'epic', className: 'cosmetic-banner-aurora' },
  { id: 'banner-retro', name: 'Retro Sunset', description: 'A neon sun over an endless grid.', price: 550, category: 'banner', slot: 'banner', rarity: 'epic', className: 'cosmetic-banner-retro', isNew: true },
  { id: 'banner-wildfire', name: 'Wildfire', description: 'Flames that only a 30-day streak can light.', price: 800, category: 'banner', slot: 'banner', rarity: 'legendary', className: 'cosmetic-banner-wildfire', minStreak: 30, isNew: true },
  { id: 'banner-vault', name: 'Gold Vault', description: 'Gleaming gold bars.', price: 900, category: 'banner', slot: 'banner', rarity: 'legendary', className: 'cosmetic-banner-vault', minLevel: 8 },
  { id: 'banner-galaxy', name: 'Galaxy Brain', description: 'A drifting galaxy for big thinkers.', price: 1000, category: 'banner', slot: 'banner', rarity: 'legendary', className: 'cosmetic-banner-galaxy', minLevel: 10, isNew: true },

  // --- Titles ---
  { id: 'title-penny', name: 'Penny Pincher', description: 'Shown under your name.', price: 100, category: 'title', slot: 'title', rarity: 'common', titleText: 'Penny Pincher' },
  { id: 'title-rainy-day', name: 'Rainy Day Ready', description: 'Shown under your name.', price: 100, category: 'title', slot: 'title', rarity: 'common', titleText: 'Rainy Day Ready', isNew: true },
  { id: 'title-latte', name: 'Latte Skipper', description: 'Shown under your name.', price: 100, category: 'title', slot: 'title', rarity: 'common', titleText: 'Latte Skipper', isNew: true },
  { id: 'title-budget', name: 'Budget Boss', description: 'Shown under your name.', price: 200, category: 'title', slot: 'title', rarity: 'common', titleText: 'Budget Boss' },
  { id: 'title-on-fire', name: 'On Fire', description: 'Shown under your name.', price: 200, category: 'title', slot: 'title', rarity: 'rare', titleText: 'On Fire', minStreak: 7, isNew: true },
  { id: 'title-frugal', name: 'Frugal Legend', description: 'Shown under your name.', price: 250, category: 'title', slot: 'title', rarity: 'rare', titleText: 'Frugal Legend', isNew: true },
  { id: 'title-compound', name: 'Compound Kid', description: 'Shown under your name.', price: 300, category: 'title', slot: 'title', rarity: 'rare', titleText: 'Compound Kid' },
  { id: 'title-index', name: 'Index Fund Fan', description: 'Shown under your name.', price: 300, category: 'title', slot: 'title', rarity: 'rare', titleText: 'Index Fund Fan', isNew: true },
  { id: 'title-credit', name: 'Credit Wizard', description: 'Shown under your name.', price: 400, category: 'title', slot: 'title', rarity: 'epic', titleText: 'Credit Wizard' },
  { id: 'title-debt-slayer', name: 'Debt Slayer', description: 'Shown under your name.', price: 450, category: 'title', slot: 'title', rarity: 'epic', titleText: 'Debt Slayer', isNew: true },
  { id: 'title-dividend', name: 'Dividend Hunter', description: 'Shown under your name.', price: 500, category: 'title', slot: 'title', rarity: 'epic', titleText: 'Dividend Hunter', isNew: true },
  { id: 'title-diamond', name: 'Diamond Hands', description: 'Shown under your name.', price: 600, category: 'title', slot: 'title', rarity: 'epic', titleText: 'Diamond Hands' },
  { id: 'title-unstoppable', name: 'Unstoppable', description: 'Shown under your name.', price: 800, category: 'title', slot: 'title', rarity: 'legendary', titleText: 'Unstoppable', minStreak: 30, isNew: true },
  { id: 'title-master', name: 'Money Master', description: 'Shown under your name.', price: 1500, category: 'title', slot: 'title', rarity: 'legendary', titleText: 'Money Master', minLevel: 12 },
  { id: 'title-millionaire', name: 'Future Millionaire', description: 'Shown under your name.', price: 2000, category: 'title', slot: 'title', rarity: 'legendary', titleText: 'Future Millionaire', minLevel: 15, isNew: true },
];

export const getShopItem = (id: string | null | undefined): ShopItem | undefined =>
  id ? SHOP_ITEMS.find(item => item.id === id) : undefined;
