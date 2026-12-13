import { useEffect, useState } from 'react';
import { CheckCircle2, Filter, History as HistoryIcon, XCircle, Clock } from 'lucide-react';
import { Layout } from '../../components/Layout';
import { Pagination } from '../../components/Pagination';
import { ResultBall } from '../../components/ResultBall';
import { api } from '../../services/api';
import type { GameSelection, GameType } from '../../types';
import { formatDateTime } from '../../utils/format';

export function HistoryPage() {
  const [filter, setFilter] = useState<GameType | 'all'>('all');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [selections, setSelections] = useState<GameSelection[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await api.getGameHistory(filter, { page, limit: 15 });
        if (!active) return;
        setSelections(res.selections);
        setTotalPages(res.pagination.totalPages);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load history');
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [filter, page]);

  const handleFilterChange = (next: GameType | 'all') => {
    setFilter(next);
    setPage(1);
  };

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center">
              <HistoryIcon className="h-5 w-5 text-amber-400" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold text-white">Prediction History</h1>
              <p className="text-xs sm:text-sm text-slate-400">
                Your complete record of round predictions and earned virtual coins
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/80 p-1">
            <Filter className="h-3.5 w-3.5 text-slate-400 ml-2 mr-1" />
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'colour', label: 'Colour' },
                { id: 'big-small', label: 'Big/Small' },
                { id: 'number', label: 'Number' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleFilterChange(tab.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  filter === tab.id
                    ? 'bg-amber-500 text-slate-950 font-bold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="glass-card rounded-2xl p-5">
          {loading ? (
            <div className="py-12 text-center text-sm text-slate-400">Loading history...</div>
          ) : error ? (
            <div className="py-12 text-center text-sm text-rose-400">{error}</div>
          ) : selections.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400">
              No predictions found for this filter. Enter a live game to make your first call!
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="py-3 pr-4 font-semibold">Round ID</th>
                      <th className="py-3 px-4 font-semibold">Category</th>
                      <th className="py-3 px-4 font-semibold">Your Pick</th>
                      <th className="py-3 px-4 font-semibold">Result</th>
                      <th className="py-3 px-4 font-semibold">Status</th>
                      <th className="py-3 px-4 font-semibold">Points</th>
                      <th className="py-3 pl-4 text-right font-semibold">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {selections.map((s) => (
                      <tr key={s.id} className="hover:bg-slate-900/40">
                        <td className="py-3 pr-4 font-mono text-xs text-slate-200">{s.roundId}</td>
                        <td className="py-3 px-4 capitalize text-slate-300">{s.gameType}</td>
                        <td className="py-3 px-4 font-bold uppercase text-amber-300">
                          {s.selectedOption}
                        </td>
                        <td className="py-3 px-4">
                          {s.resultNumber !== null && s.resultNumber !== undefined ? (
                            <div className="flex items-center gap-2">
                              <ResultBall number={s.resultNumber} size="sm" />
                              <span className="text-xs uppercase text-slate-300">
                                {s.gameType === 'colour'
                                  ? s.resultColour
                                  : s.gameType === 'big-small'
                                  ? s.resultSize
                                  : `#${s.resultNumber}`}
                              </span>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-500">Pending</span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          {s.isCorrect === null ? (
                            <span className="inline-flex items-center gap-1 text-slate-400 text-xs">
                              <Clock className="h-3.5 w-3.5" /> Open
                            </span>
                          ) : s.isCorrect ? (
                            <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold text-xs">
                              <CheckCircle2 className="h-3.5 w-3.5" /> Correct
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-rose-400 text-xs">
                              <XCircle className="h-3.5 w-3.5" /> Missed
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-amber-300">
                          +{s.awardedPoints} AC
                        </td>
                        <td className="py-3 pl-4 text-right text-xs text-slate-400">
                          {formatDateTime(s.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
            </>
          )}
        </div>
      </div>
    </Layout>
  );
}
