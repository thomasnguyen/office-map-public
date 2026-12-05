import { create } from 'zustand'
import { FLOORS, FLOOR_GAP, findRoom, roomById, stackedRooms, toWorldX, toWorldZ, type FloorId, type Room } from './data/office'
import { SEED_NOTES, fromStored, isApproved, type RoomNote } from './data/notes'
import { SEED_TICKETS, type Category, type Ticket } from './data/tickets'
import { computeInsights } from './insights'
import { fetchRequests, saveLocation } from './data/jira'
import { SampleLoadError, loadSampleOffice, moveTo, removeSampleOffice } from './data/sample'
import { STAND_IN, inJira, jiraFetch, notesApi, projectKey, sampleStore, spaceApi } from './forge'

export type View = FloorId | 'all'

/**
 * Where the requests on the map come from. 'sample': the invented office kept in this browser
 * (outside Jira), always labelled as sample. 'jira': the project's requests, read from Jira. Among
 * them can be sample requests "Load sample office" created; each of those is marked `sample`.
 */
export type Source = 'loading' | 'sample' | 'jira'

export interface Draft {
  floor: FloorId
  roomId: string
  x: number
  z: number
  /** pre-picked kind of problem (the tour uses it) */
  category?: Category
  /** pre-typed description (the tour uses it) */
  summary?: string
}

/** resolving a request, then (maybe) turning what fixed it into a room note */
export interface Resolving {
  key: string
  step: 'resolve' | 'note'
  resolution: string
  draft: string
  /** writing to Jira or app storage right now */
  busy?: boolean
  /** why the last step failed, in words */
  error?: string | null
}

export interface Focus {
  x: number
  y: number
  z: number
  /** distance scale: 1 is a room close-up, bigger pulls back */
  dist: number
  /** look from a low side angle (to see two stacked floors) */
  side?: boolean
}

export interface Merge {
  key: string
  floor: FloorId
  fromX: number
  fromZ: number
  toX: number
  toZ: number
  t0: number
}

/**
 * What the agent just did, for the map to show (brief 44). 'land': the agent placed a request; the camera goes to
 * the room and the pin drops in, and `repeat` adds the two-floor glass view for a few seconds. 'tour': the agent
 * answered about rooms; the camera visits each (room ids, in order) and comes back. The scene plays it and clears it.
 */
export type AgentCue =
  | { kind: 'land'; key: string; roomId: string; floor: FloorId; repeat: boolean }
  | { kind: 'tour'; stops: string[] }

interface State {
  agentCue: AgentCue | null
  /** play it on the map; a cue still playing is replaced. The scene clears it when done */
  playAgentCue: (cue: AgentCue) => void
  tickets: Ticket[]
  source: Source
  /** the JSM project the requests come from (inside Jira) */
  projectKey: string | null
  /** why the real requests couldn't be read or a spot couldn't be saved, in words */
  jiraError: string | null
  /** request keys whose new spot is being written to Jira right now */
  saving: Record<string, true>
  /**
   * withSamples false (the Confluence guide): skip the sample-office list, whose resolver the macro doesn't have.
   * quiet (the tour's catch-up read, brief 36): only requests that are new drop in, and a failed read changes nothing.
   */
  loadRequests: (withSamples?: boolean, quiet?: boolean) => Promise<void>
  /** true when the requests come from the self-test's local stand-in, not a real site */
  standIn: boolean
  /** how many sample requests Office Map created in this project (from app storage) */
  sampleCount: number
  /** "Load sample office" or its undo is running */
  sampleBusy: 'load' | 'remove' | null
  /** what the running load or undo is doing, in words */
  sampleProgress: string | null
  /** stored sample batches in this project (a batch with no requests is a load that didn't finish) */
  sampleBatches: number
  /** another load or undo holds the project's lock */
  samplePending: boolean
  /** how the last load or undo went, in words; stays until dismissed or the next one starts */
  sampleMessage: string | null
  /** why the last load or undo failed; stays until dismissed or the next one starts */
  sampleError: string | null
  loadSample: () => Promise<void>
  removeSample: () => Promise<void>
  dismissSample: () => void
  view: View
  history: boolean
  mode: 'browse' | 'report' | 'place'
  placingKey: string | null
  selectedRoom: string | null
  selectedTicket: string | null
  hoverTicket: string | null
  draft: Draft | null
  focus: Focus | null
  focusN: number
  activeInsight: string | null
  /** pin key -> performance.now() when its drop starts */
  drops: Record<string, number>
  /** pin key -> performance.now() of its last attention pulse */
  pulses: Record<string, number>
  merge: Merge | null
  notes: RoomNote[]
  resolving: Resolving | null
  startResolve: (key: string, resolution?: string) => void
  submitResolution: (resolution: string, draft: string) => Promise<void>
  /** approved: false keeps it as a draft, seen only on the queue page */
  saveNote: (text: string, approved?: boolean) => Promise<string>
  approveNote: (id: string) => Promise<void>
  deleteNote: (id: string) => Promise<void>
  /** why the last note change failed, in words */
  notesError: string | null
  loadNotes: () => Promise<void>
  skipNote: () => void
  retireNote: (id: string) => void
  confirmNote: (id: string) => void
  setView: (view: View) => void
  setHistory: (on: boolean) => void
  startReport: () => void
  cancelMode: () => void
  placeDraft: (draft: Draft | null) => void
  submitDraft: (summary: string, category: Category) => string
  joinRequest: (key: string) => void
  startPlacing: (key: string) => void
  placeTicket: (roomId: string, x: number, z: number) => void
  selectRoom: (id: string | null) => void
  selectTicket: (key: string | null) => void
  setHover: (key: string | null) => void
  pulse: (key: string) => void
  activateInsight: (id: string | null) => void
  /** add a request created elsewhere (Rovo chat); returns its key */
  addTicket: (t: Omit<Ticket, 'key'>) => string
  reset: () => void
  /** the office plan changed (room builder, or a saved plan read at startup): forget what pointed at rooms that are gone, then read again */
  officeChanged: (reload?: boolean) => void
}

/**
 * Requests against the plan on show, in memory only (Jira keeps its property): one whose room isn't on the plan
 * any more shows as "No location yet"; one whose spot is outside its room (the room moved or shrank in the
 * builder) keeps the room and loses the spot, so its pin goes to the room's middle and the row says "Pin the exact spot".
 */
export const placedInPlan = (tickets: Ticket[]): Ticket[] =>
  tickets.map((t) => {
    if (!t.roomId) return t
    const room = findRoom(t.roomId)
    if (!room) return { ...t, roomId: null, x: null, z: null }
    const off = 0.05
    if (t.x != null && t.z != null && (t.x < room.x0 - off || t.x > room.x1 + off || t.z < room.z0 - off || t.z > room.z1 + off)) return { ...t, x: null, z: null }
    return t
  })

const STORE_KEY = 'office-map-poc.tickets.v2'
const NOTES_KEY = 'office-map-poc.notes.v1'

function loadNotes(): RoomNote[] {
  try {
    const raw = localStorage.getItem(NOTES_KEY)
    if (raw) return JSON.parse(raw) as RoomNote[]
  } catch {
    // fall through
  }
  return SEED_NOTES
}

function saveNotes(notes: RoomNote[]) {
  try {
    localStorage.setItem(NOTES_KEY, JSON.stringify(notes))
  } catch {
    // session only
  }
}

/** the active approved note for a room and kind of problem, if any (newest first in the list) */
export function noteFor(notes: RoomNote[], roomId: string | null, category: Category): RoomNote | undefined {
  return roomId ? notes.find((n) => n.status === 'active' && isApproved(n) && n.roomId === roomId && n.category === category) : undefined
}

/** who is saving a note: the signed-in Jira user's display name */
async function myName(): Promise<string> {
  try {
    const res = await jiraFetch('/rest/api/3/myself', { headers: { Accept: 'application/json' } })
    if (res.ok) return String(((await res.json()) as { displayName?: string }).displayName ?? 'Facilities')
  } catch {
    // fall through
  }
  return 'Facilities'
}

/** the resolution as a Jira comment (ADF) */
const commentBody = (text: string) => ({ body: { type: 'doc', version: 1, content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] } })

function load(): Ticket[] {
  try {
    const raw = localStorage.getItem(STORE_KEY)
    if (raw) return JSON.parse(raw) as Ticket[]
  } catch {
    // fall through to the seed
  }
  return SEED_TICKETS
}

function save(tickets: Ticket[]) {
  // real requests keep their spot on the Jira issue, never in this browser
  if (useStore.getState().source !== 'sample') return
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(tickets))
  } catch {
    // private mode: the demo still works for this session
  }
}

export function floorY(floor: FloorId, view: View): number {
  return view === 'all' && floor === 2 ? FLOOR_GAP : 0
}

export function isVisible(floor: FloorId, view: View): boolean {
  return view === 'all' || view === floor
}

/** where a ticket's pin goes: its exact spot, or the middle of its room when only the room is known */
export function pinSpot(t: Ticket): { x: number; z: number } | null {
  if (!t.roomId) return null
  if (t.x != null && t.z != null) return { x: t.x, z: t.z }
  const room = roomById(t.roomId)
  return { x: (room.x0 + room.x1) / 2, z: (room.z0 + room.z1) / 2 }
}

function roomFocus(room: Room, view: View): Focus {
  const span = Math.max(room.x1 - room.x0, room.z1 - room.z0)
  return {
    x: toWorldX((room.x0 + room.x1) / 2),
    y: floorY(room.floor, view),
    z: toWorldZ((room.z0 + room.z1) / 2),
    dist: Math.max(1.05, span / 4.5),
  }
}

/** the opening rain: open tickets drop in, quickly, oldest first */
function openingDrops(tickets: Ticket[]): Record<string, number> {
  const t0 = performance.now() + 500
  const out: Record<string, number> = {}
  tickets
    .filter((t) => t.status !== 'done')
    .sort((a, b) => b.daysAgo - a.daysAgo)
    .forEach((t, i) => (out[t.key] = t0 + i * 45))
  return out
}

/** a quiet re-read: the pins already on the map stay put, only the requests that are new drop in */
function laterDrops(drops: Record<string, number>, before: Ticket[], after: Ticket[]): Record<string, number> {
  const had = new Set(before.map((t) => t.key))
  const out = { ...drops }
  const t0 = performance.now() + 200
  after.filter((t) => !had.has(t.key) && t.status !== 'done').forEach((t, i) => (out[t.key] = t0 + i * 45))
  return out
}

// Inside Jira, start empty and load the project's requests; never flash the sample office first.
const forge = inJira()
const initial = forge ? [] : load()

const message = (e: unknown) => (e instanceof Error ? e.message : String(e))
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

export const useStore = create<State>((set, get) => ({
  agentCue: null,
  // (a copy, so the same cue played twice is still a new one to the scene)
  playAgentCue: (cue) => set({ agentCue: { ...cue } }),
  tickets: initial,
  source: forge ? 'loading' : 'sample',
  projectKey: null,
  jiraError: null,
  saving: {},

  standIn: STAND_IN,
  sampleCount: 0,
  sampleBusy: null,
  sampleProgress: null,
  sampleMessage: null,
  sampleError: null,
  sampleBatches: 0,
  samplePending: false,

  loadRequests: async (withSamples = true, quiet = false) => {
    if (!forge) return
    let key: string | null = null
    try {
      key = await projectKey()
      // an empty project shows an empty map and "Load sample office"; nothing invented is shown as if it were on the site
      const [tickets, status] = await Promise.all([
        fetchRequests(jiraFetch, key),
        (withSamples ? sampleStore.status(key) : Promise.resolve(null)).catch((e) => {
          console.error('[office-map] could not read the sample list:', e)
          return null
        }),
      ])
      // only the read's own error is cleared here; a load or undo error stays (sampleError)
      set({
        tickets: placedInPlan(tickets),
        source: 'jira',
        projectKey: key,
        jiraError: null,
        drops: quiet ? laterDrops(get().drops, get().tickets, tickets) : openingDrops(tickets),
        sampleCount: status?.batches.reduce((n, b) => n + b.issues.length, 0) ?? 0,
        sampleBatches: status?.batches.length ?? 0,
        samplePending: !!status?.pending,
      })
      void get().loadNotes()
    } catch (e) {
      console.error('[office-map] could not read requests:', e)
      if (quiet) return
      set({ tickets: [], source: 'jira', projectKey: key, jiraError: `Couldn't read ${key ?? 'the'} requests. ${message(e)}` })
    }
  },

  loadSample: async () => {
    const key = get().projectKey
    if (!forge || !key || get().sampleBusy) return
    set({ sampleBusy: 'load', sampleProgress: 'Starting…', sampleMessage: null, sampleError: null })
    try {
      // the request type an admin chose for this space (brief 31); none chosen: the best-fitting one, as before
      const chosen = await spaceApi.get().catch(() => null)
      const typeId = chosen?.projectKey === key ? chosen.requestTypeId : null
      const r = await loadSampleOffice(jiraFetch, sampleStore, key, (sampleProgress) => set({ sampleProgress }), typeId, notesApi)
      const parts = [`Added ${plural(r.created.length, 'sample request')} to ${key}.`]
      if (r.resolved) parts.push(`${r.resolved} moved to a Done status through ${key}'s workflow.`)
      if (r.notMoved.length) parts.push(`${plural(r.notMoved.length, 'request')} stayed in ${key}'s first status: ${r.notMoved[0].why}.`)
      if (r.createErrors.length) parts.push(`Jira refused some: ${r.createErrors[0]}`)
      if (r.note) parts.push('Harbour has a sample room note.')
      else if (r.noteError) parts.push(`The sample room note wasn't added: ${r.noteError}.`)
      set({ sampleMessage: parts.join(' ') })
    } catch (e) {
      console.error('[office-map] could not load the sample office:', e)
      // a SampleLoadError already says what happened and what's left
      set({ sampleError: e instanceof SampleLoadError ? e.message : `The sample office wasn't added. ${message(e)}` })
    }
    // refresh first, then go idle: the error above has to survive the refresh
    await get().loadRequests()
    set({ sampleBusy: null, sampleProgress: null })
  },

  removeSample: async () => {
    const key = get().projectKey
    if (!forge || !key || get().sampleBusy) return
    set({ sampleBusy: 'remove', sampleProgress: 'Starting…', sampleMessage: null, sampleError: null, selectedTicket: null, selectedRoom: null, mode: 'browse', placingKey: null })
    try {
      const r = await removeSampleOffice(jiraFetch, sampleStore, key, (sampleProgress) => set({ sampleProgress }), notesApi)
      const parts = [`Deleted ${plural(r.deleted.length, 'sample request')}. Other ${key} requests weren't touched.`]
      if (r.gone.length) parts.push(`${plural(r.gone.length, 'was', 'were')} already deleted.`)
      if (r.kept.length) parts.push(`Left ${r.kept.map((k) => k.key).join(', ')} alone: ${r.kept[0].why}.`)
      if (r.failed.length) parts.push(`Couldn't delete ${r.failed.map((k) => k.key).join(', ')}: ${r.failed[0].why}. They're still on the list; try again later.`)
      if (r.notes) parts.push('The sample room note went with them.')
      if (r.noteFailed?.length) parts.push(`The sample room note is still there: ${r.noteFailed[0]}. Remove again, or delete it in Harbour's panel.`)
      set(r.failed.length || r.noteFailed?.length ? { sampleError: parts.join(' ') } : { sampleMessage: parts.join(' ') })
    } catch (e) {
      console.error('[office-map] could not remove the sample office:', e)
      set({ sampleError: `The sample requests weren't removed. ${message(e)}` })
    }
    await get().loadRequests()
    set({ sampleBusy: null, sampleProgress: null })
  },

  dismissSample: () => set({ sampleMessage: null, sampleError: null }),
  view: 1,
  history: false,
  mode: 'browse',
  placingKey: null,
  selectedRoom: null,
  selectedTicket: null,
  hoverTicket: null,
  draft: null,
  focus: null,
  focusN: 0,
  activeInsight: null,
  drops: openingDrops(initial),
  pulses: {},
  merge: null,
  // the invented room notes belong to the sample office only, never under real requests
  notes: forge ? [] : loadNotes(),
  resolving: null,

  startResolve: (key, resolution = '') => set({ resolving: { key, step: 'resolve', resolution, draft: '' }, mode: 'browse', draft: null }),
  notesError: null,
  loadNotes: async () => {
    if (!forge) return
    try {
      const stored = await notesApi.list()
      // a deleted room's notes stay in storage, hidden until a plan has that room again
      set({ notes: stored.map((n) => fromStored(n)).filter((n) => findRoom(n.roomId)), notesError: null })
    } catch (e) {
      console.error('[office-map] could not read room notes:', e)
      set({ notesError: `Couldn't read room notes. ${message(e)}` })
    }
  },

  submitResolution: async (resolution, draft) => {
    const r = get().resolving
    if (!r) return
    if (get().source === 'jira') {
      // resolve the real request through its own workflow, with what fixed it as a comment
      set({ resolving: { ...r, busy: true, error: null } })
      const moved = await moveTo(jiraFetch, r.key, 'done').catch((e) => ({ ok: false as const, why: message(e) }))
      if (!moved.ok) return set({ resolving: { ...r, busy: false, error: `${r.key} wasn't resolved: ${moved.why}.` } })
      if (resolution.trim()) {
        await jiraFetch(`/rest/api/3/issue/${encodeURIComponent(r.key)}/comment`, {
          method: 'POST',
          headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
          body: JSON.stringify(commentBody(resolution.trim())),
        }).catch((e) => console.error(`[office-map] the resolution comment on ${r.key} failed:`, e))
      }
      const all = get().tickets.map((t) => (t.key === r.key ? { ...t, status: 'done' as const, statusName: moved.status, daysAgo: 0 } : t))
      set((s) => ({ tickets: all, history: true, resolving: { ...r, resolution, draft, step: 'note', busy: false, error: null }, pulses: { ...s.pulses, [r.key]: performance.now() } }))
      return
    }
    const all = get().tickets.map((t) => (t.key === r.key ? { ...t, status: 'done' as const, daysAgo: 0 } : t))
    save(all)
    set((s) => ({ tickets: all, history: true, resolving: { ...r, resolution, draft, step: 'note' }, pulses: { ...s.pulses, [r.key]: performance.now() } }))
  },
  saveNote: async (text, approved = true) => {
    const r = get().resolving
    const t = r && get().tickets.find((x) => x.key === r.key)
    if (!r || !t?.roomId) return ''
    if (forge) {
      set({ resolving: { ...r, busy: true, error: null } })
      try {
        const saved = await notesApi.save({ roomId: t.roomId, text, fromKey: t.key, category: t.category, author: await myName(), approved })
        set((s) => ({ notes: [fromStored(saved), ...s.notes], resolving: null, selectedRoom: t.roomId }))
        return saved.id
      } catch (e) {
        console.error('[office-map] could not save the room note:', e)
        set({ resolving: { ...r, busy: false, error: `The note wasn't saved. ${message(e)}` } })
        return ''
      }
    }
    const id = `note-${Date.now()}`
    // a newer note on the same room and kind replaces the old one
    const notes = get()
      .notes.map((n) => (n.status === 'active' && n.roomId === t.roomId && n.category === t.category ? { ...n, status: 'retired' as const } : n))
      .concat({ id, roomId: t.roomId, category: t.category, text, fromKey: t.key, approvedBy: 'You', daysAgo: 0, status: 'active', approved })
    saveNotes(notes)
    set({ notes, resolving: null })
    return id
  },
  approveNote: async (id) => {
    const n = get().notes.find((x) => x.id === id)
    if (!n) return
    try {
      const saved = forge ? fromStored(await notesApi.approve(n.roomId, id)) : { ...n, approved: true }
      set((s) => ({ notes: s.notes.map((x) => (x.id === id ? saved : x)), notesError: null }))
    } catch (e) {
      set({ notesError: `The note wasn't approved. ${message(e)}` })
    }
  },
  deleteNote: async (id) => {
    const n = get().notes.find((x) => x.id === id)
    if (!n) return
    try {
      if (forge) await notesApi.remove(n.roomId, id)
      const notes = get().notes.filter((x) => x.id !== id)
      if (!forge) saveNotes(notes)
      set({ notes, notesError: null })
    } catch (e) {
      set({ notesError: `The note wasn't deleted. ${message(e)}` })
    }
  },
  skipNote: () => set({ resolving: null }),
  retireNote: (id) => {
    const notes = get().notes.map((n) => (n.id === id ? { ...n, status: 'retired' as const } : n))
    saveNotes(notes)
    set({ notes })
  },
  confirmNote: (id) => {
    const notes = get().notes.map((n) => (n.id === id ? { ...n, confirmed: true } : n))
    saveNotes(notes)
    set({ notes })
  },

  setView: (view) => set((s) => ({ view, selectedRoom: null, selectedTicket: null, activeInsight: null, focus: null, focusN: s.focusN + 1 })),
  setHistory: (history) => set({ history }),
  startReport: () => set({ mode: 'report', draft: null, selectedTicket: null, activeInsight: null }),
  cancelMode: () => set({ mode: 'browse', draft: null, placingKey: null }),
  placeDraft: (draft) => set({ draft }),

  submitDraft: (summary, category) => {
    const { draft, tickets } = get()
    if (!draft) return ''
    const next = Math.max(...tickets.map((tk) => Number(tk.key.split('-')[1]))) + 1
    const key = `FAC-${next}`
    const ticket: Ticket = {
      key,
      summary,
      category,
      status: 'open',
      roomId: draft.roomId,
      x: draft.x,
      z: draft.z,
      daysAgo: 0,
      reporter: 'You',
      participants: 0,
      channel: 'portal',
    }
    const all = [ticket, ...tickets]
    save(all)
    set((s) => ({
      tickets: all,
      drops: { ...s.drops, [key]: performance.now() },
      mode: 'browse',
      draft: null,
      selectedRoom: draft.roomId,
      selectedTicket: key,
    }))
    return key
  },

  joinRequest: (key) => {
    const { draft, tickets } = get()
    const all = tickets.map((tk) => (tk.key === key ? { ...tk, participants: tk.participants + 1 } : tk))
    save(all)
    const tk = all.find((x) => x.key === key)!
    const spot = pinSpot(tk)!
    const merge: Merge | null = draft ? { key, floor: draft.floor, fromX: draft.x, fromZ: draft.z, toX: spot.x, toZ: spot.z, t0: performance.now() } : null
    set((s) => ({ tickets: all, mode: 'browse', draft: null, merge, pulses: { ...s.pulses, [key]: performance.now() + 520 } }))
    get().selectTicket(tk.key)
  },

  startPlacing: (key) => set({ mode: 'place', placingKey: key, draft: null, selectedTicket: key, activeInsight: null }),

  placeTicket: (roomId, x, z) => {
    const key = get().placingKey
    if (!key) return
    const before = get().tickets.find((tk) => tk.key === key)
    if (!before) return
    const all = get().tickets.map((tk) => (tk.key === key ? { ...tk, roomId, x, z } : tk))
    save(all)
    set((s) => ({ tickets: all, mode: 'browse', placingKey: null, drops: { ...s.drops, [key]: performance.now() } }))
    get().selectTicket(key)
    if (get().source !== 'jira') return
    // the pin shows straight away; the spot is written to the request's officeMap.location property
    set((s) => ({ saving: { ...s.saving, [key]: true }, jiraError: null }))
    const done = () =>
      set((s) => {
        const saving = { ...s.saving }
        delete saving[key]
        return { saving }
      })
    saveLocation(jiraFetch, key, { roomId, x, z })
      .then((v) => {
        set((s) => ({ tickets: s.tickets.map((tk) => (tk.key === key ? { ...tk, ...v } : tk)) }))
        done()
      })
      .catch((e) => {
        console.error(`[office-map] could not save ${key}'s spot:`, e)
        // put it back where Jira still has it
        set((s) => ({
          tickets: s.tickets.map((tk) => (tk.key === key ? { ...tk, roomId: before.roomId, x: before.x, z: before.z } : tk)),
          jiraError: `${key} wasn't pinned. ${message(e)}`,
        }))
        done()
      })
  },

  selectRoom: (id) => {
    if (!id) return set({ selectedRoom: null, selectedTicket: null, activeInsight: null })
    const room = roomById(id)
    let view = get().view
    if (!isVisible(room.floor, view)) view = room.floor
    set((s) => ({ view, selectedRoom: id, selectedTicket: null, activeInsight: null, focus: roomFocus(room, view), focusN: s.focusN + 1 }))
  },

  selectTicket: (key) => {
    if (!key) return set({ selectedTicket: null })
    const tk = get().tickets.find((x) => x.key === key)
    if (!tk) return
    if (!tk.roomId) return set({ selectedTicket: key, selectedRoom: null })
    const room = roomById(tk.roomId)
    let view = get().view
    if (!isVisible(room.floor, view)) view = room.floor
    const history = get().history || tk.status === 'done'
    const spot = pinSpot(tk)!
    set((s) => ({
      view,
      history,
      selectedRoom: room.id,
      selectedTicket: key,
      activeInsight: null,
      focus: { x: toWorldX(spot.x), y: floorY(room.floor, view), z: toWorldZ(spot.z), dist: 1.15 },
      focusN: s.focusN + 1,
    }))
  },

  setHover: (hoverTicket) => set({ hoverTicket }),
  pulse: (key) => set((s) => ({ pulses: { ...s.pulses, [key]: performance.now() } })),

  activateInsight: (id) => {
    if (!id) return set({ activeInsight: null })
    const insight = computeInsights(get().tickets).find((i) => i.id === id)
    if (!insight) return
    const room = insight.room
    if (!insight.stacked) {
      get().selectRoom(room.id)
      return set({ history: true, activeInsight: id })
    }
    // the payoff: both floors, x-ray on the column, the column's tickets re-drop oldest first
    const column = [room, ...stackedRooms(room)]
    const ids = new Set(column.map((r) => r.id))
    const t0 = performance.now() + 1000
    const drops: Record<string, number> = { ...get().drops }
    get()
      .tickets.filter((t) => t.roomId && ids.has(t.roomId) && t.category === insight.category && t.daysAgo <= 90)
      .sort((a, b) => b.daysAgo - a.daysAgo)
      .forEach((t, i) => (drops[t.key] = t0 + i * 110))
    const x0 = Math.max(...column.map((r) => r.x0))
    const x1 = Math.min(...column.map((r) => r.x1))
    const z0 = Math.max(...column.map((r) => r.z0))
    const z1 = Math.min(...column.map((r) => r.z1))
    set((s) => ({
      view: 'all',
      history: true,
      activeInsight: id,
      selectedRoom: null,
      selectedTicket: null,
      drops,
      focus: { x: toWorldX((x0 + x1) / 2), y: FLOOR_GAP / 2, z: toWorldZ((z0 + z1) / 2), dist: 1.65, side: true },
      focusN: s.focusN + 1,
    }))
  },

  addTicket: (fields) => {
    const tickets = get().tickets
    const key = `FAC-${Math.max(...tickets.map((tk) => Number(tk.key.split('-')[1]))) + 1}`
    const all = [{ ...fields, key }, ...tickets]
    save(all)
    set((s) => ({ tickets: all, drops: { ...s.drops, [key]: performance.now() } }))
    return key
  },

  reset: () => {
    try {
      localStorage.removeItem(STORE_KEY)
      localStorage.removeItem(NOTES_KEY)
    } catch {
      // nothing stored
    }
    set((s) => ({
      tickets: SEED_TICKETS,
      view: 1,
      history: false,
      mode: 'browse',
      placingKey: null,
      selectedRoom: null,
      selectedTicket: null,
      draft: null,
      activeInsight: null,
      merge: null,
      notes: SEED_NOTES,
      resolving: null,
      drops: openingDrops(SEED_TICKETS),
      focus: null,
      focusN: s.focusN + 1,
    }))
  },

  officeChanged: (reload = true) => {
    set((s) => ({
      tickets: placedInPlan(s.tickets),
      notes: s.notes.filter((n) => findRoom(n.roomId)),
      view: s.view === 'all' ? (FLOORS.length > 1 ? 'all' : 1) : FLOORS.includes(s.view) ? s.view : 1,
      mode: 'browse',
      placingKey: null,
      selectedRoom: null,
      selectedTicket: null,
      draft: null,
      activeInsight: null,
      merge: null,
      resolving: null,
      focus: null,
      focusN: s.focusN + 1,
    }))
    if (forge && reload) {
      void get().loadRequests()
      void get().loadNotes()
    }
  },
}))
