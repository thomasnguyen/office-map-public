/**
 * The app icon: a faceted teal marker hovering over the one amber room on an office floor.
 * Same drawings as assets/app-icon.svg (large, also the Forge app icon) and assets/app-icon-small.svg
 * (small cut, edges on whole pixels at 16px). Glossy versions sit beside them in assets/.
 */
export function AppIcon({ size = 28 }: { size?: number }) {
  return (
    <svg className="app-icon" width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden style={{ flex: 'none' }}>
      {size <= 32 ? (
        <>
        <defs>
        <linearGradient id="omss-tile" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
        <stop stopColor="#1e355e" />
        <stop offset="1" stopColor="#0b1730" />
        </linearGradient>
        </defs>
        <rect width="64" height="64" rx="14" fill="url(#omss-tile)" />
        <path d="M8 36L32 48V56L8 44Z" fill="#6e96ca" />
        <path d="M32 48L56 36V44L32 56Z" fill="#365e97" />
        <path d="M16 40L32 48V56L16 48Z" fill="#e7a02e" />
        <path d="M32 48L48 40V48L32 56Z" fill="#b87120" />
        <path d="M32 24L56 36L32 48L8 36Z" fill="#9fb6d0" />
        <path d="M32 32L48 40L32 48L16 40Z" fill="#ffc53d" />
        <path d="M16 12L32 20V36Z" fill="#2bd0b5" />
        <path d="M32 20L48 12L32 36Z" fill="#16a4a0" />
        <path d="M32 4L48 12L32 20L16 12Z" fill="#83f5d9" />
        </>
      ) : (
        <>
        <defs>
        <linearGradient id="oms-tile" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
        <stop stopColor="#1e355e" />
        <stop offset="1" stopColor="#0b1730" />
        </linearGradient>
        </defs>
        <rect width="64" height="64" rx="14" fill="url(#oms-tile)" />
        <path d="M10 37L32 48V56L10 45Z" fill="#7198cc" />
        <path d="M32 48L54 37V45L32 56Z" fill="#365f99" />
        <path d="M21 42.5L32 48V56L21 50.5Z" fill="#df9b2c" />
        <path d="M32 48L43 42.5V50.5L32 56Z" fill="#ad681e" />
        <path d="M32 26L54 37L32 48L10 37Z" fill="#bfcee1" />
        <path d="M10 37L32 26L54 37" fill="none" stroke="#edf5ff" strokeWidth="0.75" strokeLinejoin="round" />
        <path d="M32 37L43 42.5L32 48L21 42.5Z" fill="#ffc53d" />
        <path d="M17 31.5L23 34.5V36.5L17 33.5Z" fill="#b3c7de" />
        <path d="M25 33.5L23 34.5V36.5L25 35.5Z" fill="#819dbd" />
        <path d="M19 30.5L25 33.5L23 34.5L17 31.5Z" fill="#e6eff9" />
        <path d="M33 35.5L36 37V39L33 37.5Z" fill="#b3c7de" />
        <path d="M38 36L36 37V39L38 38Z" fill="#819dbd" />
        <path d="M35 34.5L38 36L36 37L33 35.5Z" fill="#e6eff9" />
        <path d="M20 39L22 40V42L20 41Z" fill="#b3c7de" />
        <path d="M30 36L22 40V42L30 38Z" fill="#819dbd" />
        <path d="M28 35L30 36L22 40L20 39Z" fill="#e6eff9" />
        <path d="M40 39L43 40.5V42.5L40 41Z" fill="#b3c7de" />
        <path d="M45 39.5L43 40.5V42.5L45 41.5Z" fill="#819dbd" />
        <path d="M42 38L45 39.5L43 40.5L40 39Z" fill="#e6eff9" />
        <path d="M21 13.5L32 19V39.5Z" fill="#29c6ae" />
        <path d="M32 19L43 13.5L32 39.5Z" fill="#119b98" />
        <path d="M32 8L43 13.5L32 19L21 13.5Z" fill="#76edcf" />
        </>
      )}
    </svg>
  )
}
