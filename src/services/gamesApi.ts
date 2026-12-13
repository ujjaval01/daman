import type {
  DiceParity,
  DiceRange,
  DiceRollResult,
  LuckyDrawEntry,
  LuckyDrawRound,
  LuckySpinResult,
  LuckySpinSegment,
  MemoryDifficulty,
  MemoryMatchSummary,
  PuzzleCompletionSummary,
  PuzzleSize,
  ReactionAttempt,
  ScratchCardResult,
} from '../types/games';

/**
 * Typed API contracts & UI-preview adapters for Phase 2 games.
 * Note: Authoritative virtual-coin rewards, daily limits, and draw results
 * must be validated by the shared Cloudflare Worker backend before production issuance.
 */
export const LUCKY_SPIN_SEGMENTS: LuckySpinSegment[] = [
  { id: 'seg-1', label: '10 AC', points: 10, color: '#F43F5E' },
  { id: 'seg-2', label: '25 AC', points: 25, color: '#8B5CF6' },
  { id: 'seg-3', label: '5 AC', points: 5, color: '#10B981' },
  { id: 'seg-4', label: '50 AC', points: 50, color: '#F59E0B' },
  { id: 'seg-5', label: '15 AC', points: 15, color: '#0EA5E9' },
  { id: 'seg-6', label: 'Bonus', points: 20, color: '#EC4899' },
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

export const gamesApi = {
  // Game 1: Lucky Spin (Contract: POST /api/games/lucky-spin/spin)
  async spinWheelPreview(): Promise<{ segment: LuckySpinSegment; index: number; record: LuckySpinResult }> {
    const index = Math.floor(Math.random() * LUCKY_SPIN_SEGMENTS.length);
    const segment = LUCKY_SPIN_SEGMENTS[index];
    return {
      segment,
      index,
      record: {
        id: crypto.randomUUID(),
        segmentId: segment.id,
        label: segment.label,
        pointsPreview: segment.points,
        createdAt: new Date().toISOString(),
        isPreviewOnly: true,
      },
    };
  },

  // Game 2: Scratch Card (Contract: POST /api/games/scratch-card/reveal)
  async revealScratchCardPreview(): Promise<ScratchCardResult> {
    const outcomes = [
      { symbol: '💎', prizeLabel: 'Diamond Match (+30 AC Preview)', pointsPreview: 30 },
      { symbol: '🌟', prizeLabel: 'Star Match (+20 AC Preview)', pointsPreview: 20 },
      { symbol: '🪙', prizeLabel: 'Coin Match (+10 AC Preview)', pointsPreview: 10 },
      { symbol: '🍀', prizeLabel: 'Lucky Clover (+15 AC Preview)', pointsPreview: 15 },
    ];
    const picked = outcomes[Math.floor(Math.random() * outcomes.length)];
    return {
      id: crypto.randomUUID(),
      ...picked,
      createdAt: new Date().toISOString(),
      isPreviewOnly: true,
    };
  },

  // Game 3: Free Lucky Draw (Contract: GET /api/games/lucky-draw/current & POST /join)
  getPreviewDrawRound(): LuckyDrawRound {
    const nextHour = new Date();
    nextHour.setMinutes(60, 0, 0);
    return {
      drawId: `DRW-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-01`,
      endsAt: nextHour.toISOString(),
      status: 'open',
      winningTicket: null,
      rewardLabel: '100 AC Free Pool (Preview)',
    };
  },

  async joinLuckyDrawPreview(drawId: string, ticketNumber: string): Promise<LuckyDrawEntry> {
    return {
      id: crypto.randomUUID(),
      drawId,
      ticketNumber,
      status: 'joined',
      createdAt: new Date().toISOString(),
      isPreviewOnly: true,
    };
  },

  // Game 4: Dice Prediction (Contract: POST /api/games/dice/roll)
  async rollDicePreview(
    selectedParity: DiceParity | null,
    selectedRange: DiceRange | null
  ): Promise<DiceRollResult> {
    const rolledFace = Math.floor(Math.random() * 6) + 1;
    const isOdd = rolledFace % 2 === 1;
    const isHigh = rolledFace >= 4;

    const parityOk = selectedParity ? (selectedParity === 'odd' ? isOdd : !isOdd) : true;
    const rangeOk = selectedRange ? (selectedRange === 'high' ? isHigh : !isHigh) : true;
    const matched = Boolean(selectedParity || selectedRange) && parityOk && rangeOk;

    return {
      id: crypto.randomUUID(),
      rolledFace,
      selectedParity,
      selectedRange,
      matched,
      createdAt: new Date().toISOString(),
      isPreviewOnly: true,
    };
  },

  // Game 5–7 Skill & Puzzle Score Submission Contracts
  async submitReactionAttempt(attempt: ReactionAttempt): Promise<{ saved: true; isPreviewOnly: true }> {
    void attempt;
    return { saved: true, isPreviewOnly: true };
  },

  async submitMemoryMatch(summary: MemoryMatchSummary): Promise<{ saved: true; isPreviewOnly: true }> {
    void summary;
    return { saved: true, isPreviewOnly: true };
  },

  async submitPuzzleCompletion(
    summary: PuzzleCompletionSummary
  ): Promise<{ saved: true; isPreviewOnly: true }> {
    void summary;
    return { saved: true, isPreviewOnly: true };
  },
};

export type { MemoryDifficulty, PuzzleSize };
