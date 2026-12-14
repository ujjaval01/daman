import { platform } from '../platform/platform';
import { useAuthStore } from '../store/useAuthStore';
import type {
  DiceParity,
  DiceRange,
  LuckyDrawRound,
  LuckySpinSegment,
  MemoryDifficulty,
  PuzzleSize,
} from '../types/games';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

async function arcadeFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = await platform.getAuthToken();
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers as Record<string, string> | undefined),
    },
    credentials: platform.isNative ? 'omit' : 'include',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data as T;
}

function syncBalance(newBalance?: number) {
  if (typeof newBalance !== 'number') return;
  const { user, setUser } = useAuthStore.getState();
  if (user) {
    setUser({ ...user, totalScore: newBalance });
  }
}

export const LUCKY_SPIN_SEGMENTS: LuckySpinSegment[] = [
  { id: 'seg-1', label: '10 AC', points: 10, color: '#F43F5E' },
  { id: 'seg-2', label: '25 AC', points: 25, color: '#8B5CF6' },
  { id: 'seg-3', label: '5 AC', points: 5, color: '#10B981' },
  { id: 'seg-4', label: '50 AC', points: 50, color: '#F59E0B' },
  { id: 'seg-5', label: '15 AC', points: 15, color: '#0EA5E9' },
  { id: 'seg-6', label: '20 AC', points: 20, color: '#EC4899' },
  { id: 'seg-7', label: '30 AC', points: 30, color: '#14B8A6' },
  { id: 'seg-8', label: 'Try Again', points: 0, color: '#475569' },
];

const HIGH_SCORE_KEY = 'chromix_local_high_scores';

export function getLocalHighScores(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(HIGH_SCORE_KEY) || '{}');
  } catch {
    return {};
  }
}

export function saveLocalHighScore(gameId: string, label: string) {
  try {
    const current = getLocalHighScores();
    current[gameId] = label;
    localStorage.setItem(HIGH_SCORE_KEY, JSON.stringify(current));
  } catch {
    // Ignore storage limits
  }
}

export interface LiveSpinRecord {
  id: string;
  label: string;
  pointsAwarded: number;
  createdAt: string;
}

export interface LiveScratchRecord {
  id: string;
  symbol: string;
  prizeLabel: string;
  pointsAwarded: number;
  createdAt: string;
}

export interface LiveDrawEntry {
  id: string;
  drawId: string;
  ticketNumber: string;
  status: 'joined' | 'won' | 'completed';
  pointsAwarded: number;
  createdAt: string;
}

export interface LiveDiceRecord {
  id: string;
  rolledFace: number;
  selectedParity: DiceParity | null;
  selectedRange: DiceRange | null;
  matched: boolean;
  pointsAwarded: number;
  createdAt: string;
}

export interface LiveReactionAttempt {
  id: string;
  reactionMs: number;
  rating: 'Lightning' | 'Fast' | 'Steady' | 'Warmup';
  pointsAwarded: number;
  createdAt: string;
}

export const gamesApi = {
  // 1. Lucky Spin
  async getLuckySpinStatus() {
    return arcadeFetch<{
      spinsUsedToday: number;
      dailyLimit: number;
      spinsRemaining: number;
      history: LiveSpinRecord[];
    }>('/arcade/lucky-spin/status');
  },

  async spinWheel() {
    const res = await arcadeFetch<{
      index: number;
      segment: { id: string; label: string; points: number };
      record: LiveSpinRecord;
      spinsRemaining: number;
      newBalance: number;
    }>('/arcade/lucky-spin/spin', { method: 'POST' });
    syncBalance(res.newBalance);
    return res;
  },

  // 2. Scratch Card
  async getScratchCardStatus() {
    return arcadeFetch<{
      cardsUsedToday: number;
      dailyLimit: number;
      cardsRemaining: number;
      history: LiveScratchRecord[];
    }>('/arcade/scratch-card/status');
  },

  async revealScratchCard() {
    const res = await arcadeFetch<{
      record: LiveScratchRecord;
      cardsRemaining: number;
      newBalance: number;
    }>('/arcade/scratch-card/reveal', { method: 'POST' });
    syncBalance(res.newBalance);
    return res;
  },

  // 3. Free Lucky Draw
  async getLuckyDrawCurrent() {
    return arcadeFetch<{
      draw: LuckyDrawRound;
      userEntry: LiveDrawEntry | null;
      history: LiveDrawEntry[];
    }>('/arcade/lucky-draw/current');
  },

  async joinLuckyDraw(ticketNumber: string) {
    return arcadeFetch<{ entry: LiveDrawEntry }>('/arcade/lucky-draw/join', {
      method: 'POST',
      body: JSON.stringify({ ticketNumber }),
    });
  },

  // 4. Dice Prediction
  async getDiceHistory() {
    return arcadeFetch<{ history: LiveDiceRecord[] }>('/arcade/dice/history');
  },

  async rollDice(parity: DiceParity | null, range: DiceRange | null) {
    const res = await arcadeFetch<{ record: LiveDiceRecord; newBalance: number }>(
      '/arcade/dice/roll',
      {
        method: 'POST',
        body: JSON.stringify({ parity, range }),
      }
    );
    syncBalance(res.newBalance);
    return res;
  },

  // 5. Reaction Challenge
  async getReactionHistory() {
    return arcadeFetch<{
      bestMs: number | null;
      avgMs: number | null;
      attempts: LiveReactionAttempt[];
    }>('/arcade/reaction/history');
  },

  async submitReactionAttempt(reactionMs: number) {
    const res = await arcadeFetch<{ attempt: LiveReactionAttempt; newBalance: number }>(
      '/arcade/reaction/submit',
      {
        method: 'POST',
        body: JSON.stringify({ reactionMs }),
      }
    );
    syncBalance(res.newBalance);
    return res;
  },

  // 6. Memory Match
  async getMemoryHistory() {
    return arcadeFetch<{ bestMoves: number | null }>('/arcade/memory-match/history');
  },

  async completeMemoryMatch(difficulty: MemoryDifficulty, moves: number, elapsedSec: number) {
    const res = await arcadeFetch<{ pointsAwarded: number; newBalance: number }>(
      '/arcade/memory-match/complete',
      {
        method: 'POST',
        body: JSON.stringify({ difficulty, moves, elapsedSec }),
      }
    );
    syncBalance(res.newBalance);
    return res;
  },

  // 7. Number Puzzle
  async getPuzzleHistory() {
    return arcadeFetch<{ bestTimeSec: number | null }>('/arcade/number-puzzle/history');
  },

  async completePuzzle(gridSize: PuzzleSize, moves: number, elapsedSec: number) {
    const res = await arcadeFetch<{ pointsAwarded: number; newBalance: number }>(
      '/arcade/number-puzzle/complete',
      {
        method: 'POST',
        body: JSON.stringify({ gridSize, moves, elapsedSec }),
      }
    );
    syncBalance(res.newBalance);
    return res;
  },
};
