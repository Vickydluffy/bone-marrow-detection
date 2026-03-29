import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export interface SegmentationResult {
  detected: boolean;
  confidence: number;
  regions: {
    label: string;
    coordinates: [number, number, number, number]; // [ymin, xmin, ymax, xmax] in 0-1000 scale
    description: string;
  }[];
  summary: string;
}

export async function analyzeBoneMarrow(base64Image: string, mimeType: string): Promise<SegmentationResult> {
  const model = "gemini-3.1-pro-preview";
  
  const prompt = `
    You are a medical imaging expert. Analyze this image for bone marrow detection and segmentation.
    Identify regions that likely contain bone marrow.
    Return the result in JSON format with the following structure:
    {
      "detected": boolean,
      "confidence": number (0-1),
      "regions": [
        {
          "label": "Bone Marrow",
          "coordinates": [ymin, xmin, ymax, xmax], // normalized 0-1000
          "description": "brief medical observation"
        }
      ],
      "summary": "overall medical summary of the segmentation"
    }
  `;

  const response = await ai.models.generateContent({
    model,
    contents: [
      {
        parts: [
          { text: prompt },
          {
            inlineData: {
              data: base64Image.split(',')[1],
              mimeType
            }
          }
        ]
      }
    ],
    config: {
      responseMimeType: "application/json"
    }
  });

  try {
    return JSON.parse(response.text || "{}");
  } catch (e) {
    console.error("Failed to parse Gemini response", e);
    throw new Error("Analysis failed to return valid data.");
  }
}
