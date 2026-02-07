
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { UserProfile, TranslationItem } from '../types';
import { translateFrame, generateSpeech, decodeAudioPCM } from '../services/geminiService';

interface DashboardProps { 
  user: UserProfile; 
  onLogout: () => void; 
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}
interface DialogueMessage extends TranslationItem { type: 'SIGN'; }
const COOLDOWN_SECONDS = 30;

export const Dashboard: React.FC<DashboardProps> = ({ user, onLogout, theme, onToggleTheme }) => {
  const [isListening, setIsListening] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isAudioEnabled, setIsAudioEnabled] = useState(true);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>("user");
  const [hasMultipleCameras, setHasMultipleCameras] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState(localStorage.getItem('gemini-api-key') || "");
  const [dialogue, setDialogue] = useState<DialogueMessage[]>([]);
  const [lastSign, setLastSign] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [cooldownTime, setCooldownTime] = useState(0);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const lastTranslationRef = useRef<string>("");
  const intervalRef = useRef<number | null>(null);
  const cooldownIntervalRef = useRef<number | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    const checkCameras = async () => {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        setHasMultipleCameras(devices.filter(d => d.kind === 'videoinput').length > 1);
      } catch (err) { console.error(err); }
    };
    checkCameras();
  }, []);

  const startCamera = async () => {
    try {
      stopCamera();
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode } 
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setError(null);
    } catch (err) {
      setError("Camera access required.");
      setIsListening(false);
    }
  };

  const stopCamera = () => {
    if (videoRef.current?.srcObject) {
      (videoRef.current.srcObject as MediaStream).getTracks().forEach(t => t.stop());
      videoRef.current.srcObject = null;
    }
  };

  const saveApiKey = () => {
    localStorage.setItem('gemini-api-key', apiKeyInput);
    setIsSettingsOpen(false);
    setError(null);
    setQuotaExceeded(false);
  };

  const playTranslationAudio = async (text: string) => {
    if (!isAudioEnabled || quotaExceeded || !text.trim()) return;
    try {
      if (!audioContextRef.current) audioContextRef.current = new AudioContext();
      const ctx = audioContextRef.current;
      const audioData = await generateSpeech(text);
      if (audioData) {
        const buffer = await decodeAudioPCM(audioData, ctx, 24000);
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(ctx.destination);
        source.start();
      }
    } catch (e: any) { if (e.status === 429) triggerCooldown(); }
  };

  const triggerCooldown = () => {
    setQuotaExceeded(true);
    setCooldownTime(COOLDOWN_SECONDS);
    if (cooldownIntervalRef.current) clearInterval(cooldownIntervalRef.current);
    cooldownIntervalRef.current = window.setInterval(() => {
      setCooldownTime(p => {
        if (p <= 1) { clearInterval(cooldownIntervalRef.current!); setQuotaExceeded(false); return 0; }
        return p - 1;
      });
    }, 1000);
  };

  const captureAndTranslate = useCallback(async () => {
    if (!videoRef.current || !canvasRef.current || !isListening || quotaExceeded || isAnalyzing) return;
    const video = videoRef.current;
    if (video.readyState < 2) return;
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;

    try {
      setIsAnalyzing(true);
      canvasRef.current.width = video.videoWidth;
      canvasRef.current.height = video.videoHeight;
      ctx.drawImage(video, 0, 0);
      const base64 = canvasRef.current.toDataURL('image/jpeg', 0.5).split(',')[1];
      const result = await translateFrame(base64);

      if (result && result !== lastTranslationRef.current) {
        lastTranslationRef.current = result;
        setLastSign(result);
        setDialogue(prev => [{ id: Math.random().toString(36).substr(2, 9), text: result, timestamp: Date.now(), type: 'SIGN' }, ...prev]);
        playTranslationAudio(result);
      }
    } catch (err: any) {
      if (err.status === 429) triggerCooldown();
      else setError(`Vision Error: ${err.message?.slice(0, 30)}`);
    } finally { setIsAnalyzing(false); }
  }, [isListening, isAnalyzing, isAudioEnabled, quotaExceeded]);

  useEffect(() => {
    if (isListening && !quotaExceeded) {
      startCamera();
      intervalRef.current = window.setInterval(captureAndTranslate, 3000);
    } else {
      stopCamera();
      if (intervalRef.current) clearInterval(intervalRef.current);
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      if (cooldownIntervalRef.current) clearInterval(cooldownIntervalRef.current);
    };
  }, [isListening, captureAndTranslate, quotaExceeded, facingMode]);

  return (
    <div className="max-w-7xl mx-auto p-4 lg:p-8 flex flex-col h-screen overflow-hidden bg-white dark:bg-slate-950 transition-colors duration-300">
      {isSettingsOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-xl" onClick={() => setIsSettingsOpen(false)}></div>
          <div className="relative w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[2.5rem] p-10 shadow-2xl">
            <h2 className="text-2xl font-black mb-2 dark:text-white">System Config</h2>
            <input type="password" value={apiKeyInput} onChange={e => setApiKeyInput(e.target.value)} placeholder="API Key..." className="w-full bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-4 text-xs font-bold dark:text-white mb-6" />
            <button onClick={saveApiKey} className="w-full py-4 bg-gradient-to-r from-blue-600 to-purple-600 text-white text-[10px] font-black uppercase tracking-widest rounded-xl">Save</button>
            <button onClick={() => setIsSettingsOpen(false)} className="mt-4 w-full py-4 text-slate-400 dark:text-slate-500 text-[10px] font-black uppercase">Cancel</button>
          </div>
        </div>
      )}

      <header className="flex flex-col md:flex-row justify-between items-center mb-6 gap-4 border-b border-slate-100 dark:border-slate-800 pb-4 shrink-0">
        <div>
          <h1 className="text-3xl font-black tracking-tighter bg-gradient-to-r from-blue-500 to-purple-500 bg-clip-text text-transparent">SIGNFLOW</h1>
          <p className="text-slate-400 dark:text-slate-500 text-[10px] uppercase tracking-[0.3em] font-black">Operator: {user.displayName}</p>
        </div>
        <div className="flex items-center gap-4">
          <button 
            onClick={onToggleTheme}
            className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 text-slate-400 dark:text-slate-500 hover:scale-110 transition-all border border-slate-200 dark:border-slate-800"
            title="Toggle Theme"
          >
            {theme === 'dark' ? (
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364-6.364l-.707.707M6.343 17.657l-.707.707M16.95 16.95l.707.707M7.05 7.05l.707-.707M12 8a4 4 0 100 8 4 4 0 000-8z" /></svg>
            ) : (
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" /></svg>
            )}
          </button>
          <button onClick={() => setIsSettingsOpen(true)} className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 text-slate-400 dark:text-slate-500 hover:text-purple-500 border border-slate-200 dark:border-slate-800"><svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg></button>
          <button onClick={() => setIsAudioEnabled(!isAudioEnabled)} className={`px-4 py-1.5 rounded-full border text-[9px] font-black uppercase tracking-widest transition-all ${isAudioEnabled ? 'border-purple-500 text-purple-600 dark:text-purple-400 bg-purple-500/5' : 'border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-600'}`}>{isAudioEnabled ? 'Voice ON' : 'Voice OFF'}</button>
          <button onClick={onLogout} className="text-[10px] font-black uppercase tracking-widest text-slate-400 dark:text-slate-600 hover:text-red-500 transition-colors">Exit</button>
        </div>
      </header>

      <main className="grid grid-cols-1 lg:grid-cols-2 gap-6 flex-1 min-h-0">
        <div className="flex flex-col gap-4 min-h-0">
          <div className="relative flex-1 bg-slate-100 dark:bg-black rounded-[2rem] overflow-hidden border border-slate-200 dark:border-slate-800 shadow-2xl transition-colors">
            <video ref={videoRef} autoPlay playsInline muted className={`w-full h-full object-cover transition-opacity duration-1000 ${isListening ? 'opacity-100' : 'opacity-30'}`} />
            
            {!isListening && (
              <div className="absolute inset-0 flex items-center justify-center bg-white/40 dark:bg-slate-950/40 backdrop-blur-sm z-10">
                <p className="text-slate-400 dark:text-slate-500 uppercase tracking-[0.6em] text-[10px] font-black border-y border-slate-200 dark:border-slate-800 py-4">Link Ready</p>
              </div>
            )}

            {quotaExceeded && (
              <div className="absolute inset-0 flex items-center justify-center bg-red-100/60 dark:bg-red-950/60 backdrop-blur-xl z-30">
                <div className="text-center">
                  <h3 className="text-red-600 dark:text-red-400 font-black uppercase tracking-[0.3em] text-sm mb-2">Neural Saturation: {cooldownTime}s</h3>
                  <div className="w-12 h-1 bg-red-500 animate-pulse mx-auto"></div>
                </div>
              </div>
            )}
            
            <div className="absolute top-6 left-6 z-20 flex gap-2">
              <div className={`px-4 py-1.5 rounded-full text-[9px] font-black flex items-center gap-3 border backdrop-blur-md ${isListening ? 'bg-green-500/10 border-green-500/30 text-green-600 dark:text-green-400' : 'bg-white/50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-700 text-slate-400 dark:text-slate-500'}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${isListening ? 'bg-green-500 animate-pulse' : 'bg-slate-300 dark:bg-slate-700'}`}></span>
                {isListening ? 'LIVE' : 'IDLE'}
              </div>
              {isListening && hasMultipleCameras && (
                <button onClick={() => setFacingMode(f => f === 'user' ? 'environment' : 'user')} className="px-4 py-1.5 rounded-full bg-white/50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 text-[9px] font-black uppercase hover:text-slate-900 dark:hover:text-white backdrop-blur-md transition-all">Flip Cam</button>
              )}
            </div>
            <canvas ref={canvasRef} className="hidden" />
          </div>

          <button onClick={() => setIsListening(!isListening)} disabled={quotaExceeded} className={`w-full py-5 rounded-2xl font-black uppercase tracking-[0.3em] text-xs transition-all border shadow-2xl ${isListening ? 'bg-red-500 text-white border-red-600' : 'bg-gradient-to-r from-blue-600 to-purple-600 text-white'}`}>
            {isListening ? 'Terminate Stream' : 'Initialize Link'}
          </button>
        </div>

        <div className="flex flex-col gap-4 min-h-0">
          <div className="flex-1 bg-slate-50 dark:bg-slate-900/20 backdrop-blur-xl rounded-[2rem] border border-slate-200 dark:border-slate-800 p-8 flex flex-col min-h-0 shadow-2xl transition-colors">
            <h2 className="text-[10px] font-black text-slate-400 dark:text-slate-600 uppercase tracking-[0.4em] mb-6 border-b border-slate-100 dark:border-slate-800 pb-4">Interpretation Log</h2>
            <div className="flex-1 overflow-y-auto pr-2 space-y-4 custom-scrollbar">
              {dialogue.length === 0 ? (
                <div className="h-full flex items-center justify-center opacity-10"><p className="text-[10px] uppercase tracking-[0.5em] font-black text-slate-400">Awaiting signals...</p></div>
              ) : (
                dialogue.map(msg => (
                  <div key={msg.id} className="flex flex-col items-start animate-in slide-in-from-bottom-2">
                    <div className="w-full p-5 rounded-3xl bg-white dark:bg-purple-500/10 border border-slate-200 dark:border-purple-500/20 text-purple-600 dark:text-purple-400 shadow-sm dark:shadow-none transition-all">
                      <div className="flex justify-between items-center mb-1">
                        <p className="text-[8px] font-black uppercase tracking-widest opacity-50">Interpreted Signal</p>
                        <p className="text-[8px] font-black opacity-30">{new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                      </div>
                      <p className="text-3xl font-black tracking-tight leading-tight uppercase text-slate-900 dark:text-purple-400">{msg.text}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
          
          <div className="p-6 bg-slate-50 dark:bg-slate-950/40 rounded-[2rem] border border-slate-100 dark:border-slate-900 flex items-center justify-center transition-colors">
            <p className="text-[10px] font-black text-slate-400 dark:text-slate-700 uppercase tracking-[0.2em] text-center">
              System monitoring live ASL input stream <br/> 
              <span className="text-blue-500/50">One sign at a time // Polling vision neural engine</span>
            </p>
          </div>
        </div>
      </main>

      <footer className="mt-6 text-[9px] text-slate-400 dark:text-slate-700 flex flex-col md:flex-row justify-between uppercase tracking-[0.4em] font-black border-t border-slate-100 dark:border-slate-900 pt-4 shrink-0 gap-4">
        <div className="flex gap-4">
          <span>Neural Link Active</span>
          <span className="opacity-50">Gemini 3 Flash Vision</span>
        </div>
        <div className="text-center md:text-right">
          © 2026 SignFlow. Built for the Gemini 3 Hackathon by Jackson Jonah.
        </div>
      </footer>
    </div>
  );
};
