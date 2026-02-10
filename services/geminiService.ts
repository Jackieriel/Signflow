
import { GoogleGenAI, Modality } from "@google/genai";

const getSystemPrompt = (context: string) => `You are a high-performance ASL (American Sign Language) Interpreter.

CRITICAL INSTRUCTION: 
- FOCUS: Focus exclusively on the user's hands, finger positions, and facial expression.
- COMMON PHRASES: Recognize and translate multi-word concepts as a single output (e.g., "I love you", "How are you", "Thank you").
- PEAK DETECTION: Output a result ONLY when a sign is clearly formed (the "peak"). 
- IDLE STATE: If the hands are moving, transitioning, or resting, output [IDLE].

Task: Translate the current gesture into its English equivalent.
Recent Context: "${context || 'Starting conversation'}".

Rules:
1. Output ONLY the English word or common phrase. No descriptions.
2. Be extremely precise with finger positions (e.g., distinguish "I love you" sign from "Rock on" or "Horns").
3. Output a single period "." if the user drops their hands significantly.
4. Ignore any background text or clothing logos.`;

const getApiKey = () => {
  return localStorage.getItem('gemini-api-key') || (process.env.API_KEY as string);
};

const sanitizeOutput = (text: string): string => {
  if (!text) return "";
  let cleaned = text.replace(/```[a-z]*\n?/gi, '').replace(/```/g, '').trim();
  cleaned = cleaned.split('\n')[0];
  if (cleaned.includes("[IDLE]")) return "[IDLE]";
  // Allow common phrases (up to 5 words)
  if (cleaned.split(' ').length > 6) return "[IDLE]"; 
  return cleaned.replace(/[^a-zA-Z0-9 ?!,.]/g, '');
};

export const translateFrame = async (base64Image: string, context: string = ""): Promise<string> => {
  if (!base64Image || base64Image.length < 10) return "";

  try {
    const ai = new GoogleGenAI({ apiKey: getApiKey() });
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: 'image/jpeg',
              data: base64Image,
            },
          },
          { text: getSystemPrompt(context) }
        ]
      },
      config: {
        temperature: 0.1,
        topP: 0.1,
        thinkingConfig: { thinkingBudget: 0 }
      }
    });

    const rawText = response.text?.trim() || "";
    return sanitizeOutput(rawText);
  } catch (error: any) {
    console.error("Gemini Vision Error:", error);
    let message = error.message || "Connection failed.";
    let status = error.status || 500;
    if (status === 429) throw { status: 429, message: "Quota exceeded." };
    throw { status: status, message: message };
  }
};

export const refineGlossToEnglish = async (rawGloss: string): Promise<string> => {
  if (!rawGloss || rawGloss.length < 2) return rawGloss;
  try {
    const ai = new GoogleGenAI({ apiKey: getApiKey() });
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `Context: ASL to Natural English.
      Polish this sequence: "${rawGloss}"
      Output only the natural English sentence.`,
      config: { temperature: 0.2 }
    });
    return response.text?.trim() || rawGloss;
  } catch (e) {
    return rawGloss;
  }
};

export const generateSpeech = async (text: string): Promise<Uint8Array | null> => {
  if (!text || text.trim().length === 0) return null;
  try {
    const ai = new GoogleGenAI({ apiKey: getApiKey() });
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text: text }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Kore' },
          },
        },
      },
    });
    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (base64Audio) return decodeBase64(base64Audio);
    return null;
  } catch (error) {
    console.error("Gemini TTS Error:", error);
    throw error;
  }
};

function decodeBase64(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

export async function decodeAudioPCM(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number = 24000
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const buffer = ctx.createBuffer(1, dataInt16.length, sampleRate);
  const channelData = buffer.getChannelData(0);
  for (let i = 0; i < dataInt16.length; i++) {
    channelData[i] = dataInt16[i] / 32768.0;
  }
  return buffer;
}
