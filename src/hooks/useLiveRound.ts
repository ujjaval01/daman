import { useCallback, useEffect, useRef, useState } from 'react';
import { platform } from '../platform/platform';
import { api, ApiError } from '../services/api';
import type { GameRound, GameSelection, GameType } from '../types';
import { useAuthStore } from '../store/useAuthStore';

interface UseLiveRoundResult {
  round: GameRound | null;
  userSelection: GameSelection | null;
  recentResults: GameRound[];
  secondsToDeadline: number;
  secondsToEnd: number;
  isSelectionOpen: boolean;
  isLoading: boolean;
  isSubmitting: boolean;
  isOffline: boolean;
  error: string | null;
  lastFinalizedRound: GameRound | null;
  submitSelection: (option: string, stakeAmount?: number) => Promise<void>;
  refreshNow: () => Promise<void>;
}

export function useLiveRound(gameType: GameType): UseLiveRoundResult {
  const [round, setRound] = useState<GameRound | null>(null);
  const [userSelection, setUserSelection] = useState<GameSelection | null>(null);
  const [recentResults, setRecentResults] = useState<GameRound[]>([]);
  const [lastFinalizedRound, setLastFinalizedRound] = useState<GameRound | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Offset between server time and client local clock (ms)
  const [serverOffsetMs, setServerOffsetMs] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const prevRoundIdRef = useRef<string | null>(null);
  const submittingRef = useRef(false);
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);

  const fetchCurrent = useCallback(async () => {
    try {
      const data = await api.getCurrentRound(gameType);
      const serverNow = new Date(data.round.serverTime).getTime();
      if (!Number.isNaN(serverNow)) {
        setServerOffsetMs(serverNow - Date.now());
      }

      // Detect round transition and fetch finalized result of previous round
      if (prevRoundIdRef.current && prevRoundIdRef.current !== data.round.id) {
        try {
          const prevRes = await api.getRoundResult(prevRoundIdRef.current);
          if (prevRes.round.status === 'finalized') {
            setLastFinalizedRound(prevRes.round);
          }
          // Refresh user balance after round transition
          const meRes = await api.getMe().catch(() => null);
          if (meRes?.user) {
            setUser(meRes.user);
          }
        } catch {
          // Ignore non-fatal transition check error
        }
      }

      prevRoundIdRef.current = data.round.id;
      setRound(data.round);
      setUserSelection(data.userSelection);
      setRecentResults(data.recentResults);
      setIsOffline(false);
      setError(null);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setIsOffline(true);
      }
    } finally {
      setIsLoading(false);
    }
  }, [gameType, setUser]);

  // Reset when gameType changes
  useEffect(() => {
    prevRoundIdRef.current = null;
    setLastFinalizedRound(null);
    setIsLoading(true);
    fetchCurrent();
  }, [fetchCurrent]);

  // Lightweight polling every 2.5 seconds
  useEffect(() => {
    const interval = setInterval(fetchCurrent, 2500);
    return () => clearInterval(interval);
  }, [fetchCurrent]);

  // 1-second local ticker synced to server clock
  useEffect(() => {
    const tick = setInterval(() => setNowMs(Date.now()), 500);
    return () => clearInterval(tick);
  }, []);

  // Cross-platform network reconnect listener (Web + Capacitor Network)
  useEffect(() => {
    return platform.onNetworkChange((connected) => {
      setIsOffline(!connected);
      if (connected) {
        fetchCurrent();
      }
    });
  }, [fetchCurrent]);

  const syncedNow = nowMs + serverOffsetMs;
  const deadlineMs = round ? new Date(round.selectionDeadline).getTime() : 0;
  const endMs = round ? new Date(round.endAt).getTime() : 0;

  const secondsToDeadline = round ? Math.max(0, Math.ceil((deadlineMs - syncedNow) / 1000)) : 0;
  const secondsToEnd = round ? Math.max(0, Math.ceil((endMs - syncedNow) / 1000)) : 0;
  const isSelectionOpen =
    Boolean(round) && round?.status === 'open' && secondsToDeadline > 0 && !userSelection;

  const submitSelection = useCallback(
    async (option: string, stakeAmount = 10) => {
      if (!round || submittingRef.current || userSelection) return;
      submittingRef.current = true;
      setIsSubmitting(true);
      setError(null);
      try {
        const res = await api.submitSelection(round.id, option, stakeAmount);
        setUserSelection(res.selection);
        setRound(res.round);
        if (typeof res.newBalance === 'number' && user) {
          setUser({ ...user, totalScore: res.newBalance });
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to submit prediction');
        throw err;
      } finally {
        submittingRef.current = false;
        setIsSubmitting(false);
      }
    },
    [round, userSelection, user, setUser]
  );

  return {
    round,
    userSelection,
    recentResults,
    secondsToDeadline,
    secondsToEnd,
    isSelectionOpen,
    isLoading,
    isSubmitting,
    isOffline,
    error,
    lastFinalizedRound,
    submitSelection,
    refreshNow: fetchCurrent,
  };
}
