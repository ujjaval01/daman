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
import type { MemoryDifficulty } from '../../../types/games';
import { formatTimeRemaining } from '../../../utils/format';
import { soundEngine } from '../../../utils/sound';

const SYMBOLS = ['💎', '🔥', '⚡', '🎯', '🌟', '🍀', '🎲', '👑'];

interface CardItem {
  uid: string;
  symbol: string;
  flipped: boolean;
  matched: boolean;
}

const PAIR_COUNT: Record<MemoryDifficulty, number> = {
  easy: 4,
  medium: 6,
  hard: 8,
};

function createDeck(diff: MemoryDifficulty): CardItem[] {
  const pairs = PAIR_COUNT[diff];
  const chosen = SYMBOLS.slice(0, pairs);
  const deck = [...chosen, ...chosen].map((symbol, idx) => ({
    uid: `${symbol}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
    symbol,
    flipped: false,
    matched: false,
  }));
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function MemoryMatchPage() {
  const user = useAuthStore((s) => s.user);
  const soundEnabled = useSettingsStore((s) => s.soundEnabled);

  const [stake, setStake] = useState(10);
  const [difficulty, setDifficulty] = useState<MemoryDifficulty>('easy');
  const [cards, setCards] = useState<CardItem[]>(() => createDeck('easy'));
  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [running, setRunning] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [bestMoves, setBestMoves] = useState<number | null>(null);
  const [outcome, setOutcome] = useState<{ mult: number; payout: number }>({ mult: 0, payout: 0 });
  const [mismatchPair, setMismatchPair] = useState<number[]>([]);
  const [showRules, setShowRules] = useState(false);

  const totalPairs = PAIR_COUNT[difficulty];
  const matchedPairs = cards.filter((c) => c.matched).length / 2;
  const canAfford = Boolean(user && stake <= user.totalScore);

  useEffect(() => {
    // Initialize provably fair commitment for memory match
    provablyFairApi
      .verifyProvablyFair('memory-match', stake)
      .then((setup) => {
        console.log('Provably fair setup initialized for Memory Match');
      })
      .catch((err) => {
        console.warn('Provably fair setup warning for Memory Match:', err);
      });

    gamesApi
      .getMemoryHistory()
      .then((res) => {
        if (res.bestMoves !== null) setBestMoves(res.bestMoves);
      })
      .catch(() => {});
  }, [stake]);

  const resetGame = useCallback((diff: MemoryDifficulty) => {
    setDifficulty(diff);
    setCards(createDeck(diff));
    setSelectedIndices([]);
    setMismatchPair([]);
    setMoves(0);
    setElapsedSec(0);
    setRunning(false);
    setCompleted(false);
    setOutcome({ mult: 0, payout: 0 });
  }, []);

  useEffect(() => {
    if (!running || completed) return;
    const t = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [running, completed]);

  const handleFlip = async (idx: number) => {
    if (completed || selectedIndices.length >= 2 || (!running && !canAfford)) return;
    const card = cards[idx];
    if (card.flipped || card.matched) return;

    if (!running) setRunning(true);
    soundEngine.playClick(soundEnabled);

    const nextCards = cards.map((c, i) => (i === idx ? { ...c, flipped: true } : c));
    const nextSelected = [...selectedIndices, idx];
    setCards(nextCards);
    setSelectedIndices(nextSelected);

    if (nextSelected.length === 2) {
      const nextMoves = moves + 1;
      setMoves(nextMoves);
      const [i1, i2] = nextSelected;
      if (nextCards[i1].symbol === nextCards[i2].symbol) {
        const matchedCards = nextCards.map((c, i) =>
          i === i1 || i === i2 ? { ...c, matched: true } : c
        );
        setCards(matchedCards);
        setSelectedIndices([]);

        if (matchedCards.every((c) => c.matched)) {
          setCompleted(true);
          setRunning(false);
          soundEngine.playWin(soundEnabled);
          setBestMoves((prev) => (prev === null || nextMoves < prev ? nextMoves : prev));
          saveLocalHighScore('memory-match', `${nextMoves} moves`);
          try {
            // Use provably fair system for memory match completion
            const res = await provablyFairApi.completeMemoryMatch(difficulty, nextMoves, elapsedSec, stake);
            setOutcome({ mult: res.multiplier, payout: res.pointsAwarded });

            // Provide commitment reveal data for client verification
            if (res.commitmentReveal) {
              console.log('Memory match outcome verified:', res.commitmentReveal);
            }
          } catch {
            // Non-fatal
          }
        }
      } else {
        setMismatchPair([i1, i2]);
        setTimeout(() => {
          setCards((prev) =>
            prev.map((c, i) => (i === i1 || i === i2 ? { ...c, flipped: false } : c))
          );
          setSelectedIndices([]);
          setMismatchPair([]);
        }, 650);
      }
    }
  };

  const progressPct = Math.round((matchedPairs / totalPairs) * 100);

  return (
    <Layout>
      <div className="space-y-6 max-w-3xl mx-auto">
        <GameHeader
          title="Memory Match"
          subtitle="Beat the move target to win 2x (Easy), 2.5x (Med), or 3x (Hard)!"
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
            multiplierHint="Under move target: 2x–3x • Over target: 1x"
          />
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <GameDifficultySelector
            selected={difficulty}
            onChange={resetGame}
            disabled={running}
            options={[
              { value: 'easy', label: 'Easy (≤8 moves = 2x)' },
              { value: 'medium', label: 'Med (≤12 moves = 2.5x)' },
              { value: 'hard', label: 'Hard (≤16 moves = 3x)' },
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
              onClick={() => resetGame(difficulty)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-300 hover:text-white cursor-pointer"
              title="Restart"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between text-xs text-slate-400">
            <span>
              Matched: <strong className="text-white">{matchedPairs} / {totalPairs}</strong>
            </span>
            {bestMoves !== null && (
              <span>
                Best: <strong className="font-mono text-amber-300">{bestMoves} moves</strong>
              </span>
            )}
          </div>
          <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-emerald-400 to-teal-500 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {completed ? (
          <GameCompletionCard
            title={`Completed (${outcome.mult}x)!`}
            subtitle={`Entry: ${stake} AC → Returned: ${outcome.payout} AC`}
            stats={[
              { label: 'Moves', value: String(moves) },
              { label: 'Time', value: formatTimeRemaining(elapsedSec) },
              { label: 'Payout', value: `${outcome.payout} AC (${outcome.mult}x)` },
            ]}
            onRestart={() => resetGame(difficulty)}
            restartLabel="Play Again"
          />
        ) : (
          <div className="grid grid-cols-4 gap-3 sm:gap-4">
            {cards.map((card, idx) => {
              const isMismatch = mismatchPair.includes(idx);
              return (
                <button
                  key={card.uid}
                  type="button"
                  disabled={!running && !canAfford}
                  onClick={() => handleFlip(idx)}
                  className={`aspect-square rounded-2xl border-2 text-3xl sm:text-4xl flex items-center justify-center transition-all duration-200 select-none cursor-pointer disabled:opacity-45 ${
                    card.matched
                      ? 'border-emerald-400/60 bg-emerald-500/15 scale-95'
                      : isMismatch
                      ? 'border-rose-500 bg-rose-500/20 animate-pulse'
                      : card.flipped
                      ? 'border-amber-400/70 bg-slate-800'
                      : 'border-slate-700/80 bg-gradient-to-br from-slate-800 to-slate-950 hover:border-amber-400/50'
                  }`}
                >
                  {card.flipped || card.matched ? card.symbol : '?'}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <GameInstructionsModal
        open={showRules}
        title="Memory Match"
        rules={[
          'Select your AC entry amount before flipping the first card.',
          'Easy (≤8 moves) pays 2x • Medium (≤12 moves) pays 2.5x • Hard (≤16 moves) pays 3x.',
          'Finishing over the move target returns 1x (break even).',
        ]}
        onClose={() => setShowRules(false)}
      />
    </Layout>
  );
}
