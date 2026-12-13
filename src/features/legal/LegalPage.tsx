import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { BrandLogo } from '../../components/BrandLogo';

interface LegalPageProps {
  type: 'privacy' | 'terms';
}

export function LegalPage({ type }: LegalPageProps) {
  const isPrivacy = type === 'privacy';

  return (
    <div className="min-h-screen bg-[#080D1A] text-slate-200 px-4 py-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-center justify-between">
          <BrandLogo to="/" />
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-400 hover:text-amber-300"
          >
            <ArrowLeft className="h-4 w-4" /> Back
          </Link>
        </div>

        <div className="glass-card rounded-3xl p-6 sm:p-8 space-y-5 text-sm leading-relaxed text-slate-300">
          <div className="flex items-center gap-2 text-emerald-400 text-xs font-semibold uppercase tracking-wider">
            <ShieldCheck className="h-4 w-4" />
            Daman Entertainment Platform
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
            {isPrivacy ? 'Privacy Policy' : 'Terms & Conditions'}
          </h1>

          {isPrivacy ? (
            <>
              <p>
                Daman collects only the minimum account information required to operate your
                free-to-play profile: your chosen username, email address, securely hashed password
                (PBKDF2-SHA256), and gameplay statistics.
              </p>
              <p>
                We never sell personal data, and we never expose email addresses or private account
                identifiers on public leaderboards. Only your public username, avatar, and virtual
                score are shown in rankings.
              </p>
              <p>
                Authentication sessions use HttpOnly, SameSite=Lax cookies verified server-side on
                Cloudflare Workers.
              </p>
            </>
          ) : (
            <>
              <p>
                <strong>Strict Entertainment-Only Policy:</strong> Daman is a 100% free-to-play
                virtual prediction game. No real money is wagered, deposited, or withdrawn.
              </p>
              <p>
                <strong>No Monetary Value:</strong> Aurex Coins (AC) are virtual entertainment
                points only. They cannot be purchased, transferred, sold, or redeemed for cash,
                goods, or real-world prizes.
              </p>
              <p>
                <strong>Fair Play:</strong> Users may submit one prediction per round before the
                server-enforced deadline. Automated abuse or tampering results in account suspension.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
