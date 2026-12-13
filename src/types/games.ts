export type GameCategory =
  | 'All Games'
  | 'Lucky Games'
  | 'Prediction Games'
  | 'Skill Games'
  | 'Puzzle Games';

export interface LobbyGameItem {
  id: string;
  title: string;
  description: string;
  category: Exclude<GameCategory, 'All Games'>;
  route: string;
  thumbnail: string;
  badge?: 'Popular' | 'New' | 'Live';
  featured?: boolean;
  popular?: boolean;
  accent: string;
  highScoreLabel?: string;
}

// 1. Lucky Spin
export interface LuckySpinSegment {
  id: string;
  label: string;
  points: number;
  color: string;
}

export interface LuckySpinResult {
  id: string;
  segmentId: string;
  label: string;
  pointsPreview: number;
  createdAt: string;
  isPreviewOnly: true;
}

// 2. Scratch Card
export interface ScratchCardResult {
  id: string;
  symbol: string;
  prizeLabel: string;
  pointsPreview: number;
  createdAt: string;
  isPreviewOnly: true;
}

// 3. Free Lucky Draw
export interface LuckyDrawRound {
  drawId: string;
  endsAt: string;
  status: 'open' | 'drawn';
  winningTicket: string | null;
  rewardLabel: string;
}

export interface LuckyDrawEntry {
  id: string;
  drawId: string;
  ticketNumber: string;
  status: 'joined' | 'won' | 'completed';
  createdAt: string;
  isPreviewOnly: true;
}

// 4. Dice Prediction
export type DiceParity = 'odd' | 'even';
export type DiceRange = 'low' | 'high';

export interface DiceRollResult {
  id: string;
  rolledFace: number;
  selectedParity: DiceParity | null;
  selectedRange: DiceRange | null;
  matched: boolean;
  createdAt: string;
  isPreviewOnly: true;
}

// 5. Reaction Challenge
export interface ReactionAttempt {
  id: string;
  reactionMs: number;
  rating: 'Lightning' | 'Fast' | 'Steady' | 'Warmup';
  createdAt: string;
}

// 6. Memory Match
export type MemoryDifficulty = 'easy' | 'medium' | 'hard';

export interface MemoryMatchSummary {
  id: string;
  difficulty: MemoryDifficulty;
  pairs: number;
  moves: number;
  elapsedSec: number;
  createdAt: string;
}

// 7. Number Puzzle
export type PuzzleSize = 3 | 4;

export interface PuzzleCompletionSummary {
  id: string;
  gridSize: PuzzleSize;
  moves: number;
  elapsedSec: number;
  createdAt: string;
}
