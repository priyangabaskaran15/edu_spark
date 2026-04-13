import React from 'react';
import { Play, ExternalLink } from 'lucide-react';

interface VideoSectionProps {
  videoUrl?: string;
}

export const VideoSection: React.FC<VideoSectionProps> = ({ videoUrl }) => {
  console.log('VideoSection rendering with videoUrl:', videoUrl);

  const getDisplayUrl = (url: string) => {
    if (url.includes('youtube.com/embed/')) {
      const videoId = url.split('youtube.com/embed/')[1]?.split('?')[0];
      return `https://www.youtube.com/watch?v=${videoId}`;
    }
    return url;
  };

  if (!videoUrl) {
    return (
      <div className="aspect-video bg-slate-900 flex flex-col items-center justify-center text-slate-500 gap-4">
        <Play className="w-12 h-12 opacity-20" />
        <p className="font-medium">No video available</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="aspect-video max-h-[600px] w-full bg-slate-900 rounded-2xl overflow-hidden shadow-inner relative mx-auto">
        <iframe
          src={videoUrl}
          className="w-full h-full"
          allowFullScreen
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          title="Lesson Video"
        />
      </div>
      <div className="flex justify-end">
        <a
          href={getDisplayUrl(videoUrl)}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 flex items-center gap-1 transition-colors"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          Open Video in New Tab
        </a>
      </div>
    </div>
  );
};
