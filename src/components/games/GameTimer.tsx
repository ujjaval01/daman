import { Clock } from 'lucide-react';
import { formatTimeRemaining } from '../../utils/format';

interface GameTimerProps {
  seconds: number;
  label?: string;
  urgentBelow?: number;
}

export function GameTimer({ seconds, label = 'Timer', urgentBelow = 0 }: GameTimerProps) {
  const isUrgent = urgentBelow > 0 && seconds > 0 && seconds <= urgentBelow;
  return (
    <div className="inline-flex items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-900/80 px-3.5 py-2">
      <Clock className={`h-4 w-4 ${isUrgent ? 'text-rose-400' : 'text-amber-400'}`} />
      <div className="leading-tight">
        <p className="text-[10px] uppercase tracking-wider text-slate-400">{label}</p>
        <p className={`font-mono text-sm font-extrabold ${isUrgent ? 'text-rose-300' : 'text-white'}`}>
          {formatTimeRemaining(seconds)}
        </p>
      </div>
    </div>
  );
}
