
import { GoogleGenAI, Modality } from "@google/genai";

const PROMPT = "Observe the sign language gesture in this frame. If it is a clear letter or word, output ONLY that single letter or word. If the meaning is ambiguous or no clear sign is being made, output nothing. DO NOT use markdown, DO NOT use code blocks. Just the word.";

const getApiKey = () => {
  return localStorage.getItem('gemini-api-key') || (process.env.API_KEY as string);
};

// Sanitizes output to remove markdown blocks and extra noise
const sanitizeOutput = (text: string): string => {
  if (!text) return "";
  // Remove markdown code blocks if they exist
  let cleaned = text.replace(/```[a-z]*\n?/gi, '').replace(/```/g, '');
  // Extract just the first word if the model rambles
  cleaned = cleaned.trim().split(/\s+/)[0];
  // Remove any remaining non-alphanumeric characters (keep basic punctuation if needed, but for signs usually not)
  cleaned = cleaned.replace(/[^a-zA-Z0-9]/g, '');
  return cleaned;
};

export const translateFrame = async (base64Image: string): Promise<string> => {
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
          { text: PROMPT }
        ]
      },
      config: {
        temperature: 0.1,
        topP: 0.1,
      }
    });

    const rawText = response.text?.trim() || "";
    return sanitizeOutput(rawText);
  } catch (error) {
    console.error("Gemini Vision Error:", error);
    throw error;
  }
};

export const generateSpeech = async (text: string): Promise<Uint8Array | null> => {
  if (!text || text.trim().length === 0) return null;
  
  try {
    const ai = new GoogleGenAI({ apiKey: getApiKey() });
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text: `Say clearly and naturally: ${text}` }] }],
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
    if (base64Audio) {
      return decodeBase64(base64Audio);
    }
    return null;
  } catch (error) {
    console.error("Gemini TTS Error:", error);
    throw error;
  }
};

function decodeBase64(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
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
  const numChannels = 1;
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}
