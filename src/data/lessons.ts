/**
 * Lesson registry shared by the lesson page and the server.
 * The server uses it to decide how much XP and how many cents a lesson is
 * worth, so those amounts never come from the browser.
 */
import type { Lesson, CompleteStep } from '@/types/lesson';
import { lessonSaving1 } from './lesson-saving-1';
import { lessonSaving2 } from './lesson-saving-2';
import { lessonSaving3 } from './lesson-saving-3';
import { lessonSaving4 } from './lesson-saving-4';
import { lessonBudgeting1 } from './lesson-budgeting-1';
import { lessonBudgeting2 } from './lesson-budgeting-2';
import { lessonBudgeting3 } from './lesson-budgeting-3';
import { lessonBudgeting4 } from './lesson-budgeting-4';
import { lessonBudgetingPractice1 } from './lesson-budgeting-practice-1';
import { lessonBudgetingPractice2 } from './lesson-budgeting-practice-2';
import { lessonBudgetingQuiz } from './lesson-budgeting-quiz';
import { lessonCredit1 } from './lesson-credit-1';
import { lessonCredit2 } from './lesson-credit-2';
import { lessonCredit3 } from './lesson-credit-3';
import { lessonCredit4 } from './lesson-credit-4';
import { lessonCredit5 } from './lesson-credit-5';
import { lessonCreditPractice1 } from './lesson-credit-practice-1';
import { lessonCreditPractice2 } from './lesson-credit-practice-2';
import { lessonCreditQuiz } from './lesson-credit-quiz';
import { lessonInvesting1 } from './lesson-investing-1';
import { lessonInvesting2 } from './lesson-investing-2';
import { lessonInvesting3 } from './lesson-investing-3';
import { lessonInvesting4 } from './lesson-investing-4';
import { lessonInvesting5 } from './lesson-investing-5';
import { lessonInvestingQuiz } from './lesson-investing-quiz';
import { lessonTaxes1 } from './lesson-taxes-1';
import { lessonTaxes2 } from './lesson-taxes-2';
import { lessonTaxes3 } from './lesson-taxes-3';
import { lessonTaxes4 } from './lesson-taxes-4';
import { lessonTaxesPractice1 } from './lesson-taxes-practice-1';
import { lessonTaxesPractice2 } from './lesson-taxes-practice-2';
import { lessonTaxesQuiz } from './lesson-taxes-quiz';
import { lessonRetirement1 } from './lesson-retirement-1';
import { lessonRetirement2 } from './lesson-retirement-2';
import { lessonRetirement3 } from './lesson-retirement-3';
import { lessonRetirement4 } from './lesson-retirement-4';
import { lessonRetirementPractice1 } from './lesson-retirement-practice-1';
import { lessonRetirementQuiz1 } from './lesson-retirement-quiz-1';
import { lessonInsurance1 } from './lesson-insurance-1';
import { lessonInsurance2 } from './lesson-insurance-2';
import { lessonInsurance3 } from './lesson-insurance-3';
import { lessonInsurance4 } from './lesson-insurance-4';
import { lessonInsurancePractice1 } from './lesson-insurance-practice-1';
import { lessonInsuranceQuiz1 } from './lesson-insurance-quiz-1';

export function getLessonData(lessonId: string): Lesson | null {
  // Savings
  if (lessonId === 's1') return lessonSaving1;
  if (lessonId === 's2') return lessonSaving2;
  if (lessonId === 's3') return lessonSaving3;
  if (lessonId === 's4') return lessonSaving4;
  
  // Budgeting
  if (lessonId === 'b1') return lessonBudgeting1;
  if (lessonId === 'b2') return lessonBudgeting2;
  if (lessonId === 'b3') return lessonBudgeting3;
  if (lessonId === 'b4') return lessonBudgeting4;
  if (lessonId === 'bp1') return lessonBudgetingPractice1;
  if (lessonId === 'bp2') return lessonBudgetingPractice2;
  if (lessonId === 'bq1') return lessonBudgetingQuiz;

  // Credit
  if (lessonId === 'c1') return lessonCredit1;
  if (lessonId === 'c2') return lessonCredit2;
  if (lessonId === 'cp1') return lessonCreditPractice1;
  if (lessonId === 'c3') return lessonCredit3;
  if (lessonId === 'c4') return lessonCredit4;
  if (lessonId === 'cp2') return lessonCreditPractice2;
  if (lessonId === 'c5') return lessonCredit5;
  if (lessonId === 'cq1') return lessonCreditQuiz;

  // Investing
  if (lessonId === 'i1') return lessonInvesting1;
  if (lessonId === 'i2') return lessonInvesting2;
  if (lessonId === 'i3') return lessonInvesting3;
  if (lessonId === 'i4') return lessonInvesting4;
  if (lessonId === 'i5') return lessonInvesting5;
  if (lessonId === 'iq1') return lessonInvestingQuiz;

  // Taxes
  if (lessonId === 't1') return lessonTaxes1;
  if (lessonId === 't2') return lessonTaxes2;
  if (lessonId === 't3') return lessonTaxes3;
  if (lessonId === 't4') return lessonTaxes4;
  if (lessonId === 'tp1') return lessonTaxesPractice1;
  if (lessonId === 'tp2') return lessonTaxesPractice2;
  if (lessonId === 'tq1') return lessonTaxesQuiz;

  // Retirement
  if (lessonId === 'r1') return lessonRetirement1;
  if (lessonId === 'r2') return lessonRetirement2;
  if (lessonId === 'r3') return lessonRetirement3;
  if (lessonId === 'r4') return lessonRetirement4;
  if (lessonId === 'rp1') return lessonRetirementPractice1;
  if (lessonId === 'rq1') return lessonRetirementQuiz1;

  // Insurance
  if (lessonId === 'ui1') return lessonInsurance1;
  if (lessonId === 'ui2') return lessonInsurance2;
  if (lessonId === 'ui3') return lessonInsurance3;
  if (lessonId === 'ui4') return lessonInsurance4;
  if (lessonId === 'uip1') return lessonInsurancePractice1;
  if (lessonId === 'uiq1') return lessonInsuranceQuiz1;


  return null;
}

/** Bonus XP for finishing a lesson with at least 90% accuracy. */
export const ACCURACY_BONUS_XP = 5;

/** The XP and cents a lesson pays on first completion, read from its final step. */
export function getLessonRewards(lessonId: string): { xp: number; cents: number } | null {
  const lesson = getLessonData(lessonId);
  const lastModule = lesson?.modules[lesson.modules.length - 1];
  const lastStep = lastModule?.steps[lastModule.steps.length - 1] as CompleteStep | undefined;
  if (!lastStep || lastStep.type !== 'complete' || !lastStep.rewards) return null;
  return { xp: lastStep.rewards.xp ?? 0, cents: lastStep.rewards.coins ?? 0 };
}
