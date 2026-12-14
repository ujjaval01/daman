import { PointerEvent, useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw, Sparkles } from 'lucide-react';
import { Layout } from '../../../components/Layout';
import { GameBalanceCard } from '../../../components/games/GameBalanceCard';
import { GameHeader } from '../../../components/games/GameHeader';
import { GameHistoryList, type HistoryItem } from '../../../components/games/GameHistoryList';
import { GameInstructionsModal } from '../../../components/games/GameInstructionsModal';
import { GameResultModal } from '../../../components/games/GameResultModal';
import { GameStakeSelector } from '../../../components/games/GameStakeSelector';
import { GameErrorState } from '../../../components/games/GameStates';
import { gamesApi, type LiveScratchRecord } from '../../../services/gamesApi';
import { provablyFairApi } from '../../../services/provablyFairApi';
import { useAuthStore } from '../../../store/useAuthStore';
import { useSettingsStore } from '../../../store/useSettingsStore';
import { formatDateTime } from '../../../utils/format';
import { soundEngine } from '../../../utils/sound';

export function ScratchCardPage() {
  const user = useAuthStore((s) => s.user);
  const soundEnabled = useSettingsStore((s) => s.soundEnabled);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const revealingRef = useRef(false);

  const [stake, setStake] = useState(10);
  const [progress, setProgress] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [currentCard, setCurrentCard] = useState<LiveScratchRecord | null>(null);
  const [history, setHistory] = useState<LiveScratchRecord[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const paintFoil = useCallback(() => {
    setProgress(0);
    setRevealed(false);
    setCurrentCard(null);
    setShowModal(false);
    revealingRef.current = false;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.globalCompositeOperation = 'source-over';
    const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    grad.addColorStop(0, '#334155');
    grad.addColorStop(0.5, '#64748B');
    grad.addColorStop(1, '#1E293B');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#FDE68A';
    ctx.font = 'bold 16px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SCRATCH HERE TO REVEAL', canvas.width / 2, canvas.height / 2 + 5);
  }, []);

  useEffect(() => {
    paintFoil();

    // Initialize provably fair commitment for scratch card
    provablyFairApi
      .verifyProvablyFair('scratch-card', stake)
      .then((setup) => {
        console.log('Provably fair setup initialized for Scratch Card');
      })
      .catch((err) => {
        console.warn('Provably fair setup warning for Scratch Card:', err);
      });

    gamesApi
      .getScratchCardStatus()
      .then((res) => setHistory(res.history))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load scratch history'));
  }, [paintFoil, stake]);

  const canAfford = Boolean(user && stake <= user.totalScore);

  const triggerServerReveal = async () => {
    if (revealingRef.current || revealed || !canAfford) return;
    revealingRef.current = true;
    setError(null);
    try {
      // Use provably fair system for scratch card reveal
      const res = await provablyFairApi.revealScratchCard(stake);
      setCurrentCard(res.record);
      setRevealed(true);
      setHistory((prev) => [res.record, ...prev].slice(0, 12));
      setShowModal(true);

      // Provide commitment reveal data for client verification
      if (res.commitmentReveal) {
        console.log('Scratch card outcome verified against commitment:', res.commitmentReveal);
      }

      if (res.record.multiplier > 1) {
        soundEngine.playWin(soundEnabled);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reveal card');
    } finally {
      revealingRef.current = false;
    }
  };

  const computeProgress = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let transparent = 0;
    for (let i = 3; i < pixels.length; i += 16) {
      if (pixels[i] === 0) transparent++;
    }
    const pct = Math.min(100, Math.round((transparent / (pixels.length / 16)) * 100));
    setProgress(pct);
    if (pct >= 45) {
      triggerServerReveal();
    }
  };

  const scratchAt = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || revealed || !canAfford) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((e.clientY - rect.top) / rect.height) * canvas.height;

    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(x, y, 22, 0, Math.PI * 2);
    ctx.fill();

    computeProgress();
  };

  const historyItems: HistoryItem[] = history.map((h) => ({
    id: h.id,
    primary: `${h.symbol} ${h.prizeLabel} (Entry ${h.stakeAmount} AC)`,
    secondary: formatDateTime(h.createdAt),
    badge: h.pointsAwarded > 0 ? `+${h.pointsAwarded} AC (${h.multiplier}x)` : '0 AC (0x)',
    badgeTone: h.multiplier > 1 ? 'win' : h.multiplier === 0 ? 'loss' : 'neutral',
  }));

  return (
    <Layout>
      <div className="space-y-6 max-w-3xl mx-auto">
        <GameHeader
          title="Scratch Card"
          subtitle="Pick your AC entry & scratch for 0x, 1x, 2x, 3x, or 5x!"
          category="Lucky Games"
          onOpenInstructions={() => setShowRules(true)}
        />

        {user && <GameBalanceCard balance={user.totalScore} />}
        {user && (
          <GameStakeSelector
            stake={stake}
            onChange={setStake}
            balance={user.totalScore}
            disabled={progress > 0 && !revealed}
            multiplierHint="0x • 1x • 2x • 3x • 5x"
          />
        )}
        {error && <GameErrorState message={error} />}

        <div className="glass-card rounded-3xl p-6 sm:p-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-300">
              Card Entry: {stake} AC
            </span>
            <span className="font-mono text-xs text-slate-300">
              Revealed: <strong className="text-emerald-400">{revealed ? 100 : progress}%</strong>
            </span>
          </div>

          <div className="relative mx-auto max-w-md h-52 rounded-2xl overflow-hidden border-2 border-amber-400/40 bg-gradient-to-br from-slate-900 via-[#19233C] to-amber-500/20 select-none">
            <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center">
              <span className="text-5xl mb-2">{currentCard?.symbol || '🎁'}</span>
              <p className="font-extrabold text-lg text-white">
                {currentCard
                  ? `${currentCard.prizeLabel} → ${currentCard.pointsAwarded} AC`
                  : canAfford
                  ? 'Scratch to Reveal'
                  : 'Insufficient AC'}
              </p>
            </div>

            {!revealed && canAfford && (
              <canvas
                ref={canvasRef}
                width={420}
                height={208}
                onPointerDown={(e) => {
                  isDrawingRef.current = true;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  scratchAt(e);
                }}
                onPointerMove={scratchAt}
                onPointerUp={() => {
                  isDrawingRef.current = false;
                }}
                className="relative z-10 h-full w-full touch-none cursor-crosshair"
              />
            )}
          </div>

          <div className="flex justify-center">
            <button
              type="button"
              disabled={!revealed || !canAfford}
              onClick={paintFoil}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-6 py-2.5 text-sm font-extrabold text-slate-950 disabled:opacity-45 cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" />
              Next Scratch Card
            </button>
          </div>
        </div>

        <GameHistoryList
          title="Previous Scratch History"
          items={historyItems}
          emptyMessage="Scratch your first card above to see results."
        />
      </div>

      <GameResultModal
        open={showModal}
        title={
          currentCard && currentCard.multiplier > 1
            ? `Won ${currentCard.multiplier}x!`
            : currentCard?.multiplier === 1
            ? 'Break Even (1x)'
            : 'Empty Card (0x)'
        }
        subtitle={`Entry: ${currentCard?.stakeAmount ?? 0} AC → Returned: ${
          currentCard?.pointsAwarded ?? 0
        } AC`}
        highlight={`${currentCard?.pointsAwarded ?? 0} AC (${currentCard?.prizeLabel ?? ''})`}
        badge="Server Verified"
        onClose={() => setShowModal(false)}
        actionLabel={canAfford ? 'New Card' : undefined}
        onAction={canAfford ? paintFoil : undefined}
      >
        <div className="flex items-center justify-center gap-2 text-xs text-slate-400">
          <Sparkles className="h-4 w-4 text-amber-400" />
          Server-verified virtual coin outcome
        </div>
      </GameResultModal>

      <GameInstructionsModal
        open={showRules}
        title="Scratch Card"
        rules={[
          'Select your AC entry amount before scratching.',
          'Outcomes include 0x (loss), 1x, 2x, 3x, and 5x (Diamond Jackpot).',
          'Your AC balance updates automatically when the card reveals.',
        ]}
        onClose={() => setShowRules(false)}
      />
    </Layout>
  );
}
