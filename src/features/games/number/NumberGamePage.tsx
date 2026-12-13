import { GameShell } from '../GameShell';
import { getNumberBallClasses } from '../../../utils/format';

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

export function NumberGamePage() {
  return (
    <GameShell
      gameType="number"
      title="Number Prediction (0–9)"
      instructions={[
        'Select any single digit from 0 to 9 before the selection window closes.',
        'The server generates one cryptographically secure digit at the end of the round.',
        'Matching the exact digit awards +10 Aurex Coins and increments your streak.',
      ]}
    >
      {({ isSelectionOpen, isSubmitting, selectedOption, onSelect }) => (
        <div className="space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Pick Your Winning Digit
          </p>
          <div className="grid grid-cols-5 gap-3 sm:gap-4">
            {DIGITS.map((digit) => {
              const isSelected = selectedOption === String(digit);
              return (
                <button
                  key={digit}
                  type="button"
                  disabled={!isSelectionOpen || isSubmitting}
                  onClick={() => onSelect(String(digit))}
                  className={`group flex flex-col items-center justify-center rounded-2xl border border-slate-700/80 bg-slate-900/80 py-4 sm:py-5 transition-all cursor-pointer disabled:cursor-not-allowed ${
                    isSelected
                      ? 'ring-4 ring-amber-400 border-amber-400 bg-amber-500/15 scale-105'
                      : selectedOption || !isSelectionOpen
                      ? 'opacity-45'
                      : 'hover:border-amber-400/60 hover:bg-slate-800'
                  }`}
                >
                  <span
                    className={`flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-full bg-gradient-to-br ${getNumberBallClasses(
                      digit
                    )} font-mono text-xl font-extrabold text-white ring-2 shadow-lg`}
                  >
                    {digit}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </GameShell>
  );
}
