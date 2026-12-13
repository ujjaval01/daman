import { ShieldCheck } from 'lucide-react';

export function DisclaimerBanner({ compact = false }: { compact?: boolean }) {
  if (compact) {
    return (
      <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400 py-2 px-3 bg-slate-900/60 border-t border-slate-800/80 text-center">
        <ShieldCheck className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
        <span>
          100% Free-to-Play Entertainment • Virtual Coins have zero monetary value • No real-money wagering
        </span>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-4 py-3 text-xs text-slate-300 flex items-start sm:items-center gap-3">
      <ShieldCheck className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5 sm:mt-0" />
      <p>
        <strong className="text-emerald-300 font-semibold">Free-to-Play Entertainment Platform:</strong>{' '}
        Aurex Coins are virtual entertainment points only. They cannot be purchased, sold, transferred, or redeemed for cash or prizes.
      </p>
    </div>
  );
}
