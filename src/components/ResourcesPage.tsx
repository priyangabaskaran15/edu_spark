import React, { useEffect, useState } from 'react';
import { apiService } from '../services/api';
import { Resource } from '../types';
import { 
  FileText, 
  Video, 
  Link as LinkIcon, 
  Download, 
  ExternalLink, 
  Search, 
  Loader2, 
  BookOpen,
  AlertCircle,
  Filter,
  ChevronRight,
  Grid,
  List as ListIcon,
  Clock,
  Tag,
  Code,
  Image as ImageIcon,
  Layers,
  Github
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface ResourceWithContext extends Resource {
  courseTitle?: string;
}

import { useAuth } from '../AuthContext';

export const ResourcesPage: React.FC = () => {
  const { user } = useAuth();
  const [allResources, setAllResources] = useState<ResourceWithContext[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedType, setSelectedType] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  useEffect(() => {
    const fetchAllData = async () => {
      setLoading(true);
      try {
        const [resources, courses] = await Promise.all([
          apiService.getAllResources(),
          apiService.getCourses()
        ]);

        const resourcesWithContext = resources.map(res => {
          // Intercept and update the PDF URLs on the fly
          let url = res.url;
          if (res.id === 'res_pdf_1') {
            url = "https://www3.cs.stonybrook.edu/~pfodor/courses/CSE316/L03-HTML_CSS.pdf";
          } else if (res.id === 'res_pdf_2') {
            url = "https://msftstories.thesourcemediaassets.com/sites/93/2020/04/Student-Guide-Module-1-Fundamentals-of-AI.pdf";
          } else if (res.id === 'res_pdf_3') {
            url = "https://benthambooks.com/ebook-files/sample-files/9789815179637-sample.pdf";
          } else if (res.id === 'res_pdf_4') {
            url = "https://www.vidyalankar.org/infinite/assets/docs/study-material/cse-module-3.pdf";
          }

          return {
            ...res,
            url,
            courseTitle: courses.find(c => c.id === res.courseId)?.title
          };
        });

        setAllResources(resourcesWithContext);
      } catch (err) {
        setError('Failed to load resources. Please try again later.');
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    fetchAllData();
  }, [user]);

  const filteredResources = allResources.filter(res => {
    const matchesSearch = res.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (res.courseTitle?.toLowerCase().includes(searchQuery.toLowerCase()) ?? false) ||
      (res.description?.toLowerCase().includes(searchQuery.toLowerCase()) ?? false);
    const matchesType = selectedType === 'all' || res.type.toLowerCase() === selectedType.toLowerCase();
    return matchesSearch && matchesType;
  });

  const getIcon = (type: string) => {
    switch (type.toLowerCase()) {
      case 'pdf': return <FileText className="w-5 h-5 text-red-500" />;
      case 'video': return <Video className="w-5 h-5 text-blue-500" />;
      case 'link': return <LinkIcon className="w-5 h-5 text-emerald-500" />;
      case 'cheatsheet': return <Layers className="w-5 h-5 text-amber-500" />;
      case 'code': return <Code className="w-5 h-5 text-purple-500" />;
      case 'infographic': return <ImageIcon className="w-5 h-5 text-pink-500" />;
      case 'project': return <Github className="w-5 h-5 text-slate-700 dark:text-slate-300" />;
      default: return <BookOpen className="w-5 h-5 text-slate-400" />;
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#020617] text-slate-900 dark:text-slate-100 font-sans">
      {/* Top Banner */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="font-heading text-2xl md:text-3xl font-extrabold tracking-tight flex items-center gap-2">
              <BookOpen className="w-6 h-6 text-emerald-600" />
              Resource Library
            </h1>
            <p className="text-xs font-mono text-slate-500 uppercase tracking-widest mt-1">
              Centralized Course Materials & Assets
            </p>
          </div>
          
          <div className="flex items-center gap-3">
            <div className="relative group">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-emerald-500 transition-colors" />
              <input
                type="text"
                placeholder="Search resources..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 w-full md:w-64 transition-all"
              />
            </div>
            <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-lg border border-slate-200 dark:border-slate-700">
              <button 
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded-md transition-all ${viewMode === 'grid' ? 'bg-white dark:bg-slate-700 shadow-sm text-emerald-600' : 'text-slate-400 hover:text-slate-600'}`}
              >
                <Grid className="w-4 h-4" />
              </button>
              <button 
                onClick={() => setViewMode('list')}
                className={`p-1.5 rounded-md transition-all ${viewMode === 'list' ? 'bg-white dark:bg-slate-700 shadow-sm text-emerald-600' : 'text-slate-400 hover:text-slate-600'}`}
              >
                <ListIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12 flex flex-col lg:flex-row gap-6 lg:gap-8">
        {/* Sidebar Filters */}
        <aside className="w-full lg:w-64 flex-shrink-0 space-y-6">
          <section>
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2">
              <Filter className="w-3 h-3" /> Filter By Type
            </h3>
            <div className="space-y-1">
              {['all', 'pdf', 'cheatsheet', 'code', 'infographic', 'project'].map((type) => (
                <button
                  key={type}
                  onClick={() => setSelectedType(type)}
                  className={`w-full text-left px-3 py-2 rounded-lg text-sm font-medium transition-all flex items-center justify-between group ${
                    selectedType === type 
                      ? 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900/30' 
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 border border-transparent'
                  }`}
                >
                  <span className="capitalize">{type === 'pdf' ? 'PDF Notes' : type.replace('cheatsheet', 'Cheat Sheet').replace('infographic', 'Infographic').replace('project', 'Mini Project')}</span>
                  <ChevronRight className={`w-3 h-3 transition-transform ${selectedType === type ? 'translate-x-0' : '-translate-x-2 opacity-0 group-hover:opacity-100 group-hover:translate-x-0'}`} />
                </button>
              ))}
            </div>
          </section>

          <section className="p-4 bg-emerald-600 rounded-2xl text-white overflow-hidden relative group">
            <div className="relative z-10">
              <h4 className="font-bold mb-1">Need help?</h4>
              <p className="text-xs text-emerald-100 mb-4">Can't find a specific resource? Ask our AI Tutor for assistance.</p>
              <button className="bg-white text-emerald-600 px-4 py-2 rounded-lg text-xs font-bold hover:bg-emerald-50 transition-colors">
                Open AI Tutor
              </button>
            </div>
            <BookOpen className="absolute -right-4 -bottom-4 w-24 h-24 text-emerald-500/30 rotate-12 group-hover:scale-110 transition-transform" />
          </section>
        </aside>

        {/* Main Content */}
        <main className="flex-1">
          {loading ? (
            <div className="h-64 flex flex-col items-center justify-center border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-3xl">
              <Loader2 className="w-8 h-8 text-emerald-500 animate-spin mb-4" />
              <p className="text-sm font-mono text-slate-500 uppercase tracking-widest">Indexing Repository...</p>
            </div>
          ) : error ? (
            <div className="p-8 bg-red-50 dark:bg-red-900/10 border border-red-100 dark:border-red-900/30 rounded-3xl text-center">
              <AlertCircle className="w-10 h-10 text-red-500 mx-auto mb-4" />
              <h3 className="font-bold text-red-900 dark:text-red-400 mb-2">System Error</h3>
              <p className="text-sm text-red-700 dark:text-red-500/80">{error}</p>
            </div>
          ) : filteredResources.length > 0 ? (
            <div className={viewMode === 'grid' ? "grid grid-cols-1 md:grid-cols-2 gap-4" : "space-y-3"}>
              <AnimatePresence mode="popLayout">
                {filteredResources.map((resource) => (
                  <motion.div
                    key={resource.id}
                    layout
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className={`group bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden hover:border-emerald-500/50 transition-all ${viewMode === 'list' ? 'flex items-center p-3' : 'p-5'}`}
                  >
                    {resource.thumbnail && viewMode === 'grid' && (
                      <div className="aspect-video w-full mb-4 rounded-lg overflow-hidden bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                        <img 
                          src={resource.thumbnail} 
                          alt={resource.title} 
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                    )}

                    <div className="flex items-start gap-4">
                      <div className={`${viewMode === 'list' ? 'w-10 h-10' : 'w-12 h-12 mb-4'} bg-slate-50 dark:bg-slate-800 rounded-lg flex items-center justify-center flex-shrink-0 group-hover:bg-emerald-50 dark:group-hover:bg-emerald-900/20 transition-colors`}>
                        {getIcon(resource.type)}
                      </div>

                      <div className={`flex-1 min-w-0 ${viewMode === 'list' ? 'flex items-center justify-between' : ''}`}>
                        <div>
                          <h3 className="font-bold text-sm truncate group-hover:text-emerald-600 transition-colors">
                            {resource.title}
                          </h3>
                          {viewMode === 'grid' && resource.description && (
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                              {resource.description}
                            </p>
                          )}
                          <div className="flex items-center gap-3 mt-2">
                            <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider flex items-center gap-1">
                              <Tag className="w-2.5 h-2.5" /> {resource.type}
                            </span>
                            <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider flex items-center gap-1">
                              <Clock className="w-2.5 h-2.5" /> {resource.category}
                            </span>
                          </div>
                        </div>

                        {viewMode === 'grid' && (
                          <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                            <div className="flex flex-col">
                              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">Context</span>
                              <span className="text-xs text-slate-600 dark:text-slate-400 truncate max-w-[150px]">{resource.courseTitle || 'General Resource'}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <a
                                href={resource.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="p-2 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded-lg hover:bg-emerald-600 hover:text-white transition-all flex items-center gap-2 text-xs font-bold"
                              >
                                {resource.type === 'code' || resource.type === 'project' ? (
                                  <>
                                    <Github className="w-4 h-4" />
                                    <span className="hidden sm:inline">GitHub</span>
                                  </>
                                ) : resource.type === 'pdf' || resource.type === 'cheatsheet' ? (
                                  <>
                                    <Download className="w-4 h-4" />
                                    <span className="hidden sm:inline">Download</span>
                                  </>
                                ) : (
                                  <>
                                    <ExternalLink className="w-4 h-4" />
                                    <span className="hidden sm:inline">View</span>
                                  </>
                                )}
                              </a>
                            </div>
                          </div>
                        )}

                        {viewMode === 'list' && (
                          <div className="flex items-center gap-6">
                            <div className="hidden md:block">
                              <span className="text-[10px] font-bold text-slate-400 uppercase block leading-none mb-1">Category</span>
                              <span className="text-xs text-slate-600 dark:text-slate-400">{resource.category}</span>
                            </div>
                            <a
                              href={resource.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-2 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded-lg hover:bg-emerald-600 hover:text-white transition-all"
                            >
                              {resource.type === 'code' || resource.type === 'project' ? <Github className="w-4 h-4" /> : resource.type === 'pdf' || resource.type === 'cheatsheet' ? <Download className="w-4 h-4" /> : <ExternalLink className="w-4 h-4" />}
                            </a>
                          </div>
                        )}
                      </div>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          ) : (
            <div className="py-20 text-center border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-3xl">
              <div className="w-16 h-16 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-4">
                <Search className="w-8 h-8 text-slate-400" />
              </div>
              <h3 className="font-bold text-lg mb-1">No resources available</h3>
              <p className="text-sm text-slate-500 max-w-xs mx-auto">
                We couldn't find any resources matching your current search or filter criteria.
              </p>
              <button 
                onClick={() => { setSearchQuery(''); setSelectedType('all'); }}
                className="mt-6 text-emerald-600 font-bold text-sm hover:underline"
              >
                Clear all filters
              </button>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};

