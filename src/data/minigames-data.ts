
import { PiggyBank, PieChart, CreditCard, Shuffle, Egg, LucideIcon } from 'lucide-react';

export interface Minigame {
  id: string;
  title: string;
  description: string;
  icon: LucideIcon;
  requiredUnitId: string; // which unit needs to be completed to unlock this
  isNew?: boolean;
  tag?: string; // e.g. "3D"
}

export const minigames: Minigame[] = [
  {
    id: 'savings-sorter',
    title: 'Savings Sorter',
    description: 'Quickly sort expenses into Needs and Wants to rack up points!',
    icon: PiggyBank,
    requiredUnitId: 'unit-1', // Unlocks after completing Savings unit
  },
  {
    id: 'budget-busters',
    title: 'Budget Busters',
    description: 'Handle surprise expenses before time runs out!',
    icon: PieChart,
    requiredUnitId: 'unit-2', // Unlocks after completing Budgeting unit
  },
  {
    id: 'credit-swipe',
    title: 'Credit Swipe',
    description: 'Play as a loan officer and approve or deny applications. Swipe wisely!',
    icon: CreditCard,
    requiredUnitId: 'unit-3', // Unlocks after completing Credit unit
  },
  {
    id: 'diversify-dash',
    title: 'Diversify Dash',
    description: 'Catch a balanced mix of investments and survive market crashes!',
    icon: Shuffle,
    requiredUnitId: 'unit-4', // Unlocks after completing Investing unit
    isNew: true,
  },
  {
    id: 'nest-egg-runner',
    title: 'Nest Egg Runner',
    description: 'Run from age 25 to 65 in 3D. Invest early and watch compound growth snowball!',
    icon: Egg,
    requiredUnitId: 'unit-6', // Unlocks after completing Retirement unit
    isNew: true,
    tag: '3D',
  },
];
