import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { 
  CheckCircle2, 
  XCircle, 
  ArrowRight, 
  RotateCcw,
  Trophy,
  Sparkles
} from 'lucide-react';
import { aiService } from '../services/aiService';
import { firestoreService } from '../services/firestoreService';

interface QuizProps {
  courseId: string;
  topic: string;
  questions: any[];
  onComplete: (score: number) => void;
}

export const QuizComponent: React.FC<QuizProps> = ({ courseId, topic, questions, onComplete }) => {
  const [currentStep, setCurrentStep] = useState(0);
  const [score, setScore] = useState(0);
  const [showResult, setShowResult] = useState(false);
  const [recommendation, setRecommendation] = useState<any>(null);
  const [loadingRec, setLoadingRec] = useState(false);

  const handleAnswer = (index: number) => {
    const isCorrect = index === question.correctAnswer;
    if (isCorrect) setScore(score + 1);
    
    if (currentStep < questions.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      finishQuiz(isCorrect);
    }
  };

  const finishQuiz = async (lastIsCorrect: boolean) => {
    const finalScore = Math.round(((score + (lastIsCorrect ? 1 : 0)) / questions.length) * 100);
    setShowResult(true);
    setLoadingRec(true);
    try {
      const rec = await aiService.getAdaptiveRecommendation(finalScore, "Intermediate");
      setRecommendation(rec);
      
      // Update analytics
      await firestoreService.updateAnalytics({
        quizAccuracy: finalScore,
        completedLessons: 1 // Increment
      });

      // Update achievements
      if (finalScore > 80) {
        await firestoreService.updateAchievements(50, 1, {
          id: 'quiz_master',
          name: 'Quiz Master',
          icon: 'GraduationCap',
          description: 'Awarded for scoring over 80% on a quiz.',
          earnedAt: new Date().toISOString()
        });
      }

      onComplete(finalScore);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingRec(false);
    }
  };

  if (showResult) {
    return (
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white dark:bg-slate-800 p-8 rounded-3xl border border-black/5 dark:border-white/5 shadow-xl text-center"
      >
        <div className="w-20 h-20 bg-emerald-100 dark:bg-emerald-900/30 rounded-full flex items-center justify-center text-emerald-600 dark:text-emerald-400 mx-auto mb-6">
          <Trophy className="w-10 h-10" />
        </div>
        <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">Quiz Completed!</h2>
        <p className="text-slate-600 dark:text-slate-400 mb-8">You scored <span className="text-emerald-600 dark:text-emerald-400 font-bold">{score}/{questions.length}</span></p>
        
        {loadingRec ? (
          <div className="py-8 flex flex-col items-center gap-3 text-slate-400 dark:text-slate-500">
            <Sparkles className="w-6 h-6 animate-pulse" />
            <p className="text-xs">AI is analyzing your performance...</p>
          </div>
        ) : recommendation && (
          <div className="bg-slate-50 dark:bg-slate-900/50 p-6 rounded-2xl border border-slate-100 dark:border-slate-800 text-left mb-8">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-2 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              AI Recommendation
            </h3>
            <p className="text-sm text-slate-700 dark:text-slate-300 mb-4">{recommendation.recommendation}</p>
            <div className="p-3 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
              <p className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1">Suggested Topic</p>
              <p className="text-sm font-medium text-slate-900 dark:text-white">{recommendation.suggestedTopic}</p>
            </div>
          </div>
        )}

        <button 
          onClick={() => window.location.reload()}
          className="w-full py-4 bg-emerald-600 text-white font-bold rounded-2xl hover:bg-emerald-700 transition-all flex items-center justify-center gap-2"
        >
          Continue Learning
          <ArrowRight className="w-5 h-5" />
        </button>
      </motion.div>
    );
  }

  const question = questions[currentStep];

  return (
    <div className="bg-white dark:bg-slate-800 p-8 rounded-3xl border border-black/5 dark:border-white/5 shadow-xl">
      <div className="flex items-center justify-between mb-8">
        <span className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">Question {currentStep + 1} of {questions.length}</span>
        <div className="w-32 h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
          <div 
            className="h-full bg-emerald-500 transition-all duration-500" 
            style={{ width: `${((currentStep + 1) / questions.length) * 100}%` }} 
          />
        </div>
      </div>

      <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-8">{question.text}</h3>

      <div className="space-y-4">
        {question.options.map((option: string, i: number) => {
          const isCorrect = i === question.correctAnswer;
          return (
            <button
              key={i}
              onClick={() => handleAnswer(i)}
              className="w-full p-4 text-left bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 rounded-2xl hover:border-emerald-500 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 transition-all group"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-700 dark:text-slate-300 group-hover:text-emerald-700 dark:group-hover:text-emerald-400">{option}</span>
                <div className="w-6 h-6 rounded-full border-2 border-slate-200 dark:border-slate-700 group-hover:border-emerald-500 flex items-center justify-center">
                  <div className="w-2 h-2 bg-emerald-500 rounded-full opacity-0 group-hover:opacity-100 transition-all" />
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
