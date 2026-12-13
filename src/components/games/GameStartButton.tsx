import { ReactNode } from 'react';

interface GameStartButtonProps {
  label: string;
  loading?: boolean;
  disabled?: boolean;
  icon?: ReactNode;
  onClick: () => void;
  variant?: 'gold' | 'emerald' | 'violet';
}

export function GameStartButton({
  label,
  loading = false,
  disabled = false,
  icon,
  onClick,
  variant = 'gold',
}: GameStartButtonProps) {
  const classes = {
    gold: 'from-amber-400 via-amber-500 to-orange-500 text-slate-950 shadow-amber-500/25',
    emerald: 'from-emerald-400 to-teal-500 text-slate-950 shadow-emerald-500/25',
    violet: 'from-violet-500 to-purple-600 text-white shadow-violet-500/25',
  }[variant];

  return (
    <button
      type="button"
      disabled={disabled || loading}
      onClick={onClick}
      className={`inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r px-6 py-3.5 text-sm font-extrabold shadow-xl hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed transition-all cursor-pointer ${classes}`}
    >
      {icon}
      <span>{loading ? 'Processing...' : label}</span>
    </button>
  );
}
