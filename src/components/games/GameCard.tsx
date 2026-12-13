import { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Trophy } from 'lucide-react';
import type { LobbyGameItem } from '../../types/games';

interface GameCardProps {
  game: LobbyGameItem;
  icon: ReactNode;
  highScore?: string;
  onPlay?: (gameId: string) => void;
}

export function GameCard({ game, icon, highScore, onPlay }: GameCardProps) {
  const badgeClasses =
    game.badge === 'Live'
      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
      : game.badge === 'Popular'
      ? 'bg-rose-500/15 text-rose-300 border-rose-500/35'
      : 'bg-violet-500/15 text-violet-300 border-violet-500/35';

  return (
    <div
      className={`glass-card rounded-2xl p-5 flex flex-col justify-between bg-gradient-to-br ${game.accent} hover:scale-[1.01] transition-transform`}
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="h-11 w-11 rounded-xl bg-slate-900/85 border border-white/10 flex items-center justify-center shrink-0">
            {icon}
          </div>
          <div className="flex items-center gap-1.5">
            {game.badge && (
              <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${badgeClasses}`}>
                {game.badge}
              </span>
            )}
          </div>
        </div>

        <p className="mt-3 text-[11px] font-semibold uppercase tracking-wider text-amber-300/85">
          {game.category}
        </p>
        <h3 className="text-lg font-extrabold text-white mt-0.5">{game.title}</h3>
        <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">{game.description}</p>
      </div>

      <div className="mt-5 pt-3 border-t border-white/10 flex items-center justify-between gap-2">
        {highScore ? (
          <span className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-amber-300">
            <Trophy className="h-3.5 w-3.5" />
            {highScore}
          </span>
        ) : (
          <span className="text-[11px] text-slate-400">Free-to-Play</span>
        )}

        <Link
          to={game.route}
          onClick={() => onPlay?.(game.id)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-3.5 py-2 text-xs font-extrabold text-slate-950 shadow hover:brightness-110 transition-all"
        >
          Play Now
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}
