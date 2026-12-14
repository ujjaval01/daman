import type { ColourResult, GameType, SizeResult } from '../types';
import { sha256Hex } from '../utils/crypto';

export function mapNumberToColour(num: number): ColourResult {
  if (num === 0 || num === 5) return 'violet';
  if (num === 2 || num === 4 || num === 6 || num === 8) return 'red';
  return 'green'; // 1, 3, 7, 9
}

export function mapNumberToSize(num: number): SizeResult {
  return num <= 4 ? 'small' : 'big';
}

export function isValidSelectionOption(gameType: GameType, option: string): boolean {
  const normalized = option.trim().toLowerCase();
  if (gameType === 'colour') {
    return normalized === 'red' || normalized === 'green' || normalized === 'violet';
  }
  if (gameType === 'big-small') {
    return normalized === 'big' || normalized === 'small';
  }
  if (gameType === 'number') {
    return /^[0-9]$/.test(normalized);
  }
  return false;
}

export function isPredictionCorrect(
  gameType: GameType,
  selectedOption: string,
  resultNumber: number
): boolean {
  const opt = selectedOption.trim().toLowerCase();
  if (gameType === 'colour') {
    return opt === mapNumberToColour(resultNumber);
  }
  if (gameType === 'big-small') {
    return opt === mapNumberToSize(resultNumber);
  }
  if (gameType === 'number') {
    return opt === String(resultNumber);
  }
  return false;
}

export function computeRoundCommitment(
  roundId: string,
  seed: string,
  resultNumber: number
): Promise<string> {
  return sha256Hex(`${roundId}:${seed}:${resultNumber}`);
}

export function getPredictionMultiplier(
  gameType: GameType,
  selectedOption: string,
  resultNumber: number
): number {
  if (!isPredictionCorrect(gameType, selectedOption, resultNumber)) {
    return 0;
  }
  if (gameType === 'number') return 9;
  if (gameType === 'colour' && selectedOption.trim().toLowerCase() === 'violet') return 4;
  return 2;
}
