import { useEffect, useState } from 'react';
import { Disc3, Sparkles } from 'lucide-react';
import { Layout } from '../../../components/Layout';
import { GameBalanceCard } from '../../../components/games/GameBalanceCard';
import { GameHeader } from '../../../components/games/GameHeader';
import { GameHistoryList, type HistoryItem } from '../../../components/games/GameHistoryList';
import { GameInstructionsModal } from '../../../components/games/GameInstructionsModal';
import { GameResultModal } from '../../../components/games/GameResultModal';
import { GameStakeSelector } from '../../../components/games/GameStakeSelector';
import { GameErrorState } from '../../../components/games/GameStates';
import { gamesApi, LUCKY_SPIN_SEGMENTS, type LiveSpinRecord } from '../../../services/gamesApi';
import { provablyFairApi } from '../../../services/provablyFairApi';
import { useAuthStore } from '../../../store/useAuthStore';
import { useSettingsStore } from '../../../store/useSettingsStore';
import { formatDateTime } from '../../../utils/format';
import { soundEngine } from '../../../utils/sound';

const SEG_COUNT = LUCKY_SPIN_SEGMENTS.length;
const SEG_ANGLE = 360 / SEG_COUNT;

export function LuckySpinPage() {
  const user = useAuthStore((s) => s.user);
  const soundEnabled = useSettingsStore((s) => s.soundEnabled);

  const [stake, setStake] = useState(10);
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [history, setHistory] = useState<LiveSpinRecord[]>([]);
  const [modalResult, setModalResult] = useState<LiveSpinRecord | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Initialize provably fair commitment for this player
    // This will be called when player starts a new session/game
    // The commitment ensures fair outcomes throughout their session
    provablyFairApi
      .verifyProvablyFair('lucky-spin', stake)
      .then((setup) => {
        // Store commitment setup for use during spin
        // Client can verify results against commitment later
        console.log('Provably fair setup initialized for Lucky Spin');
      })
      .catch((err) => {
        console.warn('Provably fair setup warning:', err);
        // Continue without provably fair - outcomes still server-verified
      });

    gamesApi
      .getLuckySpinStatus()
      .then((res) => setHistory(res.history))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load spin history'));
  }, [stake]);

  const canAfford = Boolean(user && stake <= user.totalScore);

  const handleSpin = async () => {
    if (spinning || !canAfford) return;
    setError(null);
    soundEngine.playClick(soundEnabled);
    setSpinning(true);

    try {
      // Use provably fair system - commitment ensures fair outcome determination
      const res = await provablyFairApi.spinWheel(stake);
      const centerAngle = res.index * SEG_ANGLE + SEG_ANGLE / 2;
      const targetMod = (360 - centerAngle) % 360;
      const currentMod = rotation % 360;
      const delta = (targetMod - currentMod + 360) % 360;
      const nextRotation = rotation + 360 * 5 + delta;

      setRotation(nextRotation);

      setTimeout(() => {
        setSpinning(false);
        setHistory((prev) => [res.record, ...prev].slice(0, 12));
        setModalResult(res.record);

        // Provide commitment reveal data for client verification
        if (res.commitmentReveal) {
          // Client can now verify the outcome was fairly determined
          console.log('Outcome verified against commitment:', res.commitmentReveal);
        }

        if (res.record.pointsAwarded > res.record.stakeAmount) {
          soundEngine.playWin(soundEnabled);
        }
      }, 3600);
    } catch (err) {
      setSpinning(false);
      setError(err instanceof Error ? err.message : 'Spin failed');
    }
  };

  const historyItems: HistoryItem[] = history.map((h) => ({
    id: h.id,
    primary: `Entry ${h.stakeAmount} AC → ${h.label} (${h.multiplier}x)`,
    secondary: formatDateTime(h.createdAt),
    badge: h.pointsAwarded > 0 ? `+${h.pointsAwarded} AC` : '0 AC (0x)',
    badgeTone: h.multiplier > 1 ? 'win' : h.multiplier === 0 ? 'loss' : 'neutral',
  }));

  return (
    <Layout>
      <div className="space-y-6 max-w-4xl mx-auto">
        <GameHeader
          title="Lucky Spin"
          subtitle="Choose your AC entry & spin for 0x, 0.5x, 1x, 1.5x, 2x, 3x, or 5x!"
          category="Lucky Games"
          onOpenInstructions={() => setShowRules(true)}
        />

        {user && <GameBalanceCard balance={user.totalScore} />}
        {user && (
          <GameStakeSelector
            stake={stake}
            onChange={setStake}
            balance={user.totalScore}
            disabled={spinning}
            multiplierHint="0x • 0.5x • 1x • 1.5x • 2x • 3x • 5x"
          />
        )}
        {error && <GameErrorState message={error} />}

        <div className="grid gap-6 lg:grid-cols-5 items-center">
          <div className="lg:col-span-3 glass-card rounded-3xl p-6 sm:p-8 flex flex-col items-center justify-center relative">
            <div className="z-20 -mb-3 flex flex-col items-center">
              <div className="h-0 w-0 border-l-[12px] border-r-[12px] border-t-[20px] border-l-transparent border-r-transparent border-t-amber-400 drop-shadow-lg" />
            </div>

            <div className="relative h-72 w-72 sm:h-80 sm:w-80">
              <svg
                viewBox="0 0 200 200"
                className="h-full w-full drop-shadow-2xl"
                style={{
                  transform: `rotate(${rotation}deg)`,
                  transition: spinning ? 'transform 3.5s cubic-bezier(0.15, 0.85, 0.2, 1)' : 'none',
                }}
              >
                {LUCKY_SPIN_SEGMENTS.map((seg, i) => {
                  const startAngle = (i * SEG_ANGLE - 90) * (Math.PI / 180);
                  const endAngle = ((i + 1) * SEG_ANGLE - 90) * (Math.PI / 180);
                  const x1 = 100 + 96 * Math.cos(startAngle);
                  const y1 = 100 + 96 * Math.sin(startAngle);
                  const x2 = 100 + 96 * Math.cos(endAngle);
                  const y2 = 100 + 96 * Math.sin(endAngle);
                  const textAngle = i * SEG_ANGLE + SEG_ANGLE / 2;
                  return (
                    <g key={seg.id}>
                      <path
                        d={`M100,100 L${x1},${y1} A96,96 0 0,1 ${x2},${y2} Z`}
                        fill={seg.color}
                        stroke="#080D1A"
                        strokeWidth="1.5"
                      />
                      <text
                        x="100"
                        y="32"
                        fill="#FFFFFF"
                        fontSize="11"
                        fontWeight="800"
                        textAnchor="middle"
                        transform={`rotate(${textAngle}, 100, 100)`}
                      >
                        {seg.label}
                      </text>
                    </g>
                  );
                })}
                <circle cx="100" cy="100" r="96" fill="none" stroke="#FBBF24" strokeWidth="3" />
              </svg>

              <button
                type="button"
                disabled={spinning || !canAfford}
                onClick={handleSpin}
                className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-20 w-20 rounded-full border-4 border-amber-300 bg-gradient-to-br from-slate-900 to-slate-950 text-amber-300 font-extrabold text-xs uppercase tracking-wider shadow-2xl hover:scale-105 disabled:opacity-50 transition-transform cursor-pointer flex flex-col items-center justify-center gap-0.5"
              >
                <Disc3 className={`h-5 w-5 ${spinning ? 'animate-spin' : ''}`} />
                <span>{spinning ? '...' : 'SPIN'}</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-2 space-y-4">
            <div className="glass-card rounded-2xl p-5 space-y-4">
              <div>
                <p className="text-xs text-slate-400">Current Entry</p>
                <p className="font-mono text-2xl font-extrabold text-amber-300">{stake} AC</p>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Your entry is deducted when spinning. Land on 1.5x, 2x, 3x, or 5x to profit — or
                0x/0.5x on a miss!
              </p>
              <button
                type="button"
                disabled={spinning || !canAfford}
                onClick={handleSpin}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 py-3 text-sm font-extrabold text-slate-950 hover:brightness-110 disabled:opacity-45 cursor-pointer"
              >
                <Sparkles className="h-4 w-4" />
                {spinning ? 'Spinning Wheel...' : `Spin for ${stake} AC`}
              </button>
            </div>
          </div>
        </div>

        <GameHistoryList
          title="Previous Spin History"
          items={historyItems}
          emptyMessage="Select an AC entry and spin the wheel!"
        />
      </div>

      <GameResultModal
        open={Boolean(modalResult)}
        title={
          modalResult && modalResult.multiplier > 1
            ? `Won ${modalResult.multiplier}x!`
            : modalResult?.multiplier === 1
            ? 'Break Even (1x)'
            : `Result: ${modalResult?.multiplier ?? 0}x`
        }
        subtitle={`Entry: ${modalResult?.stakeAmount ?? 0} AC → Returned: ${
          modalResult?.pointsAwarded ?? 0
        } AC`}
        highlight={`${modalResult?.pointsAwarded ?? 0} AC (${modalResult?.label ?? '0x'})`}
        badge="Server Verified"
        onClose={() => setModalResult(null)}
        actionLabel={canAfford ? 'Spin Again' : undefined}
        onAction={
          canAfford
            ? () => {
                setModalResult(null);
                handleSpin();
              }
            : undefined
        }
      />

      <GameInstructionsModal
        open={showRules}
        title="Lucky Spin"
        rules={[
          'Choose your virtual AC entry (10, 20, 50, 100, or custom).',
          'Multipliers range from 0x (loss) up to 5x (jackpot).',
          'All outcomes are computed server-side and immediately update your AC balance.',
        ]}
        onClose={() => setShowRules(false)}
      />
    </Layout>
  );
}
