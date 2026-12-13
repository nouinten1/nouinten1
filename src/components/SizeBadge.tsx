import { getSizeColorTheme } from '../utils/storage';

interface SizeBadgeProps {
  size: string;
  showEquivalent?: boolean;
  sizeStyle?: 'sm' | 'md' | 'lg';
  tone?: 'dark' | 'light';
}

export function SizeBadge({
  size,
  showEquivalent = false,
  sizeStyle = 'md',
  tone = 'dark',
}: SizeBadgeProps) {
  const theme = getSizeColorTheme(size);

  const getLightBadgeClass = (s: string) => {
    const clean = s.replace(/\s+/g, '');
    if (clean.includes('1/4')) return 'bg-red-50 text-red-700 border-red-300 ring-1 ring-red-200/70';
    if (clean.includes('3/8')) return 'bg-emerald-50 text-emerald-700 border-emerald-300 ring-1 ring-emerald-200/70';
    if (clean.includes('1/2')) return 'bg-amber-50 text-amber-800 border-amber-300 ring-1 ring-amber-200/70';
    if (clean.includes('5/8')) return 'bg-purple-50 text-purple-700 border-purple-300 ring-1 ring-purple-200/70';
    return 'bg-indigo-50 text-indigo-700 border-indigo-300 ring-1 ring-indigo-200/70';
  };

  const styleClasses = {
    sm: 'text-xs px-2 py-0.5 font-bold',
    md: 'text-xs px-2.5 py-1 font-bold',
    lg: 'text-sm px-3 py-1.5 font-extrabold',
  }[sizeStyle];

  const getMm = (s: string) => {
    if (s.includes('1/4')) return '6.35 mm';
    if (s.includes('3/8')) return '9.53 mm';
    if (s.includes('1/2')) return '12.7 mm';
    if (s.includes('5/8')) return '15.88 mm';
    return null;
  };

  const mm = getMm(size);
  const badgeColors = tone === 'light' ? getLightBadgeClass(size) : theme.badgeClass;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border font-mono tracking-tight shadow-2xs transition-colors ${badgeColors} ${styleClasses}`}
    >
      <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: theme.accentHex }} />
      <span>{size}</span>
      {showEquivalent && mm && (
        <span className="opacity-75 font-normal text-[10px]">({mm})</span>
      )}
    </span>
  );
}
