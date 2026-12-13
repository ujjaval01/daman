import { useEffect, useState } from 'react';
import { Crown, Trophy } from 'lucide-react';
import { Avatar } from '../../components/Avatar';
import { Layout } from '../../components/Layout';
import { Pagination } from '../../components/Pagination';
import { api } from '../../services/api';
import type { LeaderboardEntry, LeaderboardPeriod } from '../../types';
import { formatCoins } from '../../utils/format';

export function LeaderboardPage() {
  const [period, setPeriod] = useState<LeaderboardPeriod>('daily');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [currentUserRank, setCurrentUserRank] = useState<LeaderboardEntry | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const res = await api.getLeaderboard(period, { page, limit: 20 });
        if (!active) return;
        setEntries(res.entries);
        setCurrentUserRank(res.currentUserRank);
        setTotalPages(res.pagination.totalPages);
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [period, page]);

  const handlePeriod = (p: LeaderboardPeriod) => {
    setPeriod(p);
    setPage(1);
  };

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center">
              <Trophy className="h-5 w-5 text-amber-400" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold text-white">Arena Leaderboard</h1>
              <p className="text-xs sm:text-sm text-slate-400">
                Top virtual-coin predictors — public usernames &amp; avatars only
              </p>
            </div>
          </div>

          <div className="inline-flex rounded-xl border border-slate-800 bg-slate-900/80 p-1">
            {(
              [
                { id: 'daily', label: 'Daily' },
                { id: 'weekly', label: 'Weekly' },
                { id: 'all-time', label: 'All-Time' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => handlePeriod(tab.id)}
                className={`rounded-lg px-4 py-1.5 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  period === tab.id
                    ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-bold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {currentUserRank && (
          <div className="glass-card rounded-2xl p-4 border-amber-400/40 bg-amber-500/10 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="font-mono text-sm font-extrabold text-amber-300">
                Your Rank: #{currentUserRank.rank}
              </span>
              <Avatar avatar={currentUserRank.avatar} username={currentUserRank.username} size="sm" />
              <span className="font-semibold text-white">{currentUserRank.username}</span>
            </div>
            <span className="font-mono text-sm font-extrabold text-amber-300">
              {formatCoins(currentUserRank.totalScore)} AC
            </span>
          </div>
        )}

        <div className="glass-card rounded-2xl p-5">
          {loading ? (
            <div className="py-12 text-center text-sm text-slate-400">Loading rankings...</div>
          ) : entries.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400">
              No leaderboard entries for this period yet.
            </div>
          ) : (
            <>
              <div className="space-y-2.5">
                {entries.map((entry) => (
                  <div
                    key={entry.userId}
                    className={`flex items-center justify-between rounded-xl border px-4 py-3 ${
                      entry.rank === 1
                        ? 'border-amber-400/40 bg-amber-500/10'
                        : entry.rank === 2
                        ? 'border-slate-400/30 bg-slate-400/5'
                        : entry.rank === 3
                        ? 'border-orange-500/30 bg-orange-500/5'
                        : 'border-slate-800/80 bg-slate-900/60'
                    }`}
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-8 flex items-center justify-center font-mono font-extrabold text-sm">
                        {entry.rank === 1 ? (
                          <Crown className="h-5 w-5 text-amber-400" />
                        ) : (
                          <span
                            className={
                              entry.rank === 2
                                ? 'text-slate-200'
                                : entry.rank === 3
                                ? 'text-orange-400'
                                : 'text-slate-500'
                            }
                          >
                            #{entry.rank}
                          </span>
                        )}
                      </div>
                      <Avatar avatar={entry.avatar} username={entry.username} size="md" />
                      <div>
                        <p className="font-bold text-white text-sm sm:text-base">{entry.username}</p>
                        <p className="text-xs text-slate-400">{entry.gamesPlayed} games played</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-mono text-sm sm:text-base font-extrabold text-amber-300">
                        {formatCoins(entry.totalScore)} AC
                      </p>
                    </div>
                  </div>
                ))}
              </div>
              <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
            </>
          )}
        </div>
      </div>
    </Layout>
  );
}
