
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { UserProfile, TranslationItem } from '../types';
import { translateFrame, generateSpeech, decodeAudioPCM, refineGlossToEnglish } from '../services/geminiService';

interface DashboardProps { 
  theme: 'light' | 'dark';
  onLogout: () => void; 
  onToggleTheme: () => void;
  user: UserProfile; 
}

const COOLDOWN_SECONDS = 30;
const AUTO_REFINE_DELAY = 1800; // Slightly faster refinement for better flow
const MIN_POLLING_DELAY = 600; 
const STABILITY_THRESHOLD = 2; 
const MAX_CONCURRENT_REQUESTS = 1;

export const Dashboard: React.FC<DashboardProps> = ({ user, onLogout, theme, onToggleTheme }) => {
  const [isListening, setIsListening] = useState(false);
  const [isCameraReady, setIsCameraReady] = useState(false);
  const [activeRequests, setActiveRequests] = useState(0);
  const [aiStatus, setAiStatus] = useState<string>("Standby");
  const [isAudioEnabled, setIsAudioEnabled] = useState(true);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isRefining, setIsRefining] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState(localStorage.getItem('gemini-api-key') || "");
  
  const [rawGloss, setRawGloss] = useState<string>("");
  const [refinedSentence, setRefinedSentence] = useState<string>("");
  const [candidateSign, setCandidateSign] = useState<string | null>(null);
  const [stabilityCount, setStabilityCount] = useState(0);
  const [history, setHistory] = useState<TranslationItem[]>([]);
  
  const [error, setError] = useState<{message: string, type: 'quota' | 'general' | 'highDemand' | 'key'} | null>(null);
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [cooldownTime, setCooldownTime] = useState(0);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rawGlossRef = useRef<string>("");
  const lastCommittedSignRef = useRef<string>("");
  const refineTimeoutRef = useRef<number | null>(null);
  const intervalRef = useRef<number | null>(null);
  const cooldownIntervalRef = useRef<number | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    rawGlossRef.current = rawGloss;
  }, [rawGloss]);

  const playAudio = async (text: string) => {
    if (!isAudioEnabled || !text) return;
    try {
      // Initialize or resume audio context (browser requirement)
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      }
      
      const ctx = audioContextRef.current;
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }

      const audioData = await generateSpeech(text);
      if (audioData) {
        const buffer = await decodeAudioPCM(audioData, ctx);
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(ctx.destination);
        source.start();
      }
    } catch (e) {
      console.error("Audio Playback Error:", e);
    }
  };

  const polishAndArchive = useCallback(async () => {
    const currentGloss = rawGlossRef.current;
    if (!currentGloss.trim()) return;
    
    setIsRefining(true);
    setAiStatus("Synthesizing Sentence...");
    try {
      const polished = await refineGlossToEnglish(currentGloss);
      setRefinedSentence(polished);
      
      // VOICE THE FINAL SENTENCE
      playAudio(polished);

      setHistory(prev => [{ 
        id: Math.random().toString(36).substr(2, 9), 
        text: polished, 
        timestamp: Date.now() 
      }, ...prev]);
      
      setRawGloss("");
      lastCommittedSignRef.current = "";
      setCandidateSign(null);
      setStabilityCount(0);
    } catch (e) {
      console.error("Refinement error:", e);
    } finally {
      setIsRefining(false);
      setAiStatus("Ready");
    }
  }, [isAudioEnabled]);

  const commitSign = useCallback((sign: string) => {
    const cleanSign = sign.toLowerCase().replace(/[.?!,]/g, '').trim();
    const cleanLast = lastCommittedSignRef.current.toLowerCase().replace(/[.?!,]/g, '').trim();

    // Prevent immediate re-commits of the same sign
    if (cleanSign === cleanLast && cleanSign.length > 0) return;

    setRawGloss(prev => {
      const base = prev.trim();
      if (!base) return sign;
      return `${base} ${sign}`;
    });

    lastCommittedSignRef.current = sign;
    
    // Voice the individual sign for immediate feedback
    playAudio(sign);
    
    setCandidateSign(null);
    setStabilityCount(0);
    setRefinedSentence(""); 

    if (refineTimeoutRef.current) window.clearTimeout(refineTimeoutRef.current);
    refineTimeoutRef.current = window.setTimeout(polishAndArchive, AUTO_REFINE_DELAY);
  }, [polishAndArchive]);

  const processResult = useCallback((result: string) => {
    if (result === "[IDLE]" || !result) {
      setCandidateSign(null);
      setStabilityCount(0);
    } else {
      const cleanResult = result.toLowerCase().replace(/[.?!,]/g, '').trim();
      setCandidateSign(prevCandidate => {
        const cleanCandidate = prevCandidate?.toLowerCase().replace(/[.?!,]/g, '').trim();
        
        if (cleanResult === cleanCandidate) {
          setStabilityCount(prevCount => {
            const nextCount = prevCount + 1;
            if (nextCount >= STABILITY_THRESHOLD) {
              commitSign(result);
              return 0;
            }
            return nextCount;
          });
          return prevCandidate;
        } else {
          setStabilityCount(1);
          return result;
        }
      });
    }
  }, [commitSign]);

  const captureLane = useCallback(async () => {
    if (!videoRef.current || !canvasRef.current || !isListening || !isCameraReady || quotaExceeded || activeRequests >= MAX_CONCURRENT_REQUESTS) return;
    
    const apiKey = localStorage.getItem('gemini-api-key') || process.env.API_KEY;
    if (!apiKey) {
      setError({ message: "Neural Link requires an API Key. Open Settings.", type: 'key' });
      setIsListening(false);
      return;
    }

    try {
      setActiveRequests(prev => prev + 1);
      setAiStatus("Interpreting...");
      
      const ctx = canvasRef.current.getContext('2d');
      if (!ctx) return;
      
      const video = videoRef.current;
      const targetHeight = 540; 
      const scale = targetHeight / video.videoHeight;
      canvasRef.current.width = video.videoWidth * scale;
      canvasRef.current.height = targetHeight;
      ctx.drawImage(video, 0, 0, canvasRef.current.width, targetHeight);
      
      const base64 = canvasRef.current.toDataURL('image/jpeg', 0.6).split(',')[1];
      const result = await translateFrame(base64, rawGlossRef.current);
      processResult(result);

    } catch (err: any) {
      if (err.status === 429) {
        setQuotaExceeded(true);
        triggerCooldown();
      }
    } finally {
      setActiveRequests(prev => Math.max(0, prev - 1));
      if (activeRequests <= 1) setAiStatus("Live Feed Active");
    }
  }, [isListening, isCameraReady, quotaExceeded, activeRequests, processResult]);

  const startCamera = async () => {
    setError(null);
    setAiStatus("Opening Vision Link...");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" } 
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.onplaying = () => {
          setIsCameraReady(true);
          setAiStatus("Neural Link Active");
        };
        // Fallback for browsers that don't trigger onplaying immediately
        setTimeout(() => {
          if (videoRef.current && !isCameraReady && videoRef.current.readyState >= 3) {
            setIsCameraReady(true);
            setAiStatus("Neural Link Active");
          }
        }, 3000);
        await videoRef.current.play();
      }
    } catch (err) {
      setError({ message: "Camera failed. Check hardware/permissions.", type: 'general' });
      setIsListening(false);
    }
  };

  const stopCamera = () => {
    setIsCameraReady(false);
    if (videoRef.current?.srcObject) {
      (videoRef.current.srcObject as MediaStream).getTracks().forEach(t => t.stop());
      videoRef.current.srcObject = null;
    }
  };

  const triggerCooldown = () => {
    setCooldownTime(COOLDOWN_SECONDS);
    if (cooldownIntervalRef.current) clearInterval(cooldownIntervalRef.current);
    cooldownIntervalRef.current = window.setInterval(() => {
      setCooldownTime(p => {
        if (p <= 1) { 
          clearInterval(cooldownIntervalRef.current!); 
          setQuotaExceeded(false); 
          setError(null);
          return 0; 
        }
        return p - 1;
      });
    }, 1000);
  };

  useEffect(() => {
    if (isListening) {
      startCamera();
    } else {
      stopCamera();
    }
    return () => stopCamera();
  }, [isListening]);

  useEffect(() => {
    if (isListening && isCameraReady && !quotaExceeded) {
      intervalRef.current = window.setInterval(captureLane, MIN_POLLING_DELAY);
    } else {
      if (intervalRef.current) clearInterval(intervalRef.current);
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isListening, isCameraReady, quotaExceeded, captureLane]);

  return (
    <div className="max-w-7xl mx-auto p-4 lg:p-8 flex flex-col h-screen overflow-hidden bg-white dark:bg-slate-950 transition-colors duration-300">
      {isSettingsOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 animate-in fade-in duration-300">
          <div className="absolute inset-0 bg-slate-950/95 backdrop-blur-2xl" onClick={() => setIsSettingsOpen(false)}></div>
          <div className="relative w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[3rem] p-12 shadow-2xl scale-in-center">
            <h2 className="text-3xl font-black mb-8 dark:text-white uppercase tracking-tighter">System Access</h2>
            <p className="text-slate-500 text-[10px] font-black uppercase tracking-[0.2em] mb-6">Enter Gemini 3 Flash API Key</p>
            <input 
              type="password" 
              value={apiKeyInput} 
              onChange={e => setApiKeyInput(e.target.value)} 
              placeholder="Key here..." 
              className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl px-8 py-6 text-sm font-bold dark:text-white mb-8 focus:ring-4 ring-blue-500/20 outline-none" 
            />
            <button 
              onClick={() => { localStorage.setItem('gemini-api-key', apiKeyInput); setIsSettingsOpen(false); }} 
              className="w-full py-6 bg-gradient-to-r from-blue-600 to-indigo-700 text-white text-[11px] font-black uppercase tracking-widest rounded-2xl hover:brightness-110 shadow-xl shadow-blue-500/20"
            >
              Update Neural Protocol
            </button>
          </div>
        </div>
      )}

      <header className="flex justify-between items-center mb-10 shrink-0">
        <div className="flex items-center gap-5">
          <div className="w-12 h-12 bg-gradient-to-br from-blue-600 to-indigo-700 rounded-2xl flex items-center justify-center text-white font-black shadow-xl rotate-3">SF</div>
          <div>
            <h1 className="text-3xl font-black tracking-tighter text-slate-900 dark:text-white leading-none uppercase">SIGNFLOW</h1>
            <p className="text-slate-400 text-[10px] uppercase tracking-[0.4em] font-black mt-2">v0.6.3 Pro Engine</p>
          </div>
        </div>
        <div className="flex items-center gap-4 bg-slate-100 dark:bg-slate-900/50 p-2 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <button onClick={() => setIsAudioEnabled(!isAudioEnabled)} className={`px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${isAudioEnabled ? 'bg-white dark:bg-slate-800 text-blue-600 shadow-sm ring-1 ring-slate-200 dark:ring-slate-700' : 'text-slate-400'}`}>
            Vocalize {isAudioEnabled ? 'ON' : 'OFF'}
          </button>
          <button onClick={onToggleTheme} className="p-2 text-slate-400 hover:text-blue-500 transition-colors">
            {theme === 'dark' ? <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364-6.364l-.707.707M6.343 17.657l-.707.707M16.95 16.95l.707.707M7.05 7.05l.707-.707M12 8a4 4 0 100 8 4 4 0 000-8z" /></svg> : <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" /></svg>}
          </button>
          <button onClick={() => setIsSettingsOpen(true)} className="p-2 text-slate-400 hover:text-blue-500 transition-colors">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924-1.756-3.35 0a1.724 1.724 0 00-2.573-1.066-1.543.94-3.31-.826-2.37-2.37-1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /></svg>
          </button>
          <button onClick={onLogout} className="px-4 py-2 text-[10px] font-black uppercase text-slate-400 hover:text-red-500 transition-colors">Exit</button>
        </div>
      </header>

      <main className="grid grid-cols-1 lg:grid-cols-2 gap-10 flex-1 min-h-0">
        <div className="flex flex-col gap-8 min-h-0">
          <div className={`relative flex-1 bg-slate-50 dark:bg-black rounded-[4rem] overflow-hidden border-2 transition-all duration-700 shadow-2xl ${activeRequests > 0 ? 'border-blue-500 ring-4 ring-blue-500/10' : 'border-slate-100 dark:border-slate-800'}`}>
            <video ref={videoRef} autoPlay playsInline muted className={`w-full h-full object-cover transition-opacity duration-1000 ${isCameraReady ? 'opacity-100' : 'opacity-0'}`} />
            
            {isListening && !isCameraReady && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-100 dark:bg-slate-900 z-20">
                 <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mb-4"></div>
                 <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Synchronizing Vision Feed...</p>
              </div>
            )}

            {!isListening && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/50 dark:bg-slate-950/80 backdrop-blur-xl z-30">
                <div className="w-24 h-24 rounded-full bg-blue-600/10 border border-blue-500/20 flex items-center justify-center mb-6">
                  <div className="w-12 h-12 bg-blue-600 rounded-full animate-pulse shadow-[0_0_30px_rgba(37,99,235,0.5)]"></div>
                </div>
                <p className="text-[10px] font-black uppercase tracking-[0.4em] text-slate-400 tracking-widest">Interface Ready</p>
              </div>
            )}

            {quotaExceeded && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/95 backdrop-blur-3xl z-[60] text-center p-12">
                <div className="w-20 h-20 bg-red-500/20 rounded-full flex items-center justify-center mb-8 border border-red-500/40 animate-pulse">
                  <svg className="w-10 h-10 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                </div>
                <h3 className="text-white font-black uppercase tracking-widest text-2xl mb-4">Neural Saturation</h3>
                <p className="text-slate-500 text-[10px] font-black uppercase tracking-widest">Re-linking in {cooldownTime}s</p>
              </div>
            )}

            <div className="absolute top-10 left-10 z-40 flex flex-col gap-3">
              <div className={`px-6 py-2.5 rounded-full text-[10px] font-black flex items-center gap-4 backdrop-blur-2xl border ${isCameraReady ? 'bg-green-500/10 border-green-500/30 text-green-500' : 'bg-slate-900/40 border-slate-700 text-slate-400'}`}>
                <span className={`w-2.5 h-2.5 rounded-full ${isCameraReady ? 'bg-green-500 animate-pulse' : 'bg-slate-600'}`}></span>
                {isCameraReady ? (activeRequests > 0 ? 'NEURAL SYNC' : 'LIVE FEED') : 'OFFLINE'}
              </div>
              <div className="px-6 py-2.5 rounded-full bg-slate-950/80 border border-slate-800 text-slate-300 text-[10px] font-black uppercase tracking-widest backdrop-blur-2xl">
                {aiStatus}
              </div>
            </div>

            <canvas ref={canvasRef} className="hidden" />
          </div>

          <button 
            onClick={() => setIsListening(!isListening)} 
            disabled={quotaExceeded}
            className={`w-full py-7 rounded-[2.5rem] font-black uppercase tracking-[0.4em] text-[11px] transition-all border-b-[6px] active:border-b-0 active:translate-y-1 shadow-2xl ${isListening ? 'bg-red-500 text-white border-red-800 shadow-red-500/20' : 'bg-blue-600 text-white border-blue-900 shadow-blue-500/20'}`}
          >
            {isListening ? 'Deactivate session' : 'Connect neural link'}
          </button>
        </div>

        <div className="flex flex-col gap-8 min-h-0">
          <div className="bg-slate-50 dark:bg-slate-900/40 rounded-[4rem] border border-slate-200 dark:border-slate-800 p-10 flex flex-col gap-8 shadow-2xl relative transition-all min-h-[440px]">
            <div className="flex justify-between items-center border-b border-slate-200 dark:border-slate-800 pb-6">
              <h2 className="text-[12px] font-black text-slate-400 uppercase tracking-[0.5em]">Real-time Interpretation</h2>
              <div className="flex gap-3">
                <button onClick={polishAndArchive} disabled={!rawGloss} className={`p-3 rounded-2xl transition-all ${isRefining ? 'text-purple-500 animate-pulse' : 'text-blue-500 hover:bg-blue-500/10'}`}>
                   <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
                </button>
                <button onClick={() => { setRawGloss(""); setRefinedSentence(""); setCandidateSign(null); lastCommittedSignRef.current = ""; }} className="p-3 text-slate-400 hover:text-red-500 rounded-2xl transition-all"><svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg></button>
              </div>
            </div>

            <div className="flex-1 flex flex-col justify-center text-center px-4 overflow-hidden py-6">
              <div className="mb-6">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Captured Gloss</p>
                <p className="text-2xl font-black tracking-tight text-slate-400 dark:text-slate-600 uppercase leading-tight italic line-clamp-2">
                  {rawGloss || "Awaiting signals..."}
                </p>
              </div>

              <div className="p-8 rounded-[3rem] bg-white dark:bg-slate-950 border border-slate-100 dark:border-slate-800 shadow-xl min-h-[140px] flex items-center justify-center relative group overflow-hidden">
                {isRefining && <div className="absolute inset-0 bg-blue-500/5 animate-pulse rounded-[3rem]"></div>}
                <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-500 via-purple-500 to-blue-500 opacity-20"></div>
                
                <p className={`text-4xl md:text-5xl font-black tracking-tight text-slate-900 dark:text-white uppercase leading-tight transition-all duration-300 ${isRefining ? 'opacity-20 blur-sm' : 'opacity-100'}`}>
                  {refinedSentence || (rawGloss ? "Synthesizing..." : "No Active Input")}
                  <span className="inline-block w-1.5 h-10 bg-blue-500 ml-2 animate-pulse align-middle"></span>
                </p>
              </div>
            </div>

            {candidateSign && (
              <div className="flex flex-col items-center animate-in zoom-in-95 duration-200 mb-2">
                <div className="bg-white dark:bg-slate-950 border-2 border-blue-500/20 rounded-[2.5rem] p-6 shadow-2xl text-center min-w-[260px] relative overflow-hidden ring-4 ring-blue-500/5">
                  <div className="absolute bottom-0 left-0 h-1.5 bg-blue-500 transition-all duration-200 ease-out" style={{ width: `${(stabilityCount / STABILITY_THRESHOLD) * 100}%` }}></div>
                  <p className="text-[9px] font-black text-blue-500 uppercase tracking-widest mb-1 animate-pulse">
                    {stabilityCount >= STABILITY_THRESHOLD ? 'Sign Locked' : 'Interpreting Pattern...'}
                  </p>
                  <p className="text-4xl font-black text-slate-900 dark:text-white uppercase tracking-tighter">
                    {candidateSign}
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="flex-1 bg-slate-50 dark:bg-slate-950/30 rounded-[4rem] border border-slate-200 dark:border-slate-800 p-10 flex flex-col min-h-0 shadow-inner overflow-hidden">
            <h2 className="text-[12px] font-black text-slate-400 uppercase tracking-[0.5em] mb-8">Neural Log</h2>
            <div className="flex-1 overflow-y-auto pr-4 space-y-6 custom-scrollbar">
              {history.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center opacity-10 grayscale">
                   <p className="text-[12px] uppercase tracking-[0.8em] font-black text-center leading-loose">Session Memory <br/>Buffer Empty</p>
                </div>
              ) : (
                history.map(msg => (
                  <div key={msg.id} className="w-full p-8 rounded-[3.5rem] bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 animate-in slide-in-from-right-8 transition-all hover:border-blue-500/30 shadow-md">
                    <div className="flex justify-between items-center mb-4">
                       <span className="px-4 py-1.5 rounded-full bg-blue-500/10 text-[9px] font-black text-blue-500 uppercase tracking-widest border border-blue-500/20">Synthesized Message</span>
                       <span className="text-[10px] font-bold text-slate-300 uppercase tracking-widest">{new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                    <p className="text-xl font-bold text-slate-800 dark:text-slate-200 tracking-tight leading-relaxed">{msg.text}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </main>

      {error && (
        <div className="fixed bottom-10 left-1/2 -translate-x-1/2 z-[100] p-4 bg-red-600 text-white rounded-2xl shadow-2xl flex items-center gap-6 animate-in slide-in-from-bottom-10">
          <p className="text-xs font-black uppercase tracking-widest">{error.message}</p>
          <button onClick={() => setError(null)} className="p-2 bg-white/20 rounded-lg hover:bg-white/40 transition-colors">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeWidth={3} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
      )}

      <footer className="mt-10 flex flex-col md:flex-row justify-between items-center border-t border-slate-100 dark:border-slate-900 pt-8 gap-6">
        <div className="flex items-center gap-10">
          <div className="flex items-center gap-3">
            <div className={`w-2.5 h-2.5 rounded-full ${activeRequests > 0 ? 'bg-blue-500 animate-ping' : 'bg-slate-300'}`}></div>
            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500">NeuralSync v0.6.3 | Signal: Optimal</span>
          </div>
        </div>
        <p className="text-[10px] font-black text-slate-300 dark:text-slate-800 uppercase tracking-[0.4em]">
          SignFlow // Distributed Intelligence // Gemini 3 Flash
        </p>
      </footer>
    </div>
  );
};
