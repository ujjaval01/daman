import { ReactNode } from 'react';
import { Sparkles, X } from 'lucide-react';

interface GameResultModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  highlight?: string;
  badge?: string;
  onClose: () => void;
  actionLabel?: string;
  onAction?: () => void;
  children?: ReactNode;
}

export function GameResultModal({
  open,
  title,
  subtitle,
  highlight,
  badge = 'Free Entertainment Preview',
  onClose,
  actionLabel = 'Play Again',
  onAction,
  children,
}: GameResultModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="glass-card rounded-3xl max-w-md w-full p-6 text-center space-y-4 animate-float-up relative">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:text-white cursor-pointer"
          aria-label="Close modal"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mx-auto h-14 w-14 rounded-2xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center gold-glow">
          <Sparkles className="h-7 w-7 text-amber-300" />
        </div>

        <span className="inline-block rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
          {badge}
        </span>

        <div>
          <h3 className="text-xl font-extrabold text-white">{title}</h3>
          {subtitle && <p className="text-xs sm:text-sm text-slate-400 mt-1">{subtitle}</p>}
        </div>

        {highlight && (
          <div className="rounded-2xl border border-amber-400/30 bg-amber-500/10 py-3 px-4 font-mono text-2xl font-extrabold text-amber-300">
            {highlight}
          </div>
        )}

        {children}

        <div className="flex gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl border border-slate-700 bg-slate-800/80 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer"
          >
            Close
          </button>
          {onAction && (
            <button
              type="button"
              onClick={onAction}
              className="flex-1 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 py-2.5 text-sm font-bold text-slate-950 hover:brightness-110 cursor-pointer"
            >
              {actionLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
