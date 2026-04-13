import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { 
  TrendingUp, 
  Clock, 
  BookOpen, 
  Target, 
  AlertCircle,
  Loader2,
  Calendar,
  CheckCircle2
} from 'lucide-react';
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell
} from 'recharts';
import { firestoreService } from '../services/firestoreService';

export const AnalyticsPage = () => {
  const [analytics, setAnalytics] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchAnalytics();
  }, []);

  const fetchAnalytics = async () => {
    setLoading(true);
    try {
      const data = await firestoreService.getAnalytics().catch(e => null);
      setAnalytics(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[calc(100vh-64px)]">
        <Loader2 className="w-10 h-10 text-emerald-600 animate-spin" />
      </div>
    );
  }

  // Mock data if no analytics yet
  const displayData = analytics || {
    totalLearningTime: 0,
    completedLessons: 0,
    quizAccuracy: 0,
    weakTopics: [],
    dailyProgress: [
      { date: 'Mon', minutes: 0 },
      { date: 'Tue', minutes: 0 },
      { date: 'Wed', minutes: 0 },
      { date: 'Thu', minutes: 0 },
      { date: 'Fri', minutes: 0 },
      { date: 'Sat', minutes: 0 },
      { date: 'Sun', minutes: 0 },
    ]
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 mb-8 md:mb-12">
        <div className="space-y-2">
          <h1 className="text-3xl md:text-4xl font-bold text-slate-900 dark:text-white flex items-center gap-3">
            <TrendingUp className="w-8 h-8 md:w-10 md:h-10 text-emerald-600 dark:text-emerald-400" />
            Learning Analytics
          </h1>
          <p className="text-slate-600 dark:text-slate-400 text-base md:text-lg max-w-2xl">Track your progress, identify strengths, and improve weak areas.</p>
        </div>
        <div className="flex items-center gap-3">
          <button 
            onClick={fetchAnalytics}
            className="flex items-center gap-2 px-6 py-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold rounded-2xl hover:bg-slate-50 dark:hover:bg-slate-700 transition-all shadow-sm active:scale-95"
          >
            <Clock className="w-5 h-5 text-emerald-600" />
            Refresh Data
          </button>
        </div>
      </div>

      {/* Stats Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8 md:mb-12">
        {[
          { icon: <Clock className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />, label: "Learning Time", value: `${displayData.totalLearningTime}m`, color: "bg-emerald-50 dark:bg-emerald-900/30" },
          { icon: <BookOpen className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />, label: "Lessons Done", value: displayData.completedLessons, color: "bg-emerald-50 dark:bg-emerald-900/30" },
          { icon: <Target className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />, label: "Quiz Accuracy", value: `${displayData.quizAccuracy}%`, color: "bg-emerald-50 dark:bg-emerald-900/30" },
          { icon: <Calendar className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />, label: "Current Streak", value: "5 Days", color: "bg-emerald-50 dark:bg-emerald-900/30" },
        ].map((stat, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            className="p-8 bg-white dark:bg-slate-800 rounded-[2rem] border border-black/5 dark:border-white/5 shadow-sm hover:shadow-md transition-all group"
          >
            <div className={`w-14 h-14 ${stat.color} rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform`}>
              {stat.icon}
            </div>
            <p className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-2">{stat.label}</p>
            <h3 className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight">{stat.value}</h3>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
        {/* Learning Activity Chart */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-800 p-8 rounded-[2rem] border border-black/5 dark:border-white/5 shadow-sm">
          <div className="flex items-center justify-between mb-10">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <TrendingUp className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
              Learning Activity
            </h2>
            <div className="flex items-center gap-2 text-xs font-bold text-slate-400 uppercase tracking-widest">
              <div className="w-3 h-3 bg-emerald-500 rounded-full" />
              Minutes Studied
            </div>
          </div>
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={displayData.dailyProgress}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" className="dark:stroke-slate-700" />
                <XAxis 
                  dataKey="date" 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fill: '#64748b', fontSize: 12, fontWeight: 600 }}
                  dy={10}
                />
                <YAxis 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fill: '#64748b', fontSize: 12, fontWeight: 600 }}
                  dx={-10}
                />
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: 'rgba(15, 23, 42, 0.9)', 
                    borderRadius: '16px', 
                    border: 'none',
                    boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)',
                    color: '#fff',
                    padding: '12px 16px'
                  }}
                  itemStyle={{ color: '#10b981', fontWeight: 700 }}
                  labelStyle={{ color: '#94a3b8', marginBottom: '4px', fontSize: '10px', fontWeight: 700, textTransform: 'uppercase' }}
                />
                <Line 
                  type="monotone" 
                  dataKey="minutes" 
                  stroke="#10b981" 
                  strokeWidth={4} 
                  dot={{ r: 6, fill: '#10b981', strokeWidth: 2, stroke: '#fff' }}
                  activeDot={{ r: 8, strokeWidth: 0 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Weak Topics & Recommendations */}
        <div className="space-y-10">
          <div className="bg-white dark:bg-slate-800 p-8 rounded-[2rem] border border-black/5 dark:border-white/5 shadow-sm">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-8 flex items-center gap-2">
              <AlertCircle className="w-6 h-6 text-red-500 dark:text-red-400" />
              Weak Topics
            </h2>
            {displayData.weakTopics.length > 0 ? (
              <div className="space-y-4">
                {displayData.weakTopics.map((topic: string, i: number) => (
                  <div key={i} className="flex items-center justify-between p-5 bg-red-50 dark:bg-red-900/20 rounded-2xl border border-red-100 dark:border-red-900/30 group hover:scale-[1.02] transition-all">
                    <span className="text-sm font-bold text-red-900 dark:text-red-400">{topic}</span>
                    <span className="text-[10px] font-bold text-red-600 dark:text-red-500 uppercase tracking-widest bg-red-100 dark:bg-red-900/40 px-2 py-1 rounded">Needs Review</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-12 bg-slate-50 dark:bg-slate-900/50 rounded-[2rem] border border-dashed border-slate-200 dark:border-slate-700">
                <div className="w-16 h-16 bg-white dark:bg-slate-800 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-sm">
                  <CheckCircle2 className="w-8 h-8 text-emerald-500 dark:text-emerald-400" />
                </div>
                <p className="text-sm font-bold text-slate-900 dark:text-white mb-1">Looking Great!</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">All topics are looking strong.</p>
              </div>
            )}
          </div>

          <div className="bg-slate-900 dark:bg-slate-950 p-8 rounded-[2rem] text-white relative overflow-hidden border border-white/5 shadow-2xl">
            <div className="relative z-10">
              <div className="w-12 h-12 bg-emerald-600 rounded-2xl flex items-center justify-center mb-6 shadow-lg shadow-emerald-600/20">
                <Target className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold mb-3 tracking-tight">Adaptive Tip</h3>
              <p className="text-slate-400 mb-8 leading-relaxed text-sm">
                Based on your recent quiz performance, we recommend spending 15 extra minutes on "Asynchronous JavaScript" today.
              </p>
              <button className="w-full py-4 bg-emerald-600 text-white font-bold rounded-2xl hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-600/20 active:scale-95">
                Review Topic
              </button>
            </div>
            <div className="absolute -right-10 -bottom-10 w-40 h-40 bg-emerald-500/10 rounded-full blur-3xl" />
          </div>
        </div>
      </div>

    </div>
  );
};
