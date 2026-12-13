const AVATAR_GRADIENTS: Record<string, string> = {
  'prism-gold': 'from-amber-400 to-orange-600',
  'crimson-ace': 'from-rose-500 to-red-700',
  'emerald-pulse': 'from-emerald-400 to-teal-700',
  'violet-nova': 'from-violet-500 to-purple-800',
  'cyber-cyan': 'from-cyan-400 to-blue-700',
  'solar-flare': 'from-yellow-400 to-rose-600',
  'obsidian-star': 'from-slate-500 to-slate-800',
  'aurora-mint': 'from-lime-400 to-emerald-700',
};

export const AVATAR_OPTIONS = Object.keys(AVATAR_GRADIENTS);

interface AvatarProps {
  avatar?: string;
  username?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
}

export function Avatar({ avatar = 'prism-gold', username = 'Player', size = 'md' }: AvatarProps) {
  const gradient = AVATAR_GRADIENTS[avatar] || AVATAR_GRADIENTS['prism-gold'];
  const initials = username.slice(0, 2).toUpperCase();

  const sizeClasses = {
    xs: 'h-6 w-6 text-[10px]',
    sm: 'h-8 w-8 text-xs',
    md: 'h-10 w-10 text-sm',
    lg: 'h-14 w-14 text-lg',
    xl: 'h-20 w-20 text-2xl',
  }[size];

  return (
    <div
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${gradient} font-bold text-white ring-2 ring-white/15 shadow-md select-none ${sizeClasses}`}
    >
      {initials}
    </div>
  );
}
