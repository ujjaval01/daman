import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ChevronDown,
  Coins,
  Flame,
  Gamepad2,
  Hash,
  Lock,
  Palette,
  Scale,
  ShieldCheck,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import { BrandLogo } from '../../components/BrandLogo';
import { DisclaimerBanner } from '../../components/DisclaimerBanner';
import { useAuthStore } from '../../store/useAuthStore';

const FAQS = [
  {
    q: 'Is Daman completely free to play?',
    a: 'Yes! Daman is 100% free-to-play for entertainment only. You never deposit money, and you earn free virtual coins through predictions and daily check-in rewards.',
  },
  {
    q: 'Can Aurex Coins be redeemed for cash or prizes?',
    a: 'No. Aurex Coins are strictly virtual entertainment points with zero monetary value. They cannot be purchased, sold, transferred, or redeemed.',
  },
  {
    q: 'How are round results generated and verified?',
    a: 'Every round uses cryptographically secure server-side randomness (Web Crypto API). Before a round closes, the server publishes a SHA-256 seed commitment. Once finalized, the seed is revealed so anyone can verify the outcome.',
  },
  {
    q: 'Do I lose coins when my prediction is incorrect?',
    a: 'Never! Incorrect predictions simply award 0 points without deducting from your existing Aurex Coin balance.',
  },
];

export function LandingPage() {
  const user = useAuthStore((s) => s.user);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="min-h-screen flex flex-col bg-[#080D1A] text-slate-100">
      {/* Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#080D1A]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <BrandLogo to="/" />
          <div className="flex items-center gap-3">
            {user ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-4 py-2 text-sm font-bold text-slate-950 shadow-lg shadow-amber-500/20 hover:brightness-110 transition-all"
              >
                Open Arena
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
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
                  Register Free
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden pt-14 pb-20 sm:pt-20 sm:pb-28">
        <div className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 h-[420px] w-[720px] rounded-full bg-gradient-to-tr from-violet-600/20 via-amber-500/15 to-emerald-500/20 blur-3xl" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <div className="space-y-6 text-center lg:text-left">
              <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-500/10 px-3.5 py-1.5 text-xs font-semibold text-amber-300">
                <Sparkles className="h-3.5 w-3.5" />
                100% Free-to-Play • Provably Fair SHA-256 Rounds
              </div>
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-[1.1]">
                Predict Colours, Numbers &{' '}
                <span className="bg-gradient-to-r from-amber-300 via-amber-400 to-orange-400 bg-clip-text text-transparent">
                  Win Virtual Coins
                </span>
              </h1>
              <p className="text-base sm:text-lg text-slate-300 max-w-xl mx-auto lg:mx-0">
                Experience fast-paced 60-second prediction rounds in a sleek dark arena. Climb the
                daily & weekly leaderboards, build streaks, and claim free daily Aurex Coins — with
                zero real-money risk.
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3 pt-2">
                <Link
                  to={user ? '/dashboard' : '/register'}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-500 to-orange-500 px-7 py-3.5 text-base font-extrabold text-slate-950 shadow-xl shadow-amber-500/25 hover:brightness-110 transition-all"
                >
                  <Gamepad2 className="h-5 w-5" />
                  Play Now — Free
                </Link>
                <a
                  href="#how-to-play"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-700 bg-slate-900/70 px-6 py-3.5 text-sm font-semibold text-slate-200 hover:bg-slate-800 transition-colors"
                >
                  How It Works
                </a>
              </div>
            </div>

            {/* Hero Arena Preview Card */}
            <div className="glass-card rounded-3xl p-6 sm:p-8 space-y-6 relative">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Live Arena Preview
                  </p>
                  <p className="font-mono text-sm font-bold text-amber-300 mt-0.5">
                    60s Fast Rounds • 3 Modes
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-3 py-1 text-xs font-bold text-emerald-300">
                  <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                  Server Synced
                </span>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-2xl border border-rose-500/40 bg-gradient-to-b from-rose-500/20 to-rose-950/30 p-4 text-center">
                  <div className="mx-auto h-8 w-8 rounded-full bg-rose-500 shadow-lg shadow-rose-500/40 mb-2" />
                  <p className="text-sm font-bold text-rose-200">Red</p>
                  <p className="text-[11px] font-mono text-rose-300/80">2, 4, 6, 8</p>
                </div>
                <div className="rounded-2xl border border-emerald-500/40 bg-gradient-to-b from-emerald-500/20 to-emerald-950/30 p-4 text-center">
                  <div className="mx-auto h-8 w-8 rounded-full bg-emerald-500 shadow-lg shadow-emerald-500/40 mb-2" />
                  <p className="text-sm font-bold text-emerald-200">Green</p>
                  <p className="text-[11px] font-mono text-emerald-300/80">1, 3, 7, 9</p>
                </div>
                <div className="rounded-2xl border border-violet-500/40 bg-gradient-to-b from-violet-500/20 to-violet-950/30 p-4 text-center">
                  <div className="mx-auto h-8 w-8 rounded-full bg-violet-500 shadow-lg shadow-violet-500/40 mb-2" />
                  <p className="text-sm font-bold text-violet-200">Violet</p>
                  <p className="text-[11px] font-mono text-violet-300/80">0, 5</p>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-2xl bg-slate-900/80 border border-slate-800 px-4 py-3 text-xs">
                <span className="text-slate-400">Correct Prediction Reward</span>
                <span className="font-mono font-bold text-amber-300 flex items-center gap-1">
                  <Coins className="h-4 w-4 text-amber-400" />
                  +10 AC (0 AC Loss)
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Game Modes */}
      <section className="py-16 border-t border-slate-800/70 bg-slate-950/40">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white">Three Skillful Arena Modes</h2>
            <p className="text-sm sm:text-base text-slate-400 mt-2">
              Every 60-second round generates one cryptographically verifiable number from 0 to 9 that
              determines all three outcomes.
            </p>
          </div>
          <div className="grid gap-6 md:grid-cols-3">
            {[
              {
                title: 'Colour Prediction',
                desc: 'Predict whether the winning number lands on Red (2,4,6,8), Green (1,3,7,9), or Violet (0,5).',
                icon: Palette,
                accent: 'from-rose-500/20 via-violet-500/15 to-emerald-500/20 border-violet-500/30',
                to: '/games/colour',
              },
              {
                title: 'Big / Small',
                desc: 'Call the range! Small covers digits 0–4 while Big covers digits 5–9 in every round.',
                icon: Scale,
                accent: 'from-amber-500/20 to-sky-500/15 border-amber-500/30',
                to: '/games/big-small',
              },
              {
                title: 'Number Prediction',
                desc: 'Pinpoint the exact winning digit from 0 to 9 for maximum bragging rights and streak power.',
                icon: Hash,
                accent: 'from-emerald-500/20 to-cyan-500/15 border-emerald-500/30',
                to: '/games/number',
              },
            ].map((game) => (
              <div
                key={game.title}
                className={`glass-card rounded-2xl p-6 flex flex-col justify-between bg-gradient-to-br ${game.accent}`}
              >
                <div>
                  <div className="h-11 w-11 rounded-xl bg-slate-900/90 border border-white/10 flex items-center justify-center mb-4">
                    <game.icon className="h-5 w-5 text-amber-400" />
                  </div>
                  <h3 className="text-lg font-bold text-white">{game.title}</h3>
                  <p className="text-sm text-slate-300 mt-2 leading-relaxed">{game.desc}</p>
                </div>
                <Link
                  to={user ? game.to : '/register'}
                  className="mt-6 inline-flex items-center gap-1.5 text-sm font-bold text-amber-300 hover:text-amber-200"
                >
                  Enter Mode <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: Lock,
                title: 'SHA-256 Provably Fair',
                desc: 'Seed commitments are published before rounds lock and revealed after finalization.',
              },
              {
                icon: Zap,
                title: 'Real-Time Sync',
                desc: 'Server-driven countdowns and automatic round transitions every 60 seconds.',
              },
              {
                icon: Trophy,
                title: 'Live Leaderboards',
                desc: 'Compete on Daily, Weekly, and All-Time rankings without risking a dime.',
              },
              {
                icon: Flame,
                title: 'Daily Free Coins',
                desc: 'Claim free Aurex Coins every day and build your prediction streak.',
              },
            ].map((f) => (
              <div key={f.title} className="glass-card rounded-2xl p-5">
                <f.icon className="h-6 w-6 text-amber-400 mb-3" />
                <h3 className="font-bold text-white">{f.title}</h3>
                <p className="text-xs sm:text-sm text-slate-400 mt-1.5">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How to Play */}
      <section id="how-to-play" className="py-16 border-t border-slate-800/70 bg-slate-950/40">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white text-center mb-10">
            How to Play in 3 Simple Steps
          </h2>
          <div className="grid gap-6 md:grid-cols-3">
            {[
              {
                step: '01',
                title: 'Create Free Account',
                desc: 'Sign up in seconds with email. Receive free starter Aurex Coins and daily rewards.',
              },
              {
                step: '02',
                title: 'Lock Your Prediction',
                desc: 'Pick Red/Green/Violet, Big/Small, or a Digit (0–9) before the 45-second selection window closes.',
              },
              {
                step: '03',
                title: 'Verify & Earn Points',
                desc: 'Watch the server-generated result reveal, verify the SHA-256 hash, and collect +10 AC per win.',
              },
            ].map((item) => (
              <div key={item.step} className="glass-card rounded-2xl p-6">
                <span className="font-mono text-2xl font-extrabold text-amber-400">{item.step}</span>
                <h3 className="text-lg font-bold text-white mt-2">{item.title}</h3>
                <p className="text-sm text-slate-400 mt-2">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="py-16">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white text-center mb-8">
            Frequently Asked Questions
          </h2>
          <div className="space-y-3">
            {FAQS.map((faq, idx) => (
              <div key={faq.q} className="glass-card rounded-2xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                  className="w-full flex items-center justify-between px-5 py-4 text-left font-semibold text-white cursor-pointer"
                >
                  <span>{faq.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 text-slate-400 transition-transform ${
                      openFaq === idx ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {openFaq === idx && (
                  <div className="px-5 pb-4 text-sm text-slate-300 border-t border-slate-800/70 pt-3">
                    {faq.a}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto border-t border-slate-800/80 bg-[#050912]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <BrandLogo to="/" compact />
            <div className="text-xs text-slate-400">
              <p className="font-semibold text-slate-200">Daman Entertainment</p>
              <p>Free-to-play virtual coin arena. No real-money gambling.</p>
            </div>
          </div>
          <div className="flex items-center gap-5 text-xs text-slate-400">
            <Link to="/legal/privacy" className="hover:text-white transition-colors">
              Privacy Policy
            </Link>
            <Link to="/legal/terms" className="hover:text-white transition-colors">
              Terms of Use
            </Link>
            <span className="inline-flex items-center gap-1 text-emerald-400">
              <ShieldCheck className="h-3.5 w-3.5" /> Free-to-Play
            </span>
          </div>
        </div>
        <DisclaimerBanner compact />
      </footer>
    </div>
  );
}
