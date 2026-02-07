
/**
 * Mock Firebase Auth Service
 * Mimics the Firebase Auth SDK to allow the app to function without 
 * a pre-configured Firebase project in the demo environment.
 */

import { UserProfile } from '../types';

// Mock Auth State
let currentUser: UserProfile | null = null;
const listeners: ((user: any) => void)[] = [];

// Initialize state from local storage for persistence
const storedUser = localStorage.getItem('signflow_mock_user');
if (storedUser) {
  currentUser = JSON.parse(storedUser);
}

export const auth = {
  get currentUser() { return currentUser; }
};

export const googleProvider = { id: 'google.com' };

export const onAuthStateChanged = (authObj: any, callback: (user: any) => void) => {
  listeners.push(callback);
  // Immediate call with current state
  callback(currentUser);
  // Return unsubscribe function
  return () => {
    const index = listeners.indexOf(callback);
    if (index > -1) listeners.splice(index, 1);
  };
};

export const signInWithPopup = async (authObj: any, provider: any) => {
  // Simulate network delay for realistic "Google Sign-In" feel
  await new Promise(resolve => setTimeout(resolve, 1500));
  
  const mockUser = {
    uid: 'mock-user-' + Math.random().toString(36).substr(2, 9),
    email: 'operator@signflow.ai',
    displayName: 'SignFlow Operator',
    photoURL: 'https://i.pravatar.cc/150?u=signflow'
  };
  
  currentUser = mockUser;
  localStorage.setItem('signflow_mock_user', JSON.stringify(mockUser));
  listeners.forEach(cb => cb(currentUser));
  
  return { user: mockUser };
};

export const signOut = async (authObj: any) => {
  currentUser = null;
  localStorage.removeItem('signflow_mock_user');
  listeners.forEach(cb => cb(null));
};
