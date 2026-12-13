import { ShieldCheck } from 'lucide-react';
import { CoinBadge } from '../CoinBadge';

interface GameBalanceCardProps {
  balance: number;
  note?: string;
}

export function GameBalanceCard({
  balance,
  note = 'Free-to-Play Virtual Coins • Zero Monetary Value',
}: GameBalanceCardProps) {
  return (
    <div className="glass-card rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2 text-xs text-slate-400">
        <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
        <span>{note}</span>
      </div>
      <CoinBadge amount={balance} size="md" showLabel />
    </div>
  );
}
