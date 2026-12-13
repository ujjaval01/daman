import { Link } from 'react-router-dom';
import { Calendar, Coins, Flame, Gamepad2, Settings, Target } from 'lucide-react';
import { Avatar } from '../../components/Avatar';
import { Layout } from '../../components/Layout';
import { useAuthStore } from '../../store/useAuthStore';
import { formatCoins, formatDateOnly } from '../../utils/format';

export function ProfilePage() {
  const user = useAuthStore((s) => s.user);
  if (!user) return null;

  const accuracy =
    user.gamesPlayed > 0
      ? Math.round((user.correctPredictions / user.gamesPlayed) * 100)
      : 0;

  return (
    <Layout>
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="glass-card rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex flex-col sm:flex-row items-center gap-5 text-center sm:text-left">
            <Avatar avatar={user.avatar} username={user.username} size="xl" />
            <div>
              <span className="inline-block rounded-full bg-amber-500/15 border border-amber-500/30 px-2.5 py-0.5 text-[11px] font-bold uppercase text-amber-300">
                {user.role}
              </span>
              <h1 className="text-2xl font-extrabold text-white mt-1">{user.username}</h1>
              <p className="text-xs text-slate-400 flex items-center justify-center sm:justify-start gap-1.5 mt-1">
                <Calendar className="h-3.5 w-3.5" />
                Joined {formatDateOnly(user.createdAt)}
              </p>
            </div>
          </div>

          <Link
            to="/settings"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-700 transition-colors"
          >
            <Settings className="h-4 w-4" />
            Account Settings
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            { label: 'Total Coins', value: `${formatCoins(user.totalScore)} AC`, icon: Coins },
            { label: 'Games Played', value: formatCoins(user.gamesPlayed), icon: Gamepad2 },
            {
              label: 'Correct Calls',
              value: `${formatCoins(user.correctPredictions)} (${accuracy}%)`,
              icon: Target,
            },
            { label: 'Current Streak', value: `${user.streak}`, icon: Flame },
          ].map((item) => (
            <div key={item.label} className="glass-card rounded-2xl p-4">
              <div className="flex items-center justify-between text-slate-400">
                <span className="text-xs">{item.label}</span>
                <item.icon className="h-4 w-4 text-amber-400" />
              </div>
              <p className="mt-2 font-mono text-lg font-extrabold text-white">{item.value}</p>
            </div>
          ))}
        </div>
      </div>
    </Layout>
  );
}
