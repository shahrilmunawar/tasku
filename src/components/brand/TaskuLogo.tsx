import { useId } from 'react';

export interface TaskuLogoProps {
  variant?: 'horizontal' | 'compact' | 'monochrome';
  tone?: 'auto' | 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
  className?: string;
}

const COMPACT_SIZE: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'w-8 h-8',
  md: 'w-10 h-10',
  lg: 'w-12 h-12',
};

const WORDMARK_HEIGHT: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'h-6',
  md: 'h-7',
  lg: 'h-9',
};

/**
 * Custom SVG Wordmark Resmi TASKU+.
 * Memadukan emblem geometris backpack-T (Primary Violet #7054DF, Lavender #A88AF7,
 * Mint #42BFA9, Coral #FF8277, Amber #FFC75E) dengan custom lettering "TASKU+".
 * Kontrak props dipertahankan penuh (variant, tone, size, showTagline, className).
 */
export function TaskuLogo({
  variant = 'horizontal',
  tone = 'auto',
  size = 'md',
  showTagline = false,
  className = '',
}: TaskuLogoProps) {
  const uid = useId().replace(/:/g, '');
  const isMono = variant === 'monochrome';

  const wordmarkFill = isMono
    ? 'currentColor'
    : tone === 'light'
      ? '#F4F6FB'
      : tone === 'dark'
        ? '#263248'
        : undefined;

  const taglineClass =
    tone === 'light'
      ? 'text-[#C9BAFF]'
      : tone === 'dark'
        ? 'text-[#5C6980]'
        : 'text-muted';

  if (variant === 'compact') {
    const bgGradId = `tasku-c-bg-${uid}`;
    return (
      <span
        className={`inline-flex items-center justify-center shrink-0 select-none ${COMPACT_SIZE[size]} ${className}`}
        aria-label="TASKU+"
      >
        <svg viewBox="0 0 48 48" fill="none" className="w-full h-full" aria-hidden="true">
          <defs>
            <linearGradient id={bgGradId} x1="4" y1="2" x2="44" y2="46" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#A88AF7" />
              <stop offset="45%" stopColor="#7054DF" />
              <stop offset="100%" stopColor="#553CC2" />
            </linearGradient>
          </defs>
          <rect
            x="2"
            y="2"
            width="44"
            height="44"
            rx="14"
            fill={isMono ? 'currentColor' : `url(#${bgGradId})`}
            fillOpacity={isMono ? 0.14 : 1}
          />
          {!isMono && (
            <rect
              x="3.2"
              y="3.2"
              width="41.6"
              height="41.6"
              rx="12.8"
              stroke="#FFFFFF"
              strokeOpacity="0.24"
              strokeWidth="1.4"
            />
          )}
          {/* Backpack Handle */}
          <path
            d="M18.5 12.5C18.5 10.01 20.96 8 24 8C27.04 8 29.5 10.01 29.5 12.5"
            stroke={isMono ? 'currentColor' : '#FFC75E'}
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          {/* Stylized Backpack-Flap T */}
          <path
            d="M11.5 16.5C11.5 14.01 13.51 12 16 12H32C34.49 12 36.5 14.01 36.5 16.5V18.2C36.5 20.69 34.49 22.7 32 22.7H27.8V35.2C27.8 37.3 26.1 39 24 39C21.9 39 20.2 37.3 20.2 35.2V22.7H16C13.51 22.7 11.5 20.69 11.5 18.2V16.5Z"
            fill={isMono ? 'currentColor' : '#FFFFFF'}
          />
          {/* Mint strap detail & Coral clasp */}
          <rect
            x="20.2"
            y="27"
            width="7.6"
            height="3.6"
            rx="1.8"
            fill={isMono ? 'currentColor' : '#42BFA9'}
            fillOpacity={isMono ? 0.45 : 1}
          />
          <circle
            cx="31.8"
            cy="17.3"
            r="2.3"
            fill={isMono ? 'currentColor' : '#FF8277'}
          />
          {/* Plus emblem accent */}
          <circle
            cx="38.5"
            cy="10.5"
            r="5.5"
            fill={isMono ? 'currentColor' : '#42BFA9'}
            stroke={isMono ? 'none' : '#FFFFFF'}
            strokeWidth="1.5"
          />
          <path
            d="M38.5 8V13M36 10.5H41"
            stroke="#FFFFFF"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </svg>
      </span>
    );
  }

  const hGradId = `tasku-h-bg-${uid}`;

  return (
    <div className={`inline-flex flex-col shrink-0 select-none ${className}`}>
      <svg
        viewBox="0 0 214 42"
        fill="none"
        role="img"
        aria-label="TASKU+"
        className={`${WORDMARK_HEIGHT[size]} w-auto ${!wordmarkFill ? 'text-ink' : ''}`}
        style={wordmarkFill ? { color: wordmarkFill } : undefined}
      >
        <defs>
          <linearGradient id={hGradId} x1="4" y1="3" x2="38" y2="39" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#A88AF7" />
            <stop offset="45%" stopColor="#7054DF" />
            <stop offset="100%" stopColor="#553CC2" />
          </linearGradient>
        </defs>

        {/* Signature TASKU+ Backpack-T Emblem */}
        <g>
          <rect
            x="2"
            y="3"
            width="36"
            height="36"
            rx="11"
            fill={isMono ? 'currentColor' : `url(#${hGradId})`}
            fillOpacity={isMono ? 0.14 : 1}
          />
          <path
            d="M15.5 10.5C15.5 8.5 17.5 7 20 7C22.5 7 24.5 8.5 24.5 10.5"
            stroke={isMono ? 'currentColor' : '#FFC75E'}
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M9.5 14C9.5 11.9 11.2 10.2 13.3 10.2H26.7C28.8 10.2 30.5 11.9 30.5 14V15.4C30.5 17.5 28.8 19.2 26.7 19.2H23.2V29.8C23.2 31.57 21.77 33 20 33C18.23 33 16.8 31.57 16.8 29.8V19.2H13.3C11.2 19.2 9.5 17.5 9.5 15.4V14Z"
            fill={isMono ? 'currentColor' : '#FFFFFF'}
          />
          <rect
            x="16.8"
            y="22.8"
            width="6.4"
            height="3"
            rx="1.5"
            fill={isMono ? 'currentColor' : '#42BFA9'}
            fillOpacity={isMono ? 0.45 : 1}
          />
          <circle
            cx="26.3"
            cy="14.7"
            r="2"
            fill={isMono ? 'currentColor' : '#FF8277'}
          />
        </g>

        {/* Custom Letter T */}
        <path
          d="M47 11.2C47 8.88 48.88 7 51.2 7H67.8C70.12 7 72 8.88 72 11.2C72 13.52 70.12 15.4 67.8 15.4H63.5V31.5C63.5 33.71 61.71 35.5 59.5 35.5C57.29 35.5 55.5 33.71 55.5 31.5V15.4H51.2C48.88 15.4 47 13.52 47 11.2Z"
          fill="currentColor"
        />

        {/* Custom Letter A */}
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M84.4 8.2C85.3 6.8 87.3 6.8 88.2 8.2L99.4 31.6C100.3 33.6 98.9 35.8 96.7 35.8H94.4C92.9 35.8 91.6 34.9 91 33.5L89.7 30.3H82.7L81.4 33.5C80.8 34.9 79.5 35.8 78 35.8H75.7C73.5 35.8 72.1 33.6 73 31.6L84.4 8.2ZM86.2 16.5L84.1 24.4H88.3L86.2 16.5Z"
          fill="currentColor"
        />

        {/* Custom Letter S */}
        <path
          d="M113.8 36.1C107.4 36.1 103 33 102.4 28.5C102.1 26.4 103.7 24.6 105.8 24.6C107.4 24.6 108.6 25.6 109.2 27C109.9 28.9 111.5 29.8 113.9 29.8C116.3 29.8 117.9 28.8 117.9 27.2C117.9 25.5 116.2 24.8 112.4 23.9C106.9 22.6 103 20.5 103 15C103 9.7 107.5 5.8 113.6 5.8C119.4 5.8 123.4 8.7 124 12.7C124.3 14.8 122.7 16.6 120.6 16.6C119.1 16.6 117.9 15.6 117.3 14.3C116.6 12.7 115.4 11.9 113.5 11.9C111.3 11.9 109.9 12.8 109.9 14.3C109.9 15.9 111.4 16.6 115.2 17.4C121.1 18.7 124.9 21.1 124.9 26.7C124.9 32.5 120.4 36.1 113.8 36.1Z"
          fill="currentColor"
        />

        {/* Custom Letter K */}
        <path
          d="M131.5 10C131.5 7.79 133.29 6 135.5 6C137.71 6 139.5 7.79 139.5 10V17.6L147.8 8C149.2 6.4 151.6 6.2 153.2 7.6C154.8 9 155 11.4 153.6 13L146.2 21.1L154.1 30.2C155.5 31.8 155.3 34.3 153.7 35.7C152.1 37.1 149.6 36.9 148.2 35.3L139.5 25V31.8C139.5 34.01 137.71 35.8 135.5 35.8C133.29 35.8 131.5 34.01 131.5 31.8V10Z"
          fill="currentColor"
        />

        {/* Custom Letter U */}
        <path
          d="M161.2 10C161.2 7.79 162.99 6 165.2 6C167.41 6 169.2 7.79 169.2 10V22.8C169.2 26.8 171.5 29.3 175.2 29.3C178.9 29.3 181.2 26.8 181.2 22.8V10C181.2 7.79 182.99 6 185.2 6C187.41 6 189.2 7.79 189.2 10V23C189.2 31.1 183.5 36.1 175.2 36.1C166.9 36.1 161.2 31.1 161.2 23V10Z"
          fill="currentColor"
        />

        {/* Signature "+" Superscript Mark */}
        <g>
          <rect
            x="194"
            y="6"
            width="17"
            height="17"
            rx="5.5"
            fill={isMono ? 'currentColor' : '#42BFA9'}
            fillOpacity={isMono ? 0.2 : 1}
          />
          <path
            d="M202.5 10.5V18.5M198.5 14.5H206.5"
            stroke={isMono ? 'currentColor' : '#FFFFFF'}
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </g>

        {/* Coral & Amber Brand Accent Dot */}
        <circle
          cx="202.5"
          cy="32"
          r="3.2"
          fill={isMono ? 'currentColor' : '#FF8277'}
        />
      </svg>

      {showTagline && (
        <span className={`mt-1 text-[11px] font-semibold tracking-wide ${taglineClass}`}>
          Your Campus Life, Organized.
        </span>
      )}
    </div>
  );
}
