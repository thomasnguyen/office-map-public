// The room builder's state: the plan being edited, which floor and room are picked, and saving. While it is
// open the page's office (data/office.ts) shows the draft, so the 3D preview is the real model; closing puts
// back whatever is saved.
//
// For brief 20 (a floor-plan picture traced into rooms): call loadDraftPlan(plan) with the traced plan. The
// builder opens on it, unsaved, every room fresh (ids follow names until the first save), for a person to
// check, fix and save. Nothing is stored until they press Save.
import { create } from 'zustand'
import { checkPlan, copyPlan } from '../../../../shared/plan.js'
import { OFFICE_SOURCE, SAMPLE, currentPlan, setOffice, type FloorId, type OfficePlan, type Room } from '../data/office'
import { planApi } from '../forge'
import { placedInPlan, useStore } from '../store'
import type { Ticket } from '../data/tickets'
import { blankPlan, removedRooms, requestsInRemoved } from './model'

export type Origin = 'saved' | 'sample' | 'blank' | 'draft'
export interface Underlay {
  url: string
  floor: FloorId
  /** where the picture sits on the footprint, metres */
  x: number
  z: number
  w: number
  d: number
}

interface BuilderState {
  open: boolean
  plan: OfficePlan
  /** where the plan being edited came from */
  origin: Origin
  floor: FloorId
  tool: 'rooms' | 'doors'
  doorWidth: number
  selected: string | null
  /** ids of rooms never saved: their id still follows their name */
  fresh: string[]
  dirty: boolean
  busy: 'save' | 'reset' | null
  /** a step that's waiting for a yes: saving over rooms with requests, resetting, starting again */
  confirm: null | { kind: 'save'; hits: { room: Room; keys: string[] }[] } | { kind: 'reset' } | { kind: 'sample' } | { kind: 'blank' }
  error: string | null
  /** a plan is saved for this site (so "Reset to sample" has something to delete) */
  hasSaved: boolean
  savedAt: string | null
  /** the office on show when the builder opened: what "removed rooms" is measured against */
  before: OfficePlan
  /** the last edit's problem ("That would overlap Kitchen."), shown under the grid */
  hint: string | null
  /** bumps when a new room is drawn, so its name field takes the focus */
  focusName: number
  /** brief 20: the uploaded floor plan, shown faintly under its floor's grid (this session only, never saved) */
  underlay: Underlay | null
  underlayOn: boolean
  /** what the reader did ("Traced 9 rooms and 6 doors"), and what it left out */
  traced: { rooms: number; doors: number; dropped: string[]; seconds: number; preview: boolean; file: string } | null
  /** the upload dialog is open */
  uploading: boolean

  openBuilder: (draft?: OfficePlan, origin?: Origin) => void
  close: () => void
  edit: (plan: OfficePlan, extra?: Partial<BuilderState>) => void
  set: (patch: Partial<BuilderState>) => void
  startFrom: (what: 'sample' | 'blank') => void
  save: (force?: boolean) => Promise<void>
  reset: () => Promise<void>
}

/** the requests on the page when the builder opened: what the "placed in a removed room" warning counts */
let ticketsAtOpen: Ticket[] = []

/**
 * Show this plan in every view of the page: the preview is the app's scene, reading data/office.ts. Requests
 * whose room isn't on the draft step off the map meanwhile (in memory only), so no pin points at nothing.
 */
const show = (plan: OfficePlan) => {
  setOffice(plan, 'saved')
  useStore.setState({ tickets: placedInPlan(ticketsAtOpen), notes: useStore.getState().notes.filter((n) => plan.rooms.some((r) => r.id === n.roomId)) })
}

export const useBuilder = create<BuilderState>((set, get) => ({
  open: false,
  plan: blankPlan(),
  origin: 'blank',
  floor: 1,
  tool: 'rooms',
  doorWidth: 1.2,
  selected: null,
  fresh: [],
  dirty: false,
  busy: null,
  confirm: null,
  error: null,
  hasSaved: false,
  savedAt: null,
  before: currentPlan(),
  hint: null,
  focusName: 0,
  underlay: null,
  underlayOn: true,
  traced: null,
  uploading: false,

  openBuilder: (draft, origin) => {
    const before = currentPlan()
    ticketsAtOpen = useStore.getState().tickets
    const saved = OFFICE_SOURCE === 'saved'
    // with nothing saved yet, start on a blank footprint; "Start from the sample office" is one click away
    const plan = draft ? copyPlan(draft) : saved ? before : blankPlan()
    const from: Origin = origin ?? (draft ? 'draft' : saved ? 'saved' : 'blank')
    set({
      open: true,
      plan,
      origin: from,
      before,
      floor: 1,
      tool: 'rooms',
      selected: null,
      fresh: from === 'draft' ? plan.rooms.map((r) => r.id) : [],
      dirty: from === 'draft',
      busy: null,
      confirm: null,
      error: null,
      hint: null,
      hasSaved: saved,
      underlay: null,
      traced: null,
      uploading: false,
    })
    show(plan)
    void planApi
      .get()
      .then((r) => set({ hasSaved: !!r.plan, savedAt: r.savedAt }))
      .catch(() => {})
  },

  close: () => {
    // put back what is saved (or the sample office), and let the page read its requests against it
    const { before } = get()
    setOffice(get().hasSaved ? before : null)
    set({ open: false, confirm: null })
    useStore.getState().officeChanged()
  },

  edit: (plan, extra) => {
    set({ plan, dirty: true, error: null, ...extra })
    show(plan)
  },

  set: (patch) => set(patch),

  startFrom: (what) => {
    const plan = what === 'sample' ? copyPlan(SAMPLE) : blankPlan()
    set({ plan, origin: what, floor: 1, selected: null, fresh: [], dirty: true, confirm: null, error: null, hint: null, underlay: null, traced: null })
    show(plan)
  },

  save: async (force = false) => {
    const { plan, before } = get()
    const checked = checkPlan(plan)
    if (!checked.plan) return set({ error: checked.error, confirm: null })
    // requests are never moved: ones placed in a room that's going away show as "No location yet"
    const hits = requestsInRemoved(ticketsAtOpen, removedRooms(before.rooms, checked.plan))
    if (hits.length && !force) return set({ confirm: { kind: 'save', hits } })
    set({ busy: 'save', confirm: null, error: null })
    try {
      const saved = await planApi.save(checked.plan)
      set({ busy: null, dirty: false, hasSaved: true, savedAt: saved.savedAt, fresh: [], before: saved.plan, plan: saved.plan, origin: 'saved' })
      setOffice(saved.plan, 'saved')
      set({ open: false })
      useStore.getState().officeChanged()
    } catch (e) {
      set({ busy: null, error: `The office wasn't saved. ${e instanceof Error ? e.message : String(e)}` })
    }
  },

  reset: async () => {
    set({ busy: 'reset', confirm: null, error: null })
    try {
      await planApi.reset()
      set({ busy: null, dirty: false, hasSaved: false, savedAt: null, open: false })
      setOffice(null)
      useStore.getState().officeChanged()
    } catch (e) {
      set({ busy: null, error: `The saved office wasn't removed. ${e instanceof Error ? e.message : String(e)}` })
    }
  },
}))

/**
 * Brief 20: open the builder on a traced plan, unsaved. Returns the check's problem, if any, without opening.
 * With the builder already open (the upload is in it), the draft replaces the plan being edited and the
 * office it opened on stays what Cancel goes back to. Traced rooms whose id a room on that office already
 * has (a traced "Kitchen" is l1-kitchen) keep it, so requests placed there stay placed.
 */
export function loadDraftPlan(plan: OfficePlan, extra?: Partial<Pick<BuilderState, 'underlay' | 'traced' | 'floor'>>): string | null {
  const checked = checkPlan(plan)
  if (!checked.plan) return checked.error
  const s = useBuilder.getState()
  if (!s.open) s.openBuilder(checked.plan, 'draft')
  const known = new Set(useBuilder.getState().before.rooms.map((r) => r.id))
  const fresh = checked.plan.rooms.filter((r) => !known.has(r.id)).map((r) => r.id)
  useBuilder.setState({ origin: 'draft', selected: null, confirm: null, hint: null, uploading: false, underlayOn: true, fresh, ...extra })
  useBuilder.getState().edit(checked.plan)
  return null
}

// e2e only (window.__officeMapE2E set before the page loads, never in normal use): the draft being edited, so
// drive.mjs can score a traced plan against the test plan's truth (e2e/plan-trace-eval.mjs --provider site)
if (typeof window !== 'undefined' && (window as unknown as { __officeMapE2E?: boolean }).__officeMapE2E) {
  ;(window as unknown as { __officeMapDraft: () => unknown }).__officeMapDraft = () => {
    const s = useBuilder.getState()
    return { plan: s.plan, image: s.underlay ? { x: s.underlay.x, z: s.underlay.z, w: s.underlay.w, d: s.underlay.d } : null, traced: s.traced }
  }
}
