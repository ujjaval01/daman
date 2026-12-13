import { getNumberBallClasses } from '../utils/format';

interface ResultBallProps {
  number: number;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  animate?: boolean;
}

export function ResultBall({ number, size = 'md', animate = false }: ResultBallProps) {
  const sizeClasses = {
    sm: 'h-7 w-7 text-xs',
    md: 'h-9 w-9 text-sm',
    lg: 'h-12 w-12 text-lg',
    xl: 'h-20 w-20 text-3xl',
  }[size];

  return (
    <div
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${getNumberBallClasses(
        number
      )} font-mono font-extrabold text-white ring-2 shadow-lg ${sizeClasses} ${
        animate ? 'animate-float-up' : ''
      }`}
    >
      {number}
    </div>
  );
}
