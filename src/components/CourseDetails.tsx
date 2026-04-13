import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { apiService } from '../services/api';
import { aiService } from '../services/aiService';
import { firestoreService } from '../services/firestoreService';
import { cn } from '../lib/utils';
import { Course, Lesson, Resource, Quiz, PracticeQuestion } from '../types';
import { 
  Play, 
  FileText, 
  Download, 
  ChevronRight, 
  Clock, 
  Star, 
  Users, 
  ArrowLeft,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Link as LinkIcon,
  ExternalLink,
  BrainCircuit,
  X,
  Code,
  Eye,
  Terminal,
  RotateCcw,
  Trash2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

import { socketService } from '../services/socket';
import { VideoSection } from './course/VideoSection';
import { ResourceSection } from './course/ResourceSection';
import { QuizSection } from './course/QuizSection';
import { PracticeSection } from './course/PracticeSection';
import { CodeSection } from './course/CodeSection';

type TabType = 'video' | 'materials' | 'quiz' | 'practice' | 'code';

export const CourseDetails: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [course, setCourse] = useState<Course | null>(null);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [selectedLesson, setSelectedLesson] = useState<Lesson | null>(null);
  const [resources, setResources] = useState<Resource[]>([]);
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [practiceQuestions, setPracticeQuestions] = useState<PracticeQuestion[]>([]);
  const [codingProblem, setCodingProblem] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [liveStudents, setLiveStudents] = useState(0);
  const [activeTab, setActiveTab] = useState<TabType>('video');
  const [isGeneratingQuiz, setIsGeneratingQuiz] = useState(false);
  const [generatedQuizzes, setGeneratedQuizzes] = useState<Record<string, Quiz>>({});
  const [completedLessons, setCompletedLessons] = useState<string[]>([]);
  const [isCompleting, setIsCompleting] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  const handleCompleteLesson = async () => {
    if (!selectedLesson || !course || !id) return;
    setIsCompleting(true);
    try {
      const updated = await firestoreService.markLessonCompleted(id, selectedLesson.id);
      if (updated) {
        setCompletedLessons(updated);
        
        // Check if all lessons are completed
        if (updated.length === lessons.length) {
          // Award badge
          const badge = {
            id: `course_${id}`,
            title: `${course.title} Graduate`,
            icon: 'Trophy',
            description: `Awarded for completing all lessons in the ${course.title} course.`,
            date: new Date().toISOString(),
            courseId: id
          };
          
          // Get current achievements to update
          const achievements = await firestoreService.getAchievements().catch(e => null);
          const points = (achievements?.points || 0) + 100;
          const streak = achievements?.streak || 0;
          
          // Check if badge already exists
          const hasBadge = achievements?.badges?.some((b: any) => b.id === badge.id);
          if (!hasBadge) {
            await firestoreService.updateAchievements(points, streak, badge);
            alert(`Congratulations! You've completed the course and earned the "${badge.title}" badge!`);
          }
        }
      }
    } catch (err) {
      console.error('Failed to mark lesson as completed:', err);
    } finally {
      setIsCompleting(false);
    }
  };

  const handleResetProgress = async () => {
    if (!id) return;
    setIsResetting(true);
    try {
      await firestoreService.resetCourseProgress(id);
      setCompletedLessons([]);
      setShowResetConfirm(false);
    } catch (err) {
      console.error('Failed to reset progress:', err);
      alert('Failed to reset progress. Please try again.');
    } finally {
      setIsResetting(false);
    }
  };

  const handleGenerateQuiz = async () => {
    if (!selectedLesson || !course) return;
    
    setIsGeneratingQuiz(true);
    try {
      const generatedQuiz = await aiService.generateQuiz(
        selectedLesson.title,
        course.title,
        selectedLesson.id
      );
      setQuiz(generatedQuiz);
      setGeneratedQuizzes(prev => ({ ...prev, [selectedLesson.id]: generatedQuiz }));
    } catch (err) {
      console.error('Failed to generate quiz:', err);
      alert('Failed to generate quiz. Please try again.');
    } finally {
      setIsGeneratingQuiz(false);
    }
  };

  useEffect(() => {
    const fetchData = async () => {
      if (!id) return;
      setLoading(true);
      try {
        const [courseData, lessonsData, progressData] = await Promise.all([
          apiService.getCourseById(id),
          apiService.getLessons(id),
          firestoreService.getProgress(id)
        ]);
        setCourse(courseData);
        setLessons(lessonsData);
        if (progressData) {
          setCompletedLessons(progressData.completedLessons || []);
        }
        if (lessonsData.length > 0) {
          setSelectedLesson(lessonsData[0]);
        }
      } catch (err) {
        setError(`Failed to load course details: ${err instanceof Error ? err.message : String(err)}`);
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [id]);

  useEffect(() => {
    if (!id) return;
    
    socketService.connect();
    socketService.joinRoom(id);
    
    socketService.onStudentCount((count) => {
      setLiveStudents(count);
    });

    return () => {
      socketService.disconnect();
    };
  }, [id]);

  useEffect(() => {
    const fetchLessonData = async () => {
      console.log('fetchLessonData triggered for lesson:', selectedLesson?.id);
      if (!selectedLesson) return;

      // Check cache first
      if (generatedQuizzes[selectedLesson.id]) {
        setQuiz(generatedQuizzes[selectedLesson.id]);
      } else {
        setQuiz(null);
      }

      try {
        const [resourcesData, quizData, practiceData, codingData] = await Promise.allSettled([
          apiService.getResources(selectedLesson.id),
          apiService.getQuiz(selectedLesson.id),
          apiService.getPracticeQuestions(selectedLesson.id),
          apiService.getCodingProblem(selectedLesson.id)
        ]);

        const res = resourcesData.status === 'fulfilled' ? resourcesData.value : [];
        console.log('Fetched resources:', res);
        setResources(res);
        
        // Only set quiz if we don't have a generated one in cache
        if (!generatedQuizzes[selectedLesson.id]) {
          setQuiz(quizData.status === 'fulfilled' ? quizData.value : null);
        }
        
        setPracticeQuestions(practiceData.status === 'fulfilled' ? practiceData.value : []);
        setCodingProblem(codingData.status === 'fulfilled' ? codingData.value : null);
      } catch (err) {
        console.error('Failed to fetch lesson data:', err);
      }
    };

    fetchLessonData();
  }, [selectedLesson, generatedQuizzes]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="text-center">
          <Loader2 className="w-10 h-10 text-emerald-600 animate-spin mx-auto mb-4" />
          <p className="text-slate-600 dark:text-slate-400 font-medium">Loading course content...</p>
        </div>
      </div>
    );
  }

  if (error || !course) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-4 pt-24">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 p-10 rounded-[2.5rem] border border-red-100 dark:border-red-900/30 shadow-2xl text-center">
          <div className="w-20 h-20 bg-red-50 dark:bg-red-900/20 text-red-500 dark:text-red-400 rounded-full flex items-center justify-center mx-auto mb-6">
            <AlertCircle className="w-10 h-10" />
          </div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-3">Course Unavailable</h2>
          <p className="text-slate-600 dark:text-slate-400 mb-8 leading-relaxed">
            {error || "We couldn't find the course you're looking for. It might have been moved or deleted."}
          </p>
          <div className="flex flex-col gap-3">
            <Link
              to="/courses"
              className="inline-flex items-center justify-center gap-2 px-8 py-4 bg-emerald-600 text-white font-bold rounded-2xl hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-600/20"
            >
              <ArrowLeft className="w-5 h-5" />
              Back to Courses
            </Link>
            <button
              onClick={() => window.location.reload()}
              className="px-8 py-4 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 font-bold rounded-2xl hover:bg-slate-100 dark:hover:bg-slate-700 transition-all"
            >
              Try Again
            </button>
          </div>
        </div>
      </div>
    );
  }

  const tabs: { id: TabType; label: string; icon: any }[] = [
    { id: 'video', label: 'Video', icon: Play },
    { id: 'materials', label: 'Materials', icon: FileText },
    { id: 'quiz', label: 'Quiz', icon: BrainCircuit },
    { id: 'practice', label: 'Practice', icon: Eye },
    { id: 'code', label: 'Code', icon: Code },
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 pb-12 md:pb-20">
      {/* Hero Section */}
      <div className="bg-slate-900 dark:bg-slate-950 text-white pt-12 md:pt-20 pb-16 md:pb-24 overflow-hidden relative">
        <div className="absolute inset-0 opacity-20">
          <img src={course.thumbnail} alt="" className="w-full h-full object-cover blur-3xl" />
        </div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <Link to="/courses" className="inline-flex items-center gap-2 text-slate-400 hover:text-white transition-colors mb-6 md:mb-8 group">
            <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
            Back to Courses
          </Link>
          <div className="grid lg:grid-cols-3 gap-8 md:gap-12 items-center">
            <div className="lg:col-span-2">
              <div className="flex items-center gap-3 mb-4 md:mb-6">
                <span className="px-3 py-1 bg-emerald-500/20 text-emerald-400 text-xs font-bold rounded-full border border-emerald-500/30 uppercase tracking-wider">
                  {course.category}
                </span>
                <div className="flex items-center gap-1 text-emerald-400">
                  <Star className="w-4 h-4 fill-current" />
                  <span className="text-sm font-bold">{course.rating}</span>
                </div>
              </div>
              <h1 className="font-heading text-4xl sm:text-5xl lg:text-7xl font-extrabold mb-4 md:mb-6 leading-tight tracking-tighter">
                {course.title}
              </h1>
              <p className="text-lg sm:text-xl text-slate-300 mb-6 md:mb-8 max-w-2xl leading-relaxed">
                {course.description}
              </p>
              <div className="flex flex-wrap items-center gap-6 md:gap-8 text-sm text-slate-400">
                <div className="flex items-center gap-2">
                  <Users className="w-6 h-6 text-emerald-500" />
                  <span className="font-medium text-slate-200">{course.enrolled.toLocaleString()}</span> students
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="w-6 h-6 text-emerald-500" />
                  <span className="font-medium text-slate-200">12h</span> content
                </div>
                <div className="flex items-center gap-2 text-emerald-400">
                  <div className="w-2.5 h-2.5 bg-emerald-500 rounded-full animate-pulse" />
                  <span className="font-medium">{liveStudents}</span> online
                </div>
              </div>
            </div>
            <div className="hidden lg:block lg:col-span-1">
              <div 
                className={`aspect-[4/5] rounded-[2.5rem] overflow-hidden border border-white/10 shadow-2xl relative group ${course.introVideoUrl ? 'cursor-pointer' : ''}`}
                onClick={() => {
                  if (course.introVideoUrl) {
                    setSelectedLesson(null);
                    setActiveTab('video');
                    const element = document.getElementById('course-content');
                    element?.scrollIntoView({ behavior: 'smooth' });
                  }
                }}
              >
                <img src={course.thumbnail} alt={course.title} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-1000" />
                {course.introVideoUrl && (
                  <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                    <div className="w-20 h-20 bg-white text-emerald-600 rounded-full flex items-center justify-center shadow-2xl transform scale-90 group-hover:scale-100 transition-transform duration-300">
                      <Play className="w-10 h-10 fill-current ml-1" />
                    </div>
                  </div>
                )}
                <div className="absolute bottom-6 left-6 right-6 p-4 bg-black/40 backdrop-blur-md rounded-2xl border border-white/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                  <p className="text-xs font-bold text-white uppercase tracking-widest text-center">Watch Intro Video</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Content Grid */}
      <div id="course-content" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-12 relative z-20">
        <div className="grid lg:grid-cols-3 gap-8 items-start">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-8">
            {/* Tabs Navigation */}
            <div className="bg-white dark:bg-slate-900 p-2 rounded-2xl border border-black/5 dark:border-white/5 shadow-xl flex flex-wrap gap-1">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const isCodeTab = tab.id === 'code';
                const isProgramming = course.category.toLowerCase() === 'programming' || course.category.toLowerCase() === 'web development';
                
                if (isCodeTab && !isProgramming) return null;

                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-bold transition-all ${
                      activeTab === tab.id
                        ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/20'
                        : 'text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-emerald-600 dark:hover:text-emerald-400'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Tab Content */}
            <div className="bg-white dark:bg-slate-900 rounded-[2rem] border border-black/5 dark:border-white/5 shadow-xl overflow-hidden min-h-[500px]">
              <div className="p-8">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
                  <div>
                    <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                      {selectedLesson?.title || 'Course Overview'}
                    </h2>
                    <p className="text-sm font-medium text-slate-500 dark:text-slate-400 mt-1">
                      {activeTab.charAt(0).toUpperCase() + activeTab.slice(1)} Section
                    </p>
                  </div>
                  {selectedLesson && (
                    <span className="self-start sm:self-auto px-4 py-1.5 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-xs font-bold rounded-full uppercase tracking-wider border border-black/5 dark:border-white/5">
                      Lesson {lessons.indexOf(selectedLesson) + 1}
                    </span>
                  )}
                </div>

                {selectedLesson && (
                  <div className="mb-10 flex flex-col sm:flex-row items-center justify-between gap-4 p-6 bg-emerald-50 dark:bg-emerald-900/20 rounded-2xl border border-emerald-100 dark:border-emerald-900/30">
                    <div className="flex items-center gap-4">
                      <div className={cn(
                        "w-10 h-10 rounded-xl flex items-center justify-center shrink-0",
                        completedLessons.includes(selectedLesson.id) ? "bg-emerald-500 text-white" : "bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400"
                      )}>
                        <CheckCircle2 className="w-6 h-6" />
                      </div>
                      <div>
                        <h4 className="font-bold text-slate-900 dark:text-white">Lesson Progress</h4>
                        <p className="text-sm text-slate-600 dark:text-slate-400">
                          {completedLessons.includes(selectedLesson.id) ? "You've mastered this lesson!" : "Mark as complete when you're done."}
                        </p>
                      </div>
                    </div>
                    {!completedLessons.includes(selectedLesson.id) && (
                      <button
                        onClick={handleCompleteLesson}
                        disabled={isCompleting}
                        className="w-full sm:w-auto px-8 py-3 bg-emerald-600 text-white font-bold rounded-xl hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-600/20 disabled:opacity-50 active:scale-95"
                      >
                        {isCompleting ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Complete Lesson'}
                      </button>
                    )}
                  </div>
                )}

                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeTab + (selectedLesson?.id || '')}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.2 }}
                  >
                    {activeTab === 'video' && (
                      <VideoSection videoUrl={selectedLesson ? selectedLesson.videoUrl : course.introVideoUrl} />
                    )}
                    {activeTab === 'materials' && (
                      <ResourceSection resources={resources} />
                    )}
                    {activeTab === 'quiz' && (
                      <QuizSection 
                        quiz={quiz} 
                        onGenerate={handleGenerateQuiz}
                        isGenerating={isGeneratingQuiz}
                      />
                    )}
                    {activeTab === 'practice' && (
                      <PracticeSection questions={practiceQuestions} />
                    )}
                    {activeTab === 'code' && (
                      <CodeSection category={course.category} problem={codingProblem} />
                    )}
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          </div>

          {/* Sidebar - Lesson List */}
          <div className="space-y-6">
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-xl overflow-hidden">
              <div className="p-6 border-b border-slate-50 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/50">
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">Course Content</h3>
                <p className="text-sm text-slate-500 dark:text-slate-400">{lessons.length} Lessons</p>
              </div>
              <div className="divide-y divide-slate-50 dark:divide-slate-800">
                {course.introVideoUrl && (
                  <button
                    onClick={() => {
                      setSelectedLesson(null);
                      setActiveTab('video');
                    }}
                    className={`w-full flex items-center gap-4 p-5 text-left transition-all hover:bg-slate-50 dark:hover:bg-slate-800 ${
                      selectedLesson === null ? 'bg-emerald-50 dark:bg-emerald-900/20 border-l-4 border-emerald-500' : ''
                    }`}
                  >
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
                      selectedLesson === null 
                        ? 'bg-emerald-500 text-white' 
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                    }`}>
                      <Play className="w-4 h-4" />
                    </div>
                    <div className="flex-1">
                      <h4 className={`font-bold text-sm ${
                        selectedLesson === null ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-700 dark:text-slate-300'
                      }`}>
                        Course Introduction
                      </h4>
                      <div className="flex items-center gap-2 mt-1 text-xs text-slate-500 dark:text-slate-500">
                        <Play className="w-3 h-3" />
                        <span>Intro Video</span>
                      </div>
                    </div>
                  </button>
                )}
                {lessons.map((lesson, index) => {
                  const isCompleted = completedLessons.includes(lesson.id);
                  return (
                    <button
                      key={lesson.id}
                      onClick={() => {
                        console.log('Selecting lesson:', lesson.id);
                        setSelectedLesson(lesson);
                      }}
                      className={`w-full flex items-center gap-4 p-5 text-left transition-all hover:bg-slate-50 dark:hover:bg-slate-800 ${
                        selectedLesson?.id === lesson.id ? 'bg-emerald-50 dark:bg-emerald-900/20 border-l-4 border-emerald-500' : ''
                      }`}
                    >
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
                        isCompleted 
                          ? 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400' 
                          : selectedLesson?.id === lesson.id 
                            ? 'bg-emerald-500 text-white' 
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                      }`}>
                        {isCompleted ? (
                          <CheckCircle2 className="w-5 h-5" />
                        ) : (
                          index + 1
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className={`text-sm font-bold truncate ${
                            selectedLesson?.id === lesson.id ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-900 dark:text-slate-200'
                          }`}>
                            {lesson.title}
                          </p>
                          {isCompleted && (
                            <span className="px-1.5 py-0.5 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold rounded uppercase tracking-wider">
                              Done
                            </span>
                          )}
                        </div>
                      </div>
                      {selectedLesson?.id === lesson.id ? (
                        <Play className="w-4 h-4 text-emerald-500 fill-current" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-slate-300 dark:text-slate-600" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Progress Card */}
            <div className="bg-emerald-600 rounded-3xl p-6 text-white shadow-xl shadow-emerald-600/20">
              <div className="flex items-center justify-between mb-4">
                <h4 className="font-bold">Your Progress</h4>
                {completedLessons.length > 0 && (
                  <div className="relative">
                    <button
                      onClick={() => setShowResetConfirm(!showResetConfirm)}
                      className="p-2 hover:bg-white/10 rounded-lg transition-colors group"
                      title="Reset Progress"
                    >
                      <RotateCcw className="w-4 h-4 opacity-70 group-hover:opacity-100" />
                    </button>
                    
                    <AnimatePresence>
                      {showResetConfirm && (
                        <motion.div
                          initial={{ opacity: 0, scale: 0.9, y: 10 }}
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.9, y: 10 }}
                          className="absolute bottom-full right-0 mb-2 w-48 bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-black/5 dark:border-white/5 p-4 z-50"
                        >
                          <p className="text-xs font-bold text-slate-900 dark:text-white mb-3">Reset all progress?</p>
                          <div className="flex gap-2">
                            <button
                              onClick={handleResetProgress}
                              disabled={isResetting}
                              className="flex-1 py-2 bg-red-500 hover:bg-red-600 text-white text-[10px] font-bold rounded-lg transition-colors disabled:opacity-50"
                            >
                              {isResetting ? '...' : 'Yes, Reset'}
                            </button>
                            <button
                              onClick={() => setShowResetConfirm(false)}
                              className="flex-1 py-2 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-[10px] font-bold rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                            >
                              Cancel
                            </button>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                )}
              </div>
              <div className="space-y-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="opacity-80">Completed</span>
                  <span className="font-bold">{Math.round((completedLessons.length / lessons.length) * 100) || 0}%</span>
                </div>
                <div className="h-2 w-full bg-white/20 rounded-full overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${(completedLessons.length / lessons.length) * 100 || 0}%` }}
                    className="h-full bg-white"
                  />
                </div>
                <p className="text-xs opacity-80 leading-relaxed">
                  {completedLessons.length === lessons.length 
                    ? "Congratulations! You've completed this course." 
                    : `You've completed ${completedLessons.length} of ${lessons.length} lessons.`}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
