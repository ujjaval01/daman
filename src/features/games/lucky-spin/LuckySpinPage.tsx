import { useState } from 'react';
import { Disc3, Gift, Sparkles } from 'lucide-react';
import { Layout } from '../../../components/Layout';
import { GameBalanceCard } from '../../../components/games/GameBalanceCard';
import { GameHeader } from '../../../components/games/GameHeader';
import { GameHistoryList, type HistoryItem } from '../../../components/games/GameHistoryList';
import { GameInstructionsModal } from '../../../components/games/GameInstructionsModal';
import { GameResultModal } from '../../../components/games/GameResultModal';
import { gamesApi, LUCKY_SPIN_SEGMENTS } from '../../../services/gamesApi';
import { useAuthStore } from '../../../store/useAuthStore';
import { useSettingsStore } from '../../../store/useSettingsStore';
import type { LuckySpinResult } from '../../../types/games';
import { formatDateTime } from '../../../utils/format';
import { soundEngine } from '../../../utils/sound';

const SEG_COUNT = LUCKY_SPIN_SEGMENTS.length;
const SEG_ANGLE = 360 / SEG_COUNT;

export function LuckySpinPage() {
  const user = useAuthStore((s) => s.user);
  const soundEnabled = useSettingsStore((s) => s.soundEnabled);

  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [freeSpinsLeft, setFreeSpinsLeft] = useState(3);
  const [history, setHistory] = useState<LuckySpinResult[]>([]);
  const [modalResult, setModalResult] = useState<LuckySpinResult | null>(null);
  const [showRules, setShowRules] = useState(false);

  const handleSpin = async () => {
    if (spinning || freeSpinsLeft <= 0) return;
    soundEngine.playClick(soundEnabled);
    setSpinning(true);

    const { index, record } = await gamesApi.spinWheelPreview();
    // Target angle so segment `index` lands at top pointer (0 deg)
    const centerAngle = index * SEG_ANGLE + SEG_ANGLE / 2;
    const targetMod = (360 - centerAngle) % 360;
    const currentMod = rotation % 360;
    const delta = (targetMod - currentMod + 360) % 360;
    const nextRotation = rotation + 360 * 5 + delta;

    setRotation(nextRotation);

    setTimeout(() => {
      setSpinning(false);
      setFreeSpinsLeft((n) => Math.max(0, n - 1));
      setHistory((prev) => [record, ...prev].slice(0, 12));
      setModalResult(record);
      if (record.pointsPreview > 0) {
        soundEngine.playWin(soundEnabled);
      }
    }, 3600);
  };

  const historyItems: HistoryItem[] = history.map((h) => ({
    id: h.id,
    primary: `Wheel landed on ${h.label}`,
    secondary: `${formatDateTime(h.createdAt)} • UI Preview`,
    badge: h.pointsPreview > 0 ? `+${h.pointsPreview} AC` : 'No Coins',
    badgeTone: h.pointsPreview > 0 ? 'win' : 'neutral',
  }));

  return (
    <Layout>
      <div className="space-y-6 max-w-4xl mx-auto">
        <GameHeader
          title="Lucky Spin"
          subtitle="Spin the 8-segment wheel for free daily entertainment drops"
          category="Lucky Games"
          onOpenInstructions={() => setShowRules(true)}
        />

        {user && <GameBalanceCard balance={user.totalScore} />}

        <div className="grid gap-6 lg:grid-cols-5 items-center">
          {/* Wheel Container */}
          <div className="lg:col-span-3 glass-card rounded-3xl p-6 sm:p-8 flex flex-col items-center justify-center relative">
            {/* Pointer */}
            <div className="z-20 -mb-3 flex flex-col items-center">
              <div className="h-0 w-0 border-l-[12px] border-r-[12px] border-t-[20px] border-l-transparent border-r-transparent border-t-amber-400 drop-shadow-lg" />
            </div>

            {/* Spinning SVG Wheel */}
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
                        fontSize="9"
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

              {/* Center Spin Button */}
              <button
                type="button"
                disabled={spinning || freeSpinsLeft <= 0}
                onClick={handleSpin}
                className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-20 w-20 rounded-full border-4 border-amber-300 bg-gradient-to-br from-slate-900 to-slate-950 text-amber-300 font-extrabold text-xs uppercase tracking-wider shadow-2xl hover:scale-105 disabled:opacity-50 transition-transform cursor-pointer flex flex-col items-center justify-center gap-0.5"
              >
                <Disc3 className={`h-5 w-5 ${spinning ? 'animate-spin' : ''}`} />
                <span>{spinning ? '...' : 'SPIN'}</span>
              </button>
            </div>
          </div>

          {/* Info & Availability Card */}
          <div className="lg:col-span-2 space-y-4">
            <div className="glass-card rounded-2xl p-5 space-y-4">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center">
                  <Gift className="h-5 w-5 text-amber-400" />
                </div>
                <div>
                  <p className="text-xs text-slate-400">Free Preview Spins</p>
                  <p className="font-mono text-xl font-extrabold text-white">
                    {freeSpinsLeft} / 3 Available
                  </p>
                </div>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Free daily spins reset on the server when connected. Authoritative virtual coin
                issuance is handled server-side.
              </p>
              <button
                type="button"
                disabled={spinning || freeSpinsLeft <= 0}
                onClick={handleSpin}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 py-3 text-sm font-extrabold text-slate-950 hover:brightness-110 disabled:opacity-45 cursor-pointer"
              >
                <Sparkles className="h-4 w-4" />
                {spinning
                  ? 'Spinning Wheel...'
                  : freeSpinsLeft > 0
                  ? 'Spin Free Wheel'
                  : 'No Spins Left'}
              </button>
            </div>
          </div>
        </div>

        <GameHistoryList
          title="Previous Spin History"
          items={historyItems}
          emptyMessage="Spin the wheel to see your recent outcomes."
        />
      </div>

      <GameResultModal
        open={Boolean(modalResult)}
        title={modalResult?.pointsPreview ? 'Wheel Landed!' : 'Better Luck Next Spin!'}
        subtitle="Preview outcome — authoritative rewards are issued by the backend."
        highlight={modalResult?.label}
        onClose={() => setModalResult(null)}
        actionLabel={freeSpinsLeft > 0 ? 'Spin Again' : undefined}
        onAction={
          freeSpinsLeft > 0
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
          'Tap the center SPIN button to spin the 8-segment wheel.',
          'Each segment displays a virtual entertainment coin value.',
          'Spins are 100% free with zero wagering or real-money value.',
        ]}
        onClose={() => setShowRules(false)}
      />
    </Layout>
  );
}
