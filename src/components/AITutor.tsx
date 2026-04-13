import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Send, Bot, User, X, Sparkles, MessageSquare, Users, Loader2, ArrowLeft, Trash2 } from 'lucide-react';
import { aiService } from '../services/aiService';
import { firestoreService } from '../services/firestoreService';
import { cn } from '../lib/utils';
import { socketService } from '../services/socket';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../AuthContext';

interface Message {
  id: string;
  role: 'user' | 'assistant' | 'student';
  content: string;
  user?: any;
  timestamp?: string;
}

export const AITutor = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'ai' | 'live'>('ai');
  const [input, setInput] = useState('');
  const [aiMessages, setAiMessages] = useState<Message[]>([]);
  const [liveMessages, setLiveMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const { user } = useAuth();

  // Extract courseId from URL if present
  const courseId = location.pathname.startsWith('/courses/') ? location.pathname.split('/')[2] : null;

  useEffect(() => {
    const handleOpenChat = () => setIsOpen(true);
    window.addEventListener('open-ai-chat', handleOpenChat);
    return () => window.removeEventListener('open-ai-chat', handleOpenChat);
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [aiMessages, liveMessages, activeTab]);

  useEffect(() => {
    if (isOpen) {
      if (user) {
        fetchHistory();
      } else {
        setAiMessages([{ id: '1', role: 'assistant', content: "Hi! I'm your Edu Spark AI tutor. What are we learning today?" }]);
      }
    }
  }, [isOpen, user]);

  const fetchHistory = async () => {
    setHistoryLoading(true);
    try {
      const history = await firestoreService.getChatHistory();
      if (history && history.length > 0) {
        setAiMessages(history.map((m: any, i: number) => ({ id: i.toString(), ...m })));
      } else {
        setAiMessages([{ id: '1', role: 'assistant', content: "Hi! I'm your Edu Spark AI tutor. What are we learning today?" }]);
      }
    } catch (err) {
      console.error(err);
      setAiMessages([{ id: '1', role: 'assistant', content: "Hi! I'm your Edu Spark AI tutor. What are we learning today?" }]);
    } finally {
      setHistoryLoading(false);
    }
  };

  useEffect(() => {
    if (courseId && isOpen) {
      socketService.connect();
      socketService.joinRoom(courseId);
      
      socketService.onNewMessage((msg) => {
        setLiveMessages(prev => [...prev, { ...msg, role: 'student' }]);
      });

      socketService.onPreviousMessages((msgs) => {
        setLiveMessages(msgs.map(m => ({ ...m, role: 'student' })));
      });
    }
  }, [courseId, isOpen]);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    if (activeTab === 'ai') {
      const userMessage: Message = { id: Date.now().toString(), role: 'user', content: input };
      setAiMessages(prev => [...prev, userMessage]);
      const currentInput = input;
      setInput('');
      setIsLoading(true);

      try {
        await firestoreService.saveChatMessage('user', currentInput);
        const response = await aiService.getTutorResponse(currentInput, aiMessages);
        const assistantMessage: Message = { id: (Date.now() + 1).toString(), role: 'assistant', content: response || "I'm sorry, I couldn't process that." };
        setAiMessages(prev => [...prev, assistantMessage]);
        await firestoreService.saveChatMessage('assistant', response || "");
      } catch (error) {
        console.error(error);
        const errorMessage: Message = { id: (Date.now() + 1).toString(), role: 'assistant', content: "I'm sorry, I encountered an error. Please try again later." };
        setAiMessages(prev => [...prev, errorMessage]);
      } finally {
        setIsLoading(false);
      }
    } else if (activeTab === 'live' && courseId) {
      socketService.sendMessage(courseId, input, {
        email: user?.email,
        displayName: user?.email?.split('@')[0]
      });
      setInput('');
    }
  };

  const [showClearConfirm, setShowClearConfirm] = useState(false);

  const handleClearChat = async () => {
    if (!user || activeTab !== 'ai') return;
    
    if (!showClearConfirm) {
      setShowClearConfirm(true);
      setTimeout(() => setShowClearConfirm(false), 3000);
      return;
    }

    try {
      await firestoreService.clearChatHistory();
      setAiMessages([{ id: '1', role: 'assistant', content: "Hi! I'm your Edu Spark AI tutor. What are we learning today?" }]);
      setShowClearConfirm(false);
    } catch (error) {
      console.error('Failed to clear chat:', error);
    }
  };

  return (
    <>
      <button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-6 right-6 p-4 bg-emerald-600 text-white rounded-full shadow-lg hover:bg-emerald-700 transition-all z-50 flex items-center gap-2 group"
      >
        <div className="relative">
          <Sparkles className="w-6 h-6 group-hover:rotate-12 transition-transform" />
          {courseId && (
            <div className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 border-2 border-emerald-600 rounded-full animate-pulse" />
          )}
        </div>
        <span className="font-medium">{courseId ? 'Live Study Chat' : 'Ask AI Tutor'}</span>
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className="fixed bottom-20 sm:bottom-24 right-4 sm:right-6 w-[calc(100vw-32px)] sm:w-96 h-[500px] max-h-[80vh] bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-black/5 dark:border-white/5 flex flex-col z-50 overflow-hidden"
          >
            {/* Header */}
            <div className="bg-emerald-600 dark:bg-emerald-700 text-white">
              <div className="p-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <button onClick={() => setIsOpen(false)} className="flex items-center gap-1 px-2 py-1 bg-white/10 hover:bg-white/20 rounded-lg transition-colors mr-2 border border-white/20">
                    <ArrowLeft className="w-4 h-4" />
                    <span className="text-sm font-medium">Back</span>
                  </button>
                  <Bot className="w-6 h-6" />
                  <span className="font-semibold">Edu Spark Assistant</span>
                </div>
                {activeTab === 'ai' && aiMessages.length > 1 && (
                  <button
                    onClick={handleClearChat}
                    className={cn(
                      "p-2 rounded-lg transition-all flex items-center gap-2",
                      showClearConfirm 
                        ? "bg-red-500 text-white hover:bg-red-600" 
                        : "hover:bg-white/10 text-white/80 hover:text-white"
                    )}
                    title={showClearConfirm ? "Confirm Clear?" : "Clear Chat"}
                  >
                    <Trash2 className="w-4 h-4" />
                    {showClearConfirm && <span className="text-[10px] font-bold">Confirm?</span>}
                  </button>
                )}
              </div>
              
              {courseId && (
                <div className="flex border-t border-white/10">
                  <button
                    onClick={() => setActiveTab('ai')}
                    className={cn(
                      "flex-1 py-3 text-sm font-medium flex items-center justify-center gap-2 transition-colors",
                      activeTab === 'ai' ? "bg-white/10 border-b-2 border-white" : "hover:bg-white/5"
                    )}
                  >
                    <Sparkles className="w-4 h-4" />
                    AI Tutor
                  </button>
                  <button
                    onClick={() => setActiveTab('live')}
                    className={cn(
                      "flex-1 py-3 text-sm font-medium flex items-center justify-center gap-2 transition-colors",
                      activeTab === 'live' ? "bg-white/10 border-b-2 border-white" : "hover:bg-white/5"
                    )}
                  >
                    <Users className="w-4 h-4" />
                    Study Chat
                  </button>
                </div>
              )}
            </div>

            {/* Messages */}
            <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50 dark:bg-slate-900/50">
              {historyLoading ? (
                <div className="flex flex-col items-center justify-center h-full text-slate-400 dark:text-slate-500 gap-2">
                  <Loader2 className="w-6 h-6 animate-spin" />
                  <span className="text-xs">Loading history...</span>
                </div>
              ) : (activeTab === 'ai' ? aiMessages : liveMessages).map((msg) => (
                <div key={msg.id} className={cn("flex gap-3", msg.role === 'user' || (msg.role === 'student' && msg.user?.email === user?.email) ? "flex-row-reverse" : "flex-row")}>
                  <div className={cn("p-2 rounded-lg shrink-0", msg.role === 'user' || (msg.role === 'student' && msg.user?.email === user?.email) ? "bg-emerald-100 dark:bg-emerald-900/30" : "bg-white dark:bg-slate-800 border border-black/5 dark:border-white/5")}>
                    {msg.role === 'assistant' ? <Bot className="w-4 h-4 text-emerald-600 dark:text-emerald-400" /> : <User className="w-4 h-4 text-slate-500 dark:text-slate-400" />}
                  </div>
                  <div className="flex flex-col gap-1 max-w-[80%]">
                    {msg.role === 'student' && msg.user?.email !== user?.email && (
                      <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 ml-1 uppercase tracking-wider">
                        {msg.user?.displayName}
                      </span>
                    )}
                    <div className={cn("p-3 rounded-2xl text-sm leading-relaxed", 
                      msg.role === 'user' || (msg.role === 'student' && msg.user?.email === user?.email)
                        ? "bg-emerald-600 dark:bg-emerald-600 text-white rounded-tr-none" 
                        : "bg-white dark:bg-slate-800 border border-black/5 dark:border-white/5 text-slate-700 dark:text-slate-200 rounded-tl-none shadow-sm")}>
                      {msg.content}
                    </div>
                  </div>
                </div>
              ))}
              {isLoading && activeTab === 'ai' && (
                <div className="flex gap-3">
                  <div className="p-2 rounded-lg bg-white dark:bg-slate-800 border border-black/5 dark:border-white/5">
                    <Bot className="w-4 h-4 text-emerald-600 dark:text-emerald-400 animate-pulse" />
                  </div>
                  <div className="bg-white dark:bg-slate-800 border border-black/5 dark:border-white/5 p-3 rounded-2xl rounded-tl-none shadow-sm">
                    <div className="flex gap-1">
                      <div className="w-1.5 h-1.5 bg-slate-300 dark:bg-slate-600 rounded-full animate-bounce" />
                      <div className="w-1.5 h-1.5 bg-slate-300 dark:bg-slate-600 rounded-full animate-bounce [animation-delay:0.2s]" />
                      <div className="w-1.5 h-1.5 bg-slate-300 dark:bg-slate-600 rounded-full animate-bounce [animation-delay:0.4s]" />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Input */}
            <div className="p-4 border-t border-black/5 dark:border-white/5 bg-white dark:bg-slate-800">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                  placeholder={activeTab === 'ai' ? "Ask AI Tutor..." : "Chat with students..."}
                  className="flex-1 p-2 bg-slate-100 dark:bg-slate-900/50 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:text-white dark:placeholder-slate-500"
                />
                <button
                  onClick={handleSend}
                  disabled={!input.trim() || isLoading}
                  className="p-2 bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 disabled:opacity-50 transition-colors"
                >
                  <Send className="w-5 h-5" />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
