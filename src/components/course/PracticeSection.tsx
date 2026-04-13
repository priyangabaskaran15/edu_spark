import React, { useState } from 'react';
import { PracticeQuestion } from '../../types';
import { Eye, EyeOff, BrainCircuit } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface PracticeSectionProps {
  questions: PracticeQuestion[];
}

export const PracticeSection: React.FC<PracticeSectionProps> = ({ questions }) => {
  const [showAnswers, setShowAnswers] = useState<Record<string, boolean>>({});

  if (questions.length === 0) {
    return (
      <div className="text-center py-12 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800">
        <BrainCircuit className="w-10 h-10 text-slate-300 dark:text-slate-700 mx-auto mb-3" />
        <p className="text-slate-500 dark:text-slate-400 font-medium">No practice questions available for this lesson.</p>
      </div>
    );
  }

  const toggleAnswer = (id: string) => {
    setShowAnswers({ ...showAnswers, [id]: !showAnswers[id] });
  };

  return (
    <div className="space-y-6">
      {questions.map((q, idx) => (
        <div key={q.id} className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-100 dark:border-white/5 shadow-sm overflow-hidden group">
          <div className="flex items-start justify-between gap-4 mb-4">
            <div className="flex gap-3">
              <span className="text-emerald-600 dark:text-emerald-400 font-bold">P{idx + 1}.</span>
              <p className="font-bold text-slate-900 dark:text-white leading-relaxed">{q.question}</p>
            </div>
            <button
              onClick={() => toggleAnswer(q.id)}
              className={`p-2 rounded-xl transition-all flex items-center gap-2 text-sm font-bold ${
                showAnswers[q.id] 
                  ? 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400' 
                  : 'bg-slate-100 dark:bg-slate-900/50 text-slate-500 dark:text-slate-400 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 hover:text-emerald-600 dark:hover:text-emerald-400'
              }`}
            >
              {showAnswers[q.id] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              {showAnswers[q.id] ? 'Hide Answer' : 'Show Answer'}
            </button>
          </div>
          
          <AnimatePresence>
            {showAnswers[q.id] && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden"
              >
                <div className="p-4 bg-emerald-50 dark:bg-emerald-900/20 rounded-2xl border border-emerald-100 dark:border-emerald-900/30 text-emerald-800 dark:text-emerald-300 text-sm font-medium leading-relaxed">
                  <span className="font-bold uppercase tracking-wider text-[10px] text-emerald-600 dark:text-emerald-400 mb-2 block">Correct Answer</span>
                  {q.answer}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      ))}
    </div>
  );
};
