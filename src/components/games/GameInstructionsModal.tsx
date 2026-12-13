import { Info, X } from 'lucide-react';

interface GameInstructionsModalProps {
  open: boolean;
  title: string;
  rules: string[];
  onClose: () => void;
}

export function GameInstructionsModal({ open, title, rules, onClose }: GameInstructionsModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="glass-card rounded-3xl max-w-md w-full p-6 space-y-4 animate-float-up">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <Info className="h-5 w-5 text-amber-400" />
            {title} — Rules
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <ul className="list-disc pl-5 space-y-2 text-xs sm:text-sm text-slate-300">
          {rules.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
        <button
          type="button"
          onClick={onClose}
          className="w-full rounded-xl bg-amber-500 py-2.5 text-sm font-bold text-slate-950 hover:brightness-110 cursor-pointer"
        >
          Got It
        </button>
      </div>
    </div>
  );
}
