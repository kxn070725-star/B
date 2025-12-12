import { GoogleGenAI } from "@google/genai";
import { GEMINI_IMAGE_MODEL } from '../constants';

// NOTE: This assumes process.env.API_KEY is available.
// In a real deployed environment, handle this securely.
const apiKey = process.env.API_KEY || ''; 

let ai: GoogleGenAI | null = null;

if (apiKey) {
    ai = new GoogleGenAI({ apiKey });
}

export const generateAIImage = async (prompt: string): Promise<string | null> => {
  if (!ai || !apiKey) {
    console.warn("Gemini API Key missing");
    return null;
  }

  try {
    // Using gemini-2.5-flash-image for generation as requested in system instructions
    // Note: 'imagen' models are usually better for pure generation, but we follow the prompt's preference 
    // for the 'banana' series unless high quality is asked. 
    // However, gemini-2.5-flash-image is often multimodal understanding. 
    // If the prompt implies text-to-image generation is fully supported by this model endpoint in this context:
    
    /* 
       Per system instructions: 
       "Generate images using gemini-2.5-flash-image by default"
       "The output response may contain both image and text parts"
    */

    const response = await ai.models.generateContent({
      model: GEMINI_IMAGE_MODEL, 
      contents: prompt,
    });
    
    // Extract image
    if (response.candidates && response.candidates[0].content.parts) {
        for (const part of response.candidates[0].content.parts) {
            if (part.inlineData) {
                return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
            }
        }
    }
    
    return null;
  } catch (error) {
    console.error("Gemini Image Gen Error:", error);
    return null;
  }
};
