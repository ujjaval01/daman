import { Link } from 'react-router-dom';
import { Trophy } from 'lucide-react';
import type { LobbyGameItem } from '../../types/games';

interface GameCardProps {
  game: LobbyGameItem;
  highScore?: string;
  featured?: boolean;
  onPlay?: (gameId: string) => void;
}

export function GameCard({ game, highScore, featured = false, onPlay }: GameCardProps) {
  const badgeClasses =
    game.badge === 'Live'
      ? 'bg-emerald-500/90 text-slate-950'
      : game.badge === 'Popular'
      ? 'bg-rose-500/90 text-white'
      : 'bg-amber-400/95 text-slate-950';

  return (
    <Link
      to={game.route}
      onClick={() => onPlay?.(game.id)}
      className={`group relative block overflow-hidden rounded-2xl border border-slate-800/80 bg-[#0D1426] shadow-xl hover:border-amber-400/60 hover:scale-[1.02] active:scale-[0.99] transition-all duration-200 ${
        featured ? 'aspect-[4/3] sm:aspect-[16/10]' : 'aspect-[4/5]'
      }`}
    >
      {/* Artwork (~85–90% visual focus) */}
      <img
        src={game.thumbnail}
        alt={game.title}
        loading="lazy"
        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
      />

      {/* Top Badges */}
      <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2 pointer-events-none">
        {game.badge ? (
          <span
            className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider shadow-md ${badgeClasses}`}
          >
            {game.badge}
          </span>
        ) : (
          <span />
        )}
        {highScore && (
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-950/80 backdrop-blur-md border border-amber-400/40 px-2 py-0.5 text-[10px] font-mono font-bold text-amber-300">
            <Trophy className="h-2.5 w-2.5" />
            {highScore}
          </span>
        )}
      </div>

      {/* Subtle Bottom Gradient Overlay with Title & Category */}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#060913] via-[#060913]/80 to-transparent pt-10 pb-3 px-3.5">
        <p className="text-[10px] font-bold uppercase tracking-wider text-amber-300/90 truncate">
          {game.category.replace(' Games', '')}
        </p>
        <h3
          className={`font-extrabold text-white leading-tight truncate ${
            featured ? 'text-base sm:text-lg' : 'text-sm sm:text-base'
          }`}
        >
          {game.title}
        </h3>
      </div>
    </Link>
  );
}
