
import React from 'react';

interface LandingPageProps {
  onGetStarted: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onGetStarted, theme, onToggleTheme }) => {
  return (
    <div className="min-h-screen flex flex-col overflow-x-hidden bg-white dark:bg-slate-950 transition-colors duration-300">
      {/* Navigation */}
      <nav className="p-6 flex justify-between items-center max-w-7xl mx-auto w-full z-50">
        <div className="text-2xl font-black tracking-tighter bg-gradient-to-r from-blue-500 to-purple-600 bg-clip-text text-transparent uppercase">
          SIGNFLOW
        </div>
        <div className="flex items-center gap-4">
          <button 
            onClick={onToggleTheme}
            className="p-3 rounded-2xl bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:scale-110 transition-all border border-slate-200 dark:border-slate-800"
            aria-label="Toggle Theme"
          >
            {theme === 'dark' ? (
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364-6.364l-.707.707M6.343 17.657l-.707.707M16.95 16.95l.707.707M7.05 7.05l.707-.707M12 8a4 4 0 100 8 4 4 0 000-8z" /></svg>
            ) : (
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" /></svg>
            )}
          </button>
          <button 
            onClick={onGetStarted}
            className="px-8 py-2.5 rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-950 hover:opacity-90 transition-all text-sm font-black uppercase tracking-widest shadow-xl"
          >
            Launch
          </button>
        </div>
      </nav>

      {/* Hero Section */}
      <main className="flex-1 flex flex-col items-center justify-center px-6 py-20 relative text-center">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-blue-500/10 dark:bg-purple-600/10 blur-[120px] rounded-full -z-10 animate-pulse"></div>
        
        <div className="max-w-5xl animate-in fade-in slide-in-from-bottom-8 duration-1000">
          <h1 className="text-5xl md:text-7xl lg:text-8xl font-black tracking-tighter mb-6 leading-[1.1] text-slate-900 dark:text-white">
            BREAK THE <br />
            <span className="bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500 bg-clip-text text-transparent uppercase">SILENCE.</span>
          </h1>
          <p className="text-slate-600 dark:text-slate-400 text-lg md:text-xl max-w-3xl mx-auto mb-12 leading-relaxed font-bold uppercase tracking-tight">
            Real-time American Sign Language interpretation powered by Gemini 3 Flash. Experience the future of human connection through instant neural vision.
          </p>
          
          <div className="flex flex-col sm:flex-row gap-6 justify-center items-center">
            <button 
              onClick={onGetStarted}
              className="px-12 py-5 bg-gradient-to-r from-blue-600 to-purple-600 rounded-2xl font-black uppercase tracking-widest hover:scale-105 active:scale-95 transition-all shadow-2xl shadow-purple-600/30 text-white"
            >
              Start Translating
            </button>
            <button className="text-slate-400 dark:text-slate-600 text-xs font-black uppercase tracking-widest hover:text-purple-600 transition-colors">
              Watch the vision demo
            </button>
          </div>
        </div>
      </main>

      {/* Features Section */}
      <section className="max-w-7xl mx-auto w-full px-6 py-24 border-t border-slate-100 dark:border-slate-900">
        <h2 className="text-3xl md:text-4xl font-black text-center mb-16 text-slate-900 dark:text-white uppercase tracking-tighter">Core Capabilities</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {[
            {
              title: "Neural Vision",
              desc: "SignFlow doesn't just record—it understands. Gemini 3 Flash decodes complex ASL gestures with the same speed as natural thought.",
              icon: "M15 12a3 3 0 11-6 0 3 3 0 016 0z"
            },
            {
              title: "Native Speech",
              desc: "Every interpreted sign is converted to high-fidelity audio, giving a literal voice to those who sign, powered by Gemini TTS.",
              icon: "M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
            },
            {
              title: "Zero Friction",
              desc: "No expensive hardware. No waiting for human interpreters. Just a webcam and the world's most powerful multimodal AI.",
              icon: "M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
            }
          ].map((f, i) => (
            <div key={i} className="p-10 rounded-[2.5rem] bg-slate-50 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 transition-all hover:border-purple-500/50">
              <div className="w-14 h-14 rounded-2xl bg-purple-500/10 flex items-center justify-center text-purple-600 mb-8">
                <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={f.icon} />
                </svg>
              </div>
              <h3 className="text-xl font-black mb-4 text-slate-900 dark:text-white uppercase tracking-tight">{f.title}</h3>
              <p className="text-slate-500 dark:text-slate-400 text-sm font-medium leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How It Works Section */}
      <section className="max-w-7xl mx-auto w-full px-6 py-24 bg-slate-900 rounded-[3rem] mb-24 overflow-hidden relative">
        <div className="absolute top-0 right-0 w-96 h-96 bg-purple-500/10 blur-[100px] rounded-full -z-0"></div>
        <div className="relative z-10">
          <h2 className="text-3xl md:text-5xl font-black text-center mb-20 text-white uppercase tracking-tighter">The Process</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-16">
            {[
              {
                step: "01",
                title: "Initialize Link",
                desc: "Securely launch your neural session from any modern browser with webcam capabilities."
              },
              {
                step: "02",
                title: "Visual Capture",
                desc: "Grant camera access. Our AI starts monitoring for ASL patterns immediately, processing frames in the cloud."
              },
              {
                step: "03",
                title: "Fluid Dialogue",
                desc: "Sign naturally. Watch your words appear and hear them spoken aloud as the gap between worlds disappears."
              }
            ].map((s, i) => (
              <div key={i} className="flex flex-col items-center text-center">
                <div className="text-6xl font-black text-purple-600/20 mb-6 font-mono tracking-tighter">{s.step}</div>
                <h3 className="text-xl font-black mb-3 text-white uppercase tracking-tight">{s.title}</h3>
                <p className="text-slate-400 text-sm font-medium leading-relaxed max-w-xs">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto py-12 px-6 border-t border-slate-100 dark:border-slate-900">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-8">
          <div className="text-center md:text-left">
             <div className="text-sm font-black tracking-tighter text-slate-900 dark:text-white mb-2 uppercase">SIGNFLOW</div>
             <p className="text-slate-400 dark:text-slate-600 text-[10px] uppercase tracking-[0.4em] font-black">
               © 2026 SignFlow. Built for the Gemini 3 Hackathon by Jackson Jonah.
             </p>
          </div>
          <div className="flex gap-12">
            <a href="#" className="text-slate-400 hover:text-purple-600 transition-colors text-[10px] uppercase tracking-[0.3em] font-black">Privacy Policy</a>
            <a href="#" className="text-slate-400 hover:text-purple-600 transition-colors text-[10px] uppercase tracking-[0.3em] font-black">Terms of Service</a>
          </div>
        </div>
      </footer>
    </div>
  );
};
