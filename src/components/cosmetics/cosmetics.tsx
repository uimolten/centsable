"use client";

import Image from 'next/image';
import { Flame, Snowflake } from 'lucide-react';
import { cn } from '@/lib/utils';
import { getShopItem } from '@/data/shop-items';
import { getAppDayKey, getDisplayStreak } from '@/lib/streak';
import type { EquippedCosmetics, UserData } from '@/types/user';

const FRAME_PADDING: Record<string, string> = { sm: 'p-[2px]', md: 'p-[3px]', lg: 'p-[5px]' };

const SIZES = {
  sm: 'h-10 w-10',
  md: 'h-20 w-20',
  lg: 'h-32 w-32',
} as const;

interface CosmeticAvatarProps {
  equipped?: EquippedCosmetics;
  photoURL?: string | null;
  name?: string | null;
  size?: keyof typeof SIZES;
  className?: string;
  /** Show the default green ring when no frame is equipped. */
  defaultRing?: boolean;
}

/** A user's avatar with their equipped shop avatar and frame. */
export function CosmeticAvatar({ equipped, photoURL, name, size = 'md', className, defaultRing = true }: CosmeticAvatarProps) {
  const avatarItem = getShopItem(equipped?.avatar);
  const frameItem = getShopItem(equipped?.frame);
  const frameClass = frameItem?.className ?? (defaultRing ? 'cosmetic-frame-default' : undefined);
  const src = avatarItem?.image ?? (photoURL || null);
  const px = size === 'lg' ? 128 : size === 'md' ? 80 : 40;

  const inner = (
    <div className={cn('relative overflow-hidden rounded-full bg-[#121513] flex items-center justify-center', SIZES[size])}>
      {src ? (
        <Image src={src} alt={name ? `${name}'s avatar` : 'Avatar'} width={px} height={px} className="h-full w-full object-cover" unoptimized={!avatarItem} />
      ) : (
        <Image src="/images/centsable.svg" alt="" width={px} height={px} className="h-[55%] w-[55%]" />
      )}
    </div>
  );

  if (!frameClass) return <div className={cn('rounded-full', className)}>{inner}</div>;
  return <div className={cn('cosmetic-frame', frameClass, FRAME_PADDING[size], className)}>{inner}</div>;
}

/** Background layer for an equipped profile banner. */
export function CosmeticBanner({ bannerId, className }: { bannerId?: string | null; className?: string }) {
  const banner = getShopItem(bannerId);
  if (!banner?.className) return null;
  return (
    <div aria-hidden className={cn('absolute inset-0 pointer-events-none', className)}>
      <div className={cn('absolute inset-0', banner.className)} />
      <div className="absolute inset-0 bg-gradient-to-b from-black/10 via-black/35 to-background/95" />
    </div>
  );
}

const TITLE_STYLES = {
  common: 'border-primary/40 bg-primary/10 text-primary',
  rare: 'border-sky-400/50 bg-sky-400/10 text-sky-300',
  epic: 'border-purple-400/50 bg-purple-500/15 text-purple-200 shadow-[0_0_14px_rgba(168,85,247,0.35)]',
  legendary: 'border-yellow-400/60 bg-yellow-400/10 text-yellow-300 shadow-[0_0_16px_rgba(250,204,21,0.3)]',
} as const;

/** The equipped title shown under a username, styled by rarity. */
export function CosmeticTitle({ titleId, className }: { titleId?: string | null; className?: string }) {
  const title = getShopItem(titleId);
  if (!title?.titleText) return null;
  return (
    <span className={cn(
      'inline-flex items-center rounded-full px-3 py-0.5 text-xs font-bold uppercase tracking-widest border',
      TITLE_STYLES[title.rarity],
      className,
    )}>
      <span className={cn(title.rarity === 'legendary' && 'cosmetic-title-shimmer')}>{title.titleText}</span>
    </span>
  );
}

/** Flame badge with the live streak and any streak freezes the user owns. */
export function StreakBadge({ userData, className, showFreezes = true }: { userData: Pick<UserData, 'streak' | 'lastActiveDay' | 'streakFreezes'>; className?: string; showFreezes?: boolean }) {
  const { streak, status } = getDisplayStreak(userData, getAppDayKey());
  const freezes = userData.streakFreezes ?? 0;
  const lit = status === 'active';
  return (
    <div className={cn('flex items-center gap-1.5', className)}>
      <Flame className={cn('h-5 w-5', lit ? 'text-orange-400 fill-orange-400/40' : status === 'frozen' ? 'text-sky-300' : 'text-muted-foreground')} />
      <span className={cn('font-bold tabular-nums', lit ? 'text-foreground' : 'text-muted-foreground')}>{streak}</span>
      {showFreezes && freezes > 0 && (
        <span className="flex items-center gap-0.5 text-sky-300 text-xs font-semibold" title={`${freezes} Streak Freeze${freezes > 1 ? 's' : ''}`}>
          <Snowflake className="h-3.5 w-3.5" />{freezes}
        </span>
      )}
    </div>
  );
}
