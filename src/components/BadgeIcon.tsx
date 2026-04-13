import React from 'react';
import { Trophy, Star, Award, Zap, GraduationCap } from 'lucide-react';

interface BadgeIconProps {
  icon: string;
  className?: string;
}

export const BadgeIcon: React.FC<BadgeIconProps> = ({ icon, className }) => {
  // If it's an emoji, render it as text
  if (icon && icon.length <= 2 && /\p{Emoji}/u.test(icon)) {
    return <span className={className} style={{ fontSize: '1.5em', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{icon}</span>;
  }

  switch (icon) {
    case 'Trophy': return <Trophy className={className} />;
    case 'Star': return <Star className={className} />;
    case 'Award': return <Award className={className} />;
    case 'Zap': return <Zap className={className} />;
    case 'GraduationCap': return <GraduationCap className={className} />;
    case '🎓': return <GraduationCap className={className} />;
    default: return <Award className={className} />;
  }
};
