import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Brain,
  Dices,
  Disc3,
  Flame,
  Gamepad2,
  Grid3X3,
  Hash,
  Info,
  Palette,
  Scale,
  Search,
  Sparkles,
  Ticket,
  Zap,
} from 'lucide-react';
import { Layout } from '../../../components/Layout';
import { GameBalanceCard } from '../../../components/games/GameBalanceCard';
import { GameCard } from '../../../components/games/GameCard';
import { GameInstructionsModal } from '../../../components/games/GameInstructionsModal';
import { GameEmptyState } from '../../../components/games/GameStates';
import { getLocalHighScores } from '../../../services/gamesApi';
import { useAuthStore } from '../../../store/useAuthStore';
import type { GameCategory, LobbyGameItem } from '../../../types/games';

const CATEGORIES: GameCategory[] = [
  'All Games',
  'Lucky Games',
  'Prediction Games',
  'Skill Games',
  'Puzzle Games',
];

const RECENT_KEY = 'chromix_recent_games';

export const ALL_LOBBY_GAMES: LobbyGameItem[] = [
  {
    id: 'colour',
    title: 'Colour Prediction',
    description: 'Predict Red, Green, or Violet in 60-second server-synced rounds.',
    category: 'Prediction Games',
    route: '/games/colour',
    badge: 'Live',
    accent: 'from-rose-500/20 via-violet-500/15 to-emerald-500/20 border-violet-500/30',
  },
  {
    id: 'big-small',
    title: 'Big / Small Arena',
    description: 'Call Small (0–4) or Big (5–9) before the selection window locks.',
    category: 'Prediction Games',
    route: '/games/big-small',
    badge: 'Popular',
    accent: 'from-sky-500/20 to-amber-500/15 border-sky-500/30',
  },
  {
    id: 'number',
    title: 'Number Prediction',
    description: 'Pinpoint the exact winning digit from 0 through 9.',
    category: 'Prediction Games',
    route: '/games/number',
    badge: 'Live',
    accent: 'from-emerald-500/20 to-teal-500/15 border-emerald-500/30',
  },
  {
    id: 'lucky-spin',
    title: 'Lucky Spin',
    description: 'Spin the 8-segment prize wheel for free daily entertainment drops.',
    category: 'Lucky Games',
    route: '/games/lucky-spin',
    badge: 'New',
    accent: 'from-amber-500/20 via-rose-500/15 to-violet-500/20 border-amber-500/30',
  },
  {
    id: 'scratch-card',
    title: 'Scratch Card',
    description: 'Scratch the metallic foil surface with touch or mouse to reveal symbols.',
    category: 'Lucky Games',
    route: '/games/scratch-card',
    badge: 'New',
    accent: 'from-emerald-500/20 to-amber-500/15 border-emerald-500/30',
  },
  {
    id: 'lucky-draw',
    title: 'Free Lucky Draw',
    description: 'Claim a free digital ticket and join the hourly entertainment draw.',
    category: 'Lucky Games',
    route: '/games/lucky-draw',
    badge: 'New',
    accent: 'from-violet-500/20 to-fuchsia-500/15 border-violet-500/30',
  },
  {
    id: 'dice',
    title: 'Dice Prediction',
    description: 'Predict Odd/Even and High/Low before rolling the 3D die.',
    category: 'Prediction Games',
    route: '/games/dice',
    badge: 'Popular',
    accent: 'from-rose-500/20 to-orange-500/15 border-rose-500/30',
  },
  {
    id: 'reaction',
    title: 'Reaction Challenge',
    description: 'Test your reflexes in milliseconds with precision timing.',
    category: 'Skill Games',
    route: '/games/reaction',
    badge: 'New',
    accent: 'from-cyan-500/20 to-blue-500/15 border-cyan-500/30',
  },
  {
    id: 'memory-match',
    title: 'Memory Match',
    description: 'Flip cards and match pairs across Easy, Medium, and Hard grids.',
    category: 'Puzzle Games',
    route: '/games/memory-match',
    badge: 'New',
    accent: 'from-indigo-500/20 to-violet-500/15 border-indigo-500/30',
  },
  {
    id: 'number-puzzle',
    title: 'Number Puzzle',
    description: 'Slide numbered tiles into order on solvable 3×3 or 4×4 boards.',
    category: 'Puzzle Games',
    route: '/games/number-puzzle',
    badge: 'New',
    accent: 'from-teal-500/20 to-emerald-500/15 border-teal-500/30',
  },
];

function getGameIcon(id: string) {
  const cls = 'h-5 w-5 text-amber-400';
  switch (id) {
    case 'colour':
      return <Palette className={cls} />;
    case 'big-small':
      return <Scale className={cls} />;
    case 'number':
      return <Hash className={cls} />;
    case 'lucky-spin':
      return <Disc3 className={cls} />;
    case 'scratch-card':
      return <Sparkles className={cls} />;
    case 'lucky-draw':
      return <Ticket className={cls} />;
    case 'dice':
      return <Dices className={cls} />;
    case 'reaction':
      return <Zap className={cls} />;
    case 'memory-match':
      return <Brain className={cls} />;
    case 'number-puzzle':
      return <Grid3X3 className={cls} />;
    default:
      return <Gamepad2 className={cls} />;
  }
}

export function GamesLobbyPage() {
  const user = useAuthStore((s) => s.user);
  const [category, setCategory] = useState<GameCategory>('All Games');
  const [search, setSearch] = useState('');
  const [showInfo, setShowInfo] = useState(false);

  const highScores = useMemo(() => getLocalHighScores(), []);
  const [recentIds, setRecentIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
    } catch {
      return [];
    }
  });

  const handlePlay = (gameId: string) => {
    const next = [gameId, ...recentIds.filter((id) => id !== gameId)].slice(0, 4);
    setRecentIds(next);
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ALL_LOBBY_GAMES.filter((g) => {
      const catOk = category === 'All Games' || g.category === category;
      const searchOk =
        !q ||
        g.title.toLowerCase().includes(q) ||
        g.description.toLowerCase().includes(q) ||
        g.category.toLowerCase().includes(q);
      return catOk && searchOk;
    });
  }, [category, search]);

  const recentGames = useMemo(
    () =>
      recentIds
        .map((id) => ALL_LOBBY_GAMES.find((g) => g.id === id))
        .filter((g): g is LobbyGameItem => Boolean(g)),
    [recentIds]
  );

  return (
    <Layout>
      <div className="space-y-6">
        {/* Heading & Rules */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-amber-400">
              Free-to-Play Arcade
            </p>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white">Explore Games</h1>
          </div>
          <button
            type="button"
            onClick={() => setShowInfo(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/80 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-amber-400/50 cursor-pointer"
          >
            <Info className="h-4 w-4 text-amber-400" />
            Platform Rules
          </button>
        </div>

        {/* Balance Card */}
        {user && <GameBalanceCard balance={user.totalScore} />}

        {/* Featured Spotlight */}
        <section className="rounded-3xl border border-amber-400/30 bg-gradient-to-r from-rose-600/20 via-[#171E34] to-amber-500/20 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/20 border border-amber-400/40 px-3 py-0.5 text-[11px] font-bold text-amber-300">
              <Flame className="h-3.5 w-3.5" />
              Featured Arena
            </span>
            <h2 className="text-xl sm:text-2xl font-extrabold text-white">
              Lucky Spin &amp; WinGo Prediction
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 max-w-xl">
              Try all 7 new skill, puzzle, and lucky games alongside live 60-second prediction rounds —
              100% free virtual coins with zero wagering.
            </p>
          </div>
          <Link
            to="/games/lucky-spin"
            onClick={() => handlePlay('lucky-spin')}
            className="shrink-0 inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 px-6 py-3 text-sm font-extrabold text-slate-950 shadow-lg hover:brightness-110 transition-all"
          >
            <Disc3 className="h-4 w-4" />
            Try Lucky Spin
          </Link>
        </section>

        {/* Recently Played */}
        {recentGames.length > 0 && (
          <section className="space-y-2.5">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-400">
              Recently Played
            </h2>
            <div className="flex flex-wrap gap-2.5">
              {recentGames.map((g) => (
                <Link
                  key={g.id}
                  to={g.route}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/75 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-amber-400/50 transition-colors"
                >
                  {getGameIcon(g.id)}
                  <span>{g.title}</span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Search & Category Filter */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold transition-all cursor-pointer ${
                  category === cat
                    ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 shadow'
                    : 'border border-slate-800 bg-slate-900/70 text-slate-400 hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search games..."
              className="w-full rounded-xl border border-slate-800 bg-slate-900/90 pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
            />
          </div>
        </div>

        {/* Games Grid */}
        {filtered.length === 0 ? (
          <GameEmptyState message="No games match your search or category filter." />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((game) => (
              <GameCard
                key={game.id}
                game={game}
                icon={getGameIcon(game.id)}
                highScore={highScores[game.id]}
                onPlay={handlePlay}
              />
            ))}
          </div>
        )}
      </div>

      <GameInstructionsModal
        open={showInfo}
        title="Daman Free Arcade"
        rules={[
          'All games are 100% free-to-play for entertainment only.',
          'No real-money deposits, withdrawals, or cash-convertible prizes exist.',
          'Prediction Games sync with the live Cloudflare Worker + D1 backend.',
          'Skill, Puzzle, and Lucky UI previews track local personal bests until backend reward hooks are enabled.',
        ]}
        onClose={() => setShowInfo(false)}
      />
    </Layout>
  );
}
