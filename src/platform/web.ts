import type { PlatformAdapter } from './platform';

const TOKEN_KEY = 'chromix_session_token';

export const webPlatform: PlatformAdapter = {
  isNative: false,
  name: 'web',

  async init() {
    // Web relies on browser lifecycle; nothing native to initialize.
    return () => {};
  },

  async getAuthToken() {
    try {
      return sessionStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },

  async setAuthToken(token) {
    try {
      if (token) {
        sessionStorage.setItem(TOKEN_KEY, token);
      } else {
        sessionStorage.removeItem(TOKEN_KEY);
      }
    } catch {
      // Ignore storage errors in restricted contexts
    }
  },

  async getNetworkStatus() {
    return typeof navigator !== 'undefined' ? navigator.onLine : true;
  },

  onNetworkChange(cb) {
    const handleOnline = () => cb(true);
    const handleOffline = () => cb(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  },

  async signInWithGoogle(): Promise<string> {
    throw new Error(
      'Google Sign-In requires Firebase Web SDK configuration (VITE_FIREBASE_API_KEY & VITE_FIREBASE_PROJECT_ID).'
    );
  },
};
