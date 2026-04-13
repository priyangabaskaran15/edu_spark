import React, { useState, useEffect } from 'react';
import { Course } from '../types';
import { Star, Users, Clock, ChevronRight, Heart } from 'lucide-react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';

interface CourseCardProps {
  course: Course;
  onFavoriteToggle?: () => void;
}

export const CourseCard: React.FC<CourseCardProps> = ({ course, onFavoriteToggle }) => {
  const [isFavorite, setIsFavorite] = useState(false);

  useEffect(() => {
    const favorites = JSON.parse(localStorage.getItem('favoriteCourses') || '[]');
    setIsFavorite(favorites.includes(course.id));
  }, [course.id]);

  const toggleFavorite = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    const favorites = JSON.parse(localStorage.getItem('favoriteCourses') || '[]');
    let newFavorites;
    
    if (isFavorite) {
      newFavorites = favorites.filter((id: string) => id !== course.id);
    } else {
      newFavorites = [...favorites, course.id];
    }
    
    localStorage.setItem('favoriteCourses', JSON.stringify(newFavorites));
    setIsFavorite(!isFavorite);
    if (onFavoriteToggle) {
      onFavoriteToggle();
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -5, scale: 1.02 }}
      className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-100 dark:border-slate-700 overflow-hidden shadow-sm hover:shadow-xl transition-all group h-full relative"
    >
      <button
        onClick={toggleFavorite}
        className="absolute top-4 right-4 z-10 p-2.5 rounded-full bg-white/20 hover:bg-white/40 backdrop-blur-md border border-white/30 transition-all group/btn"
        title={isFavorite ? "Remove from favorites" : "Add to favorites"}
      >
        <Heart 
          className={`w-5 h-5 transition-colors ${
            isFavorite 
              ? 'fill-red-500 text-red-500' 
              : 'text-white group-hover/btn:text-red-500'
          }`} 
        />
      </button>

      <Link to={`/courses/${course.id}`} className="flex flex-col h-full">
        <div className="relative aspect-video overflow-hidden shrink-0">
          <img
            src={course.thumbnail}
            alt={course.title}
            className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
            referrerPolicy="no-referrer"
          />
          <div className="absolute top-4 left-4">
            <span className={`px-4 py-1.5 rounded-full text-xs font-bold backdrop-blur-md border ${
              course.difficulty === 'Beginner' ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border-emerald-500/30' :
              course.difficulty === 'Intermediate' ? 'bg-blue-500/20 text-blue-600 dark:text-blue-400 border-blue-500/30' :
              'bg-purple-500/20 text-purple-600 dark:text-purple-400 border-purple-500/30'
            }`}>
              {course.difficulty}
            </span>
          </div>
        </div>

        <div className="p-6 flex flex-col flex-1">
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/30 px-3 py-1 rounded-full uppercase tracking-wider">
              {course.category}
            </span>
            <div className="flex items-center gap-1.5 text-sm text-emerald-500 font-bold">
              <Star className="w-4 h-4 fill-current" />
              {course.rating}
            </div>
          </div>

          <h3 className="font-heading text-xl font-bold text-slate-900 dark:text-white mb-3 line-clamp-1 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors leading-tight tracking-tight">
            {course.title}
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 mb-6 line-clamp-2 flex-1 leading-relaxed">
            {course.description}
          </p>

          <div className="flex items-center gap-6 text-xs text-slate-400 dark:text-slate-500 mb-6 font-medium">
            <div className="flex items-center gap-1.5">
              <Users className="w-4 h-4 text-emerald-500" />
              {course.enrolled.toLocaleString()} Students
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-slate-500 dark:text-slate-400 uppercase tracking-wider">Progress</span>
              <span className="text-slate-900 dark:text-white">{course.progress}%</span>
            </div>
            <div className="h-2 w-full bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${course.progress}%` }}
                className="h-full bg-emerald-500 rounded-full shadow-[0_0_10px_rgba(16,185,129,0.3)]"
              />
            </div>
          </div>

          <div className="mt-6 pt-6 border-t border-slate-50 dark:border-slate-700/50 flex items-center justify-between text-emerald-600 dark:text-emerald-400 text-sm font-bold group-hover:translate-x-1 transition-transform">
            <span>Continue Learning</span>
            <ChevronRight className="w-5 h-5" />
          </div>
        </div>
      </Link>
    </motion.div>
  );
};
