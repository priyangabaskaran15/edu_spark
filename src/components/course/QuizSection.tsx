import React, { useState } from 'react';
import { Quiz } from '../../types';
import { CheckCircle2, AlertCircle, RefreshCw, Trophy, BrainCircuit, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface QuizSectionProps {
  quiz: Quiz | null;
  onGenerate?: () => void;
  isGenerating?: boolean;
}

export const QuizSection: React.FC<QuizSectionProps> = ({ quiz, onGenerate, isGenerating }) => {
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [score, setScore] = useState(0);

  if (!quiz) {
    return (
      <div className="text-center py-12 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800">
        <BrainCircuit className={`w-12 h-12 mx-auto mb-4 ${isGenerating ? 'text-emerald-500 animate-pulse' : 'text-slate-300 dark:text-slate-700'}`} />
        <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">No Quiz Available</h3>
        <p className="text-slate-500 dark:text-slate-400 mb-6 max-w-xs mx-auto">This lesson doesn't have a quiz yet. Let our AI Tutor generate one for you!</p>
        <button
          onClick={onGenerate}
          disabled={isGenerating}
          className="inline-flex items-center gap-2 px-6 py-3 bg-emerald-600 text-white font-bold rounded-xl hover:bg-emerald-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-emerald-600/20"
        >
          {isGenerating ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Generating Quiz...
            </>
          ) : (
            <>
              <RefreshCw className="w-4 h-4" />
              Generate AI Quiz
            </>
          )}
        </button>
      </div>
    );
  }

  const handleSubmit = () => {
    let currentScore = 0;
    quiz.questions.forEach((q) => {
      if (answers[q.id] === q.correctAnswer) {
        currentScore++;
      }
    });
    setScore(currentScore);
    setSubmitted(true);
  };

  const resetQuiz = () => {
    setAnswers({});
    setSubmitted(false);
    setScore(0);
  };

  return (
    <div className="space-y-8">
      {quiz.questions.map((q, idx) => (
        <div key={q.id} className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-white/5 shadow-sm">
          <h4 className="font-bold text-slate-900 dark:text-white mb-4 flex gap-3">
            <span className="text-emerald-600 dark:text-emerald-400">Q{idx + 1}.</span>
            {q.text}
          </h4>
          <div className="grid gap-3">
            {q.options.map((opt, optIdx) => {
              const isSelected = answers[q.id] === optIdx;
              const isCorrect = optIdx === q.correctAnswer;
              
              let variant = "default";
              if (submitted) {
                if (isCorrect) variant = "correct";
                else if (isSelected) variant = "incorrect";
              } else if (isSelected) {
                variant = "selected";
              }

              return (
                <div key={optIdx} className="space-y-2">
                  <button
                    onClick={() => !submitted && setAnswers({ ...answers, [q.id]: optIdx })}
                    disabled={submitted}
                    className={`w-full p-4 rounded-xl text-left border transition-all flex items-center justify-between group ${
                      variant === "correct" ? "bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-900/30 text-emerald-700 dark:text-emerald-400" :
                      variant === "incorrect" ? "bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-900/30 text-red-700 dark:text-red-400" :
                      variant === "selected" ? "bg-emerald-50 dark:bg-emerald-900/20 border-emerald-500 dark:border-emerald-500 text-emerald-700 dark:text-emerald-400" :
                      "bg-slate-50 dark:bg-slate-900/50 border-slate-100 dark:border-slate-800 hover:border-emerald-200 dark:hover:border-emerald-800 text-slate-700 dark:text-slate-300"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold border transition-colors ${
                        variant === "correct" ? "bg-emerald-500 text-white border-emerald-400" :
                        variant === "incorrect" ? "bg-red-500 text-white border-red-400" :
                        variant === "selected" ? "bg-emerald-500 text-white border-emerald-400" :
                        "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 group-hover:border-emerald-300"
                      }`}>
                        {String.fromCharCode(65 + optIdx)}
                      </span>
                      <span className="text-sm font-medium">{opt}</span>
                    </div>
                    {submitted && isCorrect && <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />}
                    {submitted && isSelected && !isCorrect && <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400" />}
                  </button>
                </div>
              );
            })}
          </div>
          {submitted && q.explanation && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              className="mt-4 p-4 bg-slate-50 dark:bg-slate-900/30 rounded-xl border border-slate-100 dark:border-slate-800"
            >
              <p className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1">Explanation</p>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{q.explanation}</p>
            </motion.div>
          )}
        </div>
      ))}

      <div className="flex flex-col items-center gap-6 pt-4">
        {!submitted ? (
          <button
            onClick={handleSubmit}
            disabled={Object.keys(answers).length < quiz.questions.length}
            className="px-8 py-3 bg-emerald-600 text-white font-bold rounded-xl hover:bg-emerald-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-emerald-600/20"
          >
            Submit Quiz
          </button>
        ) : (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-center space-y-4"
          >
            <div className="inline-flex items-center gap-3 px-6 py-3 bg-emerald-100 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400 rounded-2xl font-bold border border-emerald-200 dark:border-emerald-900/30">
              <Trophy className="w-6 h-6" />
              Your Score: {score} / {quiz.questions.length}
            </div>
            <button
              onClick={resetQuiz}
              className="flex items-center gap-2 text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors mx-auto font-medium"
            >
              <RefreshCw className="w-4 h-4" />
              Retake Quiz
            </button>
          </motion.div>
        )}
      </div>
    </div>
  );
};
