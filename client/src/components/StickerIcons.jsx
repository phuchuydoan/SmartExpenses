/**
 * Playful cartoon filled-outline SVG stickers (thick #14102B strokes, flat bright fills,
 * white shine highlights) designed to peek joyfully over neo-brutalist card corners.
 */

export function CoinWalletSticker({ className = 'size-14' }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
      {/* Hard sticker drop shadow */}
      <rect x="11" y="21" width="44" height="32" rx="9" fill="#14102B" />
      {/* Wallet body */}
      <rect x="8" y="18" width="44" height="32" rx="9" fill="#4CE0C6" stroke="#14102B" strokeWidth="3" />
      {/* Clasp flap */}
      <rect x="37" y="28" width="18" height="12" rx="6" fill="#FF9EC4" stroke="#14102B" strokeWidth="3" />
      <circle cx="44" cy="34" r="2.5" fill="#14102B" />
      {/* Popping gold coin */}
      <circle cx="29" cy="17" r="11" fill="#FFD23F" stroke="#14102B" strokeWidth="3" />
      <path d="M29 12V22M26 14.5C26 13.4 27.3 12.8 29 12.8C30.7 12.8 32 13.5 32 14.6C32 16.4 26 16.4 26 18.4C26 19.6 27.3 20.3 29 20.3C30.7 20.3 32 19.6 32 18.5" stroke="#14102B" strokeWidth="2.4" strokeLinecap="round" />
      {/* Cartoon white shine */}
      <path d="M14 25H21" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" />
    </svg>
  );
}

export function TrophySticker({ className = 'size-12' }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
      {/* Handles */}
      <path d="M18 16H11C11 26 15 31 21 31" stroke="#14102B" strokeWidth="3" strokeLinecap="round" fill="#FFD23F" />
      <path d="M46 16H53C53 26 49 31 43 31" stroke="#14102B" strokeWidth="3" strokeLinecap="round" fill="#FFD23F" />
      {/* Cup body */}
      <path d="M18 12H46V26C46 34.5 39.7 41 32 41C24.3 41 18 34.5 18 26V12Z" fill="#FFD23F" stroke="#14102B" strokeWidth="3" strokeLinejoin="round" />
      {/* Stem & base */}
      <rect x="28" y="41" width="8" height="8" fill="#FF9EC4" stroke="#14102B" strokeWidth="3" />
      <rect x="20" y="48" width="24" height="8" rx="4" fill="#C4A5FF" stroke="#14102B" strokeWidth="3" />
      {/* Star inside cup */}
      <path d="M32 18L34.3 22.8L39.5 23.5L35.7 27.2L36.6 32.3L32 29.8L27.4 32.3L28.3 27.2L24.5 23.5L29.7 22.8L32 18Z" fill="#FFFFFF" stroke="#14102B" strokeWidth="2.2" strokeLinejoin="round" />
    </svg>
  );
}

export function BillBellSticker({ className = 'size-12' }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
      {/* Clapper */}
      <circle cx="32" cy="50" r="5" fill="#FFD23F" stroke="#14102B" strokeWidth="3" />
      {/* Bell dome */}
      <path d="M32 12C22 12 16 19.5 16 29V38L11 45H53L48 38V29C48 19.5 42 12 32 12Z" fill="#FFD23F" stroke="#14102B" strokeWidth="3" strokeLinejoin="round" />
      {/* Top ring */}
      <circle cx="32" cy="10" r="3.5" fill="#FF9EC4" stroke="#14102B" strokeWidth="3" />
      {/* Motion lines */}
      <path d="M9 21C7 25 7 29 9 33" stroke="#14102B" strokeWidth="3" strokeLinecap="round" />
      <path d="M55 21C57 25 57 29 55 33" stroke="#14102B" strokeWidth="3" strokeLinecap="round" />
      {/* Shine */}
      <path d="M23 23C22 26 22 29 22 32" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function BoltAlertSticker({ className = 'size-14' }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
      <circle cx="34" cy="34" r="22" fill="#14102B" />
      <circle cx="31" cy="31" r="22" fill="#FF8773" stroke="#14102B" strokeWidth="3" />
      <path d="M34 15L21 33H31L28 47L41 29H31L34 15Z" fill="#FFD23F" stroke="#14102B" strokeWidth="2.8" strokeLinejoin="round" />
    </svg>
  );
}

export function StarSparkSticker({ className = 'size-12' }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
      <path d="M34 10L40 26L56 32L40 38L34 54L28 38L12 32L28 26L34 10Z" fill="#14102B" />
      <path d="M31 7L37 23L53 29L37 35L31 51L25 35L9 29L25 23L31 7Z" fill="#FFD23F" stroke="#14102B" strokeWidth="3" strokeLinejoin="round" />
      <circle cx="49" cy="14" r="5" fill="#4CE0C6" stroke="#14102B" strokeWidth="2.6" />
      <circle cx="14" cy="48" r="4" fill="#FF9EC4" stroke="#14102B" strokeWidth="2.6" />
    </svg>
  );
}

export function PiggySticker({ className = 'size-12' }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
      {/* Legs */}
      <rect x="19" y="45" width="8" height="10" rx="3" fill="#FF9EC4" stroke="#14102B" strokeWidth="3" />
      <rect x="37" y="45" width="8" height="10" rx="3" fill="#FF9EC4" stroke="#14102B" strokeWidth="3" />
      {/* Body */}
      <ellipse cx="32" cy="34" rx="20" ry="15" fill="#FF9EC4" stroke="#14102B" strokeWidth="3" />
      {/* Ear */}
      <path d="M20 22L16 13L26 17Z" fill="#FF9EC4" stroke="#14102B" strokeWidth="3" strokeLinejoin="round" />
      {/* Snout */}
      <ellipse cx="51" cy="35" rx="6" ry="5" fill="#FFD23F" stroke="#14102B" strokeWidth="3" />
      <circle cx="50" cy="34.5" r="1.2" fill="#14102B" />
      <circle cx="53" cy="34.5" r="1.2" fill="#14102B" />
      {/* Eye */}
      <circle cx="40" cy="29" r="2.2" fill="#14102B" />
      {/* Coin slot */}
      <path d="M27 24H37" stroke="#14102B" strokeWidth="3" strokeLinecap="round" />
      {/* Coin dropping */}
      <circle cx="32" cy="14" r="6" fill="#FFD23F" stroke="#14102B" strokeWidth="2.8" />
    </svg>
  );
}
