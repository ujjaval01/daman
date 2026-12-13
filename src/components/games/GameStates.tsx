import { AlertTriangle, Inbox } from 'lucide-react';

export function GameLoadingState({ message = 'Loading game arena...' }: { message?: string }) {
  return (
    <div className="py-10 flex flex-col items-center justify-center gap-3 text-slate-400">
      <div className="h-8 w-8 rounded-full border-2 border-amber-400 border-t-transparent animate-spin" />
      <p className="text-xs sm:text-sm font-medium">{message}</p>
    </div>
  );
}

export function GameEmptyState({ message = 'Nothing recorded yet.' }: { message?: string }) {
  return (
    <div className="py-8 flex flex-col items-center justify-center gap-2 text-slate-400 text-center">
      <Inbox className="h-6 w-6 text-slate-500" />
      <p className="text-xs sm:text-sm">{message}</p>
    </div>
  );
}

export function GameErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 flex items-center justify-between gap-3 text-xs sm:text-sm text-rose-200">
      <div className="flex items-center gap-2">
        <AlertTriangle className="h-4 w-4 text-rose-400 shrink-0" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="rounded-lg border border-rose-400/40 px-3 py-1 text-xs font-semibold hover:bg-rose-500/20 cursor-pointer"
        >
          Retry
        </button>
      )}
    </div>
  );
}
