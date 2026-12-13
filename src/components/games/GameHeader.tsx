import { Link } from 'react-router-dom';
import { ArrowLeft, Info } from 'lucide-react';

interface GameHeaderProps {
  title: string;
  subtitle?: string;
  category: string;
  onOpenInstructions?: () => void;
}

export function GameHeader({ title, subtitle, category, onOpenInstructions }: GameHeaderProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <Link
          to="/games"
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-900/80 text-slate-300 hover:text-white hover:border-amber-400/50 transition-colors"
          aria-label="Back to Games Lobby"
          title="Back to Games"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded-full border border-amber-400/30 bg-amber-500/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
              {category}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-white mt-0.5">{title}</h1>
          {subtitle && <p className="text-xs text-slate-400">{subtitle}</p>}
        </div>
      </div>

      {onOpenInstructions && (
        <button
          type="button"
          onClick={onOpenInstructions}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/80 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-amber-400/50 cursor-pointer"
        >
          <Info className="h-4 w-4 text-amber-400" />
          Rules
        </button>
      )}
    </div>
  );
}
