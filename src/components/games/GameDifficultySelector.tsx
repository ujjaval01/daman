interface DifficultyOption<T extends string | number> {
  value: T;
  label: string;
}

interface GameDifficultySelectorProps<T extends string | number> {
  options: DifficultyOption<T>[];
  selected: T;
  onChange: (value: T) => void;
  disabled?: boolean;
}

export function GameDifficultySelector<T extends string | number>({
  options,
  selected,
  onChange,
  disabled = false,
}: GameDifficultySelectorProps<T>) {
  return (
    <div className="inline-flex rounded-xl border border-slate-800 bg-slate-900/80 p-1">
      {options.map((opt) => (
        <button
          key={String(opt.value)}
          type="button"
          disabled={disabled}
          onClick={() => onChange(opt.value)}
          className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 ${
            selected === opt.value
              ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
