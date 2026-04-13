import { Course, Lesson, Resource, Quiz, PracticeQuestion } from '../types';

const API_BASE = '/api';

export const apiService = {
  async getCourses(): Promise<Course[]> {
    const url = `${API_BASE}/courses?t=${Date.now()}`;
    console.log(`Fetching courses from: ${url}`);
    
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000); // 10s timeout

    try {
      const response = await fetch(url, { signal: controller.signal });
      clearTimeout(timeoutId);
      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
      return response.json();
    } catch (error) {
      clearTimeout(timeoutId);
      console.error('Fetch error:', error);
      throw error;
    }
  },

  async getCourseById(id: string): Promise<Course> {
    const response = await fetch(`${API_BASE}/courses/${id}`);
    if (!response.ok) throw new Error('Failed to fetch course');
    return response.json();
  },

  async getLessons(courseId: string): Promise<Lesson[]> {
    const response = await fetch(`${API_BASE}/lessons/${courseId}`);
    if (!response.ok) throw new Error('Failed to fetch lessons');
    return response.json();
  },

  async getResources(lessonId: string): Promise<Resource[]> {
    const response = await fetch(`${API_BASE}/resources/${lessonId}`);
    if (!response.ok) throw new Error('Failed to fetch resources');
    return response.json();
  },

  async getAllResources(): Promise<Resource[]> {
    const response = await fetch(`${API_BASE}/resources`);
    if (!response.ok) throw new Error('Failed to fetch all resources');
    return response.json();
  },

  async getResourcesByType(type: string): Promise<Resource[]> {
    const response = await fetch(`${API_BASE}/resources/type/${type}`);
    if (!response.ok) throw new Error('Failed to fetch resources by type');
    return response.json();
  },

  async getResourcesByCourse(courseId: string): Promise<Resource[]> {
    const response = await fetch(`${API_BASE}/resources/course/${courseId}`);
    if (!response.ok) throw new Error('Failed to fetch resources by course');
    return response.json();
  },

  async getQuiz(lessonId: string): Promise<Quiz> {
    const response = await fetch(`${API_BASE}/quizzes/${lessonId}`);
    if (!response.ok) throw new Error('Failed to fetch quiz');
    return response.json();
  },

  async getPracticeQuestions(lessonId: string): Promise<PracticeQuestion[]> {
    const response = await fetch(`${API_BASE}/practice/${lessonId}`);
    if (!response.ok) throw new Error('Failed to fetch practice questions');
    return response.json();
  },

  async getCodingProblem(lessonId: string): Promise<any> {
    const response = await fetch(`${API_BASE}/coding/${lessonId}`);
    if (!response.ok) throw new Error('Failed to fetch coding problem');
    const data = await response.json();
    return data[0] || null;
  }
};
