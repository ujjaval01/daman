interface StatItem {
  label: string;
  value: string;
}

export function GameStatisticsCard({ stats }: { stats: StatItem[] }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
      {stats.map((s) => (
        <div key={s.label} className="glass-card rounded-2xl p-4">
          <p className="text-[11px] text-slate-400">{s.label}</p>
          <p className="font-mono text-lg font-extrabold text-white mt-1">{s.value}</p>
        </div>
      ))}
    </div>
  );
}
