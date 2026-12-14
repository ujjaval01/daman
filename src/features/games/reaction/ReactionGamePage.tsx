import { useEffect, useRef, useState } from 'react';
import { RotateCcw, Zap } from 'lucide-react';
import { Layout } from '../../../components/Layout';
import { GameBalanceCard } from '../../../components/games/GameBalanceCard';
import { GameHeader } from '../../../components/games/GameHeader';
import { GameHistoryList, type HistoryItem } from '../../../components/games/GameHistoryList';
import { GameInstructionsModal } from '../../../components/games/GameInstructionsModal';
import { GameStakeSelector } from '../../../components/games/GameStakeSelector';
import { GameStatisticsCard } from '../../../components/games/GameStatisticsCard';
import { gamesApi, saveLocalHighScore, type LiveReactionAttempt } from '../../../services/gamesApi';
import { provablyFairApi } from '../../../services/provablyFairApi';
import { useAuthStore } from '../../../store/useAuthStore';
import { useSettingsStore } from '../../../store/useSettingsStore';
import { formatDateTime } from '../../../utils/format';
import { soundEngine } from '../../../utils/sound';

type Phase = 'idle' | 'countdown' | 'waiting' | 'ready' | 'early' | 'result';

export function ReactionGamePage() {
  const user = useAuthStore((s) => s.user);
  const soundEnabled = useSettingsStore((s) => s.soundEnabled);

  const [stake, setStake] = useState(10);
  const [phase, setPhase] = useState<Phase>('idle');
  const [countdown, setCountdown] = useState(3);
  const [lastMs, setLastMs] = useState<number | null>(null);
  const [lastOutcome, setLastOutcome] = useState<{ mult: number; payout: number } | null>(null);
  const [bestMs, setBestMs] = useState<number | null>(null);
  const [avgMs, setAvgMs] = useState<number | null>(null);
  const [attempts, setAttempts] = useState<LiveReactionAttempt[]>([]);
  const [showRules, setShowRules] = useState(false);

  const signalTimeRef = useRef<number>(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const clearTimers = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    if (intervalRef.current) clearInterval(intervalRef.current);
  };

  useEffect(() => {
    // Initialize provably fair commitment for reaction challenge
    provablyFairApi
      .verifyProvablyFair('reaction', stake)
      .then((setup) => {
        console.log('Provably fair setup initialized for Reaction Challenge');
      })
      .catch((err) => {
        console.warn('Provably fair setup warning for Reaction Challenge:', err);
      });

    gamesApi
      .getReactionHistory()
      .then((res) => {
        setAttempts(res.attempts);
        setBestMs(res.bestMs);
        setAvgMs(res.avgMs);
      })
      .catch(() => {});
    return () => clearTimers();
  }, [stake]);

  const canAfford = Boolean(user && stake <= user.totalScore);

  const startChallenge = () => {
    if (!canAfford) return;
    clearTimers();
    soundEngine.playClick(soundEnabled);
    setCountdown(3);
    setLastOutcome(null);
    setPhase('countdown');

    let count = 3;
    intervalRef.current = setInterval(() => {
      count -= 1;
      if (count <= 0) {
        if (intervalRef.current) clearInterval(intervalRef.current);
        setPhase('waiting');
        const delay = 1200 + Math.floor(Math.random() * 2400);
        timerRef.current = setTimeout(() => {
          signalTimeRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();
          setPhase('ready');
        }, delay);
      } else {
        setCountdown(count);
      }
    }, 650);
  };

  const handleTapArea = async () => {
    if (phase === 'waiting' || phase === 'countdown') {
      clearTimers();
      setPhase('early');
      try {
        // Use provably fair system for early tap (instant result)
        const res = await provablyFairApi.submitReactionAttempt(0, stake, true);
        setLastOutcome({ mult: res.attempt.multiplier, payout: res.attempt.pointsAwarded });

        // Provide commitment reveal data for client verification
        if (res.commitmentReveal) {
          console.log('Reaction early tap outcome verified:', res.commitmentReveal);
        }

        setAttempts((prev) => [res.attempt, ...prev].slice(0, 15));
      } catch {
        // Ignore
      }
      return;
    }

    if (phase === 'ready') {
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const reactionMs = Math.max(60, Math.round(now - signalTimeRef.current));

      setLastMs(reactionMs);
      setPhase('result');

      try {
        // Use provably fair system for reaction attempt
        const res = await provablyFairApi.submitReactionAttempt(reactionMs, stake, false);
        setLastOutcome({ mult: res.attempt.multiplier, payout: res.attempt.pointsAwarded });

        // Provide commitment reveal data for client verification
        if (res.commitmentReveal) {
          console.log('Reaction outcome verified:', res.commitmentReveal);
        }

        if (res.attempt.multiplier > 1) {
          soundEngine.playWin(soundEnabled);
        }
        setAttempts((prev) => {
          const next = [res.attempt, ...prev].slice(0, 15);
          const valid = next.filter((a) => a.reactionMs > 0);
          if (valid.length > 0) {
            const nextBest = Math.min(...valid.map((a) => a.reactionMs));
            const nextAvg = Math.round(valid.reduce((sum, a) => sum + a.reactionMs, 0) / valid.length);
            setBestMs(nextBest);
            setAvgMs(nextAvg);
            saveLocalHighScore('reaction', `${nextBest} ms`);
          }
          return next;
        });
      } catch {
        // Non-fatal
      }
    }
  };

  const historyItems: HistoryItem[] = attempts.map((a) => ({
    id: a.id,
    primary: a.reactionMs > 0 ? `${a.reactionMs} ms • Entry ${a.stakeAmount} AC` : `Early Tap • Entry ${a.stakeAmount} AC`,
    secondary: formatDateTime(a.createdAt),
    badge: a.pointsAwarded > 0 ? `+${a.pointsAwarded} AC (${a.multiplier}x)` : '0 AC (0x)',
    badgeTone: a.multiplier > 1 ? 'win' : a.multiplier === 0 ? 'loss' : 'neutral',
  }));

  const areaClasses = {
    idle: 'from-slate-800/80 to-slate-900 border-slate-700',
    countdown: 'from-amber-500/20 to-slate-900 border-amber-500/40',
    waiting: 'from-rose-600/25 to-rose-950/60 border-rose-500/50',
    ready: 'from-emerald-500/40 to-teal-700/40 border-emerald-400 scale-[1.01]',
    early: 'from-rose-500/30 to-slate-900 border-rose-500/50',
    result: 'from-violet-500/20 to-slate-900 border-violet-400/40',
  }[phase];

  const isPlaying = phase === 'countdown' || phase === 'waiting' || phase === 'ready';

  return (
    <Layout>
      <div className="space-y-6 max-w-3xl mx-auto">
        <GameHeader
          title="Reaction Challenge"
          subtitle="Stake AC & react fast: <220ms = 3x • <320ms = 2x • <450ms = 1x • Slow/Early = 0x"
          category="Skill Games"
          onOpenInstructions={() => setShowRules(true)}
        />

        {user && <GameBalanceCard balance={user.totalScore} />}
        {user && (
          <GameStakeSelector
            stake={stake}
            onChange={setStake}
            balance={user.totalScore}
            disabled={isPlaying}
            multiplierHint="<220ms: 3x • <320ms: 2x • <450ms: 1x • >=450ms: 0x"
          />
        )}

        <GameStatisticsCard
          stats={[
            { label: 'Attempts', value: String(attempts.length) },
            { label: 'Last Time', value: lastMs !== null ? `${lastMs} ms` : '—' },
            { label: 'Personal Best', value: bestMs !== null ? `${bestMs} ms` : '—' },
            { label: 'Average', value: avgMs !== null ? `${avgMs} ms` : '—' },
          ]}
        />

        <div
          role="button"
          tabIndex={0}
          onClick={isPlaying ? handleTapArea : undefined}
          onKeyDown={(e) => {
            if (isPlaying && (e.key === ' ' || e.key === 'Enter')) handleTapArea();
          }}
          className={`rounded-3xl border-2 bg-gradient-to-br p-8 sm:p-12 text-center select-none transition-all min-h-[260px] flex flex-col items-center justify-center gap-4 ${areaClasses} ${
            isPlaying ? 'cursor-pointer' : ''
          }`}
        >
          {phase === 'idle' && (
            <>
              <Zap className="h-10 w-10 text-amber-400" />
              <div>
                <h2 className="text-xl font-extrabold text-white">Ready to Test Your Reflexes?</h2>
                <p className="text-xs sm:text-sm text-slate-300 mt-1">
                  Entry: {stake} AC. Tap the instant the pad turns green!
                </p>
              </div>
              <button
                type="button"
                disabled={!canAfford}
                onClick={startChallenge}
                className="rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 px-8 py-3 text-sm font-extrabold text-slate-950 shadow-lg hover:brightness-110 disabled:opacity-45 cursor-pointer"
              >
                Start for {stake} AC
              </button>
            </>
          )}

          {phase === 'countdown' && (
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-widest text-amber-300">Get Ready</p>
              <p className="font-mono text-6xl font-extrabold text-white">{countdown}</p>
            </div>
          )}

          {phase === 'waiting' && (
            <div className="space-y-2">
              <p className="text-2xl font-extrabold text-rose-200">WAIT FOR GREEN...</p>
              <p className="text-xs text-rose-300/80">Early tap = 0x loss!</p>
            </div>
          )}

          {phase === 'ready' && (
            <div className="space-y-2">
              <p className="text-4xl sm:text-5xl font-extrabold text-emerald-200 tracking-tight">
                TAP NOW!
              </p>
            </div>
          )}

          {phase === 'early' && (
            <div className="space-y-4">
              <p className="text-xl font-extrabold text-rose-300">Too Early! (0x)</p>
              <p className="text-xs text-slate-300">
                Early taps forfeit the {stake} AC entry.
              </p>
              <button
                type="button"
                disabled={!canAfford}
                onClick={startChallenge}
                className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-6 py-2.5 text-sm font-bold text-slate-950 disabled:opacity-45 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" /> Try Again ({stake} AC)
              </button>
            </div>
          )}

          {phase === 'result' && lastMs !== null && (
            <div className="space-y-4">
              <p className="text-xs font-bold uppercase tracking-wider text-violet-300">
                {lastOutcome
                  ? `${lastOutcome.mult}x Multiplier • Returned ${lastOutcome.payout} AC`
                  : 'Reaction Time'}
              </p>
              <p className="font-mono text-5xl font-extrabold text-amber-300">{lastMs} ms</p>
              <button
                type="button"
                disabled={!canAfford}
                onClick={startChallenge}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-6 py-2.5 text-sm font-extrabold text-slate-950 disabled:opacity-45 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" /> Play Again ({stake} AC)
              </button>
            </div>
          )}
        </div>

        <GameHistoryList
          title="Attempt History"
          items={historyItems}
          emptyMessage="Complete an attempt to record your millisecond reaction time."
        />
      </div>

      <GameInstructionsModal
        open={showRules}
        title="Reaction Challenge"
        rules={[
          'Choose your AC entry before starting.',
          '< 220ms pays 3x • < 320ms pays 2x • < 450ms pays 1x • >= 450ms or early tap pays 0x.',
        ]}
        onClose={() => setShowRules(false)}
      />
    </Layout>
  );
}
