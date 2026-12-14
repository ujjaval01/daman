import { Coins } from 'lucide-react';
import { formatCoins } from '../../utils/format';

const PRESETS = [10, 20, 50, 100];

interface GameStakeSelectorProps {
  stake: number;
  onChange: (value: number) => void;
  balance: number;
  disabled?: boolean;
  multiplierHint?: string;
}

export function GameStakeSelector({
  stake,
  onChange,
  balance,
  disabled = false,
  multiplierHint = '0x on miss • 1x–5x on win',
}: GameStakeSelectorProps) {
  const insufficient = stake > balance;

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Coins className="h-4 w-4 text-amber-400" />
          <span className="text-xs font-bold uppercase tracking-wider text-slate-200">
            Select Entry (AC)
          </span>
        </div>
        <span className="text-[11px] font-semibold text-amber-300/90">{multiplierHint}</span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {PRESETS.map((amt) => (
          <button
            key={amt}
            type="button"
            disabled={disabled}
            onClick={() => onChange(amt)}
            className={`rounded-xl px-3.5 py-2 font-mono text-xs font-extrabold transition-all cursor-pointer disabled:opacity-45 ${
              stake === amt
                ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 shadow'
                : 'border border-slate-700 bg-slate-800/80 text-slate-200 hover:border-amber-400/50'
            }`}
          >
            {amt} AC
          </button>
        ))}

        <div className="flex items-center gap-1.5 ml-auto">
          <span className="text-[11px] text-slate-400">Custom:</span>
          <input
            type="number"
            min={5}
            max={5000}
            step={5}
            disabled={disabled}
            value={stake}
            onChange={(e) => {
              const v = Math.max(5, Math.min(5000, Math.round(Number(e.target.value) || 5)));
              onChange(v);
            }}
            className="w-20 rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs font-bold text-amber-300 focus:border-amber-400 focus:outline-none"
          />
        </div>
      </div>

      {insufficient && (
        <p className="text-xs font-semibold text-rose-400">
          Insufficient balance ({formatCoins(balance)} AC available). Lower your entry or claim Daily Rewards.
        </p>
      )}
    </div>
  );
}
