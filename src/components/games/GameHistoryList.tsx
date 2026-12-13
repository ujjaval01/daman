import { ReactNode } from 'react';
import { GameEmptyState } from './GameStates';

export interface HistoryItem {
  id: string;
  primary: string;
  secondary: string;
  badge: string;
  badgeTone?: 'win' | 'neutral' | 'loss';
}

interface GameHistoryListProps {
  title?: string;
  items: HistoryItem[];
  emptyMessage?: string;
  rightSlot?: ReactNode;
}

export function GameHistoryList({
  title = 'Recent Activity',
  items,
  emptyMessage = 'No attempts recorded yet.',
  rightSlot,
}: GameHistoryListProps) {
  const toneClass = (tone?: 'win' | 'neutral' | 'loss') => {
    if (tone === 'win') return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
    if (tone === 'loss') return 'bg-rose-500/15 text-rose-300 border-rose-500/30';
    return 'bg-slate-800 text-slate-300 border-slate-700';
  };

  return (
    <div className="glass-card rounded-2xl p-5 space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="font-bold text-white">{title}</h2>
        {rightSlot}
      </div>
      {items.length === 0 ? (
        <GameEmptyState message={emptyMessage} />
      ) : (
        <div className="divide-y divide-slate-800/70">
          {items.map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-3 py-2.5 text-xs sm:text-sm">
              <div>
                <p className="font-semibold text-slate-200">{item.primary}</p>
                <p className="text-[11px] text-slate-400">{item.secondary}</p>
              </div>
              <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${toneClass(item.badgeTone)}`}>
                {item.badge}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
