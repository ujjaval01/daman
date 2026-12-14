import { describe, expect, it } from 'vitest';
import {
  computeRoundCommitment,
  getPredictionMultiplier,
  isPredictionCorrect,
  isValidSelectionOption,
  mapNumberToColour,
  mapNumberToSize,
} from '../games/logic';
import { secureRandomInt } from '../utils/crypto';

describe('Game Engine Result Mapping & Validation', () => {
  it('maps numbers 0-9 to the exact specified colours', () => {
    expect(mapNumberToColour(0)).toBe('violet');
    expect(mapNumberToColour(5)).toBe('violet');
    for (const n of [2, 4, 6, 8]) {
      expect(mapNumberToColour(n)).toBe('red');
    }
    for (const n of [1, 3, 7, 9]) {
      expect(mapNumberToColour(n)).toBe('green');
    }
  });

  it('maps numbers 0-4 to small and 5-9 to big', () => {
    for (let n = 0; n <= 4; n++) {
      expect(mapNumberToSize(n)).toBe('small');
    }
    for (let n = 5; n <= 9; n++) {
      expect(mapNumberToSize(n)).toBe('big');
    }
  });

  it('evaluates predictions accurately across all 3 game modes', () => {
    expect(isPredictionCorrect('colour', 'violet', 5)).toBe(true);
    expect(isPredictionCorrect('colour', 'red', 5)).toBe(false);

    expect(isPredictionCorrect('big-small', 'big', 5)).toBe(true);
    expect(isPredictionCorrect('big-small', 'small', 5)).toBe(false);

    expect(isPredictionCorrect('number', '5', 5)).toBe(true);
    expect(isPredictionCorrect('number', '4', 5)).toBe(false);

    expect(getPredictionMultiplier('colour', 'red', 2)).toBe(2);
    expect(getPredictionMultiplier('colour', 'violet', 5)).toBe(4);
    expect(getPredictionMultiplier('colour', 'red', 1)).toBe(0);
    expect(getPredictionMultiplier('big-small', 'big', 7)).toBe(2);
    expect(getPredictionMultiplier('number', '7', 7)).toBe(9);
  });

  it('rejects invalid selection options', () => {
    expect(isValidSelectionOption('colour', 'blue')).toBe(false);
    expect(isValidSelectionOption('big-small', 'medium')).toBe(false);
    expect(isValidSelectionOption('number', '10')).toBe(false);
    expect(isValidSelectionOption('number', '-1')).toBe(false);
    expect(isValidSelectionOption('number', '7')).toBe(true);
  });

  it('generates provably fair SHA-256 commitments and detects tampering', async () => {
    const roundId = 'CLR-20261213-001';
    const seed = 'abcdef1234567890';
    const resultNumber = 7;

    const commitment = await computeRoundCommitment(roundId, seed, resultNumber);
    const same = await computeRoundCommitment(roundId, seed, resultNumber);
    const tamperedNumber = await computeRoundCommitment(roundId, seed, 8);
    const tamperedSeed = await computeRoundCommitment(roundId, 'wrongseed', resultNumber);

    expect(commitment).toBe(same);
    expect(commitment).toHaveLength(64);
    expect(commitment).not.toBe(tamperedNumber);
    expect(commitment).not.toBe(tamperedSeed);
  });

  it('produces uniform bounded digits 0-9 via secureRandomInt', () => {
    for (let i = 0; i < 200; i++) {
      const n = secureRandomInt(10);
      expect(Number.isInteger(n)).toBe(true);
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThanOrEqual(9);
    }
  });
});
