interface HaveliLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showSubtext?: boolean;
}

export function HaveliLogo({ size = 'md', showSubtext = false }: HaveliLogoProps) {
  const iconDimensions =
    size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-14 w-14' : 'h-10 w-10';
  const wordmarkSize =
    size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-2xl' : 'text-xl';

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${iconDimensions} shrink-0`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="haveli-crest" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#C084FC" />
            <stop offset="55%" stopColor="#8B5CF6" />
            <stop offset="100%" stopColor="#6D28D9" />
          </linearGradient>
        </defs>
        <rect
          x="3"
          y="3"
          width="58"
          height="58"
          rx="14"
          fill="#12111B"
          stroke="url(#haveli-crest)"
          strokeWidth="2"
        />
        {/* Left & Right Haveli Towers */}
        <path
          d="M14 48V28L18 22L22 28V48"
          stroke="url(#haveli-crest)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M42 48V28L46 22L50 28V48"
          stroke="url(#haveli-crest)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Central Haveli Cusped Arch */}
        <path
          d="M20 48V27C20 20 26 14 32 11C38 14 44 20 44 27V48"
          fill="#1B1630"
          stroke="url(#haveli-crest)"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        {/* Hooded Gamer Silhouette */}
        <path
          d="M26 30C26 24.5 28.5 20.5 32 19.5C35.5 20.5 38 24.5 38 30"
          stroke="#E9D5FF"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <circle cx="29.5" cy="27.5" r="1.25" fill="#C084FC" />
        <circle cx="34.5" cy="27.5" r="1.25" fill="#C084FC" />
        {/* DualSense-inspired Controller Outline */}
        <path
          d="M21 41.5C21 37.8 23.5 35.5 26.5 35.5H37.5C40.5 35.5 43 37.8 43 41.5L44.2 46.2C44.5 47.4 43.3 48.3 42.2 47.7L38.4 45.2C37.6 44.7 36.6 44.4 35.6 44.4H28.4C27.4 44.4 26.4 44.7 25.6 45.2L21.8 47.7C20.7 48.3 19.5 47.4 19.8 46.2L21 41.5Z"
          fill="#2E1065"
          stroke="#E9D5FF"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path d="M25.5 39.5V42.5M24 41H27" stroke="#C084FC" strokeWidth="1.6" strokeLinecap="round" />
        <circle cx="38.5" cy="40" r="1" fill="#C084FC" />
        <circle cx="36.5" cy="41.8" r="1" fill="#C084FC" />
      </svg>
      <span className="inline-flex flex-col leading-none">
        <span className={`font-display font-bold tracking-tight text-white ${wordmarkSize}`}>
          HAVELI
        </span>
        {showSubtext ? (
          <span className="text-[11px] font-medium tracking-wider text-zinc-400">
            THE GAMING CAFE
          </span>
        ) : null}
      </span>
    </span>
  );
}
