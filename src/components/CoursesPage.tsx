import React, { useEffect, useState } from 'react';
import { apiService } from '../services/api';
import { Course } from '../types';
import { CourseCard } from './CourseCard';
import { Search, Filter, Loader2, BookOpen, CheckCircle2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export const CoursesPage: React.FC = () => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [favorites, setFavorites] = useState<string[]>([]);

  const [seeding, setSeeding] = useState(false);
  const [seedSuccess, setSeedSuccess] = useState(false);

  const loadFavorites = () => {
    const favs = JSON.parse(localStorage.getItem('favoriteCourses') || '[]');
    setFavorites(favs);
  };

  useEffect(() => {
    loadFavorites();
  }, []);

  const handleSeed = async () => {
    setSeeding(true);
    setSeedSuccess(false);
    try {
      const response = await fetch('/api/seed', { method: 'POST' });
      if (!response.ok) throw new Error('Failed to seed');
      setSeedSuccess(true);
      setTimeout(() => {
        window.location.reload();
      }, 1500);
    } catch (err) {
      alert('Failed to seed database. Please try again.');
      console.error(err);
    } finally {
      setSeeding(false);
    }
  };

  useEffect(() => {
    const fetchCourses = async () => {
      setLoading(true);
      try {
        const data = await apiService.getCourses();
        setCourses(data);
      } catch (err) {
        setError('Failed to load courses. Please try again later.');
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    fetchCourses();
  }, []);

  const categories = ['All', 'Favorites', ...new Set(courses.map(c => c.category))];

  const filteredCourses = courses.filter(course => {
    const matchesSearch = course.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         course.description.toLowerCase().includes(searchQuery.toLowerCase());
    
    let matchesCategory = true;
    if (selectedCategory === 'Favorites') {
      matchesCategory = favorites.includes(course.id);
    } else if (selectedCategory !== 'All') {
      matchesCategory = course.category === selectedCategory;
    }
    
    return matchesSearch && matchesCategory;
  });

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 py-8 md:py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8 md:mb-12 flex flex-col md:flex-row md:items-end md:justify-between gap-6">
          <div className="flex-1 space-y-2">
            <h1 className="font-heading text-4xl md:text-5xl font-extrabold text-slate-900 dark:text-white tracking-tight">Explore Courses</h1>
            <p className="text-slate-600 dark:text-slate-400 max-w-2xl text-base md:text-lg">
              Discover a wide range of courses designed to help you master new skills and advance your career.
            </p>
          </div>
          <button
            onClick={handleSeed}
            disabled={seeding}
            className={`w-full md:w-auto px-6 py-3 text-sm font-bold rounded-xl transition-all flex items-center justify-center gap-2 shadow-sm ${
              seedSuccess ? 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800' : 
              seeding ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed border border-slate-200 dark:border-slate-700' : 
              'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
            }`}
          >
            {seeding ? <Loader2 className="w-4 h-4 animate-spin" /> : seedSuccess ? <CheckCircle2 className="w-4 h-4" /> : null}
            {seedSuccess ? 'Seeded!' : seeding ? 'Seeding...' : 'Force Re-seed'}
          </button>
        </div>

        {/* Filters & Search */}
        <div className="flex flex-col md:flex-row gap-4 mb-8 md:mb-12">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400 dark:text-slate-500" />
            <input
              type="text"
              placeholder="Search for courses, skills, or topics..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-12 pr-4 py-4 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-2xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all shadow-sm dark:text-white"
            />
          </div>
          <div className="flex items-center gap-2 overflow-x-auto pb-2 md:pb-0 no-scrollbar">
            {categories.map((category) => (
              <button
                key={category}
                onClick={() => setSelectedCategory(category)}
                className={`px-6 py-4 rounded-2xl font-semibold text-sm whitespace-nowrap transition-all border ${
                  selectedCategory === category
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-lg shadow-emerald-600/20'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:border-emerald-200 dark:hover:border-emerald-800 hover:text-emerald-600 dark:hover:text-emerald-400'
                }`}
              >
                {category}
              </button>
            ))}
          </div>
        </div>

        {/* Course Grid */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 lg:gap-8">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <div key={i} className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 overflow-hidden shadow-sm animate-pulse">
                <div className="aspect-video bg-slate-100 dark:bg-slate-700" />
                <div className="p-5 space-y-4">
                  <div className="h-4 bg-slate-100 dark:bg-slate-700 rounded w-1/4" />
                  <div className="h-6 bg-slate-100 dark:bg-slate-700 rounded w-3/4" />
                  <div className="h-4 bg-slate-100 dark:bg-slate-700 rounded w-full" />
                  <div className="h-4 bg-slate-100 dark:bg-slate-700 rounded w-2/3" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="text-center py-12 md:py-20 bg-white dark:bg-slate-800 rounded-3xl border border-red-100 dark:border-red-900/30 shadow-sm">
            <div className="w-16 h-16 bg-red-50 dark:bg-red-900/20 text-red-500 dark:text-red-400 rounded-full flex items-center justify-center mx-auto mb-4">
              <AlertCircle className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">Error Loading Courses</h3>
            <p className="text-slate-600 dark:text-slate-400 mb-6">{error}</p>
            <div className="flex justify-center gap-4">
              <button
                onClick={() => window.location.reload()}
                className="px-6 py-3 bg-emerald-600 text-white font-bold rounded-xl hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-600/20"
              >
                Try Again
              </button>
              <button
                onClick={async () => {
                  try {
                    await fetch('/api/seed', { method: 'POST' });
                    window.location.reload();
                  } catch (err) {
                    alert('Failed to seed database');
                  }
                }}
                className="px-6 py-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700 transition-all shadow-sm"
              >
                Force Seed
              </button>
            </div>
          </div>
        ) : filteredCourses.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 lg:gap-8">
            <AnimatePresence mode="popLayout">
              {filteredCourses.map((course) => (
                <CourseCard key={course.id} course={course} onFavoriteToggle={loadFavorites} />
              ))}
            </AnimatePresence>
          </div>
        ) : (
          <div className="text-center py-12 md:py-20 bg-white dark:bg-slate-800 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm">
            <div className="w-16 h-16 bg-slate-50 dark:bg-slate-900/50 text-slate-400 dark:text-slate-500 rounded-full flex items-center justify-center mx-auto mb-4">
              <BookOpen className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">No courses available</h3>
            <p className="text-slate-600 dark:text-slate-400 mb-6">
              We couldn't find any courses matching your criteria. If this is your first time, you might need to seed the database.
            </p>
            <div className="flex justify-center gap-4">
              <button
                onClick={() => window.location.reload()}
                className="px-6 py-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700 transition-all shadow-sm"
              >
                Refresh
              </button>
              <button
                onClick={handleSeed}
                disabled={seeding}
                className="px-6 py-3 bg-emerald-600 text-white font-bold rounded-xl hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-600/20 disabled:opacity-50 flex items-center gap-2"
              >
                {seeding && <Loader2 className="w-4 h-4 animate-spin" />}
                {seeding ? 'Seeding...' : 'Seed Database'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const AlertCircle = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
  </svg>
);
