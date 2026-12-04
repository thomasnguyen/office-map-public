// The help center panel's edge: hand the spot to the raise-request form (view.submit), and ask the
// app's portal resolver (src/portal.js) about open requests in the room and whether this help center gets the map.
// Outside Forge (`?portal` in vite dev or the self-test) a local preview answers instead, and says so.
import { PANEL_FIELD, panelValue } from '../../../../shared/portal.js'
import type { Category } from '../data/tickets'
import type { StoredNote } from '../data/notes'
import { inForge } from '../forge'
import { PLAN_D, PLAN_W } from '../data/office'

/** Shown only when the customer can already open that request in the help center (src/portal.js). */
export interface Duplicate {
  key: string
  summary: string
  status: string
  roomId: string
  /** the customer's own relation to it: never anything about anyone else */
  you: 'reporter' | 'participant' | null
  canJoin: boolean
}
export type JoinResult = { ok: true; key: string; already?: 'reporter' | 'participant'; added?: boolean } | { ok: false; why: string }

export interface Spot {
  roomId: string
  x: number
  z: number
}

export const LOCAL_PREVIEW = !inForge()

const bridge = () => import('@forge/bridge')

/** Tells the form what to save when the customer sends it. Called on every change. */
export async function submitSpot(spot: Spot | null, category: Category | null): Promise<void> {
  const value = panelValue(spot, category, { planW: PLAN_W, planD: PLAN_D })
  const payload = { fields: value ? [{ key: PANEL_FIELD, value }] : [], isValid: true }
  if (LOCAL_PREVIEW) {
    ;(window as unknown as { __officeMapSubmitted?: unknown }).__officeMapSubmitted = payload
    return
  }
  await (await bridge()).view.submit(payload)
}

// The local preview's one open request: a made-up kitchen leak, so the duplicate box can be seen without a site.
// In the Bathrooms the preview acts like a request the customer can't see: only the hedged line.
const PREVIEW_DUP: Duplicate = { key: 'FAC-142', summary: 'Sample: Kitchen tap drips all night', status: 'Waiting for support', roomId: 'l1-kitchen', you: null, canJoin: true }

/**
 * `duplicate`: an open request of this kind in the room that the customer can already see.
 * `nearby`: there is an open one of this kind in the room, whether or not they may see which.
 */
export interface RoomCheck {
  duplicate: Duplicate | null
  nearby: boolean
}

export async function checkRoom(roomId: string, category: Category): Promise<RoomCheck> {
  if (LOCAL_PREVIEW) {
    if (category !== 'plumbing') return { duplicate: null, nearby: false }
    if (roomId === PREVIEW_DUP.roomId) return { duplicate: PREVIEW_DUP, nearby: true }
    return { duplicate: null, nearby: roomId === 'l1-bath' }
  }
  const r = (await (await bridge()).invoke('portalCheck', { roomId, category })) as Partial<RoomCheck>
  return { duplicate: r.duplicate ?? null, nearby: !!r.nearby }
}

/**
 * Whether this help center gets the map: the service space an admin chose for Office Map (brief 31), else a
 * Facilities project, or one that already has requests on the map. Which of those is on the page's root as
 * data-office-map-space="chosen|rule|no" for the e2e checks.
 */
export async function shouldShow(): Promise<boolean> {
  if (LOCAL_PREVIEW) return true
  const r = (await (await bridge()).invoke('portalSetup', {})) as { show?: boolean; chosen?: boolean }
  document.documentElement.dataset.officeMapSpace = r.chosen ? 'chosen' : r.show ? 'rule' : 'no'
  return !!r.show
}

export async function joinRequest(roomId: string, category: Category, key: string): Promise<JoinResult> {
  if (LOCAL_PREVIEW) return { ok: true, key, added: true }
  return (await (await bridge()).invoke('portalJoin', { roomId, category, key })) as JoinResult
}

/** The help center page of a request, in the same tab. */
export async function openRequest(key: string): Promise<void> {
  if (LOCAL_PREVIEW) return
  const b = await bridge()
  const ctx = (await b.view.getContext()) as { extension?: { portal?: { id?: unknown } } }
  const id = ctx.extension?.portal?.id
  if (id == null) return
  await b.router.navigate(`/servicedesk/customer/portal/${encodeURIComponent(String(id))}/${encodeURIComponent(key)}`)
}

/** The room's approved notes, newest first (src/notes.js getRoomNotes; drafts never reach the help center). */
export async function roomNotes(roomId: string): Promise<StoredNote[]> {
  if (LOCAL_PREVIEW) {
    if (roomId !== 'l1-kitchen') return []
    return [{ id: 'note-preview', roomId, text: "The dishwasher's drain filter clogs. If it stops draining midweek, clear the filter before calling a plumber.", author: 'Local preview', fromKey: null, createdAt: new Date().toISOString(), approved: true, category: 'plumbing' }]
  }
  return (await (await bridge()).invoke('getRoomNotes', { roomId })) as StoredNote[]
}
