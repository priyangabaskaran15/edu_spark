import React, { useState, useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { Trophy, Award, User, Mail, Star, Calendar, ShieldCheck, Edit2, Save, X as CloseIcon, Camera, Loader2 } from 'lucide-react';
import { useAuth } from '../AuthContext';
import { firestoreService } from '../services/firestoreService';
import { BadgeIcon } from './BadgeIcon';
import { updateProfile } from 'firebase/auth';
import { auth } from '../firebase';
import { motion, AnimatePresence } from 'motion/react';

export const ProfilePage = () => {
  const { user, updateUser } = useAuth();
  const [achievements, setAchievements] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [newName, setNewName] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setNewName(user.displayName || '');
    }
  }, [user]);

  useEffect(() => {
    const fetchAchievements = async () => {
      try {
        const data = await firestoreService.getAchievements().catch(e => null);
        setAchievements(data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    if (user) fetchAchievements();
  }, [user]);

  const handleSaveProfile = async () => {
    if (!auth.currentUser) return;
    setIsSaving(true);
    setError(null);
    try {
      await updateProfile(auth.currentUser, {
        displayName: newName
      });
      
      // Force reload to get the latest user data
      await auth.currentUser.reload();
      updateUser(auth.currentUser);
      
      setIsEditing(false);
    } catch (err) {
      console.error('Failed to update profile:', err);
      setError('Failed to update profile. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  if (!user) return <Navigate to="/auth" />;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
      <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] border border-black/5 dark:border-white/5 shadow-xl overflow-hidden">
        {/* Banner */}
        <div className="h-32 md:h-48 bg-gradient-to-r from-emerald-600 to-emerald-400 relative overflow-hidden">
          <div className="absolute inset-0 opacity-20 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-from)_0%,_transparent_70%)] from-white" />
        </div>
        
        <div className="px-6 sm:px-12 pb-8 md:pb-12">
          {/* Profile Header */}
          <div className="relative -mt-16 md:-mt-20 mb-8 md:mb-12 flex flex-col items-center md:flex-row md:items-end justify-between gap-6 md:gap-8">
            <div className="flex flex-col items-center md:flex-row md:items-end gap-8 text-center md:text-left">
              <div className="relative group">
                <div className="relative">
                  {user.photoURL ? (
                    <img 
                      src={user.photoURL} 
                      alt="" 
                      className="w-40 h-40 rounded-[2.5rem] border-8 border-white dark:border-slate-800 shadow-2xl object-cover" 
                      referrerPolicy="no-referrer" 
                    />
                  ) : (
                    <div className="w-40 h-40 rounded-[2.5rem] bg-emerald-100 dark:bg-emerald-900 border-8 border-white dark:border-slate-800 shadow-2xl flex items-center justify-center text-emerald-700 dark:text-emerald-300 text-5xl font-bold">
                      {user.email?.[0].toUpperCase()}
                    </div>
                  )}
                  <div className="absolute -bottom-2 -right-2 w-12 h-12 bg-emerald-500 border-4 border-white dark:border-slate-800 rounded-2xl flex items-center justify-center text-white shadow-lg">
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                </div>
              </div>
              
              <div className="pb-2">
                {isEditing ? (
                  <div className="space-y-3">
                    <input
                      type="text"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      className="text-3xl font-bold text-slate-900 dark:text-white bg-slate-50 dark:bg-slate-900 border-2 border-emerald-500 rounded-2xl px-4 py-2 focus:outline-none w-full max-w-md"
                      placeholder="Enter your name"
                      autoFocus
                    />
                    {error && <p className="text-red-500 text-sm font-medium">{error}</p>}
                  </div>
                ) : (
                  <h1 className="text-4xl font-bold text-slate-900 dark:text-white mb-3 tracking-tight">
                    {user.displayName || user.email?.split('@')[0]}
                  </h1>
                )}
                <div className="flex flex-wrap items-center justify-center md:justify-start gap-4 text-slate-500 dark:text-slate-400">
                  <div className="flex items-center gap-2 text-sm font-medium">
                    <Mail className="w-4 h-4 text-emerald-500" />
                    {user.email}
                  </div>
                  <div className="h-4 w-px bg-slate-200 dark:bg-slate-700 hidden sm:block" />
                  <div className="flex items-center gap-2 text-sm font-medium">
                    <Calendar className="w-4 h-4 text-emerald-500" />
                    Joined March 2026
                  </div>
                </div>
              </div>
            </div>
            
            <div className="flex items-center gap-3 w-full md:w-auto">
              {isEditing ? (
                <>
                  <button 
                    onClick={handleSaveProfile}
                    disabled={isSaving}
                    className="flex-1 md:flex-none flex items-center justify-center gap-2 px-8 py-4 bg-emerald-600 text-white font-bold rounded-2xl hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-600/20 active:scale-95 disabled:opacity-50"
                  >
                    {isSaving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
                    Save Changes
                  </button>
                  <button 
                    onClick={() => {
                      setIsEditing(false);
                      setNewName(user.displayName || '');
                    }}
                    className="flex items-center justify-center p-4 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 font-bold rounded-2xl hover:bg-slate-200 dark:hover:bg-slate-600 transition-all active:scale-95"
                  >
                    <CloseIcon className="w-5 h-5" />
                  </button>
                </>
              ) : (
                <button 
                  onClick={() => setIsEditing(true)}
                  className="w-full md:w-auto flex items-center justify-center gap-2 px-8 py-4 bg-white dark:bg-slate-700 text-slate-900 dark:text-white font-bold rounded-2xl border border-slate-200 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-600 transition-all shadow-sm active:scale-95"
                >
                  <Edit2 className="w-5 h-5 text-emerald-500" />
                  Edit Profile
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
            {/* Stats Section */}
            <div className="lg:col-span-1 space-y-8">
              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-6 flex items-center gap-2">
                  <Trophy className="w-5 h-5 text-emerald-500" />
                  Your Stats
                </h2>
                <div className="grid grid-cols-1 gap-4">
                  <div className="p-6 bg-slate-50 dark:bg-slate-900/50 rounded-3xl border border-slate-100 dark:border-slate-700 flex items-center justify-between group hover:border-emerald-200 dark:hover:border-emerald-800 transition-all">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-emerald-100 dark:bg-emerald-900/30 rounded-2xl flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                        <Star className="w-6 h-6" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-0.5">Total Points</p>
                        <p className="text-xl font-bold text-slate-900 dark:text-white">{achievements?.points || 0}</p>
                      </div>
                    </div>
                  </div>
                  
                  <div className="p-6 bg-slate-50 dark:bg-slate-900/50 rounded-3xl border border-slate-100 dark:border-slate-700 flex items-center justify-between group hover:border-emerald-200 dark:hover:border-emerald-800 transition-all">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-emerald-100 dark:bg-emerald-900/30 rounded-2xl flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                        <Calendar className="w-6 h-6" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-0.5">Day Streak</p>
                        <p className="text-xl font-bold text-slate-900 dark:text-white">{achievements?.streak || 0}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Badges Section */}
            <div className="lg:col-span-2">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Award className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
                  Badges Earned
                </h2>
                <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/30 px-3 py-1 rounded-full border border-emerald-100 dark:border-emerald-800">
                  {achievements?.badges?.length || 0} Badges
                </span>
              </div>
              
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-6">
                {achievements?.badges?.length > 0 ? achievements.badges.map((badge: any, i: number) => (
                  <div key={i} className="relative flex flex-col items-center gap-4 p-6 bg-white dark:bg-slate-800 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm hover:shadow-md hover:border-emerald-200 dark:hover:border-emerald-800 transition-all group text-center">
                    <div className="w-16 h-16 bg-slate-50 dark:bg-slate-900/50 rounded-2xl flex items-center justify-center text-emerald-600 dark:text-emerald-400 group-hover:scale-110 transition-transform">
                      <BadgeIcon icon={badge.icon} className="w-10 h-10" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-1">{badge.title || badge.name}</h3>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium leading-tight">
                        {badge.date || badge.earnedAt ? new Date(badge.date || badge.earnedAt).toLocaleDateString() : 'Earned recently'}
                      </p>
                    </div>
                    
                    {/* Tooltip */}
                    <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-48 p-3 bg-slate-900 dark:bg-slate-700 text-white text-xs rounded-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-10 shadow-xl pointer-events-none">
                      <div className="font-bold mb-1">{badge.title || badge.name}</div>
                      <div className="text-slate-300">
                        {badge.description || `Awarded for outstanding achievement in ${badge.courseId ? 'course completion' : 'learning milestones'}.`}
                      </div>
                      <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-slate-900 dark:bg-slate-700 rotate-45"></div>
                    </div>
                  </div>
                )) : (
                  <div className="col-span-full text-center py-16 bg-slate-50 dark:bg-slate-900/50 rounded-[2rem] border border-dashed border-slate-200 dark:border-slate-700">
                    <div className="w-16 h-16 bg-white dark:bg-slate-800 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-sm">
                      <Award className="w-8 h-8 text-slate-300 dark:text-slate-600" />
                    </div>
                    <p className="text-slate-500 dark:text-slate-400 font-medium">No badges earned yet. Keep learning!</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
