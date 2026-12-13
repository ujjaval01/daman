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
import type { AdminAuditLog, AdminOverview, GameRound, User } from '../types';
import { formatCoins, formatDateTime } from '../utils/format';

type AdminTab = 'overview' | 'users' | 'rounds' | 'config' | 'audit';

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

  const [configForm, setConfigForm] = useState({
    maintenanceMode: false,
    dailyRewardPoints: 50,
    rewardPointsPerWin: 10,
    roundDurationSec: 60,
    selectionWindowSec: 45,
  });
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

  useEffect(() => {
    if (tab === 'overview') loadOverview();
    if (tab === 'users') loadUsers();
    if (tab === 'rounds') loadRounds();
    if (tab === 'config') loadOverview();
    if (tab === 'audit') loadLogs();
  }, [tab, loadOverview, loadUsers, loadRounds, loadLogs]);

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
              { id: 'users', label: 'Users', icon: Users },
              { id: 'rounds', label: 'Rounds & Fairness', icon: Activity },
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
                    <th className="py-2.5 px-4">Role</th>
                    <th className="py-2.5 px-4">Coins</th>
                    <th className="py-2.5 px-4">Games</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 pl-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td className="py-3 pr-4">
                        <p className="font-bold text-white">{u.username}</p>
                        <p className="text-[11px] text-slate-400">{u.email}</p>
                      </td>
                      <td className="py-3 px-4 uppercase text-xs text-slate-300">{u.role}</td>
                      <td className="py-3 px-4 font-mono text-amber-300">{formatCoins(u.totalScore)}</td>
                      <td className="py-3 px-4 font-mono">{u.gamesPlayed}</td>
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
                      <td className="py-3 pl-4 text-right">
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
                  ))}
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
