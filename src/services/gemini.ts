import { GoogleGenAI } from "@google/genai";

const getAI = () => {
  let apiKey = process.env.GEMINI_API_KEY || (import.meta as any).env?.VITE_GEMINI_API_KEY;
  
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey === 'your_actual_api_key_here') {
    // Fallback to localStorage for local development
    apiKey = localStorage.getItem('GEMINI_API_KEY');
    
    if (!apiKey) {
      apiKey = window.prompt("Gemini API Key is missing!\n\nPlease enter your Gemini API Key to use the AI Tutor:");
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

export const getTutorResponse = async (prompt: string, context?: string) => {
  const ai = getAI();
  const model = ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: [
      {
        role: "user",
        parts: [{ text: `You are an encouraging and expert AI tutor for Edu Spark. 
        Context: ${context || 'General learning'}
        
        Question: ${prompt}` }]
      }
    ],
    config: {
      systemInstruction: "You are a helpful, patient, and engaging AI tutor. Your goal is to explain complex concepts simply and spark curiosity in students. Use analogies and ask follow-up questions to ensure understanding.",
    }
  });

  const response = await model;
  return response.text;
};
