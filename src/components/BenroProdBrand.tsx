import { useId } from 'react';

interface BenroProdBrandProps {
  tone?: 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg';
  subtitle?: string;
  showEmblem?: boolean;
}

export function BenroProdBrand({
  tone = 'dark',
  size = 'md',
  subtitle,
  showEmblem = true,
}: BenroProdBrandProps) {
  const uid = useId().replace(/:/g, '');
  const ringGradId = `bp-ring-${uid}`;
  const gearGradId = `bp-gear-${uid}`;
  const arrowGradId = `bp-arrow-${uid}`;

  const isLight = tone === 'light';

  const emblemSize =
    size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-10 h-10' : 'w-8 h-8 sm:w-9 sm:h-9';

  const wordmarkSize =
    size === 'sm'
      ? 'text-base sm:text-lg'
      : size === 'lg'
      ? 'text-2xl'
      : 'text-lg sm:text-[1.3rem]';

  return (
    <div className="inline-flex items-center gap-2.5 shrink-0 select-none">
      {showEmblem && (
        <svg
          viewBox="0 0 64 48"
          className={`${emblemSize} shrink-0 transition-transform duration-200 group-hover:scale-[1.04]`}
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={ringGradId} x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor={isLight ? '#0f294a' : '#38bdf8'} />
              <stop offset="100%" stopColor={isLight ? '#0284c7' : '#818cf8'} />
            </linearGradient>
            <linearGradient id={gearGradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#0ea5e9" />
              <stop offset="55%" stopColor="#14b8a6" />
              <stop offset="100%" stopColor="#f59e0b" />
            </linearGradient>
            <linearGradient id={arrowGradId} x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#059669" />
              <stop offset="100%" stopColor="#34d399" />
            </linearGradient>
          </defs>

          {/* Left precision ring & data node */}
          <circle
            cx="19"
            cy="25"
            r="12"
            fill="none"
            stroke={`url(#${ringGradId})`}
            strokeWidth="4.2"
          />
          <circle
            cx="19"
            cy="25"
            r="3.2"
            fill={isLight ? '#0284c7' : '#38bdf8'}
          />
          <path
            d="M8 38 L16.8 27.5"
            stroke={isLight ? '#0f294a' : '#7dd3fc'}
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <circle
            cx="7.5"
            cy="38.5"
            r="2.6"
            fill={isLight ? '#0f294a' : '#e0f2fe'}
          />

          {/* Connecting flow arc */}
          <path
            d="M21 25 C27 25 29 19 36 16"
            fill="none"
            stroke={`url(#${gearGradId})`}
            strokeWidth="3.6"
            strokeLinecap="round"
          />

          {/* Right industrial gear */}
          <g transform="translate(43, 25)">
            <path
              d="M0-14.5 L2.4-14.5 L3.1-11.3 A11.4 11.4 0 0 1 6.7-9.8 L9.4-11.6 L11.2-9.8 L9.4-7.1 A11.4 11.4 0 0 1 10.9-3.5 L14.1-2.8 L14.1-0.2 L10.9 0.5 A11.4 11.4 0 0 1 9.4 4.1 L11.2 6.8 L9.4 8.6 L6.7 6.8 A11.4 11.4 0 0 1 3.1 8.3 L2.4 11.5 L-0.2 11.5 L-0.9 8.3 A11.4 11.4 0 0 1-4.5 6.8 L-7.2 8.6 L-9 6.8 L-7.2 4.1 A11.4 11.4 0 0 1-8.7 0.5 L-11.9-0.2 L-11.9-2.8 L-8.7-3.5 A11.4 11.4 0 0 1-7.2-7.1 L-9-9.8 L-7.2-11.6 L-4.5-9.8 A11.4 11.4 0 0 1-0.9-11.3 Z"
              fill={`url(#${gearGradId})`}
            />
            <circle
              cx="1.1"
              cy="-1.5"
              r="5.6"
              fill={isLight ? '#ffffff' : '#0b1222'}
            />
          </g>

          {/* Ascending check-arrow */}
          <path
            d="M36.5 23.5 L42.5 28.5 L56.5 11.5"
            fill="none"
            stroke={`url(#${arrowGradId})`}
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M50.5 10.5 L57.5 10.2 L57.2 17.2 Z"
            fill="#10b981"
          />
        </svg>
      )}

      <div className="flex flex-col leading-none">
        <div
          className={`${wordmarkSize} font-display font-extrabold tracking-tight whitespace-nowrap flex items-baseline`}
        >
          <span className={isLight ? 'text-[#0F294A]' : 'text-white'}>
            Benro
          </span>
          <span
            className={
              isLight
                ? 'bg-gradient-to-r from-sky-600 via-teal-600 to-emerald-600 bg-clip-text text-transparent'
                : 'bg-gradient-to-r from-sky-400 via-cyan-300 to-emerald-400 bg-clip-text text-transparent'
            }
          >
            Prod
          </span>
        </div>

        {subtitle && (
          <span
            className={`mt-0.5 text-[10.5px] font-medium whitespace-nowrap leading-tight ${
              isLight ? 'text-slate-500' : 'text-slate-400'
            }`}
          >
            {subtitle}
          </span>
        )}
      </div>
    </div>
  );
}
