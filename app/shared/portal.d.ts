// Types for portal.js (shared by the page and the backend).
type Category = 'hvac' | 'plumbing' | 'electrical' | 'cleaning' | 'av' | 'furniture' | 'other'
export interface PanelSpot {
  roomId: string
  x: number
  z: number
  category: Category | null
}
export const APP_PROPERTY_KEY: string
export const PANEL_FIELD: string
export const LOCATION_PROPERTY: string
export const SAMPLE_PROPERTY: string
export const CATEGORY_IDS: Category[]
export const ROOM_ID: RegExp
export function isCategory(c: unknown): c is Category
export function guessCategory(text: string): Category
export function panelValue(spot: { roomId: string; x: number; z: number } | null, category: Category | null, size?: { planW: number; planD: number }): { v: 1; roomId: string; x: number; z: number; category?: Category } | null
export function parsePanelProperty(raw: unknown): PanelSpot | null
export function locationFromPanel(raw: unknown): { roomId: string; x: number; z: number } | null
export function categoryOfIssue(issue: unknown): Category
export function openInRoomJql(projectKey: string, roomId: string): string
