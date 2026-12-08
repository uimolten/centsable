
"use client";

import { useParams } from 'next/navigation';
import { SavingsSorterGame } from '@/components/minigames/savings-sorter-game';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import React, { useCallback } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { BudgetBustersGame } from '@/app/minigames/budget-busters-game';
import CreditSwipeGame from '@/app/minigames/credit-swipe/page';
import dynamic from 'next/dynamic';
import { DiversifyDashGame } from '@/components/minigames/diversify-dash/diversify-dash-game';

// The 3D game pulls in three.js, so only load it when someone actually plays it.
const NestEggRunnerGame = dynamic(
  () => import('@/components/minigames/nest-egg-runner/nest-egg-runner-game').then(m => m.NestEggRunnerGame),
  { ssr: false, loading: () => <Skeleton className="h-96 w-full" /> }
);

// Memoize the game components to prevent re-renders on auth state changes
const MemoizedBudgetBusters = React.memo(BudgetBustersGame);
const MemoizedSavingsSorter = React.memo(SavingsSorterGame);
const MemoizedCreditSwipe = React.memo(CreditSwipeGame);
const MemoizedDiversifyDash = React.memo(DiversifyDashGame);


export default function MinigamePage() {
  const params = useParams();
  const gameId = params.gameId;
  const { user, loading } = useAuth();
  
  const renderGame = useCallback(() => {
    if (!user) {
      return null;
    }

    switch (gameId) {
      case 'savings-sorter':
        return <MemoizedSavingsSorter />;
      case 'budget-busters':
        // Pass only the stable UID to prevent re-renders on user object changes
        return <MemoizedBudgetBusters userId={user.uid} />;
      case 'credit-swipe':
        return <MemoizedCreditSwipe />;
      case 'diversify-dash':
        return <MemoizedDiversifyDash />;
      case 'nest-egg-runner':
        return <NestEggRunnerGame />;
      default:
        return (
          <div className="text-center">
            <h2 className="text-2xl font-bold">Game Not Found</h2>
            <p className="mt-2 text-muted-foreground">This game is either under construction or does not exist.</p>
          </div>
        );
    }
  }, [gameId, user?.uid]); // Depend only on stable values

  if (loading || !user) {
    return (
       <div className="container mx-auto py-8 px-4 sm:px-6 lg:px-8 flex flex-col items-center">
            <div className="w-full max-w-4xl">
                 <Button variant="ghost" asChild className="mb-4">
                  <Link href="/minigames"><ArrowLeft className="mr-2" /> Back to Arcade</Link>
                </Button>
                <div className="text-center">
                  <Skeleton className="h-64 w-full" />
                </div>
            </div>
       </div>
    );
  }

  return (
    <div className="container mx-auto py-8 px-4 sm:px-6 lg:px-8 flex flex-col items-center">
      <div className="w-full max-w-4xl">
        <Button variant="ghost" asChild className="mb-4">
          <Link href="/minigames"><ArrowLeft className="mr-2" /> Back to Arcade</Link>
        </Button>
        {renderGame()}
      </div>
    </div>
  );
}
