# SignFlow: Real-Time Neural ASL Interpreter

**SignFlow** is a high-performance, browser-native translation system that bridges the gap between American Sign Language (ASL) and spoken English. By leveraging the multimodal power of **Gemini 3 Flash**, it transforms visual gestures into immediate text and human-like speech.

## 🚀 Vision & Inspiration
Communication is a fundamental human right. SignFlow was built with the philosophy of **"Ambient Accessibility"**—creating a world where technology facilitates seamless connection without the need for expensive hardware or human interpreters. By utilizing the low-latency "neural throughput" of Gemini 3, we've achieved a system that feels like it's listening rather than calculating.

## ✨ Core Features
- **Neural Vision**: Real-time ASL gesture recognition using `gemini-3-flash-preview`.
- **Native Speech**: Instant conversion of interpreted signs into natural-sounding audio via `gemini-2.5-flash-preview-tts`.
- **Zero Friction**: No login required. Users can initialize a "Neural Link" and start communicating instantly.
- **Responsive Dashboard**: A high-contrast, "Cyber-Minimalist" interface designed for maximum accessibility in both light and dark modes.
- **Adaptive Polling**: Intelligent gesture detection that polls the vision engine every 3 seconds to ensure accuracy while managing API quotas.

## 🛠 Tech Stack
- **Framework**: React 19 (TypeScript)
- **AI Engine**: Google Gemini API (`@google/genai`)
  - `gemini-3-flash-preview` (Visual Reasoning)
  - `gemini-2.5-flash-preview-tts` (Speech Synthesis)
- **Styling**: Tailwind CSS
- **Infrastructure**: ESM.sh (Module management)
- **Web APIs**: 
  - MediaDevices API (Camera access)
  - Canvas API (Frame processing)
  - Web Audio API (Raw PCM decoding & playback)

## 🧠 How It Works
1. **Visual Capture**: The system captures a video frame $V$ from the user's webcam.
2. **Neural Interpretation**: The frame is sent to the Gemini 3 vision encoder, which performs zero-shot classification to find the most probable sign $S$:
   $$P(S | V) = \max_{s \in \text{Lexicon}} P(s | V)$$
3. **Text-to-Speech (TTS)**: The interpreted word is passed to the Gemini TTS engine.
4. **Audio Decoding**: The returned base64 raw PCM data is decoded into an `AudioBuffer` and played with sub-millisecond precision using the Web Audio API.

## 🛠 Setup
1. Open the application.
2. Click **"Start Translating"** or **"Launch"**.
3. In the Dashboard, click the **Settings icon** and enter your Google Gemini API Key.
4. Click **"Initialize Link"** and grant camera permissions.
5. Start signing!

---
*Built for the Gemini 3 Hackathon by Jackson Jonah.*