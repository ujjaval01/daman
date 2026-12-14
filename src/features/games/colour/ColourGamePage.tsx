import { GameShell } from '../GameShell';

const COLOUR_OPTIONS = [
  {
    id: 'red',
    label: 'Red',
    numbers: '2, 4, 6, 8',
    classes:
      'from-rose-500 to-red-700 border-rose-400/50 hover:brightness-110 red-glow',
    ring: 'ring-rose-300',
  },
  {
    id: 'violet',
    label: 'Violet',
    numbers: '0, 5',
    classes:
      'from-violet-500 to-purple-700 border-violet-400/50 hover:brightness-110 violet-glow',
    ring: 'ring-violet-300',
  },
  {
    id: 'green',
    label: 'Green',
    numbers: '1, 3, 7, 9',
    classes:
      'from-emerald-500 to-green-700 border-emerald-400/50 hover:brightness-110 green-glow',
    ring: 'ring-emerald-300',
  },
];

export function ColourGamePage() {
  return (
    <GameShell
      gameType="colour"
      title="Colour Prediction"
      instructions={[
        'Each 60-second round draws one cryptographically random number from 0 to 9.',
        'Red covers 2, 4, 6, 8. Green covers 1, 3, 7, 9. Violet covers 0 and 5.',
        'You may submit one prediction per round before the 45-second selection window closes.',
        'Correct predictions award +10 Aurex Coins. Incorrect predictions cost 0 coins.',
      ]}
    >
      {({ isSelectionOpen, isSubmitting, selectedOption, onSelect }) => (
        <div className="space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Select a Colour
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {COLOUR_OPTIONS.map((opt) => {
              const isSelected = selectedOption === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={!isSelectionOpen || isSubmitting}
                  onClick={() => onSelect(opt.id)}
                  className={`relative rounded-2xl border bg-gradient-to-br p-6 text-left text-white transition-all cursor-pointer disabled:cursor-not-allowed ${
                    opt.classes
                  } ${
                    isSelected
                      ? `ring-4 ${opt.ring} scale-[1.02]`
                      : selectedOption || !isSelectionOpen
                      ? 'opacity-50'
                      : 'hover:-translate-y-0.5'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xl font-extrabold">{opt.label}</span>
                    <span className="rounded-full bg-black/25 px-2.5 py-0.5 font-mono text-xs font-semibold">
                      {opt.id === 'violet' ? '4x' : '2x'}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-white/80 font-mono">
                    Digits: {opt.numbers}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </GameShell>
  );
}
