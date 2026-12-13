import { create } from 'zustand';
import type { User } from '../types';

interface AuthState {
  user: User | null;
  isLoading: boolean;
  isInitialized: boolean;
  error: string | null;
  setUser: (user: User | null) => void;
  setLoading: (loading: boolean) => void;
  setInitialized: (initialized: boolean) => void;
  setError: (error: string | null) => void;
  updateScore: (delta: number, isCorrect?: boolean) => void;
  reset: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isLoading: false,
  isInitialized: false,
  error: null,
  setUser: (user) => set({ user, error: null }),
  setLoading: (isLoading) => set({ isLoading }),
  setInitialized: (isInitialized) => set({ isInitialized }),
  setError: (error) => set({ error }),
  updateScore: (delta, isCorrect) =>
    set((state) => {
      if (!state.user) return state;
      return {
        user: {
          ...state.user,
          totalScore: state.user.totalScore + delta,
          gamesPlayed: state.user.gamesPlayed + 1,
          correctPredictions:
            state.user.correctPredictions + (isCorrect ? 1 : 0),
          streak: isCorrect ? state.user.streak + 1 : 0,
        },
      };
    }),
  reset: () => set({ user: null, error: null, isLoading: false }),
}));
