
import React, { useState, useEffect } from 'react';
import { LandingPage } from './components/LandingPage';
import { Dashboard } from './components/Dashboard';
import { UserProfile } from './types';

type AppState = 'LANDING' | 'DASHBOARD';
type Theme = 'light' | 'dark';

const GUEST_USER: UserProfile = {
  uid: 'guest-session',
  email: 'guest@signflow.ai',
  displayName: 'Guest Operator'
};

const App: React.FC = () => {
  const [appState, setAppState] = useState<AppState>('LANDING');
  const [theme, setTheme] = useState<Theme>(() => {
    return (localStorage.getItem('theme') as Theme) || 'dark';
  });

  useEffect(() => {
    const root = window.document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('theme', theme);
  }, [theme]);

  const toggleTheme = () => setTheme(prev => prev === 'light' ? 'dark' : 'light');

  const handleExit = () => {
    setAppState('LANDING');
  };

  const goToDashboard = () => setAppState('DASHBOARD');

  return (
    <div className="min-h-screen bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-sans selection:bg-purple-500 selection:text-white transition-colors">
      {appState === 'LANDING' && (
        <LandingPage 
          onGetStarted={goToDashboard} 
          theme={theme} 
          onToggleTheme={toggleTheme} 
        />
      )}
      {appState === 'DASHBOARD' && (
        <Dashboard 
          user={GUEST_USER} 
          onLogout={handleExit} 
          theme={theme} 
          onToggleTheme={toggleTheme} 
        />
      )}
    </div>
  );
};

export default App;
