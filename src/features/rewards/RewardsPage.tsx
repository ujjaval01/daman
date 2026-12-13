import { useEffect, useState } from 'react';
import { CheckCircle2, Coins, Gift, Sparkles } from 'lucide-react';
import { Layout } from '../../components/Layout';
import { api, ApiError } from '../../services/api';
import { useAuthStore } from '../../store/useAuthStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import type { DailyRewardClaim } from '../../types';
import { formatCoins, formatDateOnly, formatDateTime } from '../../utils/format';
import { soundEngine } from '../../utils/sound';

export function RewardsPage() {
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const soundEnabled = useSettingsStore((s) => s.soundEnabled);

  const [claimedToday, setClaimedToday] = useState(false);
  const [dailyRewardPoints, setDailyRewardPoints] = useState(50);
  const [claims, setClaims] = useState<DailyRewardClaim[]>([]);
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState(false);
  const [justClaimed, setJustClaimed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadRewards = async () => {
    setLoading(true);
    try {
      const res = await api.getRewardHistory();
      setClaimedToday(res.claimedToday);
      setDailyRewardPoints(res.dailyRewardPoints);
      setClaims(res.claims);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load rewards');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRewards();
  }, []);

  const handleClaim = async () => {
    setError(null);
    setClaiming(true);
    try {
      const res = await api.claimDailyReward();
      setClaimedToday(true);
      setJustClaimed(true);
      setClaims((prev) => [res.claim, ...prev]);
      if (user) {
        setUser({ ...user, totalScore: res.newBalance });
      }
      soundEngine.playWin(soundEnabled);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to claim daily reward');
    } finally {
      setClaiming(false);
    }
  };

  return (
    <Layout>
      <div className="space-y-6 max-w-4xl mx-auto">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center">
            <Gift className="h-5 w-5 text-amber-400" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-white">Daily Free Rewards</h1>
            <p className="text-xs sm:text-sm text-slate-400">
              Free virtual entertainment coins — one server-verified drop per day
            </p>
          </div>
        </div>

        {/* Claim Card */}
        <div className="glass-card rounded-3xl p-6 sm:p-8 text-center space-y-5 relative overflow-hidden">
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-amber-500/10 to-transparent" />
          <div className="relative space-y-4">
            <div
              className={`mx-auto h-20 w-20 rounded-3xl flex items-center justify-center border ${
                claimedToday
                  ? 'bg-emerald-500/15 border-emerald-500/30'
                  : 'bg-gradient-to-br from-amber-400/25 to-orange-500/20 border-amber-400/40 gold-glow'
              } ${justClaimed ? 'animate-bounce' : ''}`}
            >
              {claimedToday ? (
                <CheckCircle2 className="h-10 w-10 text-emerald-400" />
              ) : (
                <Sparkles className="h-10 w-10 text-amber-300" />
              )}
            </div>

            <div>
              <p className="font-mono text-3xl font-extrabold text-amber-300">
                +{formatCoins(dailyRewardPoints)} AC
              </p>
              <p className="text-sm text-slate-300 mt-1">
                {claimedToday
                  ? "Today's free coin drop has been added to your balance."
                  : 'Your daily entertainment coin drop is ready to claim!'}
              </p>
            </div>

            {error && (
              <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl py-2 px-3 inline-block">
                {error}
              </p>
            )}

            <div>
              <button
                type="button"
                disabled={claimedToday || claiming || loading}
                onClick={handleClaim}
                className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 px-8 py-3.5 text-sm font-extrabold text-slate-950 shadow-xl shadow-amber-500/20 hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed transition-all cursor-pointer"
              >
                <Coins className="h-4 w-4" />
                {claiming
                  ? 'Claiming...'
                  : claimedToday
                  ? 'Claimed for Today'
                  : 'Claim Free Daily Coins'}
              </button>
            </div>

            <p className="text-[11px] text-slate-400">
              Rewards are free virtual entertainment points and cannot be redeemed for cash or prizes.
            </p>
          </div>
        </div>

        {/* Claim History */}
        <div className="glass-card rounded-2xl p-5 space-y-4">
          <h2 className="font-bold text-white">Claim History</h2>
          {loading ? (
            <p className="text-sm text-slate-400 py-6 text-center">Loading claim history...</p>
          ) : claims.length === 0 ? (
            <p className="text-sm text-slate-400 py-6 text-center">
              No daily rewards claimed yet. Claim your first drop above!
            </p>
          ) : (
            <div className="divide-y divide-slate-800/70">
              {claims.map((c) => (
                <div key={c.id} className="flex items-center justify-between py-3 text-sm">
                  <div>
                    <p className="font-semibold text-slate-200">
                      Daily Drop ({formatDateOnly(c.rewardDate)})
                    </p>
                    <p className="text-xs text-slate-400">{formatDateTime(c.createdAt)}</p>
                  </div>
                  <span className="font-mono font-bold text-emerald-400">
                    +{formatCoins(c.pointsAwarded)} AC
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
