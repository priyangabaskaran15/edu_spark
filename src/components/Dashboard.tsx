import React, { useState, useEffect } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { signOut } from 'firebase/auth';
import { 
  Compass, 
  Calendar, 
  TrendingUp, 
  Zap, 
  ChevronRight, 
  Sparkles, 
  Trophy, 
  Star, 
  AlertCircle,
  LogOut,
  LayoutDashboard
} from 'lucide-react';
import { useAuth } from '../AuthContext';
import { auth } from '../firebase';
import { apiService } from '../services/api';
import { firestoreService } from '../services/firestoreService';
import { Course } from '../types';
import { CourseCard } from './CourseCard';
import { BadgeIcon } from './BadgeIcon';

export const Dashboard = () => {
  const { user, loading: authLoading } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [analytics, setAnalytics] = useState<any>(null);
  const [achievements, setAchievements] = useState<any>(null);
  const [studyPlan, setStudyPlan] = useState<any[]>([]);
  const [learningPaths, setLearningPaths] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  useEffect(() => {
    const fetchData = async () => {
      try {
        const [coursesData, analyticsData, achievementsData, studyPlanData, learningPathsData] = await Promise.all([
          apiService.getCourses().catch(e => { console.error(e); return []; }),
          firestoreService.getAnalytics().catch(e => { console.error(e); return null; }),
          firestoreService.getAchievements().catch(e => { console.error(e); return null; }),
          firestoreService.getStudyPlan().catch(e => { console.error(e); return []; }),
          firestoreService.getLearningPaths().catch(e => { console.error(e); return []; })
        ]);
        setCourses(coursesData || []);
        setAnalytics(analyticsData);
        setAchievements(achievementsData);
        setStudyPlan(studyPlanData || []);
        setLearningPaths(learningPathsData || []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    if (user) fetchData();
  }, [user]);

  if (authLoading) return null;
  if (!user) return <Navigate to="/auth" />;
  
  const enrolledCourses = courses.filter(c => c.progress > 0);
  const recommendedCourses = courses.filter(c => c.progress === 0).slice(0, 3);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
      {/* Header Section */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 mb-8 md:mb-12">
        <div className="space-y-2">
          <h1 className="font-heading text-4xl md:text-5xl font-extrabold text-slate-900 dark:text-white flex items-center gap-3 tracking-tight">
            Welcome back, {user.email?.split('@')[0]}! <span className="animate-bounce-subtle">👋</span>
          </h1>
          <p className="text-slate-600 dark:text-slate-400 text-lg">
            You've earned <span className="font-bold text-emerald-600 dark:text-emerald-400">{achievements?.points || 0}</span> points and a <span className="font-bold text-emerald-600 dark:text-emerald-400">{achievements?.streak || 0}-day</span> streak!
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <Link to="/analytics" className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-6 py-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold rounded-2xl hover:bg-slate-50 dark:hover:bg-slate-700 transition-all shadow-sm hover:shadow-md active:scale-95">
            <TrendingUp className="w-5 h-5 text-emerald-600" />
            Analytics
          </Link>
          <button 
            onClick={() => signOut(auth)}
            className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-6 py-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold rounded-2xl hover:bg-red-50 dark:hover:bg-red-900/30 hover:text-red-600 dark:hover:text-red-400 hover:border-red-100 dark:hover:border-red-900/50 transition-all shadow-sm hover:shadow-md active:scale-95"
          >
            <LogOut className="w-5 h-5" />
            Sign Out
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
        <div className="lg:col-span-2 space-y-6 lg:space-y-8">
          {/* Quick Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <Link to="/learning-path" className="flex flex-col p-6 bg-emerald-600 text-white rounded-3xl shadow-lg shadow-emerald-600/20 group hover:scale-[1.02] transition-all h-full">
              <div className="w-12 h-12 bg-white/20 rounded-2xl flex items-center justify-center mb-6 group-hover:rotate-12 transition-transform">
                <Compass className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-lg mb-1">Learning Path</h3>
              <p className="text-sm text-emerald-100 opacity-80">AI-powered roadmap</p>
            </Link>
            <Link to="/study-plan" className="flex flex-col p-6 bg-emerald-500 text-white rounded-3xl shadow-lg shadow-emerald-500/20 group hover:scale-[1.02] transition-all h-full">
              <div className="w-12 h-12 bg-white/20 rounded-2xl flex items-center justify-center mb-6 group-hover:rotate-12 transition-transform">
                <Calendar className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-lg mb-1">Study Plan</h3>
              <p className="text-sm text-emerald-100 opacity-80">Weekly schedule</p>
            </Link>
            <Link to="/analytics" className="flex flex-col p-6 bg-emerald-400 text-white rounded-3xl shadow-lg shadow-emerald-400/20 group hover:scale-[1.02] transition-all h-full">
              <div className="w-12 h-12 bg-white/20 rounded-2xl flex items-center justify-center mb-6 group-hover:rotate-12 transition-transform">
                <TrendingUp className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-lg mb-1">Analytics</h3>
              <p className="text-sm text-emerald-100 opacity-80">Track progress</p>
            </Link>
          </div>

          <div className="bg-white dark:bg-slate-800 p-8 rounded-[2rem] border border-black/5 dark:border-white/5 shadow-sm">
            <div className="flex items-center justify-between mb-8">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Zap className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
                Continue Learning
              </h2>
              <span className="text-sm font-medium text-slate-500 dark:text-slate-400">
                {enrolledCourses.length} Active Courses
              </span>
            </div>
            
            {loading ? (
              <div className="space-y-4">
                {[1, 2].map(i => <div key={i} className="h-28 bg-slate-50 dark:bg-slate-900/50 animate-pulse rounded-3xl" />)}
              </div>
            ) : enrolledCourses.length > 0 ? (
              <div className="space-y-4">
                {enrolledCourses.map((course) => (
                  <Link key={course.id} to={`/courses/${course.id}`} className="flex items-center gap-4 p-4 rounded-3xl hover:bg-slate-50 dark:hover:bg-slate-900/50 transition-all cursor-pointer group border border-transparent hover:border-slate-100 dark:hover:border-slate-700">
                    <div className="w-24 h-16 bg-slate-200 dark:bg-slate-700 rounded-2xl overflow-hidden flex-shrink-0 shadow-sm">
                      <img src={course.thumbnail} alt="" className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" referrerPolicy="no-referrer" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-bold text-slate-900 dark:text-white mb-2 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors truncate">{course.title}</h3>
                      <div className="flex items-center gap-3">
                        <div className="flex-1 h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                          <div className="h-full bg-emerald-500 rounded-full transition-all duration-1000" style={{ width: `${course.progress}%` }} />
                        </div>
                        <span className="text-xs font-bold text-slate-500 dark:text-slate-400 w-8">{course.progress}%</span>
                      </div>
                    </div>
                    <div className="w-10 h-10 rounded-full bg-slate-50 dark:bg-slate-900 flex items-center justify-center text-slate-400 group-hover:text-emerald-600 group-hover:bg-emerald-50 dark:group-hover:bg-emerald-900/30 transition-all">
                      <ChevronRight className="w-5 h-5" />
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="text-center py-12 bg-slate-50 dark:bg-slate-900/50 rounded-3xl border border-dashed border-slate-200 dark:border-slate-700">
                <div className="w-16 h-16 bg-white dark:bg-slate-800 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-sm">
                  <BookOpen className="w-8 h-8 text-slate-300 dark:text-slate-600" />
                </div>
                <p className="text-slate-500 dark:text-slate-400 font-medium mb-4">You haven't started any courses yet.</p>
                <Link to="/courses" className="inline-flex items-center gap-2 px-6 py-2.5 bg-emerald-600 text-white font-bold rounded-xl hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-600/20">
                  Browse Courses
                </Link>
              </div>
            )}
          </div>

          {/* My Learning Paths */}
          <div className="bg-white dark:bg-slate-800 p-8 rounded-[2rem] border border-black/5 dark:border-white/5 shadow-sm">
            <div className="flex items-center justify-between mb-8">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Compass className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
                My Learning Paths
              </h2>
              <Link to="/learning-path" className="text-sm font-bold text-emerald-600 dark:text-emerald-400 hover:underline">
                View All
              </Link>
            </div>
            
            {loading ? (
              <div className="space-y-4">
                {[1, 2].map(i => <div key={i} className="h-24 bg-slate-50 dark:bg-slate-900/50 animate-pulse rounded-3xl" />)}
              </div>
            ) : learningPaths.length > 0 ? (
              <div className="space-y-4">
                {learningPaths.slice(0, 3).map((path) => {
                  const completedCount = (path.steps || []).filter((s: any) => s.status === 'completed').length;
                  const totalCount = (path.steps || []).length;
                  const progress = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
                  
                  return (
                    <Link key={path.id} to="/learning-path" className="flex items-center gap-4 p-5 rounded-3xl hover:bg-slate-50 dark:hover:bg-slate-900/50 transition-all cursor-pointer group border border-transparent hover:border-slate-100 dark:hover:border-slate-700">
                      <div className="w-14 h-14 bg-emerald-100 dark:bg-emerald-900/30 rounded-2xl flex items-center justify-center text-emerald-600 dark:text-emerald-400 group-hover:scale-110 transition-transform shadow-sm shrink-0">
                        <Compass className="w-7 h-7" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-bold text-slate-900 dark:text-white mb-2 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors truncate">{path.goal}</h3>
                        <div className="flex items-center gap-3">
                          <div className="flex-1 h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                            <div className="h-full bg-emerald-500 rounded-full transition-all duration-1000" style={{ width: `${progress}%` }} />
                          </div>
                          <span className="text-xs font-bold text-slate-500 dark:text-slate-400 w-12 text-right">{completedCount}/{totalCount}</span>
                        </div>
                      </div>
                      <div className="w-10 h-10 rounded-full bg-slate-50 dark:bg-slate-900 flex items-center justify-center text-slate-400 group-hover:text-emerald-600 group-hover:bg-emerald-50 dark:group-hover:bg-emerald-900/30 transition-all shrink-0">
                        <ChevronRight className="w-5 h-5" />
                      </div>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-10 bg-slate-50 dark:bg-slate-900/50 rounded-3xl border border-dashed border-slate-200 dark:border-slate-700">
                <p className="text-slate-500 dark:text-slate-400 font-medium mb-4">You haven't generated any learning paths yet.</p>
                <Link to="/learning-path" className="inline-flex items-center gap-2 px-6 py-2.5 bg-emerald-600 text-white font-bold rounded-xl hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-600/20">
                  Generate Path
                </Link>
              </div>
            )}
          </div>

          {/* Recommended for You */}
          <div>
            <div className="flex items-center justify-between mb-8">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Sparkles className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
                AI Recommendations
              </h2>
              <Link to="/courses" className="text-sm font-bold text-emerald-600 dark:text-emerald-400 hover:underline">
                View All
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
              {recommendedCourses.map(course => (
                <CourseCard key={course.id} course={course} />
              ))}
            </div>
          </div>

          {/* Adaptive Suggestion */}
          {analytics?.quizAccuracy < 60 && analytics?.quizAccuracy > 0 && (
            <div className="bg-red-50 dark:bg-red-900/20 p-8 rounded-3xl border border-red-100 dark:border-red-900/30 flex flex-col md:flex-row items-center justify-between gap-6">
              <div className="flex items-center gap-5">
                <div className="w-14 h-14 bg-red-100 dark:bg-red-900/30 rounded-2xl flex items-center justify-center text-red-600 dark:text-red-400 shrink-0">
                  <AlertCircle className="w-8 h-8" />
                </div>
                <div>
                  <h3 className="font-bold text-lg text-red-900 dark:text-red-400 mb-1">Adaptive Suggestion</h3>
                  <p className="text-slate-700 dark:text-red-300/80">Your recent quiz performance indicates a need for review. We recommend revisiting "Basic Concepts".</p>
                </div>
              </div>
              <Link to="/courses" className="px-8 py-3 bg-red-600 text-white font-bold rounded-xl hover:bg-red-700 transition-all shadow-lg shadow-red-600/20 whitespace-nowrap active:scale-95">
                Review Now
              </Link>
            </div>
          )}
        </div>

        <div className="space-y-10">
          {/* Achievements Card */}
          <div className="bg-white dark:bg-slate-800 p-8 rounded-3xl border border-black/5 dark:border-white/5 shadow-sm">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-8 flex items-center gap-2">
              <Trophy className="w-6 h-6 text-emerald-500" />
              Achievements
            </h2>
            <div className="space-y-8">
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 bg-emerald-50 dark:bg-emerald-900/20 rounded-2xl border border-emerald-100 dark:border-emerald-900/30 text-center">
                  <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">{achievements?.points || 0}</p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-bold tracking-widest mt-1">Points</p>
                </div>
                <div className="p-4 bg-emerald-50 dark:bg-emerald-900/20 rounded-2xl border border-emerald-100 dark:border-emerald-900/30 text-center">
                  <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">{achievements?.streak || 0}</p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-bold tracking-widest mt-1">Streak</p>
                </div>
              </div>
              
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">Your Badges</h3>
                  <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">{achievements?.badges?.length || 0} Earned</span>
                </div>
                <div className="grid grid-cols-4 gap-3">
                  {achievements?.badges?.map((badge: any, i: number) => (
                    <div key={i} className="aspect-square bg-slate-50 dark:bg-slate-900/50 rounded-xl flex items-center justify-center border border-slate-100 dark:border-slate-700 group relative cursor-help hover:border-emerald-200 dark:hover:border-emerald-800 transition-all" title={badge.title}>
                      <BadgeIcon icon={badge.icon} className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
                      <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-1.5 bg-slate-900 dark:bg-slate-700 text-white text-[10px] rounded-lg opacity-0 group-hover:opacity-100 transition-opacity shadow-xl whitespace-nowrap z-10 pointer-events-none border border-white/10">
                        {badge.title}
                      </div>
                    </div>
                  )) || (
                    <div className="col-span-4 text-center py-6 text-xs text-slate-400 italic bg-slate-50 dark:bg-slate-900/30 rounded-xl border border-dashed border-slate-200 dark:border-slate-700">
                      Start learning to earn badges!
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Today's Schedule */}
          <div className="bg-white dark:bg-slate-800 p-8 rounded-3xl border border-black/5 dark:border-white/5 shadow-sm">
            <div className="flex items-center justify-between mb-8">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Calendar className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
                Today's Plan
              </h2>
              <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">
                {new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
              </span>
            </div>
            {studyPlan.length > 0 ? (
              <div className="space-y-3">
                {(studyPlan[0].tasks || []).slice(0, 3).map((task: any, i: number) => {
                  const taskText = typeof task === 'object' && task !== null ? (typeof task.text === 'string' ? task.text : String(task.text || '')) : String(task || '');
                  return (
                    <div key={i} className="flex items-center gap-4 p-4 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-100 dark:border-slate-700 hover:border-emerald-200 dark:hover:border-emerald-800 transition-all group">
                      <div className="w-2.5 h-2.5 bg-emerald-500 rounded-full group-hover:scale-125 transition-transform" />
                      <span className="text-sm font-bold text-slate-700 dark:text-slate-200">{taskText}</span>
                    </div>
                  );
                })}
                <Link to="/study-plan" className="flex items-center justify-center gap-2 w-full py-3 text-sm font-bold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 rounded-xl transition-all mt-4">
                  View Full Schedule
                  <ChevronRight className="w-4 h-4" />
                </Link>
              </div>
            ) : (
              <div className="text-center py-10 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700">
                <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">No tasks planned for today.</p>
                <Link to="/study-plan" className="inline-flex items-center gap-2 px-6 py-2 bg-emerald-600/10 text-emerald-600 dark:text-emerald-400 font-bold rounded-xl hover:bg-emerald-600/20 transition-all">
                  Create Plan
                </Link>
              </div>
            )}
          </div>

          {/* AI Tutor Promo */}
          <div className="bg-slate-900 dark:bg-slate-950 rounded-3xl p-8 text-white relative overflow-hidden border border-white/5 shadow-2xl">
            <div className="relative z-10">
              <div className="w-12 h-12 bg-emerald-600 rounded-2xl flex items-center justify-center mb-6 shadow-lg shadow-emerald-600/20">
                <Sparkles className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold mb-3 tracking-tight">Need Help?</h3>
              <p className="text-slate-400 mb-8 leading-relaxed">Our AI Tutor is available 24/7 to help you with your studies and explain complex concepts.</p>
              <button 
                onClick={() => window.dispatchEvent(new CustomEvent('open-ai-chat'))}
                className="w-full py-4 bg-emerald-600 text-white font-bold rounded-2xl hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-600/20 active:scale-95"
              >
                Chat with AI Tutor
              </button>
            </div>
            {/* Decorative elements */}
            <div className="absolute -right-10 -bottom-10 w-40 h-40 bg-emerald-500/10 rounded-full blur-3xl" />
            <div className="absolute -left-10 -top-10 w-40 h-40 bg-emerald-500/5 rounded-full blur-3xl" />
          </div>
        </div>
      </div>
    </div>
  );
};

const BookOpen = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>
);
