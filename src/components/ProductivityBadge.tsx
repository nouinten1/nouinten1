import { TrendingUp, AlertCircle, CheckCircle2 } from 'lucide-react';

interface ProductivityBadgeProps {
  value: number; // e.g. 102.5
  size?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
}

export function ProductivityBadge({
  value,
  size = 'md',
  showLabel = true,
}: ProductivityBadgeProps) {
  const isOptimal = value >= 100;
  const isAcceptable = value >= 85 && value < 100;

  let colorClasses =
    'text-emerald-300 bg-emerald-500/15 border-emerald-500/35 ring-1 ring-emerald-500/20';
  let label = 'Objectif atteint';
  let Icon = CheckCircle2;
  let iconColor = 'text-emerald-400';

  if (isAcceptable) {
    colorClasses =
      'text-amber-300 bg-amber-500/15 border-amber-500/35 ring-1 ring-amber-500/20';
    label = 'En progression';
    Icon = TrendingUp;
    iconColor = 'text-amber-400';
  } else if (!isOptimal) {
    colorClasses =
      'text-rose-300 bg-rose-500/15 border-rose-500/35 ring-1 ring-rose-500/20';
    label = 'Sous objectif';
    Icon = AlertCircle;
    iconColor = 'text-rose-400';
  }

  const sizeClasses = {
    sm: 'text-xs px-2 py-0.5 font-semibold',
    md: 'text-xs px-2.5 py-1 font-bold',
    lg: 'text-base px-3.5 py-1.5 font-extrabold',
  }[size];

  return (
    <div className="inline-flex items-center gap-1.5">
      <span
        className={`inline-flex items-center gap-1 font-mono rounded-md border tabular-nums ${colorClasses} ${sizeClasses}`}
      >
        <Icon className={`w-3 h-3 ${iconColor}`} />
        <span>{value.toFixed(1)}%</span>
      </span>
      {showLabel && (
        <span className="text-xs text-slate-300 font-medium">
          {label}
        </span>
      )}
    </div>
  );
}
