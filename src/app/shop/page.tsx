"use client";

import { callAuthed } from '@/lib/call-authed';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { motion } from 'framer-motion';
import { Coins, Flame, Snowflake, Lock, Check, Loader2, Sparkles, ShieldCheck, Frame, Image as ImageIcon, Tag, UserRound } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { CosmeticAvatar, CosmeticBanner, CosmeticTitle } from '@/components/cosmetics/cosmetics';
import { SHOP_ITEMS, RARITY_STYLES, STREAK_FREEZE_ID, getShopItem, type ShopItem, type ShopCategory } from '@/data/shop-items';
import { purchaseShopItem, equipShopItem } from '@/ai/flows/shop-flow';
import { MAX_STREAK_FREEZES, getAppDayKey, getBestStreak, getDisplayStreak } from '@/lib/streak';
import { playClickSound, playCorrectSound } from '@/lib/audio-utils';
import type { EquippedCosmetics, UserData } from '@/types/user';

const CATEGORIES: { id: Exclude<ShopCategory, 'power-up'>; label: string; icon: typeof Frame }[] = [
  { id: 'avatar', label: 'Avatars', icon: UserRound },
  { id: 'frame', label: 'Frames', icon: Frame },
  { id: 'banner', label: 'Banners', icon: ImageIcon },
  { id: 'title', label: 'Titles', icon: Tag },
];

type ItemFilter = 'all' | 'new' | 'owned';
const FILTERS: { id: ItemFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'new', label: 'New' },
  { id: 'owned', label: 'Owned' },
];

function ItemPreview({ item }: { item: ShopItem }) {
  switch (item.category) {
    case 'avatar':
      return (
        <div className="h-20 w-20 rounded-full overflow-hidden bg-white/90 ring-2 ring-white/10">
          <Image src={item.image!} alt={item.name} width={80} height={80} className="h-full w-full object-cover" />
        </div>
      );
    case 'frame':
      return <CosmeticAvatar equipped={{ frame: item.id }} size="md" />;
    case 'banner':
      return <div className={cn('h-20 w-full rounded-lg border border-border/10', item.className)} />;
    case 'title':
      return <div className="h-20 flex items-center"><CosmeticTitle titleId={item.id} className="text-sm" /></div>;
    default:
      return null;
  }
}

function ProfilePreview({ userData, equipped, previewing }: { userData: UserData; equipped: EquippedCosmetics; previewing: ShopItem | null }) {
  return (
    <Card className="relative overflow-hidden bg-card/40 backdrop-blur-lg border-border/20">
      <CosmeticBanner bannerId={equipped.banner} />
      <div className="relative flex flex-col items-center text-center gap-3 px-6 pt-8 pb-6">
        <CosmeticAvatar equipped={equipped} photoURL={userData.photoURL} name={userData.displayName} size="lg" />
        <div>
          <div className="text-2xl font-bold font-headline">{userData.displayName || 'You'}</div>
          <div className="mt-1.5 min-h-[22px]"><CosmeticTitle titleId={equipped.title} /></div>
        </div>
        <div className="text-xs text-muted-foreground">Level {userData.level}</div>
      </div>
      <div className="relative border-t border-border/10 px-4 py-2 text-center text-xs text-muted-foreground bg-background/40">
        {previewing ? <>Previewing <span className="text-foreground font-semibold">{previewing.name}</span></> : 'Hover or tap an item to try it on'}
      </div>
    </Card>
  );
}

export default function ShopPage() {
  const { user, userData, loading } = useAuth();
  const router = useRouter();
  const { toast } = useToast();
  const [previewing, setPreviewing] = useState<ShopItem | null>(null);
  const [confirming, setConfirming] = useState<ShopItem | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [filter, setFilter] = useState<ItemFilter>('all');

  useEffect(() => {
    if (!loading && !user) router.push('/auth');
  }, [user, loading, router]);

  const owned = useMemo(() => new Set(userData?.ownedItems ?? []), [userData?.ownedItems]);
  const equipped: EquippedCosmetics = userData?.equipped ?? {};
  const previewEquipped: EquippedCosmetics = previewing?.slot ? { ...equipped, [previewing.slot]: previewing.id } : equipped;

  if (loading || !user || !userData) {
    return (
      <div className="container mx-auto py-12 px-4 sm:px-6 lg:px-8 space-y-8">
        <Skeleton className="h-12 w-48 mx-auto" />
        <div className="grid lg:grid-cols-[320px_1fr] gap-8">
          <Skeleton className="h-80 w-full rounded-xl" />
          <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-56 w-full rounded-xl" />)}</div>
        </div>
      </div>
    );
  }

  const freezeItem = getShopItem(STREAK_FREEZE_ID)!;
  const freezes = userData.streakFreezes ?? 0;
  const streakInfo = getDisplayStreak(userData, getAppDayKey());
  const bestStreak = getBestStreak(userData);
  const matchesFilter = (item: ShopItem) =>
    filter === 'all' || (filter === 'new' ? !!item.isNew : owned.has(item.id));

  const buy = async (item: ShopItem) => {
    setConfirming(null);
    setBusyId(item.id);
    try {
      const result = await callAuthed(purchaseShopItem, { itemId: item.id });
      if (result.success) {
        playCorrectSound();
        setPreviewing(null);
        toast({ title: 'Purchase complete!', description: result.message });
      } else {
        toast({ variant: 'destructive', title: "Couldn't buy that", description: result.message });
      }
    } catch {
      toast({ variant: 'destructive', title: 'Something went wrong', description: 'Please try again.' });
    } finally {
      setBusyId(null);
    }
  };

  const toggleEquip = async (item: ShopItem) => {
    if (!item.slot) return;
    playClickSound();
    setBusyId(item.id);
    const isEquipped = equipped[item.slot] === item.id;
    try {
      const result = await callAuthed(equipShopItem, { slot: item.slot, itemId: isEquipped ? null : item.id });
      if (!result.success) toast({ variant: 'destructive', title: 'Hmm', description: result.message });
    } catch {
      toast({ variant: 'destructive', title: 'Something went wrong', description: 'Please try again.' });
    } finally {
      setBusyId(null);
    }
  };

  const renderAction = (item: ShopItem) => {
    const busy = busyId === item.id;
    const isOwned = owned.has(item.id);
    const isEquipped = !!item.slot && equipped[item.slot] === item.id;
    const levelLocked = !!item.minLevel && userData.level < item.minLevel;
    const streakLocked = !!item.minStreak && bestStreak < item.minStreak;
    const affordable = userData.cents >= item.price;

    if (isOwned) {
      return (
        <Button variant={isEquipped ? 'secondary' : 'default'} className="w-full" disabled={busy} onClick={() => toggleEquip(item)}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : isEquipped ? <><Check className="mr-1.5 h-4 w-4" />Equipped</> : 'Equip'}
        </Button>
      );
    }
    if (levelLocked) {
      return <Button variant="outline" className="w-full" disabled><Lock className="mr-1.5 h-4 w-4" />Level {item.minLevel}</Button>;
    }
    if (streakLocked) {
      return (
        <Button variant="outline" className="w-full" disabled aria-label={`Needs a ${item.minStreak}-day streak. Your best is ${bestStreak}.`}>
          <Flame className="mr-1.5 h-4 w-4 text-orange-400" />{bestStreak}/{item.minStreak}-day streak
        </Button>
      );
    }
    return (
      <Button className={cn('w-full', affordable && 'shadow-glow')} disabled={busy || !affordable} onClick={() => { playClickSound(); setConfirming(item); }}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Coins className="mr-1.5 h-4 w-4" />{item.price.toLocaleString()}</>}
      </Button>
    );
  };

  return (
    <div className="container mx-auto py-12 px-4 sm:px-6 lg:px-8">
      <div className="text-center mb-10">
        <h1 className="text-4xl md:text-5xl font-bold font-headline">Shop</h1>
        <p className="mt-4 text-lg text-muted-foreground max-w-2xl mx-auto">
          Spend the Cents you earn from lessons, quests and minigames on power-ups and profile cosmetics.
        </p>
      </div>

      {/* Balance + streak */}
      <div className="grid sm:grid-cols-2 gap-4 max-w-3xl mx-auto mb-10">
        <Card className="flex items-center gap-4 p-5 bg-card/50 border-border/20">
          <div className="p-3 rounded-xl bg-yellow-400/10"><Coins className="h-8 w-8 text-yellow-400" /></div>
          <div>
            <div className="text-sm text-muted-foreground">Your balance</div>
            <div className="text-3xl font-black tabular-nums">{userData.cents.toLocaleString()} <span className="text-base font-semibold text-muted-foreground">Cents</span></div>
          </div>
        </Card>
        <Card className="flex items-center gap-4 p-5 bg-card/50 border-border/20">
          <div className="p-3 rounded-xl bg-orange-400/10"><Flame className={cn('h-8 w-8', streakInfo.status === 'active' ? 'text-orange-400 fill-orange-400/30' : 'text-orange-400/60')} /></div>
          <div>
            <div className="text-sm text-muted-foreground">Day streak</div>
            <div className="text-3xl font-black tabular-nums">{streakInfo.streak} <span className="text-base font-semibold text-muted-foreground">{streakInfo.streak === 1 ? 'day' : 'days'}</span></div>
            <div className="text-xs text-muted-foreground">
              {streakInfo.status === 'at-risk' && 'Finish a lesson or minigame today to keep it going!'}
              {streakInfo.status === 'active' && "You're active today. Nice!"}
              {streakInfo.status === 'frozen' && `Protected by ${streakInfo.freezesNeeded} Streak Freeze${streakInfo.freezesNeeded > 1 ? 's' : ''}. Play today to keep it!`}
              {(streakInfo.status === 'none' || streakInfo.status === 'broken') && 'Finish a lesson or minigame to start a streak.'}
            </div>
          </div>
        </Card>
      </div>

      {/* Featured: Streak Freeze */}
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="max-w-5xl mx-auto mb-12">
        <Card className="relative overflow-hidden border-sky-400/30 bg-gradient-to-br from-sky-500/15 via-card/60 to-card/60 p-6 md:p-8">
          <Snowflake aria-hidden className="absolute -right-8 -top-8 h-48 w-48 text-sky-300/10" />
          <div className="relative flex flex-col md:flex-row md:items-center gap-6">
            <div className="flex items-center justify-center h-20 w-20 rounded-2xl bg-sky-400/15 border border-sky-300/30 shrink-0 shadow-[0_0_30px_rgba(125,211,252,0.25)]">
              <Snowflake className="h-11 w-11 text-sky-300" />
            </div>
            <div className="flex-1 space-y-2">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-2xl font-bold font-headline">{freezeItem.name}</h2>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-sky-400/20 text-sky-200">Power-up</span>
              </div>
              <p className="text-muted-foreground">{freezeItem.description} You can hold up to {MAX_STREAK_FREEZES}.</p>
              <div className="flex items-center gap-2 pt-1" aria-label={`${freezes} of ${MAX_STREAK_FREEZES} streak freezes owned`}>
                {Array.from({ length: MAX_STREAK_FREEZES }).map((_, i) => (
                  <div key={i} className={cn('h-9 w-9 rounded-lg border flex items-center justify-center', i < freezes ? 'bg-sky-400/20 border-sky-300/60' : 'border-dashed border-border/30')}>
                    <Snowflake className={cn('h-5 w-5', i < freezes ? 'text-sky-200' : 'text-muted-foreground/30')} />
                  </div>
                ))}
                <span className="text-sm text-muted-foreground ml-1">{freezes}/{MAX_STREAK_FREEZES} equipped</span>
              </div>
            </div>
            <div className="md:w-48 shrink-0">
              {freezes >= MAX_STREAK_FREEZES ? (
                <Button variant="secondary" className="w-full" disabled><ShieldCheck className="mr-1.5 h-4 w-4" />Fully stocked</Button>
              ) : (
                <Button
                  size="lg"
                  className="w-full bg-sky-400 text-sky-950 hover:bg-sky-300 shadow-[0_0_20px_rgba(125,211,252,0.45)]"
                  disabled={busyId === freezeItem.id || userData.cents < freezeItem.price}
                  onClick={() => { playClickSound(); setConfirming(freezeItem); }}
                >
                  {busyId === freezeItem.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Coins className="mr-1.5 h-4 w-4" />{freezeItem.price}</>}
                </Button>
              )}
              {userData.cents < freezeItem.price && freezes < MAX_STREAK_FREEZES && (
                <p className="text-xs text-muted-foreground mt-2 text-center">Need {freezeItem.price - userData.cents} more Cents</p>
              )}
            </div>
          </div>
        </Card>
      </motion.div>

      {/* Cosmetics */}
      <div className="grid lg:grid-cols-[320px_1fr] gap-8 max-w-6xl mx-auto items-start">
        <div className="lg:sticky lg:top-24 space-y-3">
          <h2 className="text-xl font-bold font-headline flex items-center gap-2"><Sparkles className="h-5 w-5 text-primary" />Your Look</h2>
          <ProfilePreview userData={userData} equipped={previewEquipped} previewing={previewing} />
        </div>

        <Tabs defaultValue="avatar" onValueChange={() => setPreviewing(null)}>
          <TabsList className="w-full grid grid-cols-4 h-auto bg-card/50 border border-border/10">
            {CATEGORIES.map(c => (
              <TabsTrigger key={c.id} value={c.id} className="group py-2 gap-1.5 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                <c.icon className="h-4 w-4 hidden sm:block" />{c.label}
                {SHOP_ITEMS.some(i => i.category === c.id && i.isNew && !owned.has(i.id)) && (
                  <>
                    <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary group-data-[state=active]:bg-primary-foreground" />
                    <span className="sr-only">(new items)</span>
                  </>
                )}
              </TabsTrigger>
            ))}
          </TabsList>

          <div className="mt-4 flex items-center gap-2" role="group" aria-label="Filter items">
            {FILTERS.map(f => (
              <button
                key={f.id}
                type="button"
                aria-pressed={filter === f.id}
                onClick={() => { playClickSound(); setFilter(f.id); }}
                className={cn(
                  'rounded-full border px-3 py-1 text-xs font-semibold transition-colors',
                  filter === f.id ? 'border-primary bg-primary/15 text-primary' : 'border-border/20 text-muted-foreground hover:text-foreground hover:border-border/40',
                )}
              >
                {f.label}
              </button>
            ))}
          </div>

          {CATEGORIES.map(c => {
            const items = SHOP_ITEMS.filter(i => i.category === c.id && matchesFilter(i));
            return (
            <TabsContent key={c.id} value={c.id} className="mt-4">
              {items.length === 0 && (
                <Card className="p-8 text-center text-muted-foreground bg-card/40 border-dashed border-border/20">
                  {filter === 'owned' ? `You don't own any ${c.label.toLowerCase()} yet.` : `No new ${c.label.toLowerCase()} right now.`}
                </Card>
              )}
              <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {items.map((item, idx) => {
                  const rarity = RARITY_STYLES[item.rarity];
                  const isEquipped = !!item.slot && equipped[item.slot] === item.id;
                  const isOwned = owned.has(item.id);
                  return (
                    <motion.div key={item.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.04 }}>
                      <Card
                        className={cn(
                          'group h-full flex flex-col gap-4 p-4 bg-card/50 border-2 transition-all duration-200 cursor-pointer hover:-translate-y-0.5',
                          isEquipped ? 'border-primary/70 shadow-glow' : previewing?.id === item.id ? 'border-primary/40' : 'border-border/10 hover:border-primary/30',
                        )}
                        onMouseEnter={() => setPreviewing(item)}
                        onMouseLeave={() => setPreviewing(p => (p?.id === item.id ? null : p))}
                        onClick={() => setPreviewing(item)}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <span className={cn('text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border', rarity.text, rarity.border, rarity.bg)}>{rarity.label}</span>
                            {item.isNew && <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-primary text-primary-foreground">New</span>}
                          </div>
                          {isOwned && <span className="text-[10px] font-bold uppercase tracking-wider text-primary flex items-center gap-1"><Check className="h-3 w-3" />Owned</span>}
                        </div>
                        <div className="flex items-center justify-center min-h-[88px]"><ItemPreview item={item} /></div>
                        <div className="flex-1">
                          <div className="font-bold">{item.name}</div>
                          <div className="text-sm text-muted-foreground">{item.description}</div>
                        </div>
                        <div onClick={e => e.stopPropagation()}>{renderAction(item)}</div>
                      </Card>
                    </motion.div>
                  );
                })}
              </div>
            </TabsContent>
            );
          })}
        </Tabs>
      </div>

      <AlertDialog open={!!confirming} onOpenChange={open => !open && setConfirming(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Buy {confirming?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              This costs <span className="font-semibold text-foreground">{confirming?.price.toLocaleString()} Cents</span>. You&apos;ll have {(userData.cents - (confirming?.price ?? 0)).toLocaleString()} left.
              {confirming?.slot && ' It will be equipped right away.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => confirming && buy(confirming)}>
              <Coins className="mr-1.5 h-4 w-4" />Buy for {confirming?.price.toLocaleString()}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
