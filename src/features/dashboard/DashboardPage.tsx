import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Coins,
  Flame,
  Gamepad2,
  Gift,
  Hash,
  Palette,
  Scale,
  Sparkles,
  Target,
  Trophy,
} from 'lucide-react';
import { Layout } from '../../components/Layout';
import { Avatar } from '../../components/Avatar';
import { CoinBadge } from '../../components/CoinBadge';
import { ResultBall } from '../../components/ResultBall';
import { api } from '../../services/api';
import { useAuthStore } from '../../store/useAuthStore';
import type { GameRound, LeaderboardEntry } from '../../types';
import { formatCoins, getColourBadgeClasses, getSizeBadgeClasses } from '../../utils/format';

export function DashboardPage() {
  const user = useAuthStore((s) => s.user);
  const [rewardAvailable, setRewardAvailable] = useState(false);
  const [dailyRewardPoints, setDailyRewardPoints] = useState(50);
  const [recentRounds, setRecentRounds] = useState<GameRound[]>([]);
  const [topPlayers, setTopPlayers] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const loadDashboard = async () => {
      try {
        const [rewardRes, roundsRes, lbRes] = await Promise.allSettled([
          api.getRewardHistory(),
          api.getRoundHistory({ page: 1, limit: 5 }),
          api.getLeaderboard('daily', { page: 1, limit: 5 }),
        ]);

        if (!active) return;

        if (rewardRes.status === 'fulfilled') {
          setRewardAvailable(!rewardRes.value.claimedToday);
          setDailyRewardPoints(rewardRes.value.dailyRewardPoints);
        }
        if (roundsRes.status === 'fulfilled') {
          setRecentRounds(roundsRes.value.rounds);
        }
        if (lbRes.status === 'fulfilled') {
          setTopPlayers(lbRes.value.entries);
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    loadDashboard();
    return () => {
      active = false;
    };
  }, []);

  if (!user) return null;

  const accuracy =
    user.gamesPlayed > 0
      ? Math.round((user.correctPredictions / user.gamesPlayed) * 100)
      : 0;

  return (
    <Layout>
      <div className="space-y-6">
        {/* Daman-Style Virtual Coin Wallet Banner */}
        <section className="rounded-3xl p-6 sm:p-7 relative overflow-hidden border border-rose-500/30 bg-gradient-to-br from-rose-600/25 via-[#171E34] to-amber-500/15 shadow-2xl">
          <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-rose-500/15 blur-3xl" />
          <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="flex items-center gap-4">
              <Avatar avatar={user.avatar} username={user.username} size="lg" />
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/20 border border-rose-400/30 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-rose-200">
                  Daman Free Arena
                </div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">
                  {user.username}
                </h1>
                <p className="text-xs sm:text-sm text-slate-300 mt-0.5">
                  Accuracy: <span className="text-white font-semibold">{accuracy}%</span> •
                  Virtual Entertainment Coins
                </p>
              </div>
            </div>
            <div className="flex flex-col sm:items-end gap-2.5">
              <CoinBadge amount={user.totalScore} size="lg" showLabel />
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  to="/rewards"
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition-all ${
                    rewardAvailable
                      ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 shadow-lg shadow-emerald-500/25 animate-pulse'
                      : 'border border-slate-700 bg-slate-900/70 text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  <Gift className="h-3.5 w-3.5" />
                  {rewardAvailable ? `Claim +${dailyRewardPoints} AC` : 'Daily Bonus'}
                </Link>
                <Link
                  to="/history"
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-900/70 px-3.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 transition-colors"
                >
                  History
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Quick Stats */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              label: 'Coin Balance',
              value: `${formatCoins(user.totalScore)} AC`,
              icon: Coins,
              accent: 'text-amber-400 bg-amber-500/10 border-amber-500/25',
            },
            {
              label: 'Games Played',
              value: formatCoins(user.gamesPlayed),
              icon: Gamepad2,
              accent: 'text-sky-400 bg-sky-500/10 border-sky-500/25',
            },
            {
              label: 'Correct Calls',
              value: formatCoins(user.correctPredictions),
              icon: Target,
              accent: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/25',
            },
            {
              label: 'Current Streak',
              value: `${user.streak} 🔥`,
              icon: Flame,
              accent: 'text-rose-400 bg-rose-500/10 border-rose-500/25',
            },
          ].map((stat) => (
            <div key={stat.label} className="glass-card rounded-2xl p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-400">{stat.label}</span>
                <div className={`h-8 w-8 rounded-xl border flex items-center justify-center ${stat.accent}`}>
                  <stat.icon className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-2 font-mono text-xl sm:text-2xl font-extrabold text-white">
                {stat.value}
              </p>
            </div>
          ))}
        </section>

        {/* Daily Reward Callout */}
        <section
          className={`rounded-2xl border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
            rewardAvailable
              ? 'border-amber-400/40 bg-gradient-to-r from-amber-500/15 via-orange-500/10 to-slate-900'
              : 'border-slate-800 bg-slate-900/60'
          }`}
        >
          <div className="flex items-center gap-3.5">
            <div className="h-11 w-11 rounded-2xl bg-amber-500/20 border border-amber-400/30 flex items-center justify-center shrink-0">
              {rewardAvailable ? (
                <Sparkles className="h-5 w-5 text-amber-300" />
              ) : (
                <CheckCircle2 className="h-5 w-5 text-emerald-400" />
              )}
            </div>
            <div>
              <h2 className="font-bold text-white">
                {rewardAvailable ? 'Your Free Daily Reward is Ready!' : 'Daily Reward Claimed'}
              </h2>
              <p className="text-xs sm:text-sm text-slate-400">
                {rewardAvailable
                  ? `Claim +${dailyRewardPoints} free Aurex Coins now to boost your rank.`
                  : 'Come back tomorrow for your next free virtual coin drop.'}
              </p>
            </div>
          </div>
          <Link
            to="/rewards"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500/20 border border-amber-400/40 px-4 py-2 text-sm font-bold text-amber-300 hover:bg-amber-500/30 transition-colors shrink-0"
          >
            {rewardAvailable ? 'Claim Now' : 'View History'}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </section>

        {/* Featured Games */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-white">Featured Prediction Games</h2>
            <span className="text-xs text-slate-400">60s Server-Synced Rounds</span>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {[
              {
                title: 'Colour Prediction',
                subtitle: 'Red • Green • Violet',
                desc: 'Predict the colour of the next winning digit.',
                to: '/games/colour',
                icon: Palette,
                gradient: 'from-rose-500/20 via-violet-500/15 to-emerald-500/20 border-violet-500/30',
              },
              {
                title: 'Big / Small',
                subtitle: 'Small (0–4) • Big (5–9)',
                desc: 'Choose whether the next digit falls low or high.',
                to: '/games/big-small',
                icon: Scale,
                gradient: 'from-sky-500/20 to-amber-500/15 border-sky-500/30',
              },
              {
                title: 'Number Prediction',
                subtitle: 'Digits 0 through 9',
                desc: 'Pick the exact winning digit for ultimate precision.',
                to: '/games/number',
                icon: Hash,
                gradient: 'from-emerald-500/20 to-teal-500/15 border-emerald-500/30',
              },
            ].map((game) => (
              <Link
                key={game.to}
                to={game.to}
                className={`group glass-card rounded-2xl p-5 bg-gradient-to-br ${game.gradient} hover:scale-[1.01] transition-transform`}
              >
                <div className="flex items-start justify-between">
                  <div className="h-10 w-10 rounded-xl bg-slate-900/80 border border-white/10 flex items-center justify-center">
                    <game.icon className="h-5 w-5 text-amber-400" />
                  </div>
                  <span className="rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                    LIVE
                  </span>
                </div>
                <h3 className="mt-4 text-base font-bold text-white group-hover:text-amber-300 transition-colors">
                  {game.title}
                </h3>
                <p className="text-xs font-semibold text-amber-300/80 mt-0.5">{game.subtitle}</p>
                <p className="text-xs text-slate-300 mt-2">{game.desc}</p>
              </Link>
            ))}
          </div>
        </section>

        {/* Recent Results & Leaderboard Preview */}
        <section className="grid gap-6 lg:grid-cols-2">
          {/* Recent Round Results */}
          <div className="glass-card rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-white">Recent Round Results</h2>
              <Link to="/history" className="text-xs font-semibold text-amber-400 hover:text-amber-300">
                My History →
              </Link>
            </div>
            {loading ? (
              <p className="text-sm text-slate-400 py-6 text-center">Loading recent rounds...</p>
            ) : recentRounds.length === 0 ? (
              <p className="text-sm text-slate-400 py-6 text-center">
                No finalized rounds yet. Play a round to see live results!
              </p>
            ) : (
              <div className="space-y-2.5">
                {recentRounds.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between rounded-xl bg-slate-900/70 border border-slate-800/80 px-3.5 py-2.5"
                  >
                    <div>
                      <p className="font-mono text-xs font-bold text-slate-200">{r.id}</p>
                      <p className="text-[11px] text-slate-400 capitalize">{r.gameType} Arena</p>
                    </div>
                    {r.resultNumber !== null ? (
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold uppercase ${getColourBadgeClasses(
                            r.resultColour || ''
                          )}`}
                        >
                          {r.resultColour}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold uppercase ${getSizeBadgeClasses(
                            r.resultSize || ''
                          )}`}
                        >
                          {r.resultSize}
                        </span>
                        <ResultBall number={r.resultNumber} size="sm" />
                      </div>
                    ) : (
                      <span className="text-xs text-slate-500">Pending</span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Daily Leaderboard Preview */}
          <div className="glass-card rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Trophy className="h-4 w-4 text-amber-400" />
                <h2 className="font-bold text-white">Today&apos;s Top Predictors</h2>
              </div>
              <Link to="/leaderboard" className="text-xs font-semibold text-amber-400 hover:text-amber-300">
                Full Ranks →
              </Link>
            </div>
            {loading ? (
              <p className="text-sm text-slate-400 py-6 text-center">Loading leaderboard...</p>
            ) : topPlayers.length === 0 ? (
              <p className="text-sm text-slate-400 py-6 text-center">
                No rankings recorded today yet. Be the first on the board!
              </p>
            ) : (
              <div className="space-y-2.5">
                {topPlayers.map((entry) => (
                  <div
                    key={entry.userId}
                    className="flex items-center justify-between rounded-xl bg-slate-900/70 border border-slate-800/80 px-3.5 py-2.5"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`font-mono text-xs font-extrabold w-5 text-center ${
                          entry.rank === 1
                            ? 'text-amber-400'
                            : entry.rank === 2
                            ? 'text-slate-300'
                            : entry.rank === 3
                            ? 'text-orange-400'
                            : 'text-slate-500'
                        }`}
                      >
                        #{entry.rank}
                      </span>
                      <Avatar avatar={entry.avatar} username={entry.username} size="sm" />
                      <span className="text-sm font-semibold text-slate-200">{entry.username}</span>
                    </div>
                    <span className="font-mono text-xs font-bold text-amber-300">
                      {formatCoins(entry.totalScore)} AC
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </Layout>
  );
}
