import { ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Gamepad2,
  Gift,
  History,
  Home,
  Settings,
  Shield,
  Trophy,
  User as UserIcon,
} from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';
import { BrandLogo } from './BrandLogo';
import { CoinBadge } from './CoinBadge';
import { Avatar } from './Avatar';
import { DisclaimerBanner } from './DisclaimerBanner';

interface LayoutProps {
  children: ReactNode;
}

const navItems = [
  { to: '/dashboard', label: 'Home', icon: Home },
  { to: '/games/colour', label: 'Play', icon: Gamepad2 },
  { to: '/rewards', label: 'Rewards', icon: Gift },
  { to: '/leaderboard', label: 'Ranks', icon: Trophy },
  { to: '/history', label: 'History', icon: History },
];

export function Layout({ children }: LayoutProps) {
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();

  return (
    <div className="min-h-screen flex flex-col bg-[#080D1A] text-slate-100 pb-20 md:pb-0">
      {/* Top Navigation */}
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#080D1A]/90 backdrop-blur-xl pt-safe">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-8">
            <BrandLogo to={user ? '/dashboard' : '/'} />
            <nav className="hidden md:flex items-center gap-1">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition-all ${
                      isActive
                        ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                        : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60'
                    }`
                  }
                >
                  <item.icon className="h-4 w-4" />
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            {user ? (
              <>
                <CoinBadge amount={user.totalScore} size="sm" />
                {user.role === 'admin' && (
                  <Link
                    to="/admin"
                    className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-violet-500/30 bg-violet-500/15 px-3 py-1.5 text-xs font-semibold text-violet-300 hover:bg-violet-500/25 transition-colors"
                  >
                    <Shield className="h-3.5 w-3.5" />
                    Admin
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => navigate('/settings')}
                  className="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-800 bg-slate-900/80 text-slate-400 hover:text-white hover:border-slate-700 transition-colors cursor-pointer"
                  title="Settings"
                >
                  <Settings className="h-4 w-4" />
                </button>
                <Link
                  to="/profile"
                  className="inline-flex items-center gap-2 rounded-full border border-slate-800 bg-slate-900/90 p-1 pr-3 hover:border-amber-500/40 transition-colors"
                >
                  <Avatar avatar={user.avatar} username={user.username} size="sm" />
                  <span className="hidden sm:inline text-xs font-semibold text-slate-200 max-w-[100px] truncate">
                    {user.username}
                  </span>
                </Link>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/login"
                  className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-300 hover:text-white transition-colors"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-4 py-2 text-sm font-bold text-slate-950 shadow-lg shadow-amber-500/20 hover:brightness-110 transition-all"
                >
                  Play Free
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 py-6">
        {children}
      </main>

      {/* Footer Disclaimer */}
      <footer className="mt-auto">
        <DisclaimerBanner compact />
      </footer>

      {/* Mobile Bottom Navigation */}
      {user && (
        <nav className="md:hidden fixed bottom-0 inset-x-0 z-50 border-t border-slate-800/90 bg-[#0B1121]/95 backdrop-blur-xl px-2 py-1.5 pb-safe">
          <div className="grid grid-cols-5 gap-1">
            {[
              { to: '/dashboard', label: 'Home', icon: Home },
              { to: '/games/colour', label: 'Games', icon: Gamepad2 },
              { to: '/rewards', label: 'Rewards', icon: Gift },
              { to: '/leaderboard', label: 'Ranks', icon: Trophy },
              { to: '/profile', label: 'Profile', icon: UserIcon },
            ].map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex flex-col items-center justify-center gap-1 rounded-xl py-1.5 text-[11px] font-semibold transition-all ${
                    isActive
                      ? 'text-amber-400 bg-amber-500/10'
                      : 'text-slate-400 hover:text-slate-200'
                  }`
                }
              >
                <item.icon className="h-5 w-5" />
                <span>{item.label}</span>
              </NavLink>
            ))}
          </div>
        </nav>
      )}
    </div>
  );
}
