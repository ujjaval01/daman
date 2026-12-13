import { describe, expect, it } from 'vitest';
import {
  canMoveTile,
  generateSolvableBoard,
  isPuzzleSolved,
  isPuzzleSolvable,
} from '../number-puzzle/puzzleLogic';
import { gamesApi, LUCKY_SPIN_SEGMENTS } from '../../../services/gamesApi';

describe('Phase 2 Multi-Game Logic', () => {
  it('generates solvable 3x3 and 4x4 sliding number puzzles that are not pre-solved', () => {
    for (let i = 0; i < 15; i++) {
      const b3 = generateSolvableBoard(3);
      expect(b3).toHaveLength(9);
      expect(isPuzzleSolvable(b3, 3)).toBe(true);
      expect(isPuzzleSolved(b3)).toBe(false);

      const b4 = generateSolvableBoard(4);
      expect(b4).toHaveLength(16);
      expect(isPuzzleSolvable(b4, 4)).toBe(true);
      expect(isPuzzleSolved(b4)).toBe(false);
    }
  });

  it('validates legal adjacent tile moves and solved state', () => {
    expect(isPuzzleSolved([1, 2, 3, 4, 5, 6, 7, 8, 0])).toBe(true);
    expect(isPuzzleSolved([1, 2, 3, 4, 5, 6, 7, 0, 8])).toBe(false);

    // Empty at index 8 (row 2, col 2): indices 5 and 7 are adjacent; 0 and 6 are not
    expect(canMoveTile(7, 8, 3)).toBe(true);
    expect(canMoveTile(5, 8, 3)).toBe(true);
    expect(canMoveTile(6, 8, 3)).toBe(false);
    expect(canMoveTile(0, 8, 3)).toBe(false);
  });

  it('has 8 balanced Lucky Spin segments and valid preview API contracts', async () => {
    expect(LUCKY_SPIN_SEGMENTS).toHaveLength(8);
    const spin = await gamesApi.spinWheelPreview();
    expect(spin.record.isPreviewOnly).toBe(true);

    const scratch = await gamesApi.revealScratchCardPreview();
    expect(scratch.isPreviewOnly).toBe(true);

    const dice = await gamesApi.rollDicePreview('odd', 'high');
    expect(dice.rolledFace).toBeGreaterThanOrEqual(1);
    expect(dice.rolledFace).toBeLessThanOrEqual(6);
  });
});
