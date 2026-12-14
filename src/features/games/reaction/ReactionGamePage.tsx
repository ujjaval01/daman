import { useEffect, useRef, useState } from 'react';
import { RotateCcw, Zap } from 'lucide-react';
import { Layout } from '../../../components/Layout';
import { GameBalanceCard } from '../../../components/games/GameBalanceCard';
import { GameHeader } from '../../../components/games/GameHeader';
import { GameHistoryList, type HistoryItem } from '../../../components/games/GameHistoryList';
import { GameInstructionsModal } from '../../../components/games/GameInstructionsModal';
import { GameStatisticsCard } from '../../../components/games/GameStatisticsCard';
import { gamesApi, saveLocalHighScore, type LiveReactionAttempt } from '../../../services/gamesApi';
import { useAuthStore } from '../../../store/useAuthStore';
import { useSettingsStore } from '../../../store/useSettingsStore';
import { formatDateTime } from '../../../utils/format';
import { soundEngine } from '../../../utils/sound';

type Phase = 'idle' | 'countdown' | 'waiting' | 'ready' | 'early' | 'result';

export function ReactionGamePage() {
  const user = useAuthStore((s) => s.user);
  const soundEnabled = useSettingsStore((s) => s.soundEnabled);

  const [phase, setPhase] = useState<Phase>('idle');
  const [countdown, setCountdown] = useState(3);
  const [lastMs, setLastMs] = useState<number | null>(null);
  const [lastReward, setLastReward] = useState<number>(0);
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
    gamesApi
      .getReactionHistory()
      .then((res) => {
        setAttempts(res.attempts);
        setBestMs(res.bestMs);
        setAvgMs(res.avgMs);
      })
      .catch(() => {});
    return () => clearTimers();
  }, []);

  const startChallenge = () => {
    clearTimers();
    soundEngine.playClick(soundEnabled);
    setCountdown(3);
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
      return;
    }

    if (phase === 'ready') {
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const reactionMs = Math.max(60, Math.round(now - signalTimeRef.current));

      setLastMs(reactionMs);
      setPhase('result');
      soundEngine.playWin(soundEnabled);

      try {
        const res = await gamesApi.submitReactionAttempt(reactionMs);
        setLastReward(res.attempt.pointsAwarded);
        setAttempts((prev) => {
          const next = [res.attempt, ...prev].slice(0, 15);
          const nextBest = Math.min(...next.map((a) => a.reactionMs));
          const nextAvg = Math.round(
            next.reduce((sum, a) => sum + a.reactionMs, 0) / next.length
          );
          setBestMs(nextBest);
          setAvgMs(nextAvg);
          saveLocalHighScore('reaction', `${nextBest} ms`);
          return next;
        });
      } catch {
        // Non-fatal
      }
    }
  };

  const historyItems: HistoryItem[] = attempts.map((a) => ({
    id: a.id,
    primary: `${a.reactionMs} ms (${a.rating})`,
    secondary: formatDateTime(a.createdAt),
    badge: a.pointsAwarded > 0 ? `+${a.pointsAwarded} AC` : a.rating,
    badgeTone: a.pointsAwarded > 0 ? 'win' : 'neutral',
  }));

  const areaClasses = {
    idle: 'from-slate-800/80 to-slate-900 border-slate-700',
    countdown: 'from-amber-500/20 to-slate-900 border-amber-500/40',
    waiting: 'from-rose-600/25 to-rose-950/60 border-rose-500/50',
    ready: 'from-emerald-500/40 to-teal-700/40 border-emerald-400 scale-[1.01]',
    early: 'from-rose-500/30 to-slate-900 border-rose-500/50',
    result: 'from-violet-500/20 to-slate-900 border-violet-400/40',
  }[phase];

  return (
    <Layout>
      <div className="space-y-6 max-w-3xl mx-auto">
        <GameHeader
          title="Reaction Challenge"
          subtitle="Tap the moment the signal flashes green — earn +5 AC for fast reflexes (<450ms)"
          category="Skill Games"
          onOpenInstructions={() => setShowRules(true)}
        />

        {user && <GameBalanceCard balance={user.totalScore} />}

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
          onClick={phase === 'idle' || phase === 'result' || phase === 'early' ? undefined : handleTapArea}
          onKeyDown={(e) => {
            if (e.key === ' ' || e.key === 'Enter') handleTapArea();
          }}
          className={`rounded-3xl border-2 bg-gradient-to-br p-8 sm:p-12 text-center select-none transition-all min-h-[260px] flex flex-col items-center justify-center gap-4 ${areaClasses} ${
            phase === 'waiting' || phase === 'ready' || phase === 'countdown' ? 'cursor-pointer' : ''
          }`}
        >
          {phase === 'idle' && (
            <>
              <Zap className="h-10 w-10 text-amber-400" />
              <div>
                <h2 className="text-xl font-extrabold text-white">Ready to Test Your Reflexes?</h2>
                <p className="text-xs sm:text-sm text-slate-300 mt-1">
                  Press Start, wait for the green flash, and tap as fast as you can.
                </p>
              </div>
              <button
                type="button"
                onClick={startChallenge}
                className="rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 px-8 py-3 text-sm font-extrabold text-slate-950 shadow-lg hover:brightness-110 cursor-pointer"
              >
                Start Challenge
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
              <p className="text-xs text-rose-300/80">Do not tap early!</p>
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
              <p className="text-xl font-extrabold text-rose-300">Too Early!</p>
              <p className="text-xs text-slate-300">
                Early taps are not recorded. Wait until the pad turns green.
              </p>
              <button
                type="button"
                onClick={startChallenge}
                className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-6 py-2.5 text-sm font-bold text-slate-950 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" /> Try Again
              </button>
            </div>
          )}

          {phase === 'result' && lastMs !== null && (
            <div className="space-y-4">
              <p className="text-xs font-bold uppercase tracking-wider text-violet-300">
                Reaction Time {lastReward > 0 ? `• +${lastReward} AC Earned` : ''}
              </p>
              <p className="font-mono text-5xl font-extrabold text-amber-300">{lastMs} ms</p>
              <button
                type="button"
                onClick={startChallenge}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-6 py-2.5 text-sm font-extrabold text-slate-950 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" /> Another Attempt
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
          'Press Start and wait through the 3-second ready countdown.',
          'Tapping early cancels the attempt.',
          'React under 450ms to earn +5 AC (up to 10 rewarded runs per day).',
        ]}
        onClose={() => setShowRules(false)}
      />
    </Layout>
  );
}
