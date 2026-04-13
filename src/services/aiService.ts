import { GoogleGenAI, Type } from "@google/genai";

const getAI = () => {
  // Try to get the API key from process.env (Vite define) or import.meta.env
  let apiKey = process.env.GEMINI_API_KEY || (import.meta as any).env?.VITE_GEMINI_API_KEY;
  
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey === 'your_actual_api_key_here') {
    // Fallback to localStorage for local development
    apiKey = localStorage.getItem('GEMINI_API_KEY');
    
    if (!apiKey) {
      apiKey = window.prompt("Gemini API Key is missing!\n\nPlease enter your Gemini API Key to use AI features (Learning Path, Study Plan, etc.):");
      if (apiKey) {
        localStorage.setItem('GEMINI_API_KEY', apiKey);
      } else {
        console.error("GEMINI_API_KEY is missing or invalid!");
        throw new Error("GEMINI_API_KEY is missing");
      }
    }
  }
  
  return new GoogleGenAI({ apiKey });
};

export const aiService = {
  async generateLearningPath(goal: string) {
    const ai = getAI();
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Generate a structured learning path for the goal: "${goal}". 
      Return a JSON array of steps, where each step has:
      - title: string
      - description: string
      - level: "Beginner" | "Intermediate" | "Advanced"
      - status: "pending"`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              description: { type: Type.STRING },
              level: { type: Type.STRING, enum: ["Beginner", "Intermediate", "Advanced"] },
              status: { type: Type.STRING, enum: ["pending"] }
            },
            required: ["title", "description", "level", "status"]
          }
        }
      }
    });
    return JSON.parse(response.text);
  },

  async generateStudyPlan(goal: string, availableTime: string) {
    const ai = getAI();
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Generate a weekly study schedule for a student aiming for "${goal}" with "${availableTime}" available daily.
      Return a JSON array of objects, each with:
      - day: string (Monday-Sunday)
      - tasks: array of objects with 'text' (string) and 'completed' (boolean, always false)
      - timeSlot: string`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              day: { type: Type.STRING },
              tasks: { 
                type: Type.ARRAY, 
                items: { 
                  type: Type.OBJECT,
                  properties: {
                    text: { type: Type.STRING },
                    completed: { type: Type.BOOLEAN }
                  },
                  required: ["text", "completed"]
                } 
              },
              timeSlot: { type: Type.STRING }
            },
            required: ["day", "tasks", "timeSlot"]
          }
        }
      }
    });
    return JSON.parse(response.text);
  },

  async getAdaptiveRecommendation(performance: number, currentLevel: string) {
    const ai = getAI();
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `A student has a quiz performance of ${performance}% at the ${currentLevel} level. 
      Recommend the next course of action (easier content if performance < 60%, advanced if > 85%, otherwise stay at current level).
      Return a JSON object with:
      - recommendation: string
      - reasoning: string
      - suggestedTopic: string`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            recommendation: { type: Type.STRING },
            reasoning: { type: Type.STRING },
            suggestedTopic: { type: Type.STRING }
          },
          required: ["recommendation", "reasoning", "suggestedTopic"]
        }
      }
    });
    return JSON.parse(response.text);
  },

  async getTutorResponse(question: string, history: any[]) {
    const ai = getAI();
    const chat = ai.chats.create({
      model: "gemini-3-flash-preview",
      config: {
        systemInstruction: "You are a helpful academic tutor. Answer questions clearly and concisely based on educational topics. If a question is not academic, politely redirect the student.",
      },
      history: history.map(msg => ({
        role: msg.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: msg.content }]
      }))
    });

    const response = await chat.sendMessage({
      message: question
    });
    return response.text;
  },

  async getRecommendations(interests: string[], completedCourses: string[]) {
    const ai = getAI();
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Based on the user's interests: [${interests.join(', ')}] and completed courses: [${completedCourses.join(', ')}], recommend 3 new course topics they should explore.
      Return a JSON array of objects:
      - title: string
      - reasoning: string
      - difficulty: "Beginner" | "Intermediate" | "Advanced"`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              reasoning: { type: Type.STRING },
              difficulty: { type: Type.STRING, enum: ["Beginner", "Intermediate", "Advanced"] }
            },
            required: ["title", "reasoning", "difficulty"]
          }
        }
      }
    });
    return JSON.parse(response.text);
  },

  async generateQuiz(lessonTitle: string, courseTitle: string, lessonId: string) {
    const ai = getAI();
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Generate a 5-question multiple choice quiz for the lesson "${lessonTitle}" from the course "${courseTitle}". 
      The questions should be challenging but fair. 
      For each question, provide a detailed explanation of why the correct answer is right.
      Return the quiz in JSON format following the schema:
      {
        "id": "string",
        "lessonId": "${lessonId}",
        "questions": [
          {
            "id": "string",
            "text": "string",
            "options": ["string", "string", "string", "string"],
            "correctAnswer": number (0-3),
            "explanation": "string"
          }
        ]
      }`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.STRING },
            lessonId: { type: Type.STRING },
            questions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  text: { type: Type.STRING },
                  options: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING }
                  },
                  correctAnswer: { type: Type.INTEGER },
                  explanation: { type: Type.STRING }
                },
                required: ["id", "text", "options", "correctAnswer", "explanation"]
              }
            }
          },
          required: ["id", "lessonId", "questions"]
        }
      }
    });
    return JSON.parse(response.text);
  }
};
