/**
 * The app icon (direction B): two floor plates in plan, one marked spot, on a navy tile.
 * Same drawing as assets/app-icon.svg, which is the file for the Forge app's icon.
 */
export function AppIcon({ size = 28 }: { size?: number }) {
  return (
    <svg className="app-icon" width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden style={{ flex: 'none' }}>
      <rect width="64" height="64" rx="14" fill="#172b4d" />
      <path d="M10 37.5 32 25l22 12.5L32 50z" fill="#7aa7f5" />
      <path d="M10 27.5 32 15l22 12.5L32 40z" fill="#ffffff" />
      <g stroke="#172b4d" strokeWidth="1.8" strokeLinecap="round">
        <path d="M43 21.25 21 33.75" />
        <path d="M48.5 24.4 40.2 29.1" />
      </g>
      <circle cx="25.5" cy="25.8" r="4.6" fill="#0e9f9f" />
      <circle cx="25.5" cy="25.8" r="1.9" fill="#172b4d" />
    </svg>
  )
}
