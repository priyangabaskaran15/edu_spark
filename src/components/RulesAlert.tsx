import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ShieldAlert, X, Copy, CheckCircle2, ExternalLink } from 'lucide-react';

export const RulesAlert = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const handlePermissionError = () => {
      setIsOpen(true);
    };

    window.addEventListener('firestore-permission-error', handlePermissionError);
    return () => window.removeEventListener('firestore-permission-error', handlePermissionError);
  }, []);

  const rules = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Helper Functions
    function isAuthenticated() {
      return request.auth != null;
    }

    function isOwner(userId) {
      return isAuthenticated() && request.auth.uid == userId;
    }

    function isAdmin() {
      return isAuthenticated() && 
        ((exists(/databases/$(database)/documents/users/$(request.auth.uid)) && 
          get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin') ||
         (request.auth.token.email == "priyabaskar432@gmail.com" && request.auth.token.email_verified == true) ||
         (request.auth.token.email == "priyangabaskaran2127@gmail.com" && request.auth.token.email_verified == true));
    }

    // Rules
    match /courses/{courseId} {
      allow read: if true;
      allow write: if isAdmin();
    }

    match /connection_test/{docId} {
      allow read: if true;
    }

    match /lessons/{lessonId} {
      allow read: if true;
      allow write: if isAdmin();
    }

    match /resources/{resourceId} {
      allow read: if true;
      allow write: if isAdmin();
    }

    match /quizzes/{quizId} {
      allow read: if true;
      allow write: if isAdmin();
    }

    match /practice/{practiceId} {
      allow read: if true;
      allow write: if isAdmin();
    }

    match /coding/{codingId} {
      allow read: if true;
      allow write: if isAdmin();
    }

    match /userProgress/{progressId} {
      allow read, write: if isAuthenticated() && (progressId.matches("^" + request.auth.uid + "_.*") || (resource != null && resource.data.uid == request.auth.uid));
    }

    match /learningPaths/{pathId} {
      allow read: if isOwner(resource.data.uid);
      allow create: if isOwner(request.resource.data.uid);
      allow update: if isOwner(resource.data.uid) && request.resource.data.uid == resource.data.uid;
      allow delete: if isOwner(resource.data.uid);
    }

    match /analytics/{userId} {
      allow read: if isOwner(userId);
      allow write: if isOwner(userId);
    }

    match /achievements/{userId} {
      allow read: if isOwner(userId);
      allow write: if isOwner(userId);
    }

    match /chatHistory/{userId} {
      allow read: if isOwner(userId);
      allow write: if isOwner(userId);
    }

    match /studyPlans/{userId} {
      allow read: if isOwner(userId);
      allow write: if isOwner(userId);
    }

    match /users/{userId} {
      allow read: if isOwner(userId) || isAdmin();
      allow create: if isOwner(userId) && request.resource.data.role == 'student';
      allow update: if isOwner(userId) && request.resource.data.role == resource.data.role || isAdmin();
    }
  }
}`;

  const handleCopy = () => {
    navigator.clipboard.writeText(rules);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-sm"
      >
        <motion.div 
          initial={{ scale: 0.95, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.95, opacity: 0 }}
          className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-3xl overflow-hidden flex flex-col max-h-[90vh]"
        >
          <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-red-50 dark:bg-red-900/20">
            <div className="flex items-center gap-3 text-red-600 dark:text-red-400">
              <ShieldAlert className="w-6 h-6" />
              <h2 className="text-xl font-bold">Database Access Blocked</h2>
            </div>
            <button 
              onClick={() => setIsOpen(false)}
              className="p-2 hover:bg-red-100 dark:hover:bg-red-900/40 rounded-full transition-colors text-red-600 dark:text-red-400"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          
          <div className="p-6 overflow-y-auto">
            <p className="text-slate-600 dark:text-slate-300 mb-4">
              Your app cannot save or load data because your Firebase project's security rules are blocking access. 
              Because you are using a manual Firebase project, you must update these rules yourself in the Firebase Console.
            </p>
            
            <div className="space-y-4 mb-6">
              <h3 className="font-bold text-slate-900 dark:text-white">How to fix this:</h3>
              <ol className="list-decimal list-inside space-y-2 text-slate-600 dark:text-slate-300">
                <li>Go to the <a href="https://console.firebase.google.com/" target="_blank" rel="noopener noreferrer" className="text-emerald-600 hover:underline inline-flex items-center gap-1">Firebase Console <ExternalLink className="w-3 h-3" /></a></li>
                <li>Open your project (<strong>edu-spark-sih-6541b</strong>)</li>
                <li>Click on <strong>Firestore Database</strong> in the left menu</li>
                <li>Click on the <strong>Rules</strong> tab</li>
                <li>Replace all existing code with the rules below</li>
                <li>Click <strong>Publish</strong></li>
              </ol>
            </div>

            <div className="relative group">
              <div className="absolute right-4 top-4">
                <button
                  onClick={handleCopy}
                  className="flex items-center gap-2 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white text-sm font-medium rounded-lg transition-colors"
                >
                  {copied ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                  {copied ? 'Copied!' : 'Copy Rules'}
                </button>
              </div>
              <pre className="bg-slate-900 text-slate-300 p-6 rounded-2xl overflow-x-auto text-sm font-mono">
                <code>{rules}</code>
              </pre>
            </div>
          </div>
          
          <div className="p-6 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 flex justify-end">
            <button
              onClick={() => setIsOpen(false)}
              className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-medium rounded-xl transition-colors"
            >
              I've updated the rules
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
