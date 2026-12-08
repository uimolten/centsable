
"use client";

import Link from 'next/link';
import { useMemo } from 'react';
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/hooks/use-auth";
import { LayoutDashboard, LogOut, User as UserIcon, Coins, Gem, ShoppingBag } from 'lucide-react';
import { CosmeticAvatar, StreakBadge } from './cosmetics/cosmetics';
import { Card } from './ui/card';
import { LEVEL_THRESHOLDS } from '@/lib/level-config';
import { Progress } from './ui/progress';
import { formatCompactNumber } from '@/lib/utils';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from './ui/tooltip';

export function UserNav() {
  const { user, userData, signOut } = useAuth();
  const isAdmin = userData?.role === 'admin';

  const levelInfo = useMemo(() => {
    if (!userData) return { xpInCurrentLevel: 0, xpToNextLevel: 1, progressPercentage: 0 };

    const currentLevelThreshold = LEVEL_THRESHOLDS.find(t => t.level === userData.level);
    const nextLevelThreshold = LEVEL_THRESHOLDS.find(t => t.level === userData.level + 1);

    const xpForCurrentLevel = currentLevelThreshold?.totalXPNeeded ?? 0;
    const xpForNextLevel = nextLevelThreshold?.totalXPNeeded ?? userData.xp;

    const xpInCurrentLevel = userData.xp - xpForCurrentLevel;
    const xpToNextLevel = xpForNextLevel - xpForCurrentLevel;

    const progressPercentage = xpToNextLevel > 0 ? (xpInCurrentLevel / xpToNextLevel) * 100 : 100;

    return { xpInCurrentLevel, xpToNextLevel, progressPercentage };
  }, [userData?.xp, userData?.level]);

  if (!user || !userData) return null;

  const handleSignOut = () => {
    signOut();
  }

  return (
    <div className="flex items-center gap-4">
      <Card id="xp-display" className="flex items-center gap-4 p-2 bg-card/50 border-border/20 w-48">
        <Gem className="h-6 w-6 text-primary flex-shrink-0" />
        <div className="flex flex-col w-full">
          <div className="flex justify-between items-center mb-1">
            <span className="text-xs font-bold text-foreground">Level {userData.level}</span>
            <span className="text-xs text-muted-foreground">{levelInfo.xpInCurrentLevel} / {levelInfo.xpToNextLevel}</span>
          </div>
          <Progress value={levelInfo.progressPercentage} className="h-2" />
        </div>
      </Card>
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <Card id="cents-display" className="flex items-center gap-2 p-2 bg-card/50 border-border/20 cursor-default">
              <Coins className="h-6 w-6 text-yellow-400" />
              <span className="font-bold text-lg text-foreground">{formatCompactNumber(userData.cents)}</span>
            </Card>
          </TooltipTrigger>
          <TooltipContent>
            <p>{userData.cents.toLocaleString()} Cents</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <Card id="streak-display" className="hidden xl:flex items-center p-2 px-3 bg-card/50 border-border/20 cursor-default">
              <StreakBadge userData={userData} />
            </Card>
          </TooltipTrigger>
          <TooltipContent>
            <p>Day streak{(userData.streakFreezes ?? 0) > 0 ? ` · ${userData.streakFreezes} Streak Freeze${userData.streakFreezes === 1 ? '' : 's'}` : ''}</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="relative h-11 w-11 rounded-full p-0" aria-label="Open account menu">
            <CosmeticAvatar equipped={userData.equipped} photoURL={user.photoURL} name={userData.displayName} size="sm" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-56" align="end" forceMount>
          <DropdownMenuLabel className="font-normal">
            <div className="flex flex-col space-y-1">
              <p className="text-sm font-medium leading-none">{userData?.displayName ?? 'Welcome'}</p>
              <p className="text-xs leading-none text-muted-foreground">
                {user.email}
              </p>
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuItem asChild>
              <Link href="/profile"><UserIcon className="mr-2 h-4 w-4" />Profile</Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/shop"><ShoppingBag className="mr-2 h-4 w-4" />Shop</Link>
            </DropdownMenuItem>
            {isAdmin && (
              <DropdownMenuItem asChild>
                <Link href="/admin"><LayoutDashboard className="mr-2 h-4 w-4" />Admin Panel</Link>
              </DropdownMenuItem>
            )}
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={handleSignOut}>
            <LogOut className="mr-2 h-4 w-4" />
            <span>Log out</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
