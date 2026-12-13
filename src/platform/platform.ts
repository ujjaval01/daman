import { Capacitor } from '@capacitor/core';
import { androidPlatform } from './android';
import { webPlatform } from './web';

export interface PlatformAdapter {
  isNative: boolean;
  name: 'web' | 'android' | 'ios';
  init: (onBackButton: () => boolean) => Promise<() => void>;
  getAuthToken: () => Promise<string | null>;
  setAuthToken: (token: string | null) => Promise<void>;
  getNetworkStatus: () => Promise<boolean>;
  onNetworkChange: (cb: (connected: boolean) => void) => () => void;
  signInWithGoogle: () => Promise<string>;
}

export function getPlatform(): PlatformAdapter {
  const platform = Capacitor.getPlatform();
  if (Capacitor.isNativePlatform() && platform === 'android') {
    return androidPlatform;
  }
  return webPlatform;
}

export const platform = getPlatform();
