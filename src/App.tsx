/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BrowserRouter as Router, Routes, Route, Link, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './AuthContext';
import { ThemeProvider, useTheme } from './ThemeContext';
import { signOut, sendEmailVerification, signInWithPopup } from 'firebase/auth';
import { auth, googleProvider, db } from './firebase';
import React, { useState, useEffect } from 'react';
import { doc, setDoc, getDoc, serverTimestamp, getDocFromServer } from 'firebase/firestore';
import { AITutor } from './components/AITutor';
import { AuthForm } from './components/AuthForm';
import { 
  BookOpen, 
  GraduationCap, 
  LayoutDashboard, 
  LogOut, 
  TrendingUp,
  Clock,
  Star,
  ChevronRight,
  Mail,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Sun,
  Moon,
  Menu,
  X as CloseIcon
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

import { Dashboard } from './components/Dashboard';
import { ProfilePage } from './components/ProfilePage';
import { CoursesPage } from './components/CoursesPage';
import { CourseDetails } from './components/CourseDetails';
import { ResourcesPage } from './components/ResourcesPage';
import { LearningPathPage } from './components/LearningPathPage';
import { AnalyticsPage } from './components/AnalyticsPage';
import { StudyPlanPage } from './components/StudyPlanPage';
import { RulesAlert } from './components/RulesAlert';
import { apiService } from './services/api';
import { firestoreService } from './services/firestoreService';
import { aiService } from './services/aiService';
import { Course } from './types';
import { CourseCard } from './components/CourseCard';
import { Trophy, Target, Calendar, Compass, Sparkles, Zap, Award, User } from 'lucide-react';

const testConnection = async () => {
  try {
    await getDocFromServer(doc(db, 'connection_test', 'test'));
    console.log("Firestore connection successful");
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error("Please check your Firebase configuration. The client is offline.");
    }
    console.error("Firestore connection test failed:", error);
  }
};

testConnection();

const Navbar = () => {
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const handleLogout = () => signOut(auth);

  return (
    <nav className="sticky top-0 z-50 w-full bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border-b border-black/5 dark:border-white/5 transition-all duration-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center lg:grid lg:grid-cols-3">
            {/* Left Section: Mobile Menu & Logo */}
            <div className="flex-1 lg:flex-none flex items-center justify-start gap-4">
              {/* Mobile Menu Button */}
              <div className="flex lg:hidden">
                <button
                  onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                  className="p-2 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-all"
                >
                  {isMobileMenuOpen ? <CloseIcon className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
                </button>
              </div>

              {/* Logo */}
              <Link to="/" className="flex items-center gap-2 group">
                <div className="w-10 h-10 bg-emerald-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-emerald-600/20 group-hover:scale-105 transition-transform">
                  <GraduationCap className="w-6 h-6" />
                </div>
                <span className="text-xl font-bold tracking-tight text-slate-900 dark:text-white hidden sm:block">Edu Spark</span>
              </Link>
            </div>

            {/* Center Section: Navigation Links */}
            <div className="hidden lg:flex items-center justify-center gap-1">
              <NavLink to="/">Home</NavLink>
              <NavLink to="/courses">Courses</NavLink>
              <NavLink to="/learning-path">Learning Path</NavLink>
              <NavLink to="/study-plan">Study Plan</NavLink>
              <NavLink to="/resources">Resources</NavLink>
            </div>

            {/* Right Section: Actions */}
            <div className="flex-1 lg:flex-none flex items-center justify-end gap-2 sm:gap-3">
              <button
                onClick={toggleTheme}
                className="p-2.5 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-all"
                title={theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
              >
                {theme === 'light' ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
              </button>

              {user ? (
                <div className="flex items-center gap-2 sm:gap-3">
                  <div className="hidden sm:flex items-center gap-1">
                    <NavIconLink to="/dashboard" icon={LayoutDashboard} title="Dashboard" />
                    <NavIconLink to="/profile" icon={User} title="Profile" />
                  </div>
                  
                  <div className="h-6 w-px bg-slate-200 dark:bg-slate-700 mx-1 hidden sm:block" />
                  
                  <div className="flex items-center gap-2 sm:gap-3">
                    <Link to="/profile" className="flex-shrink-0">
                      {user.photoURL ? (
                        <img src={user.photoURL} alt="" className="w-9 h-9 rounded-xl border border-black/5 shadow-sm hover:ring-2 hover:ring-emerald-500/20 transition-all" referrerPolicy="no-referrer" />
                      ) : (
                        <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-900 flex items-center justify-center text-emerald-700 dark:text-emerald-300 font-bold text-sm border border-emerald-200 dark:border-emerald-800 shadow-sm hover:ring-2 hover:ring-emerald-500/20 transition-all">
                          {user.email?.[0].toUpperCase()}
                        </div>
                      )}
                    </Link>
                    
                    <button 
                      onClick={handleLogout} 
                      className="flex items-center gap-2 px-3 py-2 text-slate-600 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-xl transition-all group"
                      title="Sign Out"
                    >
                      <LogOut className="w-5 h-5 transition-transform group-hover:translate-x-0.5" />
                      <span className="hidden xl:inline text-sm font-semibold">Sign Out</span>
                    </button>
                  </div>
                </div>
              ) : (
                <Link 
                  to="/auth"
                  className="px-5 py-2.5 bg-emerald-600 text-white text-sm font-bold rounded-xl hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-600/20 active:scale-95"
                >
                  Sign In
                </Link>
              )}
            </div>
          </div>
      </div>

      {/* Mobile Menu */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="lg:hidden bg-white dark:bg-slate-900 border-b border-black/5 dark:border-white/5 overflow-hidden"
          >
            <div className="px-4 py-6 space-y-2">
              <MobileNavLink to="/" onClick={() => setIsMobileMenuOpen(false)}>Home</MobileNavLink>
              <MobileNavLink to="/courses" onClick={() => setIsMobileMenuOpen(false)}>Courses</MobileNavLink>
              <MobileNavLink to="/learning-path" onClick={() => setIsMobileMenuOpen(false)}>Learning Path</MobileNavLink>
              <MobileNavLink to="/study-plan" onClick={() => setIsMobileMenuOpen(false)}>Study Plan</MobileNavLink>
              <MobileNavLink to="/resources" onClick={() => setIsMobileMenuOpen(false)}>Resources</MobileNavLink>
              {user && (
                <>
                  <div className="h-px bg-slate-100 dark:bg-slate-800 my-4" />
                  <MobileNavLink to="/dashboard" onClick={() => setIsMobileMenuOpen(false)}>Dashboard</MobileNavLink>
                  <MobileNavLink to="/profile" onClick={() => setIsMobileMenuOpen(false)}>Profile</MobileNavLink>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
};

const MobileNavLink = ({ to, children, onClick }: { to: string; children: React.ReactNode; onClick: () => void }) => (
  <Link 
    to={to} 
    onClick={onClick}
    className="block px-4 py-3 text-base font-semibold text-slate-600 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded-xl transition-all"
  >
    {children}
  </Link>
);

const NavLink = ({ to, children }: { to: string; children: React.ReactNode }) => (
  <Link 
    to={to} 
    className="px-4 py-2 text-sm font-semibold text-slate-600 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded-xl transition-all"
  >
    {children}
  </Link>
);

const NavIconLink = ({ to, icon: Icon, title }: { to: string; icon: any; title: string }) => (
  <Link 
    to={to} 
    className="p-2.5 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-all"
    title={title}
  >
    <Icon className="w-5 h-5" />
  </Link>
);

const LandingPage = () => {
  const { user } = useAuth();
  if (user) return <Navigate to="/dashboard" />;

  return (
    <div className="flex flex-col">
      {/* Hero Section */}
      <section className="relative pt-20 pb-32 md:pt-32 md:pb-48 overflow-hidden">
        <div className="absolute inset-0 -z-10">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-full bg-[radial-gradient(circle_at_center,_var(--tw-gradient-from)_0%,_transparent_70%)] from-emerald-50/50 dark:from-emerald-900/20" />
        </div>
        
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="flex flex-col items-center space-y-10"
          >
            <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-emerald-100/80 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300 text-sm font-bold uppercase tracking-widest shadow-sm">
              <TrendingUp className="w-4 h-4" />
              Revolutionizing Education
            </span>
            <h1 className="font-heading text-5xl sm:text-6xl md:text-7xl lg:text-8xl font-extrabold text-slate-900 dark:text-white tracking-tighter leading-[1.1]">
              Spark Your Curiosity.<br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-600 to-teal-500 dark:from-emerald-400 dark:to-teal-300">Accelerate Your Learning.</span>
            </h1>
            <p className="max-w-3xl mx-auto text-lg sm:text-xl md:text-2xl text-slate-600 dark:text-slate-400 leading-relaxed font-medium">
              Experience personalized learning powered by AI. From interactive courses to 24/7 AI tutoring, Edu Spark is your companion in the journey of knowledge.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-6 pt-8 w-full sm:w-auto">
              <Link to="/auth" className="w-full sm:w-auto px-10 py-5 bg-emerald-600 text-white font-bold text-lg rounded-2xl hover:bg-emerald-700 transition-all shadow-xl shadow-emerald-600/20 flex items-center justify-center gap-3 hover:scale-105 active:scale-95">
                Start Learning Now
                <ChevronRight className="w-6 h-6" />
              </Link>
              <Link to="/courses" className="w-full sm:w-auto px-10 py-5 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-bold text-lg rounded-2xl border-2 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 transition-all flex items-center justify-center gap-3 hover:scale-105 active:scale-95">
                Explore Courses
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="py-12 md:py-24 bg-slate-50 dark:bg-slate-900/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
            {[
              {
                icon: <BookOpen className="w-8 h-8 text-emerald-600 dark:text-emerald-400" />,
                title: "Expert-Led Courses",
                description: "Learn from industry leaders through structured, high-quality video content and interactive projects."
              },
              {
                icon: <TrendingUp className="w-8 h-8 text-emerald-600 dark:text-emerald-400" />,
                title: "Personalized Paths",
                description: "Our AI analyzes your progress and tailors your learning journey to match your goals and pace."
              },
              {
                icon: <Star className="w-8 h-8 text-emerald-600 dark:text-emerald-400" />,
                title: "24/7 AI Tutoring",
                description: "Never get stuck again. Our intelligent tutor is always ready to explain concepts and answer questions."
              }
            ].map((feature, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className="p-6 lg:p-8 bg-white dark:bg-slate-800 rounded-3xl border border-black/5 dark:border-white/5 shadow-sm hover:shadow-md transition-shadow space-y-4"
              >
                <div>{feature.icon}</div>
                <h3 className="text-xl font-bold text-slate-900 dark:text-white">{feature.title}</h3>
                <p className="text-slate-600 dark:text-slate-400 leading-relaxed">{feature.description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};

const AuthPage = () => {
  const { user } = useAuth();
  if (user) return <Navigate to="/dashboard" />;

  return (
    <div className="min-h-[calc(100vh-64px)] flex items-center justify-center bg-slate-50 dark:bg-slate-900/50 p-4">
      <AuthForm />
    </div>
  );
};

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-[calc(100vh-64px)] flex items-center justify-center">
        <RefreshCw className="w-8 h-8 animate-spin text-emerald-600" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" />;
  }

  return <>{children}</>;
};

export default function App() {
  const { user, loading } = useAuth();

  useEffect(() => {
    const syncUser = async () => {
      if (user) {
        try {
          await firestoreService.syncUser(user);
        } catch (error) {
          console.error('Error syncing user:', error);
        }
      }
    };

    if (!loading) {
      syncUser();
    }
  }, [user, loading]);

  return (
    <ThemeProvider>
      <Router>
        <div className="min-h-screen bg-white dark:bg-slate-950 font-sans text-slate-900 dark:text-slate-100 transition-colors duration-300">
            <Navbar />
            <RulesAlert />
            <main className="flex-grow pt-24 pb-24">
              <Routes>
                <Route path="/" element={<LandingPage />} />
                <Route path="/auth" element={<AuthPage />} />
                <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
                <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
                <Route path="/courses" element={<ProtectedRoute><CoursesPage /></ProtectedRoute>} />
                <Route path="/courses/:id" element={<ProtectedRoute><CourseDetails /></ProtectedRoute>} />
                <Route path="/resources" element={<ProtectedRoute><ResourcesPage /></ProtectedRoute>} />
                <Route path="/learning-path" element={<ProtectedRoute><LearningPathPage /></ProtectedRoute>} />
                <Route path="/analytics" element={<ProtectedRoute><AnalyticsPage /></ProtectedRoute>} />
                <Route path="/study-plan" element={<ProtectedRoute><StudyPlanPage /></ProtectedRoute>} />
              </Routes>
            </main>
            <AITutor />
            
            <footer className="bg-slate-50 dark:bg-slate-900 border-t border-black/5 dark:border-white/5 py-12">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex flex-col md:flex-row justify-between items-center gap-8">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 bg-emerald-600 rounded-lg flex items-center justify-center text-white">
                      <GraduationCap className="w-5 h-5" />
                    </div>
                    <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">Edu Spark</span>
                  </div>
                  <div className="flex gap-8 text-sm text-slate-500 dark:text-slate-400">
                    <a href="#" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors">Privacy Policy</a>
                    <a href="#" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors">Terms of Service</a>
                    <a href="mailto:eduspark1502@gmail.com" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors">Contact: eduspark1502@gmail.com</a>
                  </div>
                  <p className="text-sm text-slate-400 dark:text-slate-500">© 2026 Edu Spark. All rights reserved.</p>
                </div>
              </div>
            </footer>
          </div>
        </Router>
    </ThemeProvider>
  );
}
