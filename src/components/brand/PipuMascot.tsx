import { useId } from 'react';

export type PipuMood =
  | 'welcome'
  | 'happy'
  | 'cheer'
  | 'deadline'
  | 'calendar'
  | 'stats'
  | 'gpa'
  | 'notes'
  | 'focus'
  | 'loading'
  | 'error'
  | 'success';

export interface PipuMascotProps {
  mood?: PipuMood;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  label?: string;
  className?: string;
}

const SIZE_MAP: Record<'xs' | 'sm' | 'md' | 'lg', string> = {
  xs: 'w-9 h-9',
  sm: 'w-12 h-12',
  md: 'w-16 h-16',
  lg: 'w-24 h-24',
};

/**
 * PIPU — Maskot Tas Punggung 3D Resmi TASKU+.
 * Karakter tas punggung mahasiswa bervolume 3D lembut dengan studio lighting:
 * - Purple Backpack Body (#7054DF / #A88AF7)
 * - Coral Front Pocket (#FF8277)
 * - Mint Zipper & Straps (#42BFA9)
 * - Amber Zipper Pull & Clasps (#FFC75E)
 * - Ink (#263248) & Soft Lilac Face Panel (#F7F4FF)
 * Mempertahankan kontrak props (mood, size, label, className) serta 12 mood lengkap.
 */
export function PipuMascot({
  mood = 'happy',
  size = 'md',
  label,
  className = '',
}: PipuMascotProps) {
  const uid = useId().replace(/:/g, '');
  const isAnimated = mood === 'loading' || mood === 'welcome' || mood === 'cheer';

  const bodyGradId = `pipu-body-${uid}`;
  const pocketGradId = `pipu-pocket-${uid}`;
  const faceGradId = `pipu-face-${uid}`;
  const strapGradId = `pipu-strap-${uid}`;
  const shadowGradId = `pipu-shadow-${uid}`;

  const renderLeftArm = () => {
    if (mood === 'welcome' || mood === 'cheer' || mood === 'success') {
      return (
        <g>
          <path
            d="M23 50C15 47 11 40 13 33"
            stroke="#263248"
            strokeWidth="5.4"
            strokeLinecap="round"
          />
          <path
            d="M23 50C15 47 11 40 13 33"
            stroke="#896FF0"
            strokeWidth="2.9"
            strokeLinecap="round"
          />
          <circle cx="13" cy="32" r="3.5" fill="#FFC75E" stroke="#263248" strokeWidth="2" />
          <circle cx="12" cy="31" r="1" fill="#FFF7DF" />
        </g>
      );
    }
    if (mood === 'error') {
      return (
        <g>
          <path
            d="M23 52C17 50 15 44 19 39"
            stroke="#263248"
            strokeWidth="5.2"
            strokeLinecap="round"
          />
          <path
            d="M23 52C17 50 15 44 19 39"
            stroke="#896FF0"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <circle cx="19" cy="39" r="3.1" fill="#FFC75E" stroke="#263248" strokeWidth="1.9" />
        </g>
      );
    }
    return (
      <g>
        <path
          d="M23 52C16 55 14 61 17 65"
          stroke="#263248"
          strokeWidth="5.2"
          strokeLinecap="round"
        />
        <path
          d="M23 52C16 55 14 61 17 65"
          stroke="#896FF0"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <circle cx="17" cy="65.5" r="3.1" fill="#42BFA9" stroke="#263248" strokeWidth="1.9" />
      </g>
    );
  };

  const renderRightArm = () => {
    if (mood === 'cheer' || mood === 'success') {
      return (
        <g>
          <path
            d="M73 50C81 47 85 40 83 33"
            stroke="#263248"
            strokeWidth="5.4"
            strokeLinecap="round"
          />
          <path
            d="M73 50C81 47 85 40 83 33"
            stroke="#896FF0"
            strokeWidth="2.9"
            strokeLinecap="round"
          />
          <circle cx="83" cy="32" r="3.5" fill="#FFC75E" stroke="#263248" strokeWidth="2" />
          <circle cx="82" cy="31" r="1" fill="#FFF7DF" />
        </g>
      );
    }
    if (mood === 'calendar' || mood === 'stats' || mood === 'notes' || mood === 'deadline') {
      return (
        <g>
          <path
            d="M73 52C79 48 80 41 77 36"
            stroke="#263248"
            strokeWidth="5.2"
            strokeLinecap="round"
          />
          <path
            d="M73 52C79 48 80 41 77 36"
            stroke="#896FF0"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <circle cx="77" cy="36" r="3.1" fill="#42BFA9" stroke="#263248" strokeWidth="1.9" />
        </g>
      );
    }
    return (
      <g>
        <path
          d="M73 52C80 55 82 61 79 65"
          stroke="#263248"
          strokeWidth="5.2"
          strokeLinecap="round"
        />
        <path
          d="M73 52C80 55 82 61 79 65"
          stroke="#896FF0"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <circle cx="79" cy="65.5" r="3.1" fill="#42BFA9" stroke="#263248" strokeWidth="1.9" />
      </g>
    );
  };

  const renderFace = () => {
    if (mood === 'focus') {
      return (
        <>
          <path d="M35 37.5L42.5 39.2" stroke="#263248" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M61 37.5L53.5 39.2" stroke="#263248" strokeWidth="2.2" strokeLinecap="round" />
          <ellipse cx="39.5" cy="43" rx="2.9" ry="3.3" fill="#263248" />
          <ellipse cx="56.5" cy="43" rx="2.9" ry="3.3" fill="#263248" />
          <circle cx="40.5" cy="41.7" r="1.1" fill="#FFFFFF" />
          <circle cx="57.5" cy="41.7" r="1.1" fill="#FFFFFF" />
          <path d="M44.5 50C46.5 51 49.5 51 51.5 50" stroke="#263248" strokeWidth="2.2" strokeLinecap="round" />
        </>
      );
    }

    if (mood === 'error') {
      return (
        <>
          <path d="M35.5 39L42 37.2" stroke="#263248" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M60.5 39L54 37.2" stroke="#263248" strokeWidth="2.1" strokeLinecap="round" />
          <circle cx="39.5" cy="43" r="2.9" fill="#263248" />
          <circle cx="56.5" cy="43" r="2.9" fill="#263248" />
          <circle cx="40.4" cy="41.9" r="1" fill="#FFFFFF" />
          <circle cx="57.4" cy="41.9" r="1" fill="#FFFFFF" />
          <path d="M44 51.5C46 49.2 50 49.2 52 51.5" stroke="#263248" strokeWidth="2.2" strokeLinecap="round" />
        </>
      );
    }

    if (mood === 'loading') {
      return (
        <>
          <circle cx="40" cy="42" r="2.9" fill="#263248" />
          <circle cx="56" cy="42" r="2.9" fill="#263248" />
          <circle cx="41" cy="40.7" r="1" fill="#FFFFFF" />
          <circle cx="57" cy="40.7" r="1" fill="#FFFFFF" />
          <circle cx="48" cy="50" r="2" fill="#263248" />
        </>
      );
    }

    if (mood === 'cheer' || mood === 'success') {
      return (
        <>
          <path d="M35.5 43.5C37 39.8 41.5 39.8 43 43.5" stroke="#263248" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M53 43.5C54.5 39.8 59 39.8 60.5 43.5" stroke="#263248" strokeWidth="2.6" strokeLinecap="round" />
          <path
            d="M43 49C45 53.2 51 53.2 53 49Z"
            fill="#FF8277"
            stroke="#263248"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </>
      );
    }

    if (mood === 'deadline') {
      return (
        <>
          <ellipse cx="39.5" cy="42.5" rx="3" ry="3.5" fill="#263248" />
          <ellipse cx="56.5" cy="42.5" rx="3" ry="3.5" fill="#263248" />
          <circle cx="40.5" cy="41.1" r="1.1" fill="#FFFFFF" />
          <circle cx="57.5" cy="41.1" r="1.1" fill="#FFFFFF" />
          <path d="M35.5 37L42 38" stroke="#263248" strokeWidth="2" strokeLinecap="round" />
          <path d="M60.5 37L54 38" stroke="#263248" strokeWidth="2" strokeLinecap="round" />
          <ellipse cx="48" cy="50" rx="2.6" ry="1.9" fill="#FF8277" stroke="#263248" strokeWidth="1.8" />
        </>
      );
    }

    return (
      <>
        <ellipse cx="39.5" cy="42.5" rx="3" ry="3.7" fill="#263248" />
        <ellipse cx="56.5" cy="42.5" rx="3" ry="3.7" fill="#263248" />
        <circle cx="40.6" cy="40.9" r="1.2" fill="#FFFFFF" />
        <circle cx="57.6" cy="40.9" r="1.2" fill="#FFFFFF" />
        <circle cx="38.6" cy="44" r="0.65" fill="#A88AF7" fillOpacity="0.55" />
        <circle cx="55.6" cy="44" r="0.65" fill="#A88AF7" fillOpacity="0.55" />
        <path
          d="M43.5 49.2C45.8 52.2 50.2 52.2 52.5 49.2"
          stroke="#263248"
          strokeWidth="2.3"
          strokeLinecap="round"
        />
      </>
    );
  };

  const renderAccessory = () => {
    switch (mood) {
      case 'welcome':
        return (
          <path
            d="M12 20L14 24L18 26L14 28L12 32L10 28L6 26L10 24L12 20Z"
            fill="#FFC75E"
            stroke="#263248"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
        );
      case 'happy':
      case 'cheer':
        return (
          <path
            d="M78 15L80 19.5L84.5 21.5L80 23.5L78 28L76 23.5L71.5 21.5L76 19.5L78 15Z"
            fill="#FFC75E"
            stroke="#263248"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
        );
      case 'success':
        return (
          <path
            d="M78 13L80.6 18.2L86.4 19L82.2 23.1L83.2 28.8L78 26.1L72.8 28.8L73.8 23.1L69.6 19L75.4 18.2L78 13Z"
            fill="#FFC75E"
            stroke="#263248"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        );
      case 'deadline':
        return (
          <g>
            <circle cx="77" cy="24" r="9" fill="#FF8277" stroke="#263248" strokeWidth="2" />
            <circle cx="77" cy="24" r="6" fill="#FFFFFF" />
            <path d="M77 20.5V24.2L79.8 25.8" stroke="#263248" strokeWidth="1.9" strokeLinecap="round" />
          </g>
        );
      case 'calendar':
        return (
          <g>
            <rect x="69" y="18" width="18" height="17" rx="4" fill="#FFFFFF" stroke="#263248" strokeWidth="2" />
            <path
              d="M69 22.5C69 20.01 71.01 18 73.5 18H82.5C84.99 18 87 20.01 87 22.5V24H69V22.5Z"
              fill="#42BFA9"
              stroke="#263248"
              strokeWidth="2"
            />
            <circle cx="74" cy="28.5" r="1.4" fill="#7054DF" />
            <circle cx="78" cy="28.5" r="1.4" fill="#42BFA9" />
            <circle cx="82" cy="28.5" r="1.4" fill="#FF8277" />
          </g>
        );
      case 'stats':
        return (
          <g>
            <rect x="68" y="16" width="20" height="19" rx="4.5" fill="#FFFFFF" stroke="#263248" strokeWidth="2" />
            <rect x="72" y="26" width="3.2" height="5.5" rx="1" fill="#A88AF7" />
            <rect x="76.5" y="23" width="3.2" height="8.5" rx="1" fill="#7054DF" />
            <rect x="81" y="19.5" width="3.2" height="12" rx="1" fill="#42BFA9" />
          </g>
        );
      case 'gpa':
        return (
          <g>
            <path
              d="M48 4L66 11L48 18L30 11L48 4Z"
              fill="#263248"
              stroke="#263248"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path d="M38 14.5V20C38 22 42.5 23.5 48 23.5C53.5 23.5 58 22 58 20V14.5" fill="#42BFA9" stroke="#263248" strokeWidth="1.8" />
            <path d="M62 12.8V20" stroke="#FFC75E" strokeWidth="2" strokeLinecap="round" />
            <circle cx="62" cy="21" r="2" fill="#FFC75E" stroke="#263248" strokeWidth="1.4" />
          </g>
        );
      case 'notes':
        return (
          <g>
            <rect x="70" y="18" width="16" height="18" rx="3.5" fill="#FFC75E" stroke="#263248" strokeWidth="2" />
            <path d="M74 23H82M74 27H82M74 31H79" stroke="#263248" strokeWidth="1.8" strokeLinecap="round" />
            <rect x="79" y="18" width="3.2" height="6" fill="#FF8277" stroke="#263248" strokeWidth="1.3" />
          </g>
        );
      case 'focus':
        return (
          <g>
            <path
              d="M22 39C22 21 33 13 48 13C63 13 74 21 74 39"
              stroke="#42BFA9"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            <rect x="17.5" y="34" width="6.5" height="12" rx="3.2" fill="#FF8277" stroke="#263248" strokeWidth="2" />
            <rect x="72" y="34" width="6.5" height="12" rx="3.2" fill="#FF8277" stroke="#263248" strokeWidth="2" />
          </g>
        );
      case 'loading':
        return (
          <g>
            <circle cx="74" cy="20" r="2.6" fill="#42BFA9" stroke="#263248" strokeWidth="1.5" />
            <circle cx="81" cy="17" r="2.2" fill="#FFC75E" stroke="#263248" strokeWidth="1.5" />
            <circle cx="86" cy="22" r="1.8" fill="#FF8277" stroke="#263248" strokeWidth="1.4" />
          </g>
        );
      case 'error':
        return (
          <g>
            <circle cx="77" cy="22" r="8.5" fill="#FFC75E" stroke="#263248" strokeWidth="2" />
            <path
              d="M74.8 19.6C74.8 18.2 75.8 17.3 77.1 17.3C78.4 17.3 79.3 18.2 79.3 19.4C79.3 20.5 78.4 21 77.6 21.6C77.1 22 77 22.4 77 23.2"
              stroke="#263248"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <circle cx="77" cy="25.8" r="1.2" fill="#263248" />
          </g>
        );
      default:
        return null;
    }
  };

  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 select-none ${SIZE_MAP[size]} ${
        isAnimated ? 'animate-pipu-float' : ''
      } drop-shadow-[0_6px_14px_rgba(112,84,223,0.18)] dark:drop-shadow-[0_6px_16px_rgba(168,138,247,0.28)] ${className}`}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <svg viewBox="0 0 96 96" fill="none" className="w-full h-full">
        <defs>
          <radialGradient id={bodyGradId} cx="35%" cy="25%" r="78%">
            <stop offset="0%" stopColor="#A88AF7" />
            <stop offset="52%" stopColor="#7054DF" />
            <stop offset="100%" stopColor="#5237BD" />
          </radialGradient>
          <linearGradient id={pocketGradId} x1="32" y1="59" x2="64" y2="77" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FF9D94" />
            <stop offset="55%" stopColor="#FF8277" />
            <stop offset="100%" stopColor="#E66459" />
          </linearGradient>
          <linearGradient id={faceGradId} x1="30" y1="31" x2="66" y2="56" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#EFE9FF" />
          </linearGradient>
          <linearGradient id={strapGradId} x1="19" y1="31" x2="26" y2="67" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#65D6C2" />
            <stop offset="100%" stopColor="#2EA08D" />
          </linearGradient>
          <radialGradient id={shadowGradId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#263248" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#263248" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Studio ground shadow */}
        <ellipse cx="48" cy="88.5" rx="26" ry="4.5" fill={`url(#${shadowGradId})`} />

        {/* Little sneakers */}
        <g>
          <path d="M36 77V83" stroke="#263248" strokeWidth="5.2" strokeLinecap="round" />
          <path d="M36 77V83" stroke="#553CC2" strokeWidth="2.8" strokeLinecap="round" />
          <rect x="30" y="81.5" width="11.5" height="5.5" rx="2.75" fill="#42BFA9" stroke="#263248" strokeWidth="2" />

          <path d="M60 77V83" stroke="#263248" strokeWidth="5.2" strokeLinecap="round" />
          <path d="M60 77V83" stroke="#553CC2" strokeWidth="2.8" strokeLinecap="round" />
          <rect x="54.5" y="81.5" width="11.5" height="5.5" rx="2.75" fill="#42BFA9" stroke="#263248" strokeWidth="2" />
        </g>

        {/* Mint Shoulder Straps */}
        <path
          d="M25 31C18.5 34 17 44 19 56C20 62 23 66 26 67"
          fill={`url(#${strapGradId})`}
          stroke="#263248"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path
          d="M71 31C77.5 34 79 44 77 56C76 62 73 66 70 67"
          fill={`url(#${strapGradId})`}
          stroke="#263248"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />

        {/* Top Grab Handle with Amber clasp accent */}
        <path
          d="M39 20C39 13.5 43 10.5 48 10.5C53 10.5 57 13.5 57 20"
          stroke="#263248"
          strokeWidth="6.4"
          strokeLinecap="round"
        />
        <path
          d="M39 20C39 13.5 43 10.5 48 10.5C53 10.5 57 13.5 57 20"
          stroke="#42BFA9"
          strokeWidth="3.2"
          strokeLinecap="round"
        />

        {/* Arms */}
        {renderLeftArm()}
        {renderRightArm()}

        {/* Main 3D Purple Backpack Body */}
        <rect
          x="23"
          y="20"
          width="50"
          height="60"
          rx="18"
          fill={`url(#${bodyGradId})`}
          stroke="#263248"
          strokeWidth="2.5"
        />

        {/* Soft 3D Studio Top Rim Highlight + Base Volume Shadow */}
        <path
          d="M29 25.5C35 22.8 43 22.2 54 22.6"
          stroke="#D7C9FF"
          strokeOpacity="0.82"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <path
          d="M24.5 67C24.5 74 30 78.5 38 78.5H58C66 78.5 71.5 74 71.5 67V70C71.5 75.5 66 79 58 79H38C30 79 24.5 75.5 24.5 70V67Z"
          fill="#4A32AD"
          fillOpacity="0.65"
        />

        {/* Soft Lilac 3D Face Panel */}
        <rect
          x="30"
          y="31.5"
          width="36"
          height="24.5"
          rx="11.5"
          fill={`url(#${faceGradId})`}
          stroke="#263248"
          strokeWidth="2.1"
        />

        {/* Coral Cheek Blush */}
        <ellipse cx="35.5" cy="47.5" rx="3.4" ry="1.9" fill="#FF8277" fillOpacity="0.62" />
        <ellipse cx="60.5" cy="47.5" rx="3.4" ry="1.9" fill="#FF8277" fillOpacity="0.62" />

        {/* Expressive Friendly Eyes & Mouth */}
        {renderFace()}

        {/* Coral Front Pocket (#FF8277) */}
        <rect
          x="30"
          y="59.5"
          width="36"
          height="16.8"
          rx="7.5"
          fill={`url(#${pocketGradId})`}
          stroke="#263248"
          strokeWidth="2.2"
        />
        {/* 3D highlight on front pocket */}
        <path
          d="M34 61.5H62"
          stroke="#FFD0CB"
          strokeOpacity="0.65"
          strokeWidth="1.4"
          strokeLinecap="round"
        />

        {/* Mint Zipper Track & Amber Pull Tab */}
        <path
          d="M33.5 63.5H62.5"
          stroke="#263248"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <path
          d="M35 63.5H61"
          stroke="#42BFA9"
          strokeWidth="1.6"
          strokeDasharray="2 2.2"
          strokeLinecap="round"
        />
        <rect
          x="53"
          y="62.2"
          width="4.8"
          height="7.5"
          rx="2"
          fill="#FFC75E"
          stroke="#263248"
          strokeWidth="1.6"
        />

        {/* Mint Woven Tag on Coral Pocket */}
        <rect
          x="35"
          y="68.3"
          width="11"
          height="4.4"
          rx="2.2"
          fill="#42BFA9"
          stroke="#263248"
          strokeWidth="1.3"
        />

        {/* Contextual Mood Accessory */}
        {renderAccessory()}
      </svg>
    </span>
  );
}
