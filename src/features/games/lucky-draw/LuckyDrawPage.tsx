import { useEffect, useState } from 'react';
import { CheckCircle2, Sparkles, Ticket } from 'lucide-react';
import { Layout } from '../../../components/Layout';
import { GameBalanceCard } from '../../../components/games/GameBalanceCard';
import { GameHeader } from '../../../components/games/GameHeader';
import { GameHistoryList, type HistoryItem } from '../../../components/games/GameHistoryList';
import { GameInstructionsModal } from '../../../components/games/GameInstructionsModal';
import { GameErrorState } from '../../../components/games/GameStates';
import { GameTimer } from '../../../components/games/GameTimer';
import { gamesApi, type LiveDrawEntry } from '../../../services/gamesApi';
import { useAuthStore } from '../../../store/useAuthStore';
import { useSettingsStore } from '../../../store/useSettingsStore';
import type { LuckyDrawRound } from '../../../types/games';
import { formatDateTime } from '../../../utils/format';
import { soundEngine } from '../../../utils/sound';

const TICKET_POOL = ['TK-1042', 'TK-2819', 'TK-4405', 'TK-7731', 'TK-8920', 'TK-9514'];

export function LuckyDrawPage() {
  const user = useAuthStore((s) => s.user);
  const soundEnabled = useSettingsStore((s) => s.soundEnabled);

  const [drawRound, setDrawRound] = useState<LuckyDrawRound | null>(null);
  const [selectedTicket, setSelectedTicket] = useState<string>(TICKET_POOL[0]);
  const [joinedEntry, setJoinedEntry] = useState<LiveDrawEntry | null>(null);
  const [history, setHistory] = useState<LiveDrawEntry[]>([]);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);

  useEffect(() => {
    gamesApi
      .getLuckyDrawCurrent()
      .then((res) => {
        setDrawRound(res.draw);
        setJoinedEntry(res.userEntry);
        setHistory(res.history);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load draw'));
  }, []);

  useEffect(() => {
    if (!drawRound) return;
    const update = () => {
      const diff = Math.max(
        0,
        Math.floor((new Date(drawRound.endsAt).getTime() - Date.now()) / 1000)
      );
      setSecondsLeft(diff);
    };
    update();
    const t = setInterval(update, 1000);
    return () => clearInterval(t);
  }, [drawRound]);

  const handleJoin = async () => {
    if (joinedEntry || joining) return;
    setError(null);
    setJoining(true);
    soundEngine.playClick(soundEnabled);
    try {
      const res = await gamesApi.joinLuckyDraw(selectedTicket);
      setJoinedEntry(res.entry);
      setHistory((prev) => [res.entry, ...prev]);
      soundEngine.playWin(soundEnabled);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to join draw');
    } finally {
      setJoining(false);
    }
  };

  const historyItems: HistoryItem[] = history.map((h) => ({
    id: h.id,
    primary: `Draw ${h.drawId} • Ticket ${h.ticketNumber}`,
    secondary: formatDateTime(h.createdAt),
    badge: h.status.toUpperCase(),
    badgeTone: 'win',
  }));

  return (
    <Layout>
      <div className="space-y-6 max-w-3xl mx-auto">
        <GameHeader
          title="Free Lucky Draw"
          subtitle="Pick a free digital ticket and enter the hourly entertainment draw"
          category="Lucky Games"
          onOpenInstructions={() => setShowRules(true)}
        />

        {user && <GameBalanceCard balance={user.totalScore} />}
        {error && <GameErrorState message={error} />}

        <div className="glass-card rounded-3xl overflow-hidden border-violet-500/35">
          <div className="bg-gradient-to-r from-violet-600/25 via-[#181F36] to-amber-500/20 p-6 flex flex-wrap items-center justify-between gap-4 border-b border-dashed border-slate-700">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-violet-300">
                Current Draw ID
              </p>
              <p className="font-mono text-xl font-extrabold text-white mt-0.5">
                {drawRound?.drawId || 'Loading...'}
              </p>
              <p className="text-xs text-amber-300 mt-1 flex items-center gap-1">
                <Sparkles className="h-3.5 w-3.5" />
                {drawRound?.rewardLabel || '100 AC Hourly Free Pool'}
              </p>
            </div>
            <GameTimer seconds={secondsLeft} label="Draw Closes In" />
          </div>

          <div className="p-6 space-y-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
                Select Your Free Digital Ticket
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {TICKET_POOL.map((tk) => {
                  const active = (joinedEntry?.ticketNumber || selectedTicket) === tk;
                  return (
                    <button
                      key={tk}
                      type="button"
                      disabled={Boolean(joinedEntry)}
                      onClick={() => setSelectedTicket(tk)}
                      className={`flex items-center justify-center gap-2 rounded-2xl border py-3.5 px-4 font-mono text-sm font-extrabold transition-all cursor-pointer disabled:cursor-not-allowed ${
                        active
                          ? 'border-amber-400 bg-amber-500/20 text-amber-200 ring-2 ring-amber-400/50'
                          : 'border-slate-700/80 bg-slate-900/70 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <Ticket className="h-4 w-4 text-amber-400" />
                      {tk}
                    </button>
                  );
                })}
              </div>
            </div>

            {joinedEntry ? (
              <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4 flex items-center gap-3 text-sm text-emerald-200">
                <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />
                <div>
                  <p className="font-bold">
                    Joined Draw with Ticket <span className="font-mono">{joinedEntry.ticketNumber}</span>
                  </p>
                  <p className="text-xs text-emerald-300/80">
                    Entry saved in D1. One free entry per hourly draw.
                  </p>
                </div>
              </div>
            ) : (
              <button
                type="button"
                disabled={joining || !drawRound}
                onClick={handleJoin}
                className="w-full rounded-2xl bg-gradient-to-r from-violet-500 to-purple-600 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-violet-500/25 hover:brightness-110 disabled:opacity-50 cursor-pointer"
              >
                {joining ? 'Joining...' : `Join Free Draw (${selectedTicket})`}
              </button>
            )}
          </div>
        </div>

        <GameHistoryList
          title="Your Draw Entries"
          items={historyItems}
          emptyMessage="Select a free ticket above to join this draw."
        />
      </div>

      <GameInstructionsModal
        open={showRules}
        title="Free Lucky Draw"
        rules={[
          'Select one free digital ticket number per hourly draw.',
          'Entries are 100% free — no coins are deducted.',
          'Entries are persisted on the backend with duplicate-entry protection.',
        ]}
        onClose={() => setShowRules(false)}
      />
    </Layout>
  );
}
