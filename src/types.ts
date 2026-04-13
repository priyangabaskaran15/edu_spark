export interface UserProfile {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
  role: 'student' | 'teacher' | 'admin';
  createdAt: string;
}

export interface Course {
  id: string;
  title: string;
  description: string;
  thumbnail: string;
  introVideoUrl?: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  category: string;
  progress: number;
  enrolled: number;
  rating: number;
}

export interface Lesson {
  id: string;
  title: string;
  duration?: string;
  videoUrl: string;
  completed?: boolean;
}

export interface Resource {
  id: string;
  title: string;
  description?: string;
  type: 'pdf' | 'cheatsheet' | 'code' | 'infographic' | 'project';
  category: string;
  courseId?: string;
  lessonId?: string;
  url: string;
  thumbnail?: string;
}

export interface QuizQuestion {
  id: string;
  text: string;
  options: string[];
  correctAnswer: number;
  explanation: string;
}

export interface Quiz {
  id: string;
  lessonId: string;
  questions: QuizQuestion[];
}

export interface PracticeQuestion {
  id: string;
  lessonId: string;
  question: string;
  answer: string;
}

export interface CodingProblem {
  id: string;
  lessonId: string;
  title: string;
  description: string;
  initialCode: string;
  solution: string;
  language: string;
}

export interface UserProgress {
  uid: string;
  courseId: string;
  completedLessons: string[];
  lastAccessed: string;
}
