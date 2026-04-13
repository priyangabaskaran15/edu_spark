import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { 
  Compass, 
  Plus, 
  Loader2, 
  CheckCircle2, 
  Circle, 
  ChevronRight,
  Target,
  Sparkles,
  Trash2,
  Check
} from 'lucide-react';
import { aiService } from '../services/aiService';
import { firestoreService } from '../services/firestoreService';
import { useAuth } from '../AuthContext';

export const LearningPathPage = () => {
  const { user } = useAuth();
  const [paths, setPaths] = useState<any[]>([]);
  const [goal, setGoal] = useState('');
  const [generating, setGenerating] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchPaths();
  }, []);

  const fetchPaths = async () => {
    setLoading(true);
    try {
      const data = await firestoreService.getLearningPaths().catch(e => { console.error(e); return []; });
      setPaths(data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleGenerate = async () => {
    if (!goal.trim()) return;
    setGenerating(true);
    setError('');
    try {
      const steps = await aiService.generateLearningPath(goal);
      // Ensure steps have a status property
      const stepsWithStatus = steps.map((step: any) => ({ ...step, status: 'pending' }));
      await firestoreService.saveLearningPath(goal, stepsWithStatus);
      setGoal('');
      fetchPaths();
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Failed to generate learning path. Please check your API key.');
    } finally {
      setGenerating(false);
    }
  };

  const handleDeletePath = async (pathId: string) => {
    try {
      await firestoreService.deleteLearningPath(pathId);
      fetchPaths();
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleStep = async (pathId: string, stepIndex: number) => {
    try {
      const path = paths.find(p => p.id === pathId);
      if (!path || !path.steps) return;

      const newSteps = [...path.steps];
      newSteps[stepIndex] = {
        ...newSteps[stepIndex],
        status: newSteps[stepIndex].status === 'completed' ? 'pending' : 'completed'
      };

      // Optimistic update
      setPaths(paths.map(p => p.id === pathId ? { ...p, steps: newSteps } : p));

      await firestoreService.updateLearningPath(pathId, { steps: newSteps });
    } catch (err) {
      console.error(err);
      fetchPaths(); // Revert on error
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8 md:mb-12">
        <div className="space-y-2">
          <h1 className="font-heading text-4xl md:text-5xl font-extrabold text-slate-900 dark:text-white flex items-center gap-3 tracking-tight">
            <Compass className="w-8 h-8 md:w-10 md:h-10 text-emerald-600 dark:text-emerald-400" />
            AI Learning Paths
          </h1>
          <p className="text-slate-600 dark:text-slate-400 text-base md:text-lg max-w-2xl">Generate a personalized roadmap to master any skill.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
        {/* Generator Sidebar */}
        <div className="lg:col-span-1">
          <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-black/5 dark:border-white/5 shadow-sm sticky top-24">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              New Goal
            </h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">What do you want to learn?</label>
                <input
                  type="text"
                  value={goal}
                  onChange={(e) => setGoal(e.target.value)}
                  placeholder="e.g. Full Stack Web Dev"
                  className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all dark:text-white dark:placeholder-slate-500"
                />
              </div>
              {error && (
                <div className="p-3 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 text-sm rounded-xl border border-red-100 dark:border-red-900/30">
                  {error}
                </div>
              )}
              <button
                onClick={handleGenerate}
                disabled={generating || !goal.trim()}
                className="w-full py-3 bg-emerald-600 text-white font-bold rounded-xl hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-600/20 flex items-center justify-center gap-2 disabled:opacity-70"
              >
                {generating ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Plus className="w-5 h-5" />
                    Generate Path
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Paths List */}
        <div className="lg:col-span-2 space-y-8">
          {loading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="w-10 h-10 text-emerald-600 dark:text-emerald-400 animate-spin" />
            </div>
          ) : paths.length > 0 ? (
            paths.map((path) => {
              const completedCount = (path.steps || []).filter((s: any) => s.status === 'completed').length;
              const totalCount = (path.steps || []).length;
              const progress = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

              return (
                <motion.div
                  key={path.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-white dark:bg-slate-800 rounded-3xl border border-black/5 dark:border-white/5 shadow-sm overflow-hidden"
                >
                  <div className="p-6 bg-slate-900 dark:bg-slate-950 text-white flex flex-col gap-6">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Target className="w-6 h-6 text-emerald-400" />
                        <h3 className="text-xl font-bold">{path.goal}</h3>
                      </div>
                      <div className="flex items-center gap-4">
                        <span className="text-xs font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500">
                          {new Date(path.createdAt).toLocaleDateString()}
                        </span>
                        <button 
                          onClick={() => handleDeletePath(path.id)}
                          className="text-slate-400 hover:text-red-400 transition-colors p-1"
                          title="Delete Learning Path"
                        >
                          <Trash2 className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                    
                    {/* Progress Bar */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-sm font-medium text-slate-300">
                        <span>Overall Progress</span>
                        <span className="text-emerald-400">{progress}% ({completedCount}/{totalCount} steps)</span>
                      </div>
                      <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden">
                        <motion.div 
                          initial={{ width: 0 }}
                          animate={{ width: `${progress}%` }}
                          className="h-full bg-emerald-500 rounded-full shadow-[0_0_10px_rgba(16,185,129,0.3)]"
                        />
                      </div>
                    </div>
                  </div>
                  <div className="p-6 md:p-8">
                    <div className="relative space-y-6 before:absolute before:left-3 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-100 dark:before:bg-slate-700">
                      {(path.steps || []).map((step: any, i: number) => {
                        const isCompleted = step.status === 'completed';
                        return (
                          <div key={i} className="relative pl-12 group">
                            {/* Connecting Line Highlight */}
                            {isCompleted && i !== totalCount - 1 && (
                              <div className="absolute left-3 top-6 bottom-[-1.5rem] w-0.5 bg-emerald-500 z-0" />
                            )}
                            
                            <button 
                              onClick={() => handleToggleStep(path.id, i)}
                              className={cn(
                                "absolute left-0 top-1 w-6 h-6 border-2 rounded-full flex items-center justify-center z-10 transition-all duration-300 cursor-pointer",
                                isCompleted 
                                  ? "bg-emerald-500 border-emerald-500 scale-110 shadow-[0_0_10px_rgba(16,185,129,0.4)]" 
                                  : "bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-600 group-hover:border-emerald-500"
                              )}
                            >
                              {isCompleted ? (
                                <Check className="w-3.5 h-3.5 text-white" strokeWidth={3} />
                              ) : (
                                <Circle className="w-3.5 h-3.5 text-transparent group-hover:text-emerald-200 transition-colors" />
                              )}
                            </button>
                            
                            <div className={cn(
                              "transition-all duration-300 p-5 rounded-2xl border",
                              isCompleted 
                                ? "bg-slate-50/50 dark:bg-slate-800/30 border-transparent opacity-75" 
                                : "bg-white dark:bg-slate-800 border-slate-100 dark:border-slate-700 shadow-sm hover:shadow-md"
                            )}>
                              <div className="flex items-center gap-3 mb-2">
                                <h4 className={cn(
                                  "font-bold text-lg transition-all",
                                  isCompleted 
                                    ? "text-slate-500 dark:text-slate-400 line-through decoration-slate-400/50" 
                                    : "text-slate-900 dark:text-white"
                                )}>
                                  {step.title}
                                </h4>
                                <span className={cn(
                                  "text-[10px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider",
                                  step.level === 'Beginner' ? "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400" :
                                  step.level === 'Intermediate' ? "bg-emerald-200 dark:bg-emerald-800 text-emerald-800 dark:text-emerald-300" :
                                  "bg-emerald-300 dark:bg-emerald-700 text-emerald-900 dark:text-emerald-100",
                                  isCompleted && "opacity-50 grayscale"
                                )}>
                                  {step.level}
                                </span>
                              </div>
                              <p className={cn(
                                "text-sm leading-relaxed",
                                isCompleted 
                                  ? "text-slate-400 dark:text-slate-500" 
                                  : "text-slate-600 dark:text-slate-400"
                              )}>
                                {step.description}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </motion.div>
              );
            })
          ) : (
            <div className="text-center py-20 bg-white dark:bg-slate-800 rounded-3xl border border-dashed border-slate-200 dark:border-slate-700">
              <Compass className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-4" />
              <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">No Learning Paths Yet</h3>
              <p className="text-slate-500 dark:text-slate-400 max-w-xs mx-auto">Enter a goal on the left to generate your first AI-powered learning roadmap.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const cn = (...classes: any[]) => classes.filter(Boolean).join(' ');
