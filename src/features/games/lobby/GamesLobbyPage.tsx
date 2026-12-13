import { useMemo, useState } from 'react';
import { Flame, Info, Search, Sparkles, Star } from 'lucide-react';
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
    thumbnail: '/assets/games/colour-prediction.webp',
    badge: 'Live',
    featured: true,
    popular: true,
    accent: '',
  },
  {
    id: 'lucky-spin',
    title: 'Lucky Spin',
    description: 'Spin the 8-segment prize wheel for free daily entertainment drops.',
    category: 'Lucky Games',
    route: '/games/lucky-spin',
    thumbnail: '/assets/games/lucky-spin.webp',
    badge: 'New',
    featured: true,
    popular: true,
    accent: '',
  },
  {
    id: 'dice',
    title: 'Dice Prediction',
    description: 'Predict Odd/Even and High/Low before rolling the 3D die.',
    category: 'Prediction Games',
    route: '/games/dice',
    thumbnail: '/assets/games/dice-game.webp',
    badge: 'Popular',
    featured: true,
    popular: true,
    accent: '',
  },
  {
    id: 'scratch-card',
    title: 'Scratch Card',
    description: 'Scratch the metallic foil surface with touch or mouse to reveal symbols.',
    category: 'Lucky Games',
    route: '/games/scratch-card',
    thumbnail: '/assets/games/scratch-card.webp',
    badge: 'New',
    popular: true,
    accent: '',
  },
  {
    id: 'lucky-draw',
    title: 'Free Lucky Draw',
    description: 'Claim a free digital ticket and join the hourly entertainment draw.',
    category: 'Lucky Games',
    route: '/games/lucky-draw',
    thumbnail: '/assets/games/lucky-draw.webp',
    badge: 'New',
    accent: '',
  },
  {
    id: 'big-small',
    title: 'Big / Small Arena',
    description: 'Call Small (0–4) or Big (5–9) before the selection window locks.',
    category: 'Prediction Games',
    route: '/games/big-small',
    thumbnail: '/assets/games/big-small.webp',
    badge: 'Popular',
    popular: true,
    accent: '',
  },
  {
    id: 'number',
    title: 'Number Prediction',
    description: 'Pinpoint the exact winning digit from 0 through 9.',
    category: 'Prediction Games',
    route: '/games/number',
    thumbnail: '/assets/games/number-prediction.webp',
    badge: 'Live',
    accent: '',
  },
  {
    id: 'reaction',
    title: 'Reaction Challenge',
    description: 'Test your reflexes in milliseconds with precision timing.',
    category: 'Skill Games',
    route: '/games/reaction',
    thumbnail: '/assets/games/reaction-challenge.webp',
    badge: 'New',
    accent: '',
  },
  {
    id: 'memory-match',
    title: 'Memory Match',
    description: 'Flip cards and match pairs across Easy, Medium, and Hard grids.',
    category: 'Puzzle Games',
    route: '/games/memory-match',
    thumbnail: '/assets/games/memory-match.webp',
    badge: 'New',
    accent: '',
  },
  {
    id: 'number-puzzle',
    title: 'Number Puzzle',
    description: 'Slide numbered tiles into order on solvable 3×3 or 4×4 boards.',
    category: 'Puzzle Games',
    route: '/games/number-puzzle',
    thumbnail: '/assets/games/number-puzzle.webp',
    badge: 'New',
    accent: '',
  },
];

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
    const next = [gameId, ...recentIds.filter((id) => id !== gameId)].slice(0, 5);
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
        g.category.toLowerCase().includes(q);
      return catOk && searchOk;
    });
  }, [category, search]);

  const featuredGames = useMemo(() => ALL_LOBBY_GAMES.filter((g) => g.featured), []);
  const popularGames = useMemo(() => ALL_LOBBY_GAMES.filter((g) => g.popular), []);
  const luckyGames = useMemo(
    () => ALL_LOBBY_GAMES.filter((g) => g.category === 'Lucky Games'),
    []
  );
  const skillGames = useMemo(
    () => ALL_LOBBY_GAMES.filter((g) => g.category === 'Skill Games'),
    []
  );
  const puzzleGames = useMemo(
    () => ALL_LOBBY_GAMES.filter((g) => g.category === 'Puzzle Games'),
    []
  );
  const recentGames = useMemo(
    () =>
      recentIds
        .map((id) => ALL_LOBBY_GAMES.find((g) => g.id === id))
        .filter((g): g is LobbyGameItem => Boolean(g)),
    [recentIds]
  );

  const showSectionedLobby = category === 'All Games' && search.trim() === '';
  const standardGridClass = 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3.5 sm:gap-4';

  return (
    <Layout>
      <div className="space-y-7">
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
            Rules
          </button>
        </div>

        {/* Balance Card */}
        {user && <GameBalanceCard balance={user.totalScore} />}

        {/* Search & Category Tabs */}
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

        {showSectionedLobby ? (
          <div className="space-y-8">
            {/* Featured Games (Larger Artwork Cards) */}
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <Star className="h-4 w-4 text-amber-400" />
                <h2 className="text-lg font-extrabold text-white">Featured Games</h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {featuredGames.map((game) => (
                  <GameCard
                    key={game.id}
                    game={game}
                    featured
                    highScore={highScores[game.id]}
                    onPlay={handlePlay}
                  />
                ))}
              </div>
            </section>

            {/* Recently Played */}
            {recentGames.length > 0 && (
              <section className="space-y-3">
                <h2 className="text-lg font-extrabold text-white">Recently Played</h2>
                <div className={standardGridClass}>
                  {recentGames.map((game) => (
                    <GameCard
                      key={`recent-${game.id}`}
                      game={game}
                      highScore={highScores[game.id]}
                      onPlay={handlePlay}
                    />
                  ))}
                </div>
              </section>
            )}

            {/* Popular Games */}
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <Flame className="h-4 w-4 text-rose-400" />
                <h2 className="text-lg font-extrabold text-white">Popular Games</h2>
              </div>
              <div className={standardGridClass}>
                {popularGames.map((game) => (
                  <GameCard
                    key={`pop-${game.id}`}
                    game={game}
                    highScore={highScores[game.id]}
                    onPlay={handlePlay}
                  />
                ))}
              </div>
            </section>

            {/* Lucky Games */}
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-amber-400" />
                <h2 className="text-lg font-extrabold text-white">Lucky Games</h2>
              </div>
              <div className={standardGridClass}>
                {luckyGames.map((game) => (
                  <GameCard
                    key={`lucky-${game.id}`}
                    game={game}
                    highScore={highScores[game.id]}
                    onPlay={handlePlay}
                  />
                ))}
              </div>
            </section>

            {/* Skill & Puzzle Games */}
            <section className="space-y-3">
              <h2 className="text-lg font-extrabold text-white">Skill &amp; Puzzle Games</h2>
              <div className={standardGridClass}>
                {[...skillGames, ...puzzleGames].map((game) => (
                  <GameCard
                    key={`sp-${game.id}`}
                    game={game}
                    highScore={highScores[game.id]}
                    onPlay={handlePlay}
                  />
                ))}
              </div>
            </section>

            {/* All Games */}
            <section className="space-y-3">
              <h2 className="text-lg font-extrabold text-white">All Games</h2>
              <div className={standardGridClass}>
                {ALL_LOBBY_GAMES.map((game) => (
                  <GameCard
                    key={`all-${game.id}`}
                    game={game}
                    highScore={highScores[game.id]}
                    onPlay={handlePlay}
                  />
                ))}
              </div>
            </section>
          </div>
        ) : filtered.length === 0 ? (
          <GameEmptyState message="No games match your search or category filter." />
        ) : (
          <div className={standardGridClass}>
            {filtered.map((game) => (
              <GameCard
                key={game.id}
                game={game}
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
