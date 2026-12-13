import { Link } from 'react-router-dom';

interface BrandLogoProps {
  to?: string;
  compact?: boolean;
}

export function BrandLogo({ to = '/', compact = false }: BrandLogoProps) {
  return (
    <Link to={to} className="inline-flex items-center gap-2.5 group focus:outline-none">
      <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-[#131C31] border border-amber-400/35 shadow-md group-hover:border-amber-400/70 transition-colors">
        <svg viewBox="0 0 48 48" className="h-7 w-7" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="blGold" x1="6" y1="6" x2="42" y2="42" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FDE68A" />
              <stop offset="50%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#D97706" />
            </linearGradient>
            <linearGradient id="blSpec" x1="12" y1="12" x2="36" y2="36" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#F43F5E" />
              <stop offset="50%" stopColor="#8B5CF6" />
              <stop offset="100%" stopColor="#10B981" />
            </linearGradient>
          </defs>
          <polygon
            points="24,4 42,14 42,34 24,44 6,34 6,14"
            fill="#0F172A"
            stroke="url(#blGold)"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <polygon
            points="24,11 36,18 36,30 24,37 12,30 12,18"
            fill="url(#blSpec)"
            fillOpacity="0.28"
            stroke="url(#blSpec)"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <circle cx="24" cy="24" r="4.5" fill="url(#blGold)" />
        </svg>
      </div>
      {!compact && (
        <div className="flex flex-col leading-none">
          <span className="text-lg font-extrabold tracking-tight text-white">
            Daman<span className="text-rose-400">.</span><span className="text-amber-400 text-xs font-bold ml-1">PLAY</span>
          </span>
          <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">
            Free Arena
          </span>
        </div>
      )}
    </Link>
  );
}
