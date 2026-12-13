import { PointerEvent, useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw, Sparkles } from 'lucide-react';
import { Layout } from '../../../components/Layout';
import { GameBalanceCard } from '../../../components/games/GameBalanceCard';
import { GameHeader } from '../../../components/games/GameHeader';
import { GameHistoryList, type HistoryItem } from '../../../components/games/GameHistoryList';
import { GameInstructionsModal } from '../../../components/games/GameInstructionsModal';
import { GameResultModal } from '../../../components/games/GameResultModal';
import { gamesApi } from '../../../services/gamesApi';
import { useAuthStore } from '../../../store/useAuthStore';
import { useSettingsStore } from '../../../store/useSettingsStore';
import type { ScratchCardResult } from '../../../types/games';
import { formatDateTime } from '../../../utils/format';
import { soundEngine } from '../../../utils/sound';

export function ScratchCardPage() {
  const user = useAuthStore((s) => s.user);
  const soundEnabled = useSettingsStore((s) => s.soundEnabled);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);

  const [cardsLeft, setCardsLeft] = useState(3);
  const [progress, setProgress] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [currentCard, setCurrentCard] = useState<ScratchCardResult | null>(null);
  const [history, setHistory] = useState<ScratchCardResult[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [showRules, setShowRules] = useState(false);

  const initCard = useCallback(async () => {
    const outcome = await gamesApi.revealScratchCardPreview();
    setCurrentCard(outcome);
    setProgress(0);
    setRevealed(false);
    setShowModal(false);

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
    initCard();
  }, [initCard]);

  const computeProgress = () => {
    const canvas = canvasRef.current;
    if (!canvas) return 0;
    const ctx = canvas.getContext('2d');
    if (!ctx) return 0;
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let transparent = 0;
    for (let i = 3; i < pixels.length; i += 16) {
      if (pixels[i] === 0) transparent++;
    }
    const pct = Math.min(100, Math.round((transparent / (pixels.length / 16)) * 100));
    setProgress(pct);
    if (pct >= 48 && !revealed && currentCard) {
      setRevealed(true);
      setCardsLeft((c) => Math.max(0, c - 1));
      setHistory((prev) => [currentCard, ...prev].slice(0, 12));
      setShowModal(true);
      soundEngine.playWin(soundEnabled);
    }
    return pct;
  };

  const scratchAt = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || revealed || cardsLeft <= 0) return;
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
    primary: `${h.symbol} ${h.prizeLabel}`,
    secondary: formatDateTime(h.createdAt),
    badge: `+${h.pointsPreview} AC`,
    badgeTone: 'win',
  }));

  return (
    <Layout>
      <div className="space-y-6 max-w-3xl mx-auto">
        <GameHeader
          title="Scratch Card"
          subtitle="Rub the metallic foil with your finger or mouse to reveal symbols"
          category="Lucky Games"
          onOpenInstructions={() => setShowRules(true)}
        />

        {user && <GameBalanceCard balance={user.totalScore} />}

        <div className="glass-card rounded-3xl p-6 sm:p-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-300">
              Free Cards Remaining: {cardsLeft}
            </span>
            <span className="font-mono text-xs text-slate-300">
              Revealed: <strong className="text-emerald-400">{revealed ? 100 : progress}%</strong>
            </span>
          </div>

          {/* Scratch Area */}
          <div className="relative mx-auto max-w-md h-52 rounded-2xl overflow-hidden border-2 border-amber-400/40 bg-gradient-to-br from-slate-900 via-[#19233C] to-amber-500/20 select-none">
            <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center">
              <span className="text-5xl mb-2">{currentCard?.symbol || '🎁'}</span>
              <p className="font-extrabold text-lg text-white">
                {currentCard?.prizeLabel || 'Loading Card...'}
              </p>
            </div>

            {!revealed && (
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
              disabled={!revealed || cardsLeft <= 0}
              onClick={initCard}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-6 py-2.5 text-sm font-extrabold text-slate-950 disabled:opacity-45 cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" />
              {cardsLeft > 0 ? 'Next Free Card' : 'No Free Cards Left'}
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
        title="Card Revealed!"
        subtitle="Preview outcome — authoritative rewards are validated by the backend."
        highlight={currentCard?.prizeLabel}
        onClose={() => setShowModal(false)}
        actionLabel={cardsLeft > 0 ? 'New Card' : undefined}
        onAction={cardsLeft > 0 ? initCard : undefined}
      >
        <div className="flex items-center justify-center gap-2 text-xs text-slate-400">
          <Sparkles className="h-4 w-4 text-amber-400" />
          Free-to-play virtual entertainment card
        </div>
      </GameResultModal>

      <GameInstructionsModal
        open={showRules}
        title="Scratch Card"
        rules={[
          'Drag your finger or mouse across the grey foil area to scratch it off.',
          'Once ~50% is scratched, the full card reveals automatically.',
          'Cards are 100% free entertainment drops.',
        ]}
        onClose={() => setShowRules(false)}
      />
    </Layout>
  );
}
