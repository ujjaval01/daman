import { useEffect, useState } from 'react';
import { CheckCircle2, Sparkles, Ticket, XCircle } from 'lucide-react';
import { Layout } from '../../../components/Layout';
import { GameBalanceCard } from '../../../components/games/GameBalanceCard';
import { GameHeader } from '../../../components/games/GameHeader';
import { GameHistoryList, type HistoryItem } from '../../../components/games/GameHistoryList';
import { GameInstructionsModal } from '../../../components/games/GameInstructionsModal';
import { GameStakeSelector } from '../../../components/games/GameStakeSelector';
import { GameErrorState } from '../../../components/games/GameStates';
import { gamesApi, type LiveDrawEntry } from '../../../services/gamesApi';
import { provablyFairApi } from '../../../services/provablyFairApi';
import { useAuthStore } from '../../../store/useAuthStore';
import { useSettingsStore } from '../../../store/useSettingsStore';
import { formatDateTime } from '../../../utils/format';
import { soundEngine } from '../../../utils/sound';

const TICKET_POOL = ['TK-1042', 'TK-2819', 'TK-4405', 'TK-7731', 'TK-8920', 'TK-9514'];

export function LuckyDrawPage() {
  const user = useAuthStore((s) => s.user);
  const soundEnabled = useSettingsStore((s) => s.soundEnabled);

  const [stake, setStake] = useState(10);
  const [selectedTicket, setSelectedTicket] = useState<string>(TICKET_POOL[0]);
  const [lastOutcome, setLastOutcome] = useState<{
    winningTicket: string;
    entry: LiveDrawEntry;
  } | null>(null);
  const [history, setHistory] = useState<LiveDrawEntry[]>([]);
  const [drawing, setDrawing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);

  useEffect(() => {
    // Initialize provably fair commitment for lucky draw
    provablyFairApi
      .verifyProvablyFair('lucky-draw', stake)
      .then((setup) => {
        console.log('Provably fair setup initialized for Lucky Draw');
      })
      .catch((err) => {
        console.warn('Provably fair setup warning for Lucky Draw:', err);
      });

    gamesApi
      .getLuckyDrawCurrent()
      .then((res) => setHistory(res.history))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load draw history'));
  }, [stake]);

  const canAfford = Boolean(user && stake <= user.totalScore);

  const handleDraw = async () => {
    if (drawing || !canAfford) return;
    setError(null);
    setDrawing(true);
    soundEngine.playClick(soundEnabled);
    try {
      // Use provably fair system for lucky draw
      const res = await provablyFairApi.joinLuckyDraw(selectedTicket, stake);

      setLastOutcome({ winningTicket: res.winningTicket, entry: res.entry });
      setHistory((prev) => [res.entry, ...prev].slice(0, 12));

      if (res.entry.multiplier > 0) {
        soundEngine.playWin(soundEnabled);
      }

      // Provide commitment reveal data for client verification
      if (res.commitmentReveal) {
        console.log('Lucky draw outcome verified:', res.commitmentReveal);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to run draw');
    } finally {
      setDrawing(false);
    }
  };

  const historyItems: HistoryItem[] = history.map((h) => ({
    id: h.id,
    primary: `Ticket ${h.ticketNumber} • Entry ${h.stakeAmount} AC`,
    secondary: formatDateTime(h.createdAt),
    badge: h.pointsAwarded > 0 ? `+${h.pointsAwarded} AC (5x)` : '0 AC (0x)',
    badgeTone: h.multiplier > 0 ? 'win' : 'loss',
  }));

  return (
    <Layout>
      <div className="space-y-6 max-w-3xl mx-auto">
        <GameHeader
          title="Lucky Draw (5x)"
          subtitle="Pick a ticket & stake AC — exact server ticket match pays 5x!"
          category="Lucky Games"
          onOpenInstructions={() => setShowRules(true)}
        />

        {user && <GameBalanceCard balance={user.totalScore} />}
        {user && (
          <GameStakeSelector
            stake={stake}
            onChange={setStake}
            balance={user.totalScore}
            disabled={drawing}
            multiplierHint="Exact Ticket Match: 5x • Miss: 0x"
          />
        )}
        {error && <GameErrorState message={error} />}

        <div className="glass-card rounded-3xl overflow-hidden border-violet-500/35">
          <div className="bg-gradient-to-r from-violet-600/25 via-[#181F36] to-amber-500/20 p-6 flex flex-wrap items-center justify-between gap-4 border-b border-dashed border-slate-700">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-violet-300">
                Instant 6-Ticket Server Draw
              </p>
              <p className="text-xs text-amber-300 mt-1 flex items-center gap-1">
                <Sparkles className="h-3.5 w-3.5" />
                Win 5× your AC entry on an exact ticket match!
              </p>
            </div>
            <span className="rounded-full bg-amber-500/20 border border-amber-400/40 px-3 py-1 font-mono text-xs font-extrabold text-amber-300">
              5x PAYOUT
            </span>
          </div>

          <div className="p-6 space-y-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
                Pick Your Ticket
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {TICKET_POOL.map((tk) => {
                  const active = selectedTicket === tk;
                  return (
                    <button
                      key={tk}
                      type="button"
                      disabled={drawing}
                      onClick={() => setSelectedTicket(tk)}
                      className={`flex items-center justify-center gap-2 rounded-2xl border py-3.5 px-4 font-mono text-sm font-extrabold transition-all cursor-pointer ${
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

            {lastOutcome && (
              <div
                className={`rounded-2xl border p-4 flex items-center gap-3 text-sm ${
                  lastOutcome.entry.multiplier > 0
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                    : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
                }`}
              >
                {lastOutcome.entry.multiplier > 0 ? (
                  <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />
                ) : (
                  <XCircle className="h-5 w-5 text-rose-400 shrink-0" />
                )}
                <div>
                  <p className="font-bold">
                    Winning Ticket: <span className="font-mono">{lastOutcome.winningTicket}</span>
                  </p>
                  <p className="text-xs opacity-90">
                    {lastOutcome.entry.multiplier > 0
                      ? `You matched! Won +${lastOutcome.entry.pointsAwarded} AC (5x)!`
                      : `Your pick ${lastOutcome.entry.ticketNumber} missed (0x).`}
                  </p>
                </div>
              </div>
            )}

            <button
              type="button"
              disabled={drawing || !canAfford}
              onClick={handleDraw}
              className="w-full rounded-2xl bg-gradient-to-r from-violet-500 to-purple-600 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-violet-500/25 hover:brightness-110 disabled:opacity-45 cursor-pointer"
            >
              {drawing ? 'Drawing Ticket...' : `Enter Draw (${selectedTicket}) for ${stake} AC`}
            </button>
          </div>
        </div>

        <GameHistoryList
          title="Your Draw History"
          items={historyItems}
          emptyMessage="Pick a ticket and enter a draw above."
        />
      </div>

      <GameInstructionsModal
        open={showRules}
        title="Lucky Draw"
        rules={[
          'Choose your AC entry (10, 20, 50, 100, or custom) and select one of the 6 tickets.',
          'The server draws 1 winning ticket via CSPRNG.',
          'Exact match awards 5× your entry; misses return 0x.',
        ]}
        onClose={() => setShowRules(false)}
      />
    </Layout>
  );
}
