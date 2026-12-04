// The help center panel's edge: hand the spot to the raise-request form (view.submit), and ask the
// app's portal resolver (src/portal.js, run as the app) about open requests in the room.
// Outside Forge (`?portal` in vite dev or the self-test) a local preview answers instead, and says so.
import { PANEL_FIELD, panelValue } from '../../../../shared/portal.js'
import type { Category } from '../data/tickets'
import { inForge } from '../forge'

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
  const value = panelValue(spot, category)
  const payload = { fields: value ? [{ key: PANEL_FIELD, value }] : [], isValid: true }
  if (LOCAL_PREVIEW) {
    ;(window as unknown as { __officeMapSubmitted?: unknown }).__officeMapSubmitted = payload
    return
  }
  await (await bridge()).view.submit(payload)
}

// The local preview's one open request: a made-up kitchen leak, so the duplicate box can be seen without a site.
const PREVIEW_DUP: Duplicate = { key: 'FAC-142', summary: 'Sample: Kitchen tap drips all night', status: 'Waiting for support', roomId: 'l1-kitchen', you: null, canJoin: true }

export async function checkRoom(roomId: string, category: Category): Promise<Duplicate | null> {
  if (LOCAL_PREVIEW) return roomId === PREVIEW_DUP.roomId && category === 'plumbing' ? PREVIEW_DUP : null
  const r = (await (await bridge()).invoke('portalCheck', { roomId, category })) as { duplicate: Duplicate | null }
  return r.duplicate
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
