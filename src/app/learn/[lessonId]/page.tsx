

"use client";

import { callAuthed } from '@/lib/call-authed';
import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { AnimatePresence } from 'framer-motion';
import { isEqual, shuffle } from 'lodash';
import { DndProvider } from 'react-dnd';
import { HTML5Backend } from 'react-dnd-html5-backend';
import { useAuth } from '@/hooks/use-auth';
import { addXp } from '@/ai/flows/add-xp-flow';
import { updateQuestProgress } from '@/ai/flows/update-quest-progress-flow';
import { playCorrectSound, playIncorrectSound, playClickSound } from '@/lib/audio-utils';

import { getLessonData, ACCURACY_BONUS_XP } from '@/data/lessons';
import { LessonContainer } from '@/components/lesson/lesson-container';
import { IntroCard } from '@/components/lesson/intro-card';
import { MultipleChoice } from '@/components/lesson/multiple-choice';
import { LessonComplete } from '@/components/lesson/lesson-complete';
import { ConceptCard } from '@/components/lesson/concept-card';
import { FillInTheBlank } from '@/components/lesson/fill-in-the-blank';
import { TapThePairs } from '@/components/lesson/tap-the-pairs';
import { InteractiveSort } from '@/components/lesson/interactive-sort';
import { InteractiveTown } from '@/components/lesson/interactive-town';
import { GoalBuilderStep as GoalBuilderComponent } from '@/components/lesson/goal-builder-step';
import { GoalSummary } from '@/components/lesson/goal-summary';
import { ScenarioStep, InteractiveTownStep } from '@/types/lesson';

import type { Step, MultipleChoiceStep, FillInTheBlankStep, GoalBuilderStep, Lesson, SortItem as BaseSortItem, CompleteStep } from '@/types/lesson';
import { useToast } from '@/hooks/use-toast';

// This is the extended type for the component's state
type SortItem = BaseSortItem & { location: 'pool' | 'box1' | 'box2' };


const isAnswerSimilar = (userAnswer: string, correctAnswer: string): boolean => {
  const formattedUserAnswer = userAnswer.trim().toLowerCase();
  
  const correctAnswers = correctAnswer.toLowerCase().split(/(\/|,| or )/).map(s => s.trim()).filter(Boolean);

  if (correctAnswers.includes(formattedUserAnswer)) {
      return true;
  }
  
  return correctAnswers.some(correct => {
    if (
        formattedUserAnswer === `${correct}s` ||
        correct === `${formattedUserAnswer}s`
    ) {
        return true;
    }
    
    const levenshtein = (a: string, b: string): number => {
      if (a.length === 0) return b.length;
      if (b.length === 0) return a.length;
      const matrix = Array.from(Array(a.length + 1), () => Array(b.length + 1).fill(0));
      for (let i = 0; i <= a.length; i++) { matrix[i][0] = i; }
      for (let j = 0; j <= b.length; j++) { matrix[0][j] = j; }
      for (let i = 1; i <= a.length; i++) {
        for (let j = 1; j <= b.length; j++) {
          const cost = a[i - 1] === b[j - 1] ? 0 : 1;
          matrix[i][j] = Math.min(
            matrix[i - 1][j] + 1,
            matrix[i][j - 1] + 1,
            matrix[i - 1][j - 1] + cost
          );
        }
      }
      return matrix[a.length][b.length];
    };

    const distance = levenshtein(formattedUserAnswer, correct);
    const threshold = correct.length > 7 ? 2 : 1;
    return distance <= threshold;
  });
};


export default function LessonPage() {
  const params = useParams();
  const router = useRouter();
  const { user, userData, refreshUserData, triggerLevelUp } = useAuth();
  const { toast } = useToast();
  const lessonId = Array.isArray(params.lessonId) ? params.lessonId[0] : params.lessonId;
  
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [moduleIndex, setModuleIndex] = useState(0);
  const [stepIndex, setStepIndex] = useState(0);
  const [userAnswers, setUserAnswers] = useState<string[]>([]);
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);
  const [hasAnswered, setHasAnswered] = useState(false);
  const [totalContentSteps, setTotalContentSteps] = useState(0);
  const [interactiveStepsCount, setInteractiveStepsCount] = useState(0);
  const [totalIncorrectAttempts, setTotalIncorrectAttempts] = useState(0);
  const [completedSteps, setCompletedSteps] = useState(0);
  const [tryAgainCounter, setTryAgainCounter] = useState(0);
  const [incorrectAttempts, setIncorrectAttempts] = useState(0);
  const [goalData, setGoalData] = useState<Record<string, string | number>>({});
  const [lives, setLives] = useState(5);
  const [streak, setStreak] = useState(0);
  const [interactiveSortItems, setInteractiveSortItems] = useState<SortItem[]>([]);
  const [isSortIncomplete, setIsSortIncomplete] = useState(false);
  const [initialCompletionState, setInitialCompletionState] = useState<boolean | null>(null);
  const [bonusXp, setBonusXp] = useState(0);

  useEffect(() => {
    if (userData && initialCompletionState === null) {
      setInitialCompletionState(userData.completedLessons?.includes(lessonId) ?? false);
    }
  }, [userData, lessonId, initialCompletionState]);


  useEffect(() => {
    const loadedLesson = getLessonData(lessonId);
    if (loadedLesson) {
      if (user && refreshUserData && initialCompletionState === false) {
        callAuthed(updateQuestProgress, { actionType: 'start_new_lesson' }).then(() => {
            refreshUserData?.();
        });
      }
      setLesson(loadedLesson);
      const allSteps = loadedLesson.modules.reduce((acc, module) => acc + module.steps.length, 0);
      
      const lastStep = loadedLesson.modules.slice(-1)[0]?.steps.slice(-1)[0];
      const contentSteps = lastStep?.type === 'complete' ? allSteps - 1 : allSteps;
      setTotalContentSteps(contentSteps);
      
      const interactiveSteps = loadedLesson.modules.flatMap(m => m.steps).filter(s => ['multiple-choice', 'fill-in-the-blank', 'interactive-sort', 'tap-the-pairs'].includes(s.type)).length;
      setInteractiveStepsCount(interactiveSteps);

      // Set lives based on lesson length
      if (allSteps > 10) {
        setLives(5);
      } else if (allSteps > 5) {
        setLives(3);
      } else {
        setLives(2);
      }

    } else {
      // Handle lesson not found, maybe redirect
      router.push('/learn');
    }
  }, [lessonId, router, user, initialCompletionState, refreshUserData]);
  
  const currentModule = lesson?.modules[moduleIndex];
  const currentStep = currentModule?.steps[stepIndex];

  // Derived state for progress to ensure accuracy
  useEffect(() => {
    if (!lesson) return;
    
    let stepsSoFar = 0;
    for (let i = 0; i < moduleIndex; i++) {
      stepsSoFar += lesson.modules[i].steps.length;
    }
    stepsSoFar += stepIndex;
    
    setCompletedSteps(stepsSoFar);
  }, [moduleIndex, stepIndex, lesson]);

  useEffect(() => {
    if (currentStep?.type === 'interactive-sort') {
      setInteractiveSortItems(shuffle(currentStep.items).map(item => ({ ...item, location: 'pool' })));
    }
  }, [currentStep]);

  const handleLessonComplete = useCallback(async () => {
    if (!user || !lessonId || !lesson) {
        router.push(`/learn`);
        return;
    }

    if (initialCompletionState === false) {
        const isPractice = lesson.title.toLowerCase().includes('practice');
        const isQuiz = lesson.title.toLowerCase().includes('quiz');

        // Determine quest action type
        let actionType: 'complete_practice_session' | 'complete_unit' | undefined;
        if (isPractice) {
            actionType = 'complete_practice_session';
        } else if (isQuiz) {
            actionType = 'complete_unit';
        }

        // Calculate accuracy for bonus XP
        const accuracy = interactiveStepsCount > 0 ? 1 - (totalIncorrectAttempts / interactiveStepsCount) : 1;
        const earnedAccuracyBonus = accuracy >= 0.9;
        setBonusXp(earnedAccuracyBonus ? ACCURACY_BONUS_XP : 0); // Set state for UI

        try {
            // The server decides the XP and cents from the lesson data.
            const addXpPromise = callAuthed(addXp, {
                lessonId: lessonId,
                accuracyBonus: earnedAccuracyBonus,
            });

            const questUpdatePromise = actionType 
                ? callAuthed(updateQuestProgress, { actionType })
                : Promise.resolve();
            
            const [xpResult] = await Promise.all([addXpPromise, questUpdatePromise]);
            
            await refreshUserData?.();

            if(xpResult.leveledUp && xpResult.newLevel && xpResult.rewardCents) {
                triggerLevelUp({ newLevel: xpResult.newLevel, reward: xpResult.rewardCents });
            }

        } catch (error) {
            console.error('Failed to save progress or update quest', error);
            toast({
                variant: 'destructive',
                title: 'Error Saving Progress',
                description: 'Could not save your progress, but you can continue.',
            });
        }
    }
    
    router.push('/learn');
}, [lessonId, router, user, refreshUserData, toast, interactiveStepsCount, totalIncorrectAttempts, lesson, initialCompletionState, triggerLevelUp]);
  
  const goToNextStep = useCallback(async () => {
      playClickSound();
      if (stepIndex < (currentModule?.steps.length ?? 0) - 1) {
        setStepIndex(stepIndex + 1);
      } else if (moduleIndex < (lesson?.modules.length ?? 0) -1) {
        setModuleIndex(moduleIndex + 1);
        setStepIndex(0);
      }
      else {
        // This is the end of the last step, show the completion screen.
        setStepIndex(prev => prev + 1);
      }
      
      setHasAnswered(false);
      setIsCorrect(null);
      setUserAnswers([]);
      setTryAgainCounter(0);
      setIncorrectAttempts(0);
      setIsSortIncomplete(false);
  }, [currentModule?.steps.length, moduleIndex, stepIndex, lesson?.modules.length]);

  const goToPreviousStep = useCallback(() => {
    playClickSound();
    if (moduleIndex === 0 && stepIndex === 0) return;

    if (stepIndex > 0) {
      setStepIndex(stepIndex - 1);
    } else {
      const prevModuleIndex = moduleIndex - 1;
      setModuleIndex(prevModuleIndex);
      if (lesson) {
        setStepIndex(lesson.modules[prevModuleIndex].steps.length - 1);
      }
    }

    setHasAnswered(false);
    setIsCorrect(null);
    setUserAnswers([]);
    setTryAgainCounter(0);
    setIncorrectAttempts(0);
    setIsSortIncomplete(false);
  }, [moduleIndex, stepIndex, lesson]);
  
  const checkAnswer = useCallback(() => {
    if (!currentStep) return false;
    switch (currentStep.type) {
      case 'multiple-choice':
        const mcStep = currentStep as MultipleChoiceStep;
        if (Array.isArray(mcStep.correctAnswer)) {
          return isEqual(userAnswers.sort(), mcStep.correctAnswer.sort());
        }
        return userAnswers.length === 1 && userAnswers[0] === mcStep.correctAnswer;
      case 'fill-in-the-blank':
        return isAnswerSimilar(userAnswers[0] ?? '', (currentStep as FillInTheBlankStep).correctAnswer);
      case 'interactive-sort':
         // An answer is correct only if every item is in its correct box.
         // Items left in the pool automatically make it incorrect.
        return interactiveSortItems.every(item => item.location === item.correctBox);
      default:
        return false;
    }
  }, [currentStep, userAnswers, interactiveSortItems]);

  const handleCorrectAnswer = useCallback(async () => {
    playCorrectSound();
    setStreak(prev => prev + 1);
    if (!user || !refreshUserData) return;
    
    const questPromises = [];
    
    // Always update for generic step completion
    questPromises.push(callAuthed(updateQuestProgress, { actionType: 'complete_lesson_step' }));
    
    // Check if the current lesson is a quiz for the specific quiz quest
    const isQuiz = lesson?.title.toLowerCase().includes('quiz');
    if (isQuiz) {
        questPromises.push(callAuthed(updateQuestProgress, { actionType: 'complete_quiz_question' }));
    }

    await Promise.all(questPromises);
    await refreshUserData();

  }, [user, refreshUserData, lesson?.title]);

  const handleCheck = useCallback(() => {
    if (hasAnswered) return;

    const correct = checkAnswer();
    
    setHasAnswered(true);
    setIsCorrect(correct);

    if (correct) {
      handleCorrectAnswer();
    } else {
      playIncorrectSound();
      const newIncorrectAttempts = incorrectAttempts + 1;
      setIncorrectAttempts(newIncorrectAttempts);
      if (newIncorrectAttempts === 1) { // Only count the first mistake per step
          setTotalIncorrectAttempts(prev => prev + 1);
      }
      setStreak(0);
      setLives(prev => Math.max(0, prev - 1));
    }
  }, [checkAnswer, hasAnswered, incorrectAttempts, handleCorrectAnswer]);

  const handleFooterAction = useCallback(async () => {
    playClickSound();
    if (lives === 0) {
      toast({
        variant: "destructive",
        title: "Out of lives!",
        description: "Review the lesson and try again.",
      });
       router.push('/learn');
      return;
    }
    
    // Logic for the final completion screen's "Continue" button
    if (currentStep?.type === 'complete') {
        await handleLessonComplete(); // This now saves progress then navigates
        return;
    }

    if (currentStep?.type === 'interactive-sort' && interactiveSortItems.some(item => item.location === 'pool')) {
      setIsSortIncomplete(true);
      handleCheck(); // This will register as an incorrect answer
      return;
    }
    
    const isStepWithoutCheck = ['intro', 'concept', 'scenario', 'goal-summary', 'goal-builder', 'interactive-town'].includes(currentStep?.type ?? '');
    
    if (currentStep?.type === 'goal-builder') {
        const step = currentStep as GoalBuilderStep;
        if (user && refreshUserData && step.storageKey === 'item') { // Assume goal creation quest updates on first step
            callAuthed(updateQuestProgress, { actionType: 'create_goal' }).then(() => refreshUserData());
        }
        setGoalData(prev => ({...prev, [step.storageKey]: userAnswers[0]}));
        goToNextStep();
        return;
    }

    if (isStepWithoutCheck) {
      goToNextStep();
      return;
    }
    
    if (hasAnswered && isCorrect) {
      goToNextStep();
      return;
    }
    
    if (hasAnswered && isCorrect === false) {
      // User is trying again
      setHasAnswered(false);
      setIsCorrect(null);
      setIsSortIncomplete(false);
      if (currentStep?.type !== 'fill-in-the-blank' && currentStep?.type !== 'interactive-sort') {
          setUserAnswers([]);
      }
      
      if (currentStep?.type === 'tap-the-pairs' || currentStep?.type === 'interactive-sort') {
          setTryAgainCounter(count => count + 1);
      }
      return;
    }
    
    handleCheck();

  }, [currentStep, hasAnswered, isCorrect, userAnswers, goToNextStep, lives, router, toast, handleCheck, interactiveSortItems, user, refreshUserData, handleLessonComplete]);

  useEffect(() => {
    const handleKeyPress = (event: KeyboardEvent) => {
      if (event.key === 'Enter' && (event.target as HTMLElement).tagName !== 'TEXTAREA') {
        event.preventDefault(); 
        
        let isAnswerEmpty = userAnswers.length === 0 || (userAnswers.length > 0 && String(userAnswers[0]).trim() === '');
        
        // Special check for interactive-sort
        if (currentStep?.type === 'interactive-sort') {
          isAnswerEmpty = false; // It's never "empty" in the traditional sense.
        }

        const isInputBasedStep = currentStep && ['multiple-choice', 'fill-in-the-blank', 'goal-builder', 'interactive-sort'].includes(currentStep.type);
        if (isInputBasedStep && isAnswerEmpty) {
          if (currentStep?.type === 'interactive-sort') {
              if (interactiveSortItems.every(i => i.location === 'pool')) return;
          } else {
              return;
          }
        }
        
        handleFooterAction();
      }
    };
    document.addEventListener('keydown', handleKeyPress);
    return () => document.removeEventListener('keydown', handleKeyPress);
  }, [handleFooterAction, currentStep, userAnswers, interactiveSortItems]);


  if (!lesson || initialCompletionState === null) {
    return <div>Lesson not found or has ended! Redirecting...</div>;
  }
  
  const progress = !currentStep ? 100 : totalContentSteps > 0 ? (completedSteps / totalContentSteps) * 100 : 0;

  const handleSelectAnswer = (answer: string) => {
    const isCompleteAndCorrect = hasAnswered && isCorrect === true;
    if (isCompleteAndCorrect) return;

    playClickSound();
    
    // This resets the 'Try Again' state if the user changes their answer.
    if (hasAnswered && isCorrect === false) {
      setHasAnswered(false);
      setIsCorrect(null);
    }


    if (currentStep?.type === 'multiple-choice') {
      const step = currentStep as MultipleChoiceStep;
      const isMultiSelect = Array.isArray(step.correctAnswer);
      
      if (isMultiSelect) {
        setUserAnswers(prev => 
          prev.includes(answer) 
            ? prev.filter(a => a !== answer) 
            : [...prev, answer]
        );
      } else {
        setUserAnswers([answer]);
      }
    } else {
      setUserAnswers([answer]);
    }
  };
  
  const handleInteractiveComplete = (correct: boolean) => {
    const isCompleteAndCorrect = hasAnswered && isCorrect === true;
    if (isCompleteAndCorrect) return;

    setHasAnswered(true);
    setIsCorrect(correct);
    if (correct) {
      handleCorrectAnswer();
    } else {
      playIncorrectSound();
      const newIncorrectAttempts = incorrectAttempts + 1;
      setIncorrectAttempts(newIncorrectAttempts);
      if(newIncorrectAttempts === 1) { // Only count the first mistake per step
          setTotalIncorrectAttempts(prev => prev + 1);
      }
      setStreak(0);
      setLives(prev => Math.max(0, prev - 1));
    }
  };
  
  const getInstructionText = (step?: Step): string => {
    if (!step) return "Congratulations! You completed the lesson.";
    switch (step.type) {
      case 'complete':
        return "Congratulations! You completed the lesson.";
      case 'fill-in-the-blank':
        return step.question;
      case 'tap-the-pairs':
      case 'interactive-sort':
        return step.instructions;
      case 'multiple-choice':
        let questionText = step.question;
        if (Array.isArray(step.correctAnswer)) {
          questionText += " (Select all that apply)";
        }
        return questionText;
      case 'concept':
        return step.text ?? '';
      case 'intro':
          return step.text ?? '';
      case 'scenario':
        return step.text ?? '';
      case 'interactive-town':
          return step.text ?? 'Click the icons to see what your taxes fund!';
      default:
        return '';
    }
  }

  const renderStepContent = () => {
    if (!currentStep) {
        const lastStepOfLesson = lesson.modules.slice(-1)[0].steps.slice(-1)[0];
        return (
            <LessonComplete 
                step={lastStepOfLesson as any} 
                onContinue={() => handleLessonComplete()}
                isReviewMode={initialCompletionState}
                bonusXp={bonusXp}
            />
        )
    }
      
    const uniqueKey = `${moduleIndex}-${stepIndex}-${tryAgainCounter}`;
    let stepProps: any = {
      step: currentStep as any,
      onContinue: () => handleLessonComplete(), // Pass the saving function
    };

    switch (currentStep.type) {
      case 'multiple-choice':
        stepProps = { ...stepProps, userAnswers, onSelectAnswer: handleSelectAnswer, hasAnswered, isCorrect, incorrectAttempts };
        return <MultipleChoice key={uniqueKey} {...stepProps} />;
      
      case 'fill-in-the-blank':
        stepProps = { ...stepProps, userAnswer: userAnswers[0] ?? '', onAnswerChange: handleSelectAnswer, hasAnswered, isCorrect, incorrectAttempts };
        return <FillInTheBlank key={uniqueKey} {...stepProps} />;

      case 'tap-the-pairs':
        stepProps = { ...stepProps, onComplete: handleInteractiveComplete, hasAnswered, isCorrect, incorrectAttempts };
        return <TapThePairs key={uniqueKey} {...stepProps} />;

      case 'interactive-sort':
        stepProps = { ...stepProps, items: interactiveSortItems, onItemsChange: setInteractiveSortItems, hasAnswered, isCorrect, incorrectAttempts };
        return <InteractiveSort key={uniqueKey} {...stepProps} />;

      case 'interactive-town':
          stepProps = { ...stepProps, step: currentStep as InteractiveTownStep };
          return <InteractiveTown key={uniqueKey} {...stepProps} />;

      case 'goal-builder':
        stepProps = { ...stepProps, userAnswer: userAnswers[0] ?? '', onAnswerChange: handleSelectAnswer };
        return <GoalBuilderComponent key={uniqueKey} {...stepProps} />;

      case 'goal-summary':
        stepProps = { ...stepProps, goalData };
        return <GoalSummary key={uniqueKey} {...stepProps} />;

      case 'intro':
        return <IntroCard key={uniqueKey} {...stepProps} />;
      case 'concept':
        return <ConceptCard key={uniqueKey} {...stepProps} />;
      case 'scenario':
        return <ConceptCard key={uniqueKey} {...{ step: currentStep as ScenarioStep }} />;
      
      case 'complete':
        stepProps = { ...stepProps, isReviewMode: initialCompletionState, bonusXp };
        return <LessonComplete key={uniqueKey} {...stepProps} />;
        
      default: return <div>Unknown step type</div>;
    }
  };
  
  const lastStepOfLesson = lesson.modules.slice(-1)[0].steps.slice(-1)[0];
  const isFirstStep = moduleIndex === 0 && stepIndex === 0;

  return (
    <DndProvider backend={HTML5Backend}>
      <LessonContainer
        progress={progress}
        onAction={handleFooterAction}
        currentStep={currentStep ?? lastStepOfLesson}
        isCorrect={isCorrect}
        hasAnswered={hasAnswered}
        userAnswers={userAnswers}
        instructionText={getInstructionText(currentStep)}
        lives={lives}
        streak={streak}
        incorrectAttempts={incorrectAttempts}
        onBack={goToPreviousStep}
        isFirstStep={isFirstStep}
        isSortIncomplete={isSortIncomplete}
      >
        <AnimatePresence mode="wait">
          {renderStepContent()}
        </AnimatePresence>
      </LessonContainer>
    </DndProvider>
  );
}
