import { platform } from '../platform/platform';
import { useAuthStore } from '../store/useAuthStore';
import type {
  DiceParity,
  DiceRange,
  LuckySpinSegment,
  MemoryDifficulty,
  PuzzleSize,
} from '../types/games';
import { provablyFairApi } from './provablyFairApi';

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
  { id: 'seg-1', label: '0x', points: 0, color: '#475569' },
  { id: 'seg-2', label: '1.5x', points: 1.5, color: '#8B5CF6' },
  { id: 'seg-3', label: '0.5x', points: 0.5, color: '#0EA5E9' },
  { id: 'seg-4', label: '5x', points: 5, color: '#F59E0B' },
  { id: 'seg-5', label: '1x', points: 1, color: '#10B981' },
  { id: 'seg-6', label: '2x', points: 2, color: '#EC4899' },
  { id: 'seg-7', label: '3x', points: 3, color: '#14B8A6' },
  { id: 'seg-8', label: '0x', points: 0, color: '#334155' },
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
    // Ignore
  }
}

export interface LiveSpinRecord {
  id: string;
  label: string;
  stakeAmount: number;
  multiplier: number;
  pointsAwarded: number;
  createdAt: string;
}

export interface LiveScratchRecord {
  id: string;
  symbol: string;
  prizeLabel: string;
  stakeAmount: number;
  multiplier: number;
  pointsAwarded: number;
  createdAt: string;
}

export interface LiveDrawEntry {
  id: string;
  drawId: string;
  ticketNumber: string;
  status: 'joined' | 'won' | 'completed';
  stakeAmount: number;
  multiplier: number;
  pointsAwarded: number;
  createdAt: string;
}

export interface LiveDiceRecord {
  id: string;
  rolledFace: number;
  selectedParity: DiceParity | null;
  selectedRange: DiceRange | null;
  matched: boolean;
  stakeAmount: number;
  multiplier: number;
  pointsAwarded: number;
  createdAt: string;
}

export interface LiveReactionAttempt {
  id: string;
  reactionMs: number;
  rating: string;
  stakeAmount: number;
  multiplier: number;
  pointsAwarded: number;
  createdAt: string;
}

export const gamesApi = {
  // 1. Lucky Spin
  async getLuckySpinStatus() {
    return arcadeFetch<{ history: LiveSpinRecord[] }>('/arcade/lucky-spin/status');
  },

  async spinWheel(stakeAmount: number) {
    const res = await arcadeFetch<{
      index: number;
      segment: { id: string; label: string; multiplier: number };
      record: LiveSpinRecord;
      newBalance: number;
    }>('/arcade/lucky-spin/spin', {
      method: 'POST',
      body: JSON.stringify({ stakeAmount }),
    });
    syncBalance(res.newBalance);
    return res;
  },

  // 2. Scratch Card
  async getScratchCardStatus() {
    return arcadeFetch<{ history: LiveScratchRecord[] }>('/arcade/scratch-card/status');
  },

  async revealScratchCard(stakeAmount: number) {
    const res = await arcadeFetch<{
      record: LiveScratchRecord;
      newBalance: number;
    }>('/arcade/scratch-card/reveal', {
      method: 'POST',
      body: JSON.stringify({ stakeAmount }),
    });
    syncBalance(res.newBalance);
    return res;
  },

  // 3. Lucky Draw (Instant 5x Ticket Draw)
  async getLuckyDrawCurrent() {
    return arcadeFetch<{ history: LiveDrawEntry[] }>('/arcade/lucky-draw/current');
  },

  async joinLuckyDraw(ticketNumber: string, stakeAmount: number) {
    const res = await arcadeFetch<{
      winningTicket: string;
      entry: LiveDrawEntry;
      newBalance: number;
    }>('/arcade/lucky-draw/join', {
      method: 'POST',
      body: JSON.stringify({ ticketNumber, stakeAmount }),
    });
    syncBalance(res.newBalance);
    return res;
  },

  // 4. Dice Prediction
  async getDiceHistory() {
    return arcadeFetch<{ history: LiveDiceRecord[] }>('/arcade/dice/history');
  },

  async rollDice(parity: DiceParity | null, range: DiceRange | null, stakeAmount: number) {
    const res = await arcadeFetch<{ record: LiveDiceRecord; newBalance: number }>(
      '/arcade/dice/roll',
      {
        method: 'POST',
        body: JSON.stringify({ parity, range, stakeAmount }),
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

  async submitReactionAttempt(reactionMs: number, stakeAmount: number, early = false) {
    const res = await arcadeFetch<{ attempt: LiveReactionAttempt; newBalance: number }>(
      '/arcade/reaction/submit',
      {
        method: 'POST',
        body: JSON.stringify({ reactionMs, stakeAmount, early }),
      }
    );
    syncBalance(res.newBalance);
    return res;
  },

  // 6. Memory Match
  async getMemoryHistory() {
    return arcadeFetch<{ bestMoves: number | null }>('/arcade/memory-match/history');
  },

  async completeMemoryMatch(
    difficulty: MemoryDifficulty,
    moves: number,
    elapsedSec: number,
    stakeAmount: number
  ) {
    const res = await arcadeFetch<{
      multiplier: number;
      pointsAwarded: number;
      newBalance: number;
    }>('/arcade/memory-match/complete', {
      method: 'POST',
      body: JSON.stringify({ difficulty, moves, elapsedSec, stakeAmount }),
    });
    syncBalance(res.newBalance);
    return res;
  },

  // 7. Number Puzzle
  async getPuzzleHistory() {
    return arcadeFetch<{ bestTimeSec: number | null }>('/arcade/number-puzzle/history');
  },

  async completePuzzle(
    gridSize: PuzzleSize,
    moves: number,
    elapsedSec: number,
    stakeAmount: number
  ) {
    const res = await arcadeFetch<{
      multiplier: number;
      pointsAwarded: number;
      newBalance: number;
    }>('/arcade/number-puzzle/complete', {
      method: 'POST',
      body: JSON.stringify({ gridSize, moves, elapsedSec, stakeAmount }),
    });
    syncBalance(res.newBalance);
    return res;
  },
};
