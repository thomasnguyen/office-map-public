// Types for insights.js (shared by the page and the backend).
type Category = 'hvac' | 'plumbing' | 'electrical' | 'cleaning' | 'av' | 'furniture' | 'other'
type RoomLike = { id: string; floor: number }
type TicketLike = { roomId: string | null; category: Category; daysAgo: number }
export interface RepeatGroup<R extends RoomLike = RoomLike> {
  room: R
  category: Category
  count: number
  stacked: { room: R; count: number } | null
}
export const WINDOW_DAYS: number
export const REPEAT_MIN: number
export function repeatGroups<R extends RoomLike>(tickets: TicketLike[], rooms: R[], stackedOf: (room: R) => R[]): RepeatGroup<R>[]
export function repeatRequests<T extends TicketLike>(tickets: T[], g: { room: RoomLike; category: Category; stacked: { room: RoomLike } | null }): T[]
export function repeatTotal(g: { count: number; stacked: { count: number } | null }): number
export function computeInsights(tickets: TicketLike[]): (RepeatGroup & { id: string; title: string; meta: string; hint: string })[]
