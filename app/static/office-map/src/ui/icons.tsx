import type { ReactNode } from 'react'

export type IconProps = { size?: number; title?: string }

/** Shared 20px grid. Stroke scales proportionally at 16px and 24px. */
function Glyph({ size = 20, title, children }: IconProps & { children: ReactNode }) {
  return <svg width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true} style={{ flexShrink: 0, verticalAlign: 'middle' }}>{title && <title>{title}</title>}{children}</svg>
}

export function CloseIcon(props: IconProps) {
  return <Glyph {...props}><path d="m5 5 10 10M15 5 5 15" /></Glyph>
}

export function ChevronLeftIcon(props: IconProps) {
  return <Glyph {...props}><path d="m12 4-6 6 6 6" /></Glyph>
}

export function ChevronDownIcon(props: IconProps) {
  return <Glyph {...props}><path d="m4 7 6 6 6-6" /></Glyph>
}

export function BackIcon(props: IconProps) {
  return <Glyph {...props}><path d="M17 10H3m6-6-6 6 6 6" /></Glyph>
}

export function PinIcon(props: IconProps) {
  return <Glyph {...props}><path d="M16 8c0 4-6 9-6 9S4 12 4 8a6 6 0 1 1 12 0Z" /><circle cx="10" cy="8" r="2" /></Glyph>
}

export function MailIcon(props: IconProps) {
  return <Glyph {...props}><rect x="2.5" y="4" width="15" height="12" rx="1.5" /><path d="m3 5 7 5 7-5" /></Glyph>
}

export function PlusIcon(props: IconProps) {
  return <Glyph {...props}><path d="M10 3v14M3 10h14" /></Glyph>
}

export function SendIcon(props: IconProps) {
  return <Glyph {...props}><path d="m3 3 14 7-14 7 2-7-2-7Zm2 7h12" /></Glyph>
}

export function CheckIcon(props: IconProps) {
  return <Glyph {...props}><path d="m3.5 10 4.5 4.5 8.5-9" /></Glyph>
}

export function SearchIcon(props: IconProps) {
  return <Glyph {...props}><circle cx="8.5" cy="8.5" r="5.5" /><path d="m13 13 4 4" /></Glyph>
}

export function LayersIcon(props: IconProps) {
  return <Glyph {...props}><path d="m2 6 8-4 8 4-8 4-8-4Zm0 4 8 4 8-4M2 14l8 4 8-4" /></Glyph>
}

export function HistoryIcon(props: IconProps) {
  return <Glyph {...props}><path d="M3 8a7 7 0 1 1 1 7M3 3v5h5m2-2v4l3 2" /></Glyph>
}

export function PeopleIcon(props: IconProps) {
  return <Glyph {...props}><circle cx="7" cy="6" r="3" /><path d="M1.5 17v-1a5.5 5.5 0 0 1 11 0v1M13 3.5a3 3 0 0 1 0 5.5m2 3a4.5 4.5 0 0 1 3.5 4.5v.5" /></Glyph>
}

export function RoomIcon(props: IconProps) {
  return <Glyph {...props}><path d="M8 17H3V3h14v14h-4M3 9h5m4 0h5M10 3v6M8 17v-4a4 4 0 0 1 4 4" /></Glyph>
}

export function PageIcon(props: IconProps) {
  return <Glyph {...props}><path d="M12 2.5H5a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-10l-4-4Zm0 0v4h4M7 10h6m-6 3.5h4" /></Glyph>
}

export function InboxIcon(props: IconProps) {
  return <Glyph {...props}><path d="M2.5 11 5 4h10l2.5 7v5H2.5v-5Zm0 0h4l1.5 2h4l1.5-2h4" /></Glyph>
}

export function HelpIcon(props: IconProps) {
  return <Glyph {...props}><circle cx="10" cy="10" r="7.5" /><path d="M7.5 7.5a2.5 2.5 0 0 1 5 0c0 2-2.5 2-2.5 4" /><circle cx="10" cy="14.5" r=".6" fill="currentColor" stroke="none" /></Glyph>
}

export function SparkleIcon(props: IconProps) {
  return <Glyph {...props}><path d="m9 3 2 5 5 2-5 2-2 5-2-5-5-2 5-2 2-5Zm7-1v4m-2-2h4" /></Glyph>
}

export function ThermometerIcon(props: IconProps) {
  return <Glyph {...props}><path d="M7.5 11.5V5a2.5 2.5 0 0 1 5 0v6.5a4 4 0 1 1-5 0ZM10 7v7" /><circle cx="10" cy="14.5" r="1" fill="currentColor" stroke="none" /></Glyph>
}

export function DropletIcon(props: IconProps) {
  return <Glyph {...props}><path d="M10 2.5C8 5.5 4.5 9 4.5 12a5.5 5.5 0 0 0 11 0c0-3-3.5-6.5-5.5-9.5Z" /></Glyph>
}

export function BoltIcon(props: IconProps) {
  return <Glyph {...props}><path d="m11.5 2-8 9h6l-1 7 8-10h-6l1-6Z" /></Glyph>
}

export function SprayBottleIcon(props: IconProps) {
  return <Glyph {...props}><path d="M8 7V3h5v3H8m0-3H5m7 3 2 3M7 7h5v3l2 3v4.5H5V13l2-3V7Zm-2 6h9" /></Glyph>
}

export function MonitorIcon(props: IconProps) {
  return <Glyph {...props}><rect x="2" y="3" width="16" height="11" rx="1.5" /><path d="M10 14v3m-4 0h8" /></Glyph>
}

export function ChairIcon(props: IconProps) {
  return <Glyph {...props}><path d="M6 9.5v-5A1.5 1.5 0 0 1 7.5 3h5A1.5 1.5 0 0 1 14 4.5v5M6 12V9.5H3v5A1.5 1.5 0 0 0 4.5 16h11a1.5 1.5 0 0 0 1.5-1.5v-5h-3V12H6Zm-.5 4v1.5m9-1.5v1.5" /></Glyph>
}

export function RoomNoteIcon(props: IconProps) {
  return <Glyph {...props}><rect x="4" y="2.5" width="12" height="15" rx="1.5" /><path d="M7 6h6M7 9h3m-3 4 2 2 4-4" /></Glyph>
}

/** One action the agent ran: a prompt chevron and its line. */
export function ToolStepIcon(props: IconProps) {
  return <Glyph {...props}><path d="m5 6 4 4-4 4m6 0h4" /></Glyph>
}

/** A stop on the map's route: a ringed dot, not a pin. */
export function RouteStopIcon(props: IconProps) {
  return <Glyph {...props}><circle cx="10" cy="10" r="6.5" /><circle cx="10" cy="10" r="2" fill="currentColor" stroke="none" /></Glyph>
}

/** A route between two stops. */
export function RouteIcon(props: IconProps) {
  return <Glyph {...props}><circle cx="4.5" cy="15.5" r="2" /><circle cx="15.5" cy="4.5" r="2" /><path d="M4.5 13.5V12a2 2 0 0 1 2-2h7a2 2 0 0 0 2-2V6.5" /></Glyph>
}

/** Play it again. */
export function ReplayIcon(props: IconProps) {
  return <Glyph {...props}><path d="M4 10a6 6 0 1 0 2-4.5M4 3v3h3" /></Glyph>
}
