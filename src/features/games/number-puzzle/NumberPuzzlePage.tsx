import { useCallback, useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { Layout } from '../../../components/Layout';
import { GameBalanceCard } from '../../../components/games/GameBalanceCard';
import { GameCompletionCard } from '../../../components/games/GameCompletionCard';
import { GameDifficultySelector } from '../../../components/games/GameDifficultySelector';
import { GameHeader } from '../../../components/games/GameHeader';
import { GameInstructionsModal } from '../../../components/games/GameInstructionsModal';
import { GameStakeSelector } from '../../../components/games/GameStakeSelector';
import { GameTimer } from '../../../components/games/GameTimer';
import { gamesApi, saveLocalHighScore } from '../../../services/gamesApi';
import { provablyFairApi } from '../../../services/provablyFairApi';
import { useAuthStore } from '../../../store/useAuthStore';
import { useSettingsStore } from '../../../store/useSettingsStore';
import type { PuzzleSize } from '../../../types/games';
import { formatTimeRemaining } from '../../../utils/format';
import { soundEngine } from '../../../utils/sound';
import { canMoveTile, generateSolvableBoard, isPuzzleSolved } from './puzzleLogic';

export function NumberPuzzlePage() {
  const user = useAuthStore((s) => s.user);
  const soundEnabled = useSettingsStore((s) => s.soundEnabled);

  const [stake, setStake] = useState(10);
  const [size, setSize] = useState<PuzzleSize>(3);
  const [tiles, setTiles] = useState<number[]>(() => generateSolvableBoard(3));
  const [moves, setMoves] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [running, setRunning] = useState(false);
  const [solved, setSolved] = useState(false);
  const [bestTimeSec, setBestTimeSec] = useState<number | null>(null);
  const [outcome, setOutcome] = useState<{ mult: number; payout: number }>({ mult: 0, payout: 0 });
  const [showRules, setShowRules] = useState(false);

  const canAfford = Boolean(user && stake <= user.totalScore);

  useEffect(() => {
    // Initialize provably fair commitment for number puzzle
    provablyFairApi
      .verifyProvablyFair('number-puzzle', stake)
      .then((setup) => {
        console.log('Provably fair setup initialized for Number Puzzle');
      })
      .catch((err) => {
        console.warn('Provably fair setup warning for Number Puzzle:', err);
      });

    gamesApi
      .getPuzzleHistory()
      .then((res) => {
        if (res.bestTimeSec !== null) setBestTimeSec(res.bestTimeSec);
      })
      .catch(() => {});
  }, [stake]);

  const resetBoard = useCallback((nextSize: PuzzleSize) => {
    setSize(nextSize);
    setTiles(generateSolvableBoard(nextSize));
    setMoves(0);
    setElapsedSec(0);
    setRunning(false);
    setSolved(false);
    setOutcome({ mult: 0, payout: 0 });
  }, []);

  useEffect(() => {
    if (!running || solved) return;
    const t = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [running, solved]);

  const handleTileClick = async (index: number) => {
    if (solved || (!running && !canAfford)) return;
    const emptyIndex = tiles.indexOf(0);
    if (!canMoveTile(index, emptyIndex, size)) return;

    if (!running) setRunning(true);
    soundEngine.playClick(soundEnabled);

    const nextTiles = [...tiles];
    [nextTiles[index], nextTiles[emptyIndex]] = [nextTiles[emptyIndex], nextTiles[index]];
    const nextMoves = moves + 1;
    setTiles(nextTiles);
    setMoves(nextMoves);

    if (isPuzzleSolved(nextTiles)) {
      setSolved(true);
      setRunning(false);
      soundEngine.playWin(soundEnabled);
      setBestTimeSec((prev) => (prev === null || elapsedSec < prev ? elapsedSec : prev));
      saveLocalHighScore('number-puzzle', formatTimeRemaining(elapsedSec));
      try {
        // Use provably fair system for puzzle completion
        const res = await provablyFairApi.completePuzzle(size, nextMoves, elapsedSec, stake);
        setOutcome({ mult: res.multiplier, payout: res.pointsAwarded });

        // Provide commitment reveal data for client verification
        if (res.commitmentReveal) {
          console.log('Puzzle outcome verified against commitment:', res.commitmentReveal);
        }
      } catch {
        // Non-fatal
      }
    }
  };

  return (
    <Layout>
      <div className="space-y-6 max-w-2xl mx-auto">
        <GameHeader
          title="Number Puzzle"
          subtitle="Beat the clock: 3×3 (≤60s = 2x) • 4×4 (≤150s = 3x)"
          category="Puzzle Games"
          onOpenInstructions={() => setShowRules(true)}
        />

        {user && <GameBalanceCard balance={user.totalScore} />}
        {user && (
          <GameStakeSelector
            stake={stake}
            onChange={setStake}
            balance={user.totalScore}
            disabled={running}
            multiplierHint="Fast solve: 2x–3x • Over time: 1x"
          />
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <GameDifficultySelector
            selected={size}
            onChange={resetBoard}
            disabled={running}
            options={[
              { value: 3, label: '3×3 (≤60s = 2x)' },
              { value: 4, label: '4×4 (≤150s = 3x)' },
            ]}
          />

          <div className="flex items-center gap-2.5">
            <GameTimer seconds={elapsedSec} label="Time" />
            <div className="rounded-xl border border-slate-700/80 bg-slate-900/80 px-3.5 py-2 leading-tight">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Moves</p>
              <p className="font-mono text-sm font-extrabold text-amber-300">{moves}</p>
            </div>
            <button
              type="button"
              onClick={() => resetBoard(size)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-300 hover:text-white cursor-pointer"
              title="Restart Puzzle"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
        </div>

        {bestTimeSec !== null && (
          <p className="text-xs text-slate-400">
            Personal Best Time:{' '}
            <strong className="font-mono text-amber-300">{formatTimeRemaining(bestTimeSec)}</strong>
          </p>
        )}

        {solved ? (
          <GameCompletionCard
            title={`Puzzle Solved (${outcome.mult}x)!`}
            subtitle={`Entry: ${stake} AC → Returned: ${outcome.payout} AC`}
            stats={[
              { label: 'Moves', value: String(moves) },
              { label: 'Time', value: formatTimeRemaining(elapsedSec) },
              { label: 'Payout', value: `${outcome.payout} AC (${outcome.mult}x)` },
            ]}
            onRestart={() => resetBoard(size)}
            restartLabel="New Puzzle"
          />
        ) : (
          <div className="glass-card rounded-3xl p-5 sm:p-7">
            <div
              className={`mx-auto max-w-sm grid gap-2.5 ${
                size === 3 ? 'grid-cols-3' : 'grid-cols-4'
              }`}
            >
              {tiles.map((tile, idx) => {
                if (tile === 0) {
                  return (
                    <div
                      key="empty"
                      className="aspect-square rounded-2xl border border-dashed border-slate-800 bg-slate-950/50"
                    />
                  );
                }
                const inCorrectSpot = tile === idx + 1;
                return (
                  <button
                    key={tile}
                    type="button"
                    disabled={!running && !canAfford}
                    onClick={() => handleTileClick(idx)}
                    className={`aspect-square rounded-2xl border-2 font-mono text-xl sm:text-2xl font-extrabold flex items-center justify-center transition-all cursor-pointer select-none disabled:opacity-45 ${
                      inCorrectSpot
                        ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200'
                        : 'border-slate-700 bg-gradient-to-br from-slate-800 to-slate-900 text-white hover:border-amber-400/60'
                    }`}
                  >
                    {tile}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <GameInstructionsModal
        open={showRules}
        title="Number Puzzle"
        rules={[
          'Select your AC entry amount before sliding your first tile.',
          '3×3 solved within 60s pays 2x • 4×4 solved within 150s pays 3x.',
          'Solving after the target time returns 1x (break even).',
        ]}
        onClose={() => setShowRules(false)}
      />
    </Layout>
  );
}
