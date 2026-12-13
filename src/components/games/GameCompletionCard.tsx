import { Trophy } from 'lucide-react';

interface GameCompletionCardProps {
  title: string;
  subtitle: string;
  stats: Array<{ label: string; value: string }>;
  onRestart: () => void;
  restartLabel?: string;
}

export function GameCompletionCard({
  title,
  subtitle,
  stats,
  onRestart,
  restartLabel = 'Play Again',
}: GameCompletionCardProps) {
  return (
    <div className="glass-card rounded-3xl border-emerald-500/35 bg-gradient-to-br from-emerald-500/15 via-slate-900 to-amber-500/10 p-6 text-center space-y-4 animate-float-up">
      <div className="mx-auto h-12 w-12 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center">
        <Trophy className="h-6 w-6 text-emerald-300" />
      </div>
      <div>
        <h3 className="text-xl font-extrabold text-white">{title}</h3>
        <p className="text-xs sm:text-sm text-slate-300 mt-1">{subtitle}</p>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-1">
        {stats.map((s) => (
          <div key={s.label} className="rounded-xl bg-slate-900/80 border border-slate-800 p-3">
            <p className="text-[11px] text-slate-400">{s.label}</p>
            <p className="font-mono text-base font-extrabold text-amber-300 mt-0.5">{s.value}</p>
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={onRestart}
        className="rounded-xl bg-gradient-to-r from-emerald-400 to-teal-500 px-6 py-2.5 text-sm font-bold text-slate-950 hover:brightness-110 cursor-pointer"
      >
        {restartLabel}
      </button>
    </div>
  );
}
