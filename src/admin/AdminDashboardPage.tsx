import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  LogOut,
  PauseCircle,
  PlayCircle,
  Search,
  Settings2,
  Shield,
  ShieldAlert,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BrandLogo } from '../components/BrandLogo';
import { Pagination } from '../components/Pagination';
import { ResultBall } from '../components/ResultBall';
import { api } from '../services/api';
import { useAuthStore } from '../store/useAuthStore';
import type { AdminActivityItem, AdminAuditLog, AdminOverview, GameRound, User } from '../types';
import { formatCoins, formatDateTime } from '../utils/format';

type AdminTab = 'overview' | 'activity' | 'users' | 'rounds' | 'config' | 'audit';

export function AdminDashboardPage() {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [overview, setOverview] = useState<AdminOverview | null>(null);

  const [users, setUsers] = useState<User[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [userPage, setUserPage] = useState(1);
  const [userTotalPages, setUserTotalPages] = useState(1);

  const [rounds, setRounds] = useState<GameRound[]>([]);
  const [roundPage, setRoundPage] = useState(1);
  const [roundTotalPages, setRoundTotalPages] = useState(1);

  const [logs, setLogs] = useState<AdminAuditLog[]>([]);
  const [logPage, setLogPage] = useState(1);
  const [logTotalPages, setLogTotalPages] = useState(1);

  const [activity, setActivity] = useState<AdminActivityItem[]>([]);
  const [activePlayers15m, setActivePlayers15m] = useState(0);
  const [activityPage, setActivityPage] = useState(1);
  const [activityTotalPages, setActivityTotalPages] = useState(1);

  const [configForm, setConfigForm] = useState({
    maintenanceMode: false,
    dailyRewardPoints: 50,
    rewardPointsPerWin: 10,
    roundDurationSec: 60,
    selectionWindowSec: 45,
  });
  const [qaMode, setQaMode] = useState<'fair' | 'force_win' | 'force_lose'>('fair');
  const [notice, setNotice] = useState<string | null>(null);

  const resetAuth = useAuthStore((s) => s.reset);
  const navigate = useNavigate();

  const loadOverview = useCallback(async () => {
    const res = await api.adminGetOverview();
    setOverview(res.overview);
    setConfigForm({
      maintenanceMode: res.overview.maintenanceMode,
      dailyRewardPoints: res.overview.dailyRewardPoints,
      rewardPointsPerWin: res.overview.rewardPointsPerWin,
      roundDurationSec: res.overview.roundDurationSec,
      selectionWindowSec: res.overview.selectionWindowSec,
    });
    if (res.overview.qaOutcomeMode) {
      setQaMode(res.overview.qaOutcomeMode);
    }
  }, []);

  const loadUsers = useCallback(async () => {
    const res = await api.adminGetUsers({ search: userSearch, page: userPage, limit: 15 });
    setUsers(res.users);
    setUserTotalPages(res.pagination.totalPages);
  }, [userSearch, userPage]);

  const loadRounds = useCallback(async () => {
    const res = await api.adminGetRounds({ page: roundPage, limit: 15 });
    setRounds(res.rounds);
    setRoundTotalPages(res.pagination.totalPages);
  }, [roundPage]);

  const loadLogs = useCallback(async () => {
    const res = await api.adminGetAuditLogs({ page: logPage, limit: 20 });
    setLogs(res.logs);
    setLogTotalPages(res.pagination.totalPages);
  }, [logPage]);

  const loadActivity = useCallback(async () => {
    const res = await api.adminGetActivity({ page: activityPage, limit: 25 });
    setActivity(res.items);
    setActivePlayers15m(res.activePlayersLast15m);
    setActivityTotalPages(res.pagination.totalPages);
  }, [activityPage]);

  useEffect(() => {
    if (tab === 'overview') loadOverview();
    if (tab === 'activity') loadActivity();
    if (tab === 'users') loadUsers();
    if (tab === 'rounds') loadRounds();
    if (tab === 'config') loadOverview();
    if (tab === 'audit') loadLogs();
  }, [tab, loadOverview, loadActivity, loadUsers, loadRounds, loadLogs]);

  // Auto-refresh Live Activity every 5 seconds while viewing it
  useEffect(() => {
    if (tab !== 'activity') return;
    const timer = setInterval(loadActivity, 5000);
    return () => clearInterval(timer);
  }, [tab, loadActivity]);

  const handleToggleUser = async (u: User) => {
    const next = u.status === 'active' ? 'suspended' : 'active';
    await api.adminToggleUserStatus(u.id, next);
    setNotice(`User ${u.username} is now ${next}.`);
    loadUsers();
  };

  const handlePauseResume = async () => {
    if (!overview) return;
    if (overview.roundsPaused) {
      await api.adminResumeRounds();
      setNotice('Rounds resumed.');
    } else {
      await api.adminPauseRounds();
      setNotice('Rounds paused.');
    }
    loadOverview();
    loadRounds();
  };

  const handleSaveConfig = async (e: FormEvent) => {
    e.preventDefault();
    await api.adminUpdateConfig(configForm);
    setNotice('Platform configuration updated and logged.');
    loadOverview();
  };

  const handleQaMode = async (mode: 'fair' | 'force_win' | 'force_lose') => {
    await api.adminSetQaOutcomeMode(mode);
    setQaMode(mode);
    setNotice(`QA Outcome Mode set to "${mode}" (logged to audit trail).`);
  };

  const handleSeedQaUsers = async () => {
    const res = await api.adminSeedQaUsers();
    setNotice(`Seeded ${res.seeded} QA test players & leaderboard entries.`);
    loadOverview();
    if (tab === 'users') loadUsers();
  };

  const handleClearQaUsers = async () => {
    await api.adminClearQaUsers();
    setNotice('Cleared all QA test players.');
    loadOverview();
    if (tab === 'users') loadUsers();
  };

  const handleAdjustCoins = async (u: User, delta: number) => {
    await api.adminAdjustCoins(u.id, delta);
    setNotice(`Adjusted ${u.username}'s balance by ${delta > 0 ? `+${delta}` : delta} AC.`);
    loadUsers();
  };

  const handleLogout = async () => {
    await api.logout().catch(() => {});
    resetAuth();
    navigate('/admin/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-[#060913] text-slate-100 flex flex-col">
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#060913]/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <BrandLogo to="/admin" compact />
            <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-500/40 bg-violet-500/15 px-3 py-1 text-xs font-bold text-violet-300">
              <Shield className="h-3.5 w-3.5" />
              Admin Console
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              to="/dashboard"
              className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:text-white"
            >
              Player View
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" /> Logout
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 py-6 space-y-6">
        {/* Tabs */}
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'overview', label: 'Analytics', icon: BarChart3 },
              { id: 'activity', label: 'Live Activity', icon: Activity },
              { id: 'users', label: 'Users & Win/Loss', icon: Users },
              { id: 'rounds', label: 'Rounds & Fairness', icon: CheckCircle2 },
              { id: 'config', label: 'Configuration', icon: Settings2 },
              { id: 'audit', label: 'Audit Logs', icon: ClipboardList },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setNotice(null);
                setTab(item.id);
              }}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                tab === item.id
                  ? 'bg-violet-600 text-white shadow-lg shadow-violet-600/25'
                  : 'border border-slate-800 bg-slate-900/70 text-slate-400 hover:text-white'
              }`}
            >
              <item.icon className="h-4 w-4" />
              {item.label}
            </button>
          ))}
        </div>

        {notice && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            {notice}
          </div>
        )}

        {/* Overview Tab */}
        {tab === 'overview' && overview && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: 'Total Users', value: formatCoins(overview.totalUsers) },
                { label: 'Active Users', value: formatCoins(overview.activeUsers) },
                { label: 'Total Predictions', value: formatCoins(overview.totalGamesPlayed) },
                { label: 'Global Accuracy', value: `${overview.accuracyRate}%` },
              ].map((stat) => (
                <div key={stat.label} className="glass-card rounded-2xl p-5">
                  <p className="text-xs text-slate-400">{stat.label}</p>
                  <p className="mt-2 font-mono text-2xl font-extrabold text-white">{stat.value}</p>
                </div>
              ))}
            </div>

            <div className="glass-card rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-white">7-Day Prediction Activity</h2>
                <button
                  type="button"
                  onClick={handlePauseResume}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer ${
                    overview.roundsPaused
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-rose-500/20 border border-rose-500/40 text-rose-300'
                  }`}
                >
                  {overview.roundsPaused ? (
                    <>
                      <PlayCircle className="h-4 w-4" /> Resume Rounds
                    </>
                  ) : (
                    <>
                      <PauseCircle className="h-4 w-4" /> Pause Rounds
                    </>
                  )}
                </button>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={overview.recentActivity}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                    <XAxis dataKey="date" stroke="#94A3B8" fontSize={12} />
                    <YAxis stroke="#94A3B8" fontSize={12} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0F172A',
                        borderColor: '#334155',
                        borderRadius: '12px',
                      }}
                    />
                    <Bar dataKey="games" name="Predictions" fill="#8B5CF6" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="correct" name="Correct" fill="#10B981" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}

        {/* Live Player Activity Tab */}
        {tab === 'activity' && (
          <div className="space-y-4">
            <div className="glass-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs text-slate-400">Active Players (Last 15 Mins)</p>
                <p className="font-mono text-2xl font-extrabold text-emerald-400">
                  {activePlayers15m} Online
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-3 py-1 text-xs font-bold text-emerald-300">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                Auto-refreshing every 5s
              </span>
            </div>

            <div className="glass-card rounded-2xl p-5 space-y-4">
              <h2 className="font-bold text-white">Who Is Playing, Winning &amp; Losing</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="py-2.5 pr-4">Player</th>
                      <th className="py-2.5 px-4">Game</th>
                      <th className="py-2.5 px-4">Round</th>
                      <th className="py-2.5 px-4">Pick</th>
                      <th className="py-2.5 px-4">Outcome</th>
                      <th className="py-2.5 pl-4 text-right">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {activity.map((item) => (
                      <tr key={item.id}>
                        <td className="py-2.5 pr-4">
                          <p className="font-bold text-white">{item.username}</p>
                          <p className="text-[11px] text-slate-400">{item.email}</p>
                        </td>
                        <td className="py-2.5 px-4 capitalize text-slate-200">{item.gameType}</td>
                        <td className="py-2.5 px-4 font-mono text-xs text-slate-300">{item.roundId}</td>
                        <td className="py-2.5 px-4 font-bold uppercase text-amber-300">
                          {item.selectedOption}
                        </td>
                        <td className="py-2.5 px-4">
                          {item.isCorrect === null ? (
                            <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
                              Playing...
                            </span>
                          ) : item.isCorrect ? (
                            <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                              Won +{item.awardedPoints} AC
                            </span>
                          ) : (
                            <span className="rounded-full bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-bold text-rose-300">
                              Lost (Result #{item.resultNumber})
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 pl-4 text-right text-xs text-slate-400">
                          {formatDateTime(item.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination
                page={activityPage}
                totalPages={activityTotalPages}
                onPageChange={setActivityPage}
              />
            </div>
          </div>
        )}

        {/* Users Tab */}
        {tab === 'users' && (
          <div className="glass-card rounded-2xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="font-bold text-white">User Management</h2>
              <div className="relative w-full sm:w-72">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => {
                    setUserSearch(e.target.value);
                    setUserPage(1);
                  }}
                  placeholder="Search username or email..."
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 pl-9 pr-3 py-2 text-xs text-white focus:border-violet-400 focus:outline-none"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2.5 pr-4">User</th>
                    <th className="py-2.5 px-4">Coins</th>
                    <th className="py-2.5 px-4">Wins</th>
                    <th className="py-2.5 px-4">Losses</th>
                    <th className="py-2.5 px-4">Last Played</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 pl-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {users.map((u) => {
                    const losses = u.losses ?? Math.max(0, u.gamesPlayed - u.correctPredictions);
                    return (
                      <tr key={u.id}>
                        <td className="py-3 pr-4">
                          <p className="font-bold text-white">{u.username}</p>
                          <p className="text-[11px] text-slate-400">{u.email}</p>
                        </td>
                        <td className="py-3 px-4 font-mono text-amber-300">{formatCoins(u.totalScore)}</td>
                        <td className="py-3 px-4 font-mono text-emerald-400">{u.correctPredictions}</td>
                        <td className="py-3 px-4 font-mono text-rose-400">{losses}</td>
                        <td className="py-3 px-4 text-xs text-slate-400">
                          {u.lastPlayedAt ? formatDateTime(u.lastPlayedAt) : 'Never'}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                              u.status === 'active'
                                ? 'bg-emerald-500/15 text-emerald-300'
                                : 'bg-rose-500/15 text-rose-300'
                            }`}
                          >
                            {u.status}
                          </span>
                        </td>
                        <td className="py-3 pl-4 text-right space-x-1.5">
                          <button
                            type="button"
                            onClick={() => handleAdjustCoins(u, 100)}
                            className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 cursor-pointer"
                          >
                            +100 AC
                          </button>
                          {u.role !== 'admin' && (
                            <button
                              type="button"
                              onClick={() => handleToggleUser(u)}
                              className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1 text-xs font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer"
                            >
                              {u.status === 'active' ? 'Suspend' : 'Activate'}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination page={userPage} totalPages={userTotalPages} onPageChange={setUserPage} />
          </div>
        )}

        {/* Rounds Tab */}
        {tab === 'rounds' && (
          <div className="glass-card rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-white">Round Monitoring (Immutable Finalized Results)</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2.5 pr-4">Round ID</th>
                    <th className="py-2.5 px-4">Mode</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 px-4">Result</th>
                    <th className="py-2.5 pl-4">Commitment</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {rounds.map((r) => (
                    <tr key={r.id}>
                      <td className="py-2.5 pr-4 font-mono text-xs text-slate-200">{r.id}</td>
                      <td className="py-2.5 px-4 capitalize">{r.gameType}</td>
                      <td className="py-2.5 px-4 uppercase text-xs">{r.status}</td>
                      <td className="py-2.5 px-4">
                        {r.resultNumber !== null ? (
                          <ResultBall number={r.resultNumber} size="sm" />
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-2.5 pl-4 font-mono text-[11px] text-slate-400">
                        {r.seedCommitment.slice(0, 20)}...
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={roundPage} totalPages={roundTotalPages} onPageChange={setRoundPage} />
          </div>
        )}

        {/* Config Tab */}
        {tab === 'config' && (
          <form onSubmit={handleSaveConfig} className="glass-card rounded-2xl p-6 max-w-xl space-y-5">
            <h2 className="font-bold text-white">Game &amp; Platform Configuration</h2>

            <label className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/70 p-4 cursor-pointer">
              <div className="flex items-center gap-3">
                <ShieldAlert className="h-5 w-5 text-amber-400" />
                <div>
                  <p className="text-sm font-semibold text-white">Maintenance Mode</p>
                  <p className="text-xs text-slate-400">Temporarily block player APIs during updates</p>
                </div>
              </div>
              <input
                type="checkbox"
                checked={configForm.maintenanceMode}
                onChange={(e) =>
                  setConfigForm((f) => ({ ...f, maintenanceMode: e.target.checked }))
                }
                className="h-4 w-4 accent-violet-500"
              />
            </label>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Daily Reward (AC)</label>
                <input
                  type="number"
                  min={1}
                  max={1000}
                  value={configForm.dailyRewardPoints}
                  onChange={(e) =>
                    setConfigForm((f) => ({ ...f, dailyRewardPoints: Number(e.target.value) }))
                  }
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Win Reward (AC)</label>
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={configForm.rewardPointsPerWin}
                  onChange={(e) =>
                    setConfigForm((f) => ({ ...f, rewardPointsPerWin: Number(e.target.value) }))
                  }
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Round Duration (sec)</label>
                <input
                  type="number"
                  min={20}
                  max={600}
                  value={configForm.roundDurationSec}
                  onChange={(e) =>
                    setConfigForm((f) => ({ ...f, roundDurationSec: Number(e.target.value) }))
                  }
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Selection Window (sec)</label>
                <input
                  type="number"
                  min={10}
                  max={580}
                  value={configForm.selectionWindowSec}
                  onChange={(e) =>
                    setConfigForm((f) => ({ ...f, selectionWindowSec: Number(e.target.value) }))
                  }
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
                />
              </div>
            </div>

            <button
              type="submit"
              className="rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-violet-500 cursor-pointer"
            >
              Save Configuration
            </button>

            {/* QA & Portfolio Testing Tools */}
            <div className="pt-5 border-t border-slate-800 space-y-4">
              <h3 className="font-bold text-amber-300 text-sm">
                QA &amp; Portfolio Testing Tools (Logged)
              </h3>
              <div className="space-y-2">
                <p className="text-xs text-slate-400">
                  Arcade Outcome Mode (for testing Win &amp; Loss flows):
                </p>
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      { id: 'fair', label: 'Fair (Random)' },
                      { id: 'force_win', label: 'QA Force Win' },
                      { id: 'force_lose', label: 'QA Force Lose (0x)' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handleQaMode(m.id)}
                      className={`rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer transition-colors ${
                        qaMode === m.id
                          ? 'bg-amber-500 text-slate-950'
                          : 'border border-slate-700 bg-slate-900 text-slate-300 hover:text-white'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleSeedQaUsers}
                  className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-2 text-xs font-bold text-emerald-300 hover:bg-emerald-500/25 cursor-pointer"
                >
                  Seed 15 QA Players &amp; Leaderboard
                </button>
                <button
                  type="button"
                  onClick={handleClearQaUsers}
                  className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2 text-xs font-bold text-rose-300 hover:bg-rose-500/25 cursor-pointer"
                >
                  Clear QA Players
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Audit Logs Tab */}
        {tab === 'audit' && (
          <div className="glass-card rounded-2xl p-5 space-y-4">
            <h2 className="font-bold text-white">Admin Audit Logs</h2>
            <div className="divide-y divide-slate-800/70 text-xs sm:text-sm">
              {logs.map((l) => (
                <div key={l.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span className="font-mono font-bold text-violet-300">{l.action}</span>
                    <span className="text-slate-400"> by {l.adminUsername}</span>
                    {l.details && (
                      <p className="font-mono text-[11px] text-slate-500 mt-0.5">{l.details}</p>
                    )}
                  </div>
                  <span className="text-xs text-slate-400">{formatDateTime(l.createdAt)}</span>
                </div>
              ))}
            </div>
            <Pagination page={logPage} totalPages={logTotalPages} onPageChange={setLogPage} />
          </div>
        )}
      </div>
    </div>
  );
}
