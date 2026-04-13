import React from 'react';
import { Resource } from '../../types';
import { FileText, Play, Link as LinkIcon, Download, ExternalLink, Code, Image as ImageIcon, Layers, Github } from 'lucide-react';

interface ResourceSectionProps {
  resources: Resource[];
}

export const ResourceSection: React.FC<ResourceSectionProps> = ({ resources }) => {
  console.log('ResourceSection rendering with resources:', resources);
  if (resources.length === 0) {
    return (
      <div className="text-center py-12 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800">
        <FileText className="w-10 h-10 text-slate-300 dark:text-slate-700 mx-auto mb-3" />
        <p className="text-slate-500 dark:text-slate-400 font-medium">No resources available</p>
      </div>
    );
  }

  const getIcon = (type: string) => {
    switch (type.toLowerCase()) {
      case 'pdf': return <FileText className="w-5 h-5 text-red-500" />;
      case 'video': return <Play className="w-5 h-5 text-blue-500" />;
      case 'link': return <LinkIcon className="w-5 h-5 text-emerald-500" />;
      case 'cheatsheet': return <Layers className="w-5 h-5 text-amber-500" />;
      case 'code': return <Code className="w-5 h-5 text-purple-500" />;
      case 'infographic': return <ImageIcon className="w-5 h-5 text-pink-500" />;
      case 'project': return <Github className="w-5 h-5 text-slate-700 dark:text-slate-300" />;
      default: return <FileText className="w-5 h-5 text-slate-400" />;
    }
  };

  return (
    <div className="grid sm:grid-cols-2 gap-4">
      {resources.map((resource) => {
        const isDownloadable = ['pdf', 'cheatsheet'].includes(resource.type.toLowerCase());
        const isExternal = ['link', 'video', 'code', 'project', 'infographic'].includes(resource.type.toLowerCase());

        return (
          <a
            key={resource.id}
            href={resource.url}
            target="_blank"
            rel="noopener noreferrer"
            download={isDownloadable ? resource.title : undefined}
            className="flex items-center justify-between p-4 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-white/5 hover:border-emerald-200 dark:hover:border-emerald-800 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 transition-all group shadow-sm"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-slate-50 dark:bg-slate-900/50 rounded-xl flex items-center justify-center text-slate-400 dark:text-slate-500 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 shadow-sm transition-colors">
                {getIcon(resource.type)}
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-white line-clamp-1">{resource.title}</p>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 uppercase tracking-wider font-bold">{resource.type}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-50 dark:bg-slate-900/50 rounded-lg text-slate-500 dark:text-slate-400 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 group-hover:bg-white dark:group-hover:bg-slate-700 transition-all shadow-sm border border-transparent group-hover:border-emerald-100 dark:group-hover:border-emerald-900/50">
              <span className="text-xs font-bold uppercase tracking-wider">
                {isDownloadable ? 'Download' : 'View'}
              </span>
              {isDownloadable ? <Download className="w-3.5 h-3.5" /> : <ExternalLink className="w-3.5 h-3.5" />}
            </div>
          </a>
        );
      })}
    </div>
  );
};
