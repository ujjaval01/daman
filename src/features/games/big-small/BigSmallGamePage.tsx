import { GameShell } from '../GameShell';

const SIZE_OPTIONS = [
  {
    id: 'small',
    label: 'Small',
    range: '0 • 1 • 2 • 3 • 4',
    classes: 'from-sky-500 to-blue-700 border-sky-400/50 hover:brightness-110',
    ring: 'ring-sky-300',
  },
  {
    id: 'big',
    label: 'Big',
    range: '5 • 6 • 7 • 8 • 9',
    classes: 'from-amber-500 to-orange-600 border-amber-400/50 hover:brightness-110',
    ring: 'ring-amber-300',
  },
];

export function BigSmallGamePage() {
  return (
    <GameShell
      gameType="big-small"
      title="Big / Small Arena"
      instructions={[
        'Each round generates a single digit from 0 to 9 on the server.',
        'Small wins if the digit is 0, 1, 2, 3, or 4.',
        'Big wins if the digit is 5, 6, 7, 8, or 9.',
        'One selection per round. Correct calls earn +10 Aurex Coins with zero deduction on misses.',
      ]}
    >
      {({ isSelectionOpen, isSubmitting, selectedOption, onSelect }) => (
        <div className="space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Select Size Range
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {SIZE_OPTIONS.map((opt) => {
              const isSelected = selectedOption === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={!isSelectionOpen || isSubmitting}
                  onClick={() => onSelect(opt.id)}
                  className={`rounded-2xl border bg-gradient-to-br p-7 text-left text-white transition-all cursor-pointer disabled:cursor-not-allowed ${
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
                    <span className="text-2xl font-extrabold uppercase tracking-wide">
                      {opt.label}
                    </span>
                    <span className="rounded-full bg-black/25 px-3 py-1 font-mono text-xs font-bold">
                      +10 AC
                    </span>
                  </div>
                  <p className="mt-3 font-mono text-sm text-white/85">{opt.range}</p>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </GameShell>
  );
}
