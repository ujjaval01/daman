import { Coins } from 'lucide-react';
import { formatCoins } from '../utils/format';

interface CoinBadgeProps {
  amount: number;
  size?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
}

export function CoinBadge({ amount, size = 'md', showLabel = false }: CoinBadgeProps) {
  const sizeClasses = {
    sm: 'px-2.5 py-1 text-xs gap-1.5',
    md: 'px-3.5 py-1.5 text-sm gap-2',
    lg: 'px-4 py-2 text-base gap-2.5',
  }[size];

  return (
    <div
      className={`inline-flex items-center rounded-full bg-gradient-to-r from-amber-500/20 via-yellow-500/15 to-amber-600/20 border border-amber-400/40 text-amber-200 font-mono font-bold shadow-sm ${sizeClasses}`}
      title="Virtual Entertainment Coins (No Monetary Value)"
    >
      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-br from-amber-300 to-amber-600 text-slate-950 shadow-inner">
        <Coins className="h-3.5 w-3.5 stroke-[2.5]" />
      </span>
      <span>{formatCoins(amount)}</span>
      {showLabel && <span className="text-[11px] font-sans font-semibold text-amber-300/80 uppercase">AC</span>}
    </div>
  );
}
