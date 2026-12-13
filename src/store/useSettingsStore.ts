import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface SettingsState {
  soundEnabled: boolean;
  notificationsEnabled: boolean;
  theme: 'dark' | 'midnight' | 'light';
  toggleSound: () => void;
  toggleNotifications: () => void;
  setTheme: (theme: 'dark' | 'midnight' | 'light') => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      soundEnabled: true,
      notificationsEnabled: true,
      theme: 'dark',
      toggleSound: () => set((s) => ({ soundEnabled: !s.soundEnabled })),
      toggleNotifications: () =>
        set((s) => ({ notificationsEnabled: !s.notificationsEnabled })),
      setTheme: (theme) => set({ theme }),
    }),
    {
      name: 'aurexplay-settings',
    }
  )
);
