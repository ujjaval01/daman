import type { PuzzleSize } from '../../../types/games';

export function countInversions(tiles: number[]): number {
  let inv = 0;
  for (let i = 0; i < tiles.length; i++) {
    if (tiles[i] === 0) continue;
    for (let j = i + 1; j < tiles.length; j++) {
      if (tiles[j] !== 0 && tiles[i] > tiles[j]) {
        inv++;
      }
    }
  }
  return inv;
}

export function isPuzzleSolvable(tiles: number[], size: PuzzleSize): boolean {
  const inversions = countInversions(tiles);
  if (size % 2 === 1) {
    return inversions % 2 === 0;
  }
  const emptyIndex = tiles.indexOf(0);
  const emptyRowFromTop = Math.floor(emptyIndex / size);
  const emptyRowFromBottom = size - emptyRowFromTop;
  if (emptyRowFromBottom % 2 === 1) {
    return inversions % 2 === 0;
  }
  return inversions % 2 === 1;
}

export function isPuzzleSolved(tiles: number[]): boolean {
  for (let i = 0; i < tiles.length - 1; i++) {
    if (tiles[i] !== i + 1) return false;
  }
  return tiles[tiles.length - 1] === 0;
}

export function canMoveTile(index: number, emptyIndex: number, size: PuzzleSize): boolean {
  const r1 = Math.floor(index / size);
  const c1 = index % size;
  const r2 = Math.floor(emptyIndex / size);
  const c2 = emptyIndex % size;
  return Math.abs(r1 - r2) + Math.abs(c1 - c2) === 1;
}

export function generateSolvableBoard(size: PuzzleSize): number[] {
  const total = size * size;
  const base = Array.from({ length: total - 1 }, (_, i) => i + 1);
  base.push(0);

  // Fisher-Yates shuffle until solvable and not already solved
  while (true) {
    const arr = [...base];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    if (isPuzzleSolvable(arr, size) && !isPuzzleSolved(arr)) {
      return arr;
    }
  }
}
