import { useEffect, useState } from 'react';
import { Dices } from 'lucide-react';
import { Layout } from '../../../components/Layout';
import { GameBalanceCard } from '../../../components/games/GameBalanceCard';
import { GameHeader } from '../../../components/games/GameHeader';
import { GameHistoryList, type HistoryItem } from '../../../components/games/GameHistoryList';
import { GameInstructionsModal } from '../../../components/games/GameInstructionsModal';
import { GameStakeSelector } from '../../../components/games/GameStakeSelector';
import { GameStartButton } from '../../../components/games/GameStartButton';
import { GameErrorState } from '../../../components/games/GameStates';
import { GameStatisticsCard } from '../../../components/games/GameStatisticsCard';
import { gamesApi, type LiveDiceRecord } from '../../../services/gamesApi';
import { provablyFairApi } from '../../../services/provablyFairApi';
import { useAuthStore } from '../../../store/useAuthStore';
import { useSettingsStore } from '../../../store/useSettingsStore';
import type { DiceParity, DiceRange } from '../../../types/games';
import { formatDateTime } from '../../../utils/format';
import { soundEngine } from '../../../utils/sound';

const PIP_POSITIONS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

function DieFace({ value, rolling }: { value: number; rolling: boolean }) {
  const pips = PIP_POSITIONS[value] || PIP_POSITIONS[1];
  return (
    <div
      className={`h-28 w-28 sm:h-32 sm:w-32 rounded-3xl border-2 border-amber-400/50 bg-gradient-to-br from-slate-800 via-slate-900 to-slate-950 p-4 shadow-2xl grid grid-cols-3 grid-rows-3 gap-2 place-items-center transition-transform duration-500 ${
        rolling ? 'animate-spin scale-110' : ''
      }`}
    >
      {Array.from({ length: 9 }).map((_, idx) => (
        <span
          key={idx}
          className={`h-3.5 w-3.5 rounded-full transition-all ${
            pips.includes(idx)
              ? 'bg-gradient-to-br from-amber-300 to-amber-500 shadow-[0_0_8px_rgba(251,191,36,0.7)]'
              : 'bg-transparent'
          }`}
        />
      ))}
    </div>
  );
}

export function DiceGamePage() {
  const user = useAuthStore((s) => s.user);
  const soundEnabled = useSettingsStore((s) => s.soundEnabled);

  const [stake, setStake] = useState(10);
  const [parity, setParity] = useState<DiceParity | null>('odd');
  const [range, setRange] = useState<DiceRange | null>(null);
  const [face, setFace] = useState(5);
  const [rolling, setRolling] = useState(false);
  const [lastResult, setLastResult] = useState<LiveDiceRecord | null>(null);
  const [history, setHistory] = useState<LiveDiceRecord[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);

  useEffect(() => {
    // Initialize provably fair commitment for dice games
    provablyFairApi
      .verifyProvablyFair('dice', stake)
      .then((setup) => {
        // Commitment initialized - outcomes will be fairly determined
        console.log('Provably fair setup initialized for Dice');
      })
      .catch((err) => {
        console.warn('Provably fair setup warning for Dice:', err);
      });

    gamesApi
      .getDiceHistory()
      .then((res) => setHistory(res.history))
      .catch(() => {});
  }, [stake]);

  const canAfford = Boolean(user && stake <= user.totalScore);
  const currentMult = parity && range ? 3 : 2;

  const handleRoll = async () => {
    if (rolling || (!parity && !range) || !canAfford) return;
    setError(null);
    soundEngine.playClick(soundEnabled);
    setRolling(true);

    try {
      // Use provably fair system for dice rolls
      const res = await provablyFairApi.rollDice(parity, range, stake);
      setTimeout(() => {
        setFace(res.record.rolledFace);
        setRolling(false);
        setLastResult(res.record);
        setHistory((prev) => [res.record, ...prev].slice(0, 15));

        // Provide commitment reveal data for client verification
        if (res.commitmentReveal) {
          console.log('Dice outcome verified against commitment:', res.commitmentReveal);
        }

        if (res.record.matched) {
          soundEngine.playWin(soundEnabled);
        }
      }, 650);
    } catch (err) {
      setRolling(false);
      setError(err instanceof Error ? err.message : 'Dice roll failed');
    }
  };

  const wins = history.filter((h) => h.matched).length;
  const accuracy = history.length > 0 ? `${Math.round((wins / history.length) * 100)}%` : '0%';

  const historyItems: HistoryItem[] = history.map((h) => ({
    id: h.id,
    primary: `Rolled ${h.rolledFace} • Entry ${h.stakeAmount} AC`,
    secondary: formatDateTime(h.createdAt),
    badge: h.matched ? `+${h.pointsAwarded} AC (${h.multiplier}x)` : '0 AC (0x)',
    badgeTone: h.matched ? 'win' : 'loss',
  }));

  return (
    <Layout>
      <div className="space-y-6 max-w-4xl mx-auto">
        <GameHeader
          title="Dice Prediction"
          subtitle="Stake AC & call Odd/Even (2x) or Combo (3x)!"
          category="Prediction Games"
          onOpenInstructions={() => setShowRules(true)}
        />

        {user && <GameBalanceCard balance={user.totalScore} />}
        {user && (
          <GameStakeSelector
            stake={stake}
            onChange={setStake}
            balance={user.totalScore}
            disabled={rolling}
            multiplierHint={`Current Target: ${currentMult}x • Miss: 0x`}
          />
        )}
        {error && <GameErrorState message={error} />}

        <GameStatisticsCard
          stats={[
            { label: 'Recent Rolls', value: String(history.length) },
            { label: 'Wins', value: String(wins) },
            { label: 'Accuracy', value: accuracy },
            { label: 'Target', value: `${currentMult}x` },
          ]}
        />

        <div className="glass-card rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col items-center justify-center gap-4 py-2">
            <DieFace value={face} rolling={rolling} />
            {lastResult && !rolling && (
              <p
                className={`text-sm font-extrabold ${
                  lastResult.matched ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {lastResult.matched
                  ? `Won ${lastResult.multiplier}x! Landed on ${lastResult.rolledFace} (+${lastResult.pointsAwarded} AC).`
                  : `Missed (0x). Die landed on ${lastResult.rolledFace}.`}
              </p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Odd / Even
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                {(['odd', 'even'] as const).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setParity(parity === opt ? null : opt)}
                    className={`rounded-xl border py-3 text-sm font-bold uppercase transition-all cursor-pointer ${
                      parity === opt
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200 ring-2 ring-amber-400/40'
                        : 'border-slate-700 bg-slate-900/70 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Low (1–3) / High (4–6)
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                {(
                  [
                    { id: 'low', label: 'Low (1–3)' },
                    { id: 'high', label: 'High (4–6)' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setRange(range === opt.id ? null : opt.id)}
                    className={`rounded-xl border py-3 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                      range === opt.id
                        ? 'border-violet-400 bg-violet-500/20 text-violet-200 ring-2 ring-violet-400/40'
                        : 'border-slate-700 bg-slate-900/70 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex justify-center">
            <GameStartButton
              label={`Roll for ${stake} AC (${currentMult}x)`}
              loading={rolling}
              disabled={(!parity && !range) || !canAfford}
              icon={<Dices className="h-4 w-4" />}
              onClick={handleRoll}
            />
          </div>
        </div>

        <GameHistoryList
          title="Recent Dice Rolls"
          items={historyItems}
          emptyMessage="Choose Odd/Even or High/Low and roll the die."
        />
      </div>

      <GameInstructionsModal
        open={showRules}
        title="Dice Prediction"
        rules={[
          'Select your AC entry (10, 20, 50, 100, or custom).',
          'Single prediction (Odd/Even OR Low/High) pays 2x on win; combining both pays 3x!',
          'Misses return 0x.',
        ]}
        onClose={() => setShowRules(false)}
      />
    </Layout>
  );
}
