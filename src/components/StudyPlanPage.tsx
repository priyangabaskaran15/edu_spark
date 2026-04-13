import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { 
  Calendar, 
  Clock, 
  Plus, 
  Loader2, 
  CheckCircle2, 
  ChevronRight,
  Sparkles,
  Target,
  Trash2
} from 'lucide-react';
import { aiService } from '../services/aiService';
import { firestoreService } from '../services/firestoreService';
import { useAuth } from '../AuthContext';

export const StudyPlanPage = () => {
  const { user } = useAuth();
  const [plan, setPlan] = useState<any[]>([]);
  const [goal, setGoal] = useState('');
  const [availableTime, setAvailableTime] = useState('2 hours');
  const [generating, setGenerating] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchPlan();
  }, []);

  const fetchPlan = async () => {
    setLoading(true);
    try {
      const data = await firestoreService.getStudyPlan().catch(e => null);
      setPlan(data || []);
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
      const schedule = await aiService.generateStudyPlan(goal, availableTime);
      await firestoreService.saveStudyPlan(schedule);
      setGoal('');
      fetchPlan();
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Failed to generate study plan. Please check your API key.');
    } finally {
      setGenerating(false);
    }
  };

  const handleDeletePlan = async () => {
    try {
      await firestoreService.deleteStudyPlan();
      setPlan([]);
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleTask = async (dayIndex: number, taskIndex: number) => {
    try {
      const newPlan = [...plan];
      if (!newPlan[dayIndex].tasks) return;
      const task = newPlan[dayIndex].tasks[taskIndex];
      
      // If task is a string, convert it to an object with completed status
      if (typeof task === 'string') {
        newPlan[dayIndex].tasks[taskIndex] = { text: task, completed: true };
      } else {
        newPlan[dayIndex].tasks[taskIndex] = { ...task, completed: !task.completed };
      }

      // Optimistic update
      setPlan(newPlan);

      await firestoreService.saveStudyPlan(newPlan);
    } catch (err) {
      console.error(err);
      fetchPlan(); // Revert on error
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8 md:mb-12">
        <div className="space-y-2">
          <h1 className="font-heading text-4xl md:text-5xl font-extrabold text-slate-900 dark:text-white flex items-center gap-3 tracking-tight">
            <Calendar className="w-8 h-8 md:w-10 md:h-10 text-emerald-600 dark:text-emerald-400" />
            Smart Study Planner
          </h1>
          <p className="text-slate-600 dark:text-slate-400 text-base md:text-lg max-w-2xl">AI-generated weekly schedules tailored to your goals and availability.</p>
        </div>
        {plan.length > 0 && (
          <button
            onClick={handleDeletePlan}
            className="flex items-center gap-2 px-4 py-2 text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 hover:bg-red-100 dark:hover:bg-red-900/30 rounded-xl font-medium transition-colors"
          >
            <Trash2 className="w-5 h-5" />
            Delete Plan
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
        {/* Planner Sidebar */}
        <div className="lg:col-span-1">
          <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-black/5 dark:border-white/5 shadow-sm sticky top-24">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              Plan Your Week
            </h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Study Goal</label>
                <input
                  type="text"
                  value={goal}
                  onChange={(e) => setGoal(e.target.value)}
                  placeholder="e.g. Learn React Hooks"
                  className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all dark:text-white dark:placeholder-slate-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Daily Available Time</label>
                <select
                  value={availableTime}
                  onChange={(e) => setAvailableTime(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all dark:text-white"
                >
                  <option>1 hour</option>
                  <option>2 hours</option>
                  <option>3 hours</option>
                  <option>4+ hours</option>
                </select>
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
                    Generate Plan
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Schedule List */}
        <div className="lg:col-span-2 space-y-6">
          {loading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="w-10 h-10 text-emerald-600 dark:text-emerald-400 animate-spin" />
            </div>
          ) : plan.length > 0 ? (
            plan.map((dayPlan, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.05 }}
                className="bg-white dark:bg-slate-800 rounded-3xl border border-black/5 dark:border-white/5 shadow-sm overflow-hidden flex flex-col sm:flex-row"
              >
                <div className="w-full sm:w-40 bg-slate-900 dark:bg-slate-950 text-white p-6 flex flex-col items-center justify-center text-center">
                  <span className="text-xs font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500 mb-1">{dayPlan.day}</span>
                  <div className="flex items-center gap-2 text-emerald-400">
                    <Clock className="w-4 h-4" />
                    <span className="text-sm font-bold">{dayPlan.timeSlot}</span>
                  </div>
                </div>
                <div className="flex-1 p-6">
                  <div className="space-y-3">
                    {(dayPlan.tasks || []).map((task: any, j: number) => {
                      const isCompleted = typeof task === 'object' && task !== null ? !!task.completed : false;
                      const taskText = typeof task === 'object' && task !== null ? (typeof task.text === 'string' ? task.text : String(task.text || '')) : String(task || '');
                      
                      return (
                        <div 
                          key={j} 
                          onClick={() => handleToggleTask(i, j)}
                          className={`flex items-center gap-3 p-3 rounded-xl border transition-all cursor-pointer group ${
                            isCompleted 
                              ? 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-100 dark:border-emerald-900/30 opacity-70' 
                              : 'bg-slate-50 dark:bg-slate-900/50 border-slate-100 dark:border-slate-800 hover:border-emerald-200 dark:hover:border-emerald-800'
                          }`}
                        >
                          <div className={`w-5 h-5 border-2 rounded-lg flex items-center justify-center transition-all ${
                            isCompleted 
                              ? 'bg-emerald-500 border-emerald-500' 
                              : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 group-hover:border-emerald-500'
                          }`}>
                            <CheckCircle2 className={`w-3 h-3 text-white transition-all ${isCompleted ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 group-hover:text-emerald-500'}`} />
                          </div>
                          <span className={`text-sm font-medium transition-colors ${
                            isCompleted ? 'text-emerald-700 dark:text-emerald-400 line-through' : 'text-slate-700 dark:text-slate-300'
                          }`}>
                            {taskText}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </motion.div>
            ))
          ) : (
            <div className="text-center py-20 bg-white dark:bg-slate-800 rounded-3xl border border-dashed border-slate-200 dark:border-slate-700">
              <Calendar className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-4" />
              <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">No Study Plan Yet</h3>
              <p className="text-slate-500 dark:text-slate-400 max-w-xs mx-auto">Generate a weekly schedule to stay organized and achieve your learning goals.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
