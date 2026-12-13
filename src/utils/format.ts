import type { ColourResult, SizeResult } from '../types';

export function formatCoins(amount: number): string {
  return new Intl.NumberFormat('en-US').format(amount);
}

export function formatTimeRemaining(seconds: number): string {
  const clamped = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDateOnly(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function getColourBadgeClasses(colour: ColourResult | string): string {
  switch (colour) {
    case 'red':
      return 'bg-rose-500/20 text-rose-300 border-rose-500/40';
    case 'green':
      return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';
    case 'violet':
      return 'bg-violet-500/20 text-violet-300 border-violet-500/40';
    default:
      return 'bg-slate-700/40 text-slate-300 border-slate-600/40';
  }
}

export function getSizeBadgeClasses(size: SizeResult | string): string {
  if (size === 'big') {
    return 'bg-amber-500/20 text-amber-300 border-amber-500/40';
  }
  if (size === 'small') {
    return 'bg-sky-500/20 text-sky-300 border-sky-500/40';
  }
  return 'bg-slate-700/40 text-slate-300 border-slate-600/40';
}

export function getNumberBallClasses(num: number): string {
  if (num === 0 || num === 5) {
    return 'from-violet-500 to-purple-700 ring-violet-400/50';
  }
  if (num % 2 === 0) {
    return 'from-rose-500 to-red-700 ring-rose-400/50';
  }
  return 'from-emerald-500 to-green-700 ring-emerald-400/50';
}
