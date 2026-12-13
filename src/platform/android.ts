import { App } from '@capacitor/app';
import { Keyboard } from '@capacitor/keyboard';
import { Network } from '@capacitor/network';
import { Preferences } from '@capacitor/preferences';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';
import type { PlatformAdapter } from './platform';

const TOKEN_KEY = 'chromix_session_token';

export const androidPlatform: PlatformAdapter = {
  isNative: true,
  name: 'android',

  async init(onBackButton) {
    try {
      await StatusBar.setStyle({ style: Style.Dark });
      await StatusBar.setBackgroundColor({ color: '#080D1A' });
      await StatusBar.setOverlaysWebView({ overlay: false });
    } catch {
      // Ignore if running in non-supported environment
    }

    try {
      await Keyboard.setScroll({ isDisabled: false });
    } catch {
      // Ignore
    }

    const backListener = await App.addListener('backButton', ({ canGoBack }) => {
      const handled = onBackButton();
      if (!handled) {
        if (canGoBack) {
          window.history.back();
        } else {
          App.exitApp();
        }
      }
    });

    try {
      await SplashScreen.hide({ fadeOutDuration: 250 });
    } catch {
      // Ignore
    }

    return () => {
      backListener.remove();
    };
  },

  async getAuthToken() {
    const { value } = await Preferences.get({ key: TOKEN_KEY });
    return value;
  },

  async setAuthToken(token) {
    if (token) {
      await Preferences.set({ key: TOKEN_KEY, value: token });
    } else {
      await Preferences.remove({ key: TOKEN_KEY });
    }
  },

  async getNetworkStatus() {
    const status = await Network.getStatus();
    return status.connected;
  },

  onNetworkChange(cb) {
    const handlePromise = Network.addListener('networkStatusChange', (status) => {
      cb(status.connected);
    });
    return () => {
      handlePromise.then((h) => h.remove()).catch(() => {});
    };
  },

  async signInWithGoogle(): Promise<string> {
    throw new Error(
      'Native Android Google Sign-In requires @codetrix-studio/capacitor-google-auth or @capacitor-firebase/authentication configured with your Firebase SHA-1 fingerprint.'
    );
  },
};
