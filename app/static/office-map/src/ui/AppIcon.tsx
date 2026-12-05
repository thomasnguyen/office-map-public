/**
 * The app icon: a floor slab with one room carved out (the room where the problem is), lit like a model.
 * Same drawing as assets/app-icon.svg, which is the file for the Forge app's icon.
 */
export function AppIcon({ size = 28 }: { size?: number }) {
  return (
    <svg className="app-icon" width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden style={{ flex: 'none' }}>
      <defs>
        <linearGradient id="om-tile" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#1a2438" /><stop offset="1" stopColor="#0b111d" />
        </linearGradient>
        <linearGradient id="om-top" x1="32" y1="12" x2="32" y2="31.5" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#dfe3ea" />
        </linearGradient>
        <linearGradient id="om-left" x1="8" y1="25.5" x2="32" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#aab1bd" /><stop offset="1" stopColor="#6d7584" />
        </linearGradient>
        <linearGradient id="om-right" x1="56" y1="25.5" x2="32" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#6b7384" /><stop offset="1" stopColor="#4a5263" />
        </linearGradient>
        <linearGradient id="om-wallL" x1="32" y1="24" x2="18.67" y2="40.5" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#1c2330" /><stop offset="1" stopColor="#39404d" />
        </linearGradient>
        <linearGradient id="om-wallR" x1="32" y1="24" x2="45.33" y2="40.5" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#4a5261" /><stop offset="1" stopColor="#7f8796" />
        </linearGradient>
        <linearGradient id="om-floor" x1="32" y1="33" x2="32" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#1d6ff2" /><stop offset="1" stopColor="#3d8bff" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="14" fill="url(#om-tile)" />
      <path d="M8 25.5 18.67 31.5V40.5L32 48V52L8 38.5Z" fill="url(#om-left)" />
      <path d="M56 25.5 45.33 31.5V40.5L32 48V52L56 38.5Z" fill="url(#om-right)" />
      <path d="M32 24 18.67 31.5V40.5L32 33Z" fill="url(#om-wallL)" />
      <path d="M32 24 45.33 31.5V40.5L32 33Z" fill="url(#om-wallR)" />
      <path d="M32 33 45.33 40.5 32 48 18.67 40.5Z" fill="url(#om-floor)" />
      <path d="M32 12 56 25.5 45.33 31.5 32 24 18.67 31.5 8 25.5Z" fill="url(#om-top)" />
    </svg>
  )
}
