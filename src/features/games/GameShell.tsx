import { ReactNode, useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  Lock,
  ShieldCheck,
  Sparkles,
  WifiOff,
  X,
} from 'lucide-react';
import { Layout } from '../../components/Layout';
import { ResultBall } from '../../components/ResultBall';
import { GameStakeSelector } from '../../components/games/GameStakeSelector';
import { useLiveRound } from '../../hooks/useLiveRound';
import { useAuthStore } from '../../store/useAuthStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import type { GameRound, GameSelection, GameType } from '../../types';
import {
  formatCoins,
  formatTimeRemaining,
  getColourBadgeClasses,
  getSizeBadgeClasses,
} from '../../utils/format';
import { soundEngine } from '../../utils/sound';
import { verifyRoundCommitment } from '../../utils/verify';

interface GameShellProps {
  gameType: GameType;
  title: string;
  instructions: string[];
  children: (ctx: {
    isSelectionOpen: boolean;
    isSubmitting: boolean;
    selectedOption: string | null;
    onSelect: (option: string) => Promise<void>;
  }) => ReactNode;
}

export function GameShell({ gameType, title, instructions, children }: GameShellProps) {
  const user = useAuthStore((s) => s.user);
  const soundEnabled = useSettingsStore((s) => s.soundEnabled);

  const {
    round,
    userSelection,
    recentResults,
    secondsToDeadline,
    secondsToEnd,
    isSelectionOpen,
    isLoading,
    isSubmitting,
    isOffline,
    error,
    lastFinalizedRound,
    submitSelection,
  } = useLiveRound(gameType);

  const [verifyRound, setVerifyRound] = useState<GameRound | null>(null);
  const [verifyResult, setVerifyResult] = useState<boolean | null>(null);
  const [showInstructions, setShowInstructions] = useState(false);
  const [stake, setStake] = useState(10);

  useEffect(() => {
    if (lastFinalizedRound && soundEnabled) {
      soundEngine.playWin(true);
    }
  }, [lastFinalizedRound, soundEnabled]);

  const handleSelect = async (option: string) => {
    soundEngine.playClick(soundEnabled);
    await submitSelection(option, stake);
  };

  const handleVerify = async (r: GameRound) => {
    setVerifyRound(r);
    setVerifyResult(null);
    if (r.revealedSeed && r.resultNumber !== null) {
      const ok = await verifyRoundCommitment(
        r.id,
        r.revealedSeed,
        r.resultNumber,
        r.seedCommitment
      );
      setVerifyResult(ok);
    }
  };

  const renderStatusBadge = (status?: string) => {
    switch (status) {
      case 'open':
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/40 px-3 py-1 text-xs font-bold text-emerald-300">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            ACCEPTING PREDICTIONS
          </span>
        );
      case 'locked':
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 border border-amber-500/40 px-3 py-1 text-xs font-bold text-amber-300">
            <Lock className="h-3 w-3" />
            LOCKED • DRAWING RESULT
          </span>
        );
      case 'paused':
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/15 border border-rose-500/40 px-3 py-1 text-xs font-bold text-rose-300">
            PAUSED BY ADMIN
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-700/40 border border-slate-600/40 px-3 py-1 text-xs font-bold text-slate-300">
            SYNCING
          </span>
        );
    }
  };

  return (
    <Layout>
      <div className="space-y-6">
        {/* Mode Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-2xl border border-slate-800 bg-slate-900/80 p-1">
            {[
              { to: '/games/colour', label: 'Colour' },
              { to: '/games/big-small', label: 'Big / Small' },
              { to: '/games/number', label: 'Number 0–9' },
            ].map((tab) => (
              <NavLink
                key={tab.to}
                to={tab.to}
                className={({ isActive }) =>
                  `rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition-all ${
                    isActive
                      ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 shadow'
                      : 'text-slate-400 hover:text-white'
                  }`
                }
              >
                {tab.label}
              </NavLink>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowInstructions((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/80 px-3.5 py-2 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
          >
            <Info className="h-4 w-4 text-amber-400" />
            How to Play
          </button>
        </div>

        {showInstructions && (
          <div className="glass-card rounded-2xl p-4 border-amber-500/30 space-y-2 animate-float-up">
            <h3 className="text-sm font-bold text-amber-300">{title} Rules</h3>
            <ul className="list-disc pl-5 text-xs sm:text-sm text-slate-300 space-y-1">
              {instructions.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
        )}

        {isOffline && (
          <div className="flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
            <WifiOff className="h-4 w-4 text-amber-400 shrink-0" />
            Connection interrupted. Reconnecting automatically to server...
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
            <AlertTriangle className="h-4 w-4 text-rose-400 shrink-0" />
            {error}
          </div>
        )}

        {/* Latest Finalized Result Animation Banner */}
        {lastFinalizedRound && lastFinalizedRound.resultNumber !== null && (
          <div className="glass-card rounded-2xl p-4 border-amber-400/40 bg-gradient-to-r from-amber-500/15 via-slate-900 to-violet-500/15 flex items-center justify-between gap-4 animate-float-up">
            <div className="flex items-center gap-3">
              <Sparkles className="h-5 w-5 text-amber-400 shrink-0" />
              <div>
                <p className="text-xs font-semibold text-amber-300">
                  Round {lastFinalizedRound.id} Finalized
                </p>
                <p className="text-sm font-bold text-white">
                  Result: #{lastFinalizedRound.resultNumber} •{' '}
                  <span className="uppercase">{lastFinalizedRound.resultColour}</span> •{' '}
                  <span className="uppercase">{lastFinalizedRound.resultSize}</span>
                </p>
              </div>
            </div>
            <ResultBall number={lastFinalizedRound.resultNumber} size="lg" animate />
          </div>
        )}

        {/* Daman-Style WinGo Ticket + Selection Card */}
        <div className="glass-card rounded-3xl overflow-hidden border-rose-500/25">
          {/* 2-Panel Daman Period & Flip Countdown Ticket */}
          <div className="grid grid-cols-1 sm:grid-cols-2 bg-gradient-to-r from-rose-600/25 via-[#181F36] to-amber-500/15 border-b border-slate-800/90">
            {/* Left Ticket Panel: Mode + How to Play + Last 5 Balls */}
            <div className="p-5 sm:p-6 flex flex-col justify-between gap-4 sm:border-r border-b sm:border-b-0 border-dashed border-slate-700/80">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/40 bg-rose-500/15 px-3 py-1 text-xs font-bold text-rose-200">
                  WinGo 1Min • {title}
                </span>
                {renderStatusBadge(round?.status)}
              </div>

              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Recent Draws
                </p>
                <div className="flex items-center gap-2">
                  {recentResults.slice(0, 5).map((r) =>
                    r.resultNumber !== null ? (
                      <ResultBall key={r.id} number={r.resultNumber} size="sm" />
                    ) : null
                  )}
                  {recentResults.length === 0 && (
                    <span className="text-xs text-slate-500">Waiting for first draw</span>
                  )}
                </div>
              </div>
            </div>

            {/* Right Ticket Panel: Digital Countdown + Period ID */}
            <div className="p-5 sm:p-6 flex flex-col items-start sm:items-end justify-between gap-3">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-amber-400" />
                {secondsToDeadline > 0 ? 'Time Remaining' : 'Drawing Next Round'}
              </p>

              {/* Flip-style Digital Timer Digits */}
              {(() => {
                const formatted = formatTimeRemaining(
                  secondsToDeadline > 0 ? secondsToDeadline : secondsToEnd
                );
                const [m1, m2, , s1, s2] = formatted.split('');
                const isUrgent = secondsToDeadline > 0 && secondsToDeadline <= 10;
                const boxClass = `inline-flex h-10 w-8 items-center justify-center rounded-lg border font-mono text-xl font-extrabold shadow-inner ${
                  isUrgent
                    ? 'border-rose-500/50 bg-rose-950/70 text-rose-300'
                    : 'border-slate-700 bg-slate-950/90 text-amber-300'
                }`;
                return (
                  <div className="flex items-center gap-1.5">
                    <span className={boxClass}>{m1}</span>
                    <span className={boxClass}>{m2}</span>
                    <span className="font-mono text-xl font-extrabold text-slate-400 px-0.5">:</span>
                    <span className={boxClass}>{s1}</span>
                    <span className={boxClass}>{s2}</span>
                  </div>
                );
              })()}

              <p className="font-mono text-xs text-slate-300">
                Period: <span className="font-bold text-white">{round?.id || '---'}</span>
              </p>
            </div>
          </div>

          <div className="p-5 sm:p-7 space-y-6">
            {/* Selection Controls */}
            {isLoading ? (
              <div className="py-12 text-center text-sm text-slate-400">
                Syncing live round from server...
              </div>
            ) : (
              <>
                {user && !userSelection && (
                  <GameStakeSelector
                    stake={stake}
                    onChange={setStake}
                    balance={user.totalScore}
                    disabled={!isSelectionOpen || isSubmitting}
                    multiplierHint={
                      gameType === 'number'
                        ? '9x on exact digit • 0x on miss'
                        : gameType === 'colour'
                        ? '2x Red/Green • 4x Violet • 0x on miss'
                        : '2x on win • 0x on miss'
                    }
                  />
                )}

                {children({
                  isSelectionOpen: isSelectionOpen && (!user || stake <= user.totalScore),
                  isSubmitting,
                  selectedOption: userSelection?.selectedOption || null,
                  onSelect: handleSelect,
                })}

                {/* Submission Confirmation */}
                {userSelection && <SubmissionBanner selection={userSelection} />}

                {/* Commitment Hash & Balance */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-slate-800/80 text-xs text-slate-400">
                  <div className="flex items-center gap-2 truncate">
                    <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
                    <span className="truncate font-mono">
                      SHA-256 Commit: {round?.seedCommitment?.slice(0, 24)}...
                    </span>
                  </div>
                  {user && (
                    <div>
                      Your Balance:{' '}
                      <span className="font-mono font-bold text-amber-300">
                        {formatCoins(user.totalScore)} AC
                      </span>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Previous Results */}
        <section className="glass-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-white">Previous Round Results</h2>
            <span className="text-xs text-slate-400">Click any round to verify SHA-256 seed</span>
          </div>
          {recentResults.length === 0 ? (
            <p className="text-sm text-slate-400 py-4 text-center">No completed rounds yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2.5 pr-4 font-semibold">Round ID</th>
                    <th className="py-2.5 px-4 font-semibold">Number</th>
                    <th className="py-2.5 px-4 font-semibold">Colour</th>
                    <th className="py-2.5 px-4 font-semibold">Size</th>
                    <th className="py-2.5 pl-4 text-right font-semibold">Fairness</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {recentResults.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-900/40">
                      <td className="py-2.5 pr-4 font-mono text-xs text-slate-200">{r.id}</td>
                      <td className="py-2.5 px-4">
                        {r.resultNumber !== null && <ResultBall number={r.resultNumber} size="sm" />}
                      </td>
                      <td className="py-2.5 px-4">
                        <span
                          className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase ${getColourBadgeClasses(
                            r.resultColour || ''
                          )}`}
                        >
                          {r.resultColour}
                        </span>
                      </td>
                      <td className="py-2.5 px-4">
                        <span
                          className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase ${getSizeBadgeClasses(
                            r.resultSize || ''
                          )}`}
                        >
                          {r.resultSize}
                        </span>
                      </td>
                      <td className="py-2.5 pl-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleVerify(r)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-xs font-semibold text-emerald-300 hover:bg-slate-700 cursor-pointer"
                        >
                          <ShieldCheck className="h-3.5 w-3.5" />
                          Verify
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Provably Fair Verification Modal */}
      {verifyRound && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="glass-card rounded-3xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-emerald-400" />
                Provably Fair Verification
              </h3>
              <button
                type="button"
                onClick={() => setVerifyRound(null)}
                className="rounded-lg p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-3">
                <p className="text-slate-400">Round ID</p>
                <p className="font-mono text-slate-100 mt-0.5">{verifyRound.id}</p>
              </div>
              <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-3">
                <p className="text-slate-400">Published SHA-256 Commitment</p>
                <p className="font-mono text-amber-300 break-all mt-0.5">
                  {verifyRound.seedCommitment}
                </p>
              </div>
              <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-3">
                <p className="text-slate-400">Revealed Server Seed</p>
                <p className="font-mono text-slate-100 break-all mt-0.5">
                  {verifyRound.revealedSeed || 'Not revealed yet'}
                </p>
              </div>
              <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-3">
                <p className="text-slate-400">Formula Verified</p>
                <p className="font-mono text-slate-300 mt-0.5">
                  SHA256(&quot;{verifyRound.id}:&lt;seed&gt;:{verifyRound.resultNumber}&quot;)
                </p>
              </div>
              {verifyResult !== null && (
                <div
                  className={`rounded-xl border px-4 py-3 font-semibold flex items-center gap-2 ${
                    verifyResult
                      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                      : 'border-rose-500/40 bg-rose-500/15 text-rose-200'
                  }`}
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  {verifyResult
                    ? 'Verified! SHA-256 commitment matches the revealed seed and result.'
                    : 'Commitment mismatch!'}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}

function SubmissionBanner({ selection }: { selection: GameSelection }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-sm animate-float-up">
      <div className="flex items-center gap-2.5">
        <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />
        <div>
          <p className="font-bold text-emerald-200">
            Prediction Locked: <span className="uppercase">{selection.selectedOption}</span> (
            {selection.stakeAmount || 10} AC)
          </p>
          <p className="text-xs text-emerald-300/80">
            Selection cannot be modified. Wait for the round timer to reveal the official result.
          </p>
        </div>
      </div>
    </div>
  );
}
