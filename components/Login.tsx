
import React, { useState } from 'react';
import { auth, googleProvider, signInWithPopup } from '../services/firebase';

interface LoginProps {
  onBack: () => void;
}

export const Login: React.FC<LoginProps> = ({ onBack }) => {
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleGoogleLogin = async () => {
    setError(null);
    setIsLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
      // Auth state listener in App.tsx will handle navigation
    } catch (err: any) {
      console.error("Auth error:", err);
      setError("Failed to authorize neural link with Google.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen p-4 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-slate-900 via-slate-950 to-black overflow-hidden">
      <button 
        onClick={onBack}
        className="absolute top-8 left-8 text-slate-500 hover:text-slate-300 transition-colors flex items-center gap-2 text-xs uppercase tracking-widest font-bold z-30"
      >
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
        Return
      </button>

      {/* Decorative scanline overlay */}
      <div className="fixed inset-0 pointer-events-none bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.1)_50%),linear-gradient(90deg,rgba(255,0,0,0.03),rgba(0,255,0,0.01),rgba(0,0,255,0.03))] z-10 bg-[length:100%_2px,3px_100%] opacity-50"></div>

      <div className="w-full max-w-md p-10 bg-slate-900/40 backdrop-blur-2xl rounded-[2.5rem] border border-slate-800 shadow-[0_0_50px_rgba(0,0,0,0.5)] transition-all duration-300 relative overflow-hidden z-20">
        <div className="absolute top-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-purple-500/50 to-transparent"></div>
        
        {isLoading && (
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-md z-50 flex items-center justify-center">
            <div className="flex flex-col items-center gap-6">
              <div className="relative">
                <div className="absolute inset-0 blur-xl bg-purple-500/30 animate-pulse"></div>
                <div className="relative animate-spin h-12 w-12 border-4 border-purple-500 border-t-transparent rounded-full shadow-[0_0_20px_rgba(168,85,247,0.5)]"></div>
              </div>
              <span className="text-[10px] uppercase tracking-[0.4em] text-purple-400 font-black animate-pulse">Synchronizing Identity...</span>
            </div>
          </div>
        )}

        <div className="text-center mb-12">
          <div className="inline-block px-4 py-1.5 mb-6 rounded-full border border-blue-500/20 text-blue-400 text-[9px] font-black uppercase tracking-[0.4em] bg-blue-500/5">
            Security Protocol 0x82
          </div>
          <h1 className="text-4xl font-black tracking-tighter mb-4 bg-gradient-to-r from-blue-400 via-purple-500 to-pink-500 bg-clip-text text-transparent">
            SIGNFLOW
          </h1>
          <p className="text-slate-500 text-[10px] uppercase tracking-[0.2em] font-bold leading-relaxed opacity-80">
            Neural link requires biometric <br />Gmail authorization
          </p>
        </div>

        {error && (
          <div className="mb-8 p-4 bg-red-900/10 border border-red-500/30 rounded-2xl text-[10px] text-red-400 uppercase tracking-widest text-center">
            <div className="font-black mb-1">Authorization Rejected</div>
            <div className="opacity-70">{error}</div>
          </div>
        )}

        <button
          onClick={handleGoogleLogin}
          disabled={isLoading}
          className="group relative w-full py-5 bg-white text-slate-950 font-black rounded-2xl shadow-xl transform active:scale-[0.97] transition-all flex items-center justify-center gap-4 overflow-hidden"
        >
          <div className="absolute inset-0 bg-gradient-to-r from-blue-50 via-white to-purple-50 opacity-0 group-hover:opacity-100 transition-opacity"></div>
          <svg className="w-6 h-6 relative z-10" viewBox="0 0 48 48">
            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
            <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24s.92 7.54 2.56 10.78l7.97-6.19z" />
            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
          </svg>
          <span className="relative z-10 uppercase tracking-[0.3em] text-[11px]">Authorize with Google</span>
        </button>

        <div className="mt-12 flex items-center justify-between opacity-30">
          <div className="h-[1px] flex-1 bg-slate-700"></div>
          <span className="px-4 text-[9px] text-slate-500 font-black uppercase tracking-widest">End-to-End Encryption</span>
          <div className="h-[1px] flex-1 bg-slate-700"></div>
        </div>
      </div>
    </div>
  );
};
