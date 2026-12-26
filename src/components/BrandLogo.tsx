interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  className?: string;
}

const ICON_SIZES = {
  sm: 'w-7 h-7',
  md: 'w-9 h-9',
  lg: 'w-11 h-11',
};

const TEXT_SIZES = {
  sm: 'text-xs sm:text-sm',
  md: 'text-[15px] sm:text-base',
  lg: 'text-lg sm:text-xl',
};

export function BrandLogo({
  size = 'md',
  showWordmark = true,
  className = '',
}: BrandLogoProps) {
  const gradId = `cts-grad-${size}`;
  const ringId = `cts-ring-${size}`;

  return (
    <span className={`inline-flex items-center gap-2.5 shrink-0 ${className}`}>
      <svg
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className={`${ICON_SIZES[size]} shrink-0 drop-shadow-[0_2px_10px_rgba(37,99,235,0.35)]`}
      >
        <defs>
          <linearGradient id={gradId} x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#2563eb" />
            <stop offset="55%" stopColor="#0e7490" />
            <stop offset="100%" stopColor="#059669" />
          </linearGradient>
          <linearGradient id={ringId} x1="8" y1="8" x2="32" y2="32" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#6ee7b7" stopOpacity="0.2" />
          </linearGradient>
        </defs>

        {/* Rounded square night-light emblem */}
        <rect x="2" y="2" width="36" height="36" rx="10" fill={`url(#${gradId})`} />
        <rect
          x="2.75"
          y="2.75"
          width="34.5"
          height="34.5"
          rx="9.25"
          stroke={`url(#${ringId})`}
          strokeWidth="1.5"
        />

        {/* Stylized open "C" arc */}
        <path
          d="M25.5 13.5C23.7 11.9 21.3 11 18.7 11C13.3 11 9 15 9 20C9 25 13.3 29 18.7 29C21.3 29 23.7 28.1 25.5 26.5"
          stroke="#ffffff"
          strokeWidth="3.2"
          strokeLinecap="round"
        />

        {/* Connection bridge linking center to opportunity node */}
        <path
          d="M17.5 20H28.5"
          stroke="#a7f3d0"
          strokeWidth="2.8"
          strokeLinecap="round"
        />

        {/* Talent node */}
        <circle cx="17.5" cy="20" r="2.75" fill="#ffffff" />
        {/* Opportunity node */}
        <circle cx="29.5" cy="20" r="3" fill="#6ee7b7" />
        <circle cx="29.5" cy="20" r="1.2" fill="#064e3b" />
      </svg>

      {showWordmark && (
        <span
          className={`font-display ${TEXT_SIZES[size]} font-bold tracking-tight leading-none whitespace-nowrap`}
        >
          <span className="text-white">Connecting</span>{' '}
          <span className="font-semibold text-emerald-300">Talent Services</span>
        </span>
      )}
    </span>
  );
}
