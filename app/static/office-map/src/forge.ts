// The thin edge between the app and Jira: is this running inside a Forge page, which project is it
// on, a fetch that goes through the Forge bridge (as the signed-in user), and the app-storage record
// of sample requests (through the app's resolver, src/index.js).
// @forge/bridge is loaded only inside Forge: it throws on import anywhere else (vite dev, the
// judge-path self-test), and those run on sample data, or on the local stand-in below.
import { DEFAULT_PROJECT_KEY, pageProjectKey, type JiraFetch } from './data/jira'
import { parseBatch, type BeginResult, type SampleStore } from './data/sample'
import type { StoredNote } from './data/notes'
import type { FloorId, OfficePlan } from './data/office'
import type { Traced } from './builder/model'
import { checkPlan } from '../../../shared/plan.js'
import { queuePagePath, type HomeInfo, type HomeSpace } from './data/home'
import { PREVIEW, pace } from './preview'

/** True inside a Forge Custom UI iframe. */
export function inForge(): boolean {
  return !!(globalThis as { __bridge?: { callBridge?: unknown } }).__bridge?.callBridge
}

/**
 * The judge-path self-test's stand-in for Jira (`?standin` on the page URL, never set by Forge): a fake
 * Jira in this browser tab, so "Load sample office" and its undo can be clicked through without a site.
 * The data tag says "local stand-in" so its screenshots can't pass for a real site.
 */
export const STAND_IN = !inForge() && (() => {
  // the public preview build (brief 39) is the stand-in, whatever the URL says
  if (PREVIEW) return true
  try {
    return new URLSearchParams(globalThis.location?.search ?? '').get('standin') !== null
  } catch {
    return false
  }
})()
/** the stand-in's code (a fake Jira, about 9 KB) is fetched only when the page asks for it: never inside Forge */
const standin = () => import('./standin')

/** Talks to a Jira project: Forge, or the local stand-in. */
export const inJira = (): boolean => inForge() || STAND_IN

const bridge = () => import('@forge/bridge')

export const jiraFetch: JiraFetch = STAND_IN ? async (path, init) => (await standin()).standInFetch(path, init) : async (path, init) => (await bridge()).requestJira(path, init)

export const sampleStore: SampleStore = STAND_IN
  ? {
      status: async (...a) => (await standin()).standInStore.status(...a),
      begin: async (...a) => (await standin()).standInStore.begin(...a),
      end: async (...a) => (await standin()).standInStore.end(...a),
      put: async (...a) => (await standin()).standInStore.put(...a),
      remove: async (...a) => (await standin()).standInStore.remove(...a),
    }
  : {
      status: async (projectKey) => {
        const r = (await (await bridge()).invoke('sampleStatus', { projectKey })) as { batches?: unknown[]; pending?: { op: 'load' | 'remove'; startedAt: number } | null }
        return { batches: (r.batches ?? []).map((b) => parseBatch(b, projectKey)).filter((b) => b !== null), pending: r.pending ?? null }
      },
      begin: async (projectKey, token, op) => (await (await bridge()).invoke('beginSample', { projectKey, token, op })) as BeginResult,
      end: async (projectKey, token) => {
        await (await bridge()).invoke('endSample', { projectKey, token })
      },
      put: async (projectKey, batch) => {
        await (await bridge()).invoke('putSampleBatch', { projectKey, batch })
      },
      remove: async (projectKey, batchId) => {
        await (await bridge()).invoke('removeSampleBatch', { projectKey, batchId })
      },
    }

/**
 * The project whose requests go on the map: the one the queue page is in. A page without one (the Confluence
 * guide) reads the service space an admin chose (brief 31, src/space.js); the app's default
 * (`DEFAULT_PROJECT_KEY`) is only for a site where nobody has chosen one yet.
 */
export async function projectKey(): Promise<string> {
  if (STAND_IN) return DEFAULT_PROJECT_KEY
  const ctx = (await (await bridge()).view.getContext()) as { extension?: { project?: { key?: unknown } } }
  return pageProjectKey(ctx.extension?.project?.key, () => spaceApi.get())
}

/** The service space Office Map works with, chosen by an admin on the queue page (src/space.js). */
export interface SpaceSetting {
  projectKey: string
  projectName: string
  serviceDeskId: string | null
  requestTypeId: string | null
  requestTypeName: string
  setAt: string
  setBy: string
}
export interface SpaceSetup {
  space: SpaceSetting | null
  /** the queue page's project */
  here: string | null
  hereName?: string
  /** an admin of this space: sees the prompt and "Change" */
  canChoose: boolean
  requestTypes: { id: string; name: string }[]
}
export interface SpaceApi {
  get: () => Promise<SpaceSetting | null>
  setup: () => Promise<SpaceSetup>
  choose: (requestTypeId: string) => Promise<SpaceSetting | null>
  clear: () => Promise<void>
}

// outside Forge (vite dev, the stand-in): this browser, with the demo's request types; `?viewer` is a non-admin
const LOCAL_SPACE = 'office-map.space.v1'
const LOCAL_TYPES = [
  { id: '44', name: 'Report a maintenance issue' },
  { id: '45', name: 'Request a new desk or chair' },
  { id: '46', name: 'Ask a question' },
]
const localSpace: SpaceApi = {
  get: async () => {
    try {
      return JSON.parse(localStorage.getItem(LOCAL_SPACE) ?? 'null') as SpaceSetting | null
    } catch {
      return null
    }
  },
  setup: async () => {
    const admin = !new URLSearchParams(location.search).has('viewer')
    return { space: await localSpace.get(), here: DEFAULT_PROJECT_KEY, hereName: 'Facilities', canChoose: admin, requestTypes: admin ? LOCAL_TYPES : [] }
  },
  choose: async (requestTypeId) => {
    if (pace.on) await new Promise((r) => setTimeout(r, 300))
    const t = LOCAL_TYPES.find((x) => x.id === requestTypeId)
    if (!t) throw new Error("That request type isn't one of this space's.")
    const space: SpaceSetting = { projectKey: DEFAULT_PROJECT_KEY, projectName: 'Facilities', serviceDeskId: '5', requestTypeId: t.id, requestTypeName: t.name, setAt: new Date().toISOString(), setBy: 'local' }
    localStorage.setItem(LOCAL_SPACE, JSON.stringify(space))
    return space
  },
  clear: async () => localStorage.removeItem(LOCAL_SPACE),
}

export const spaceApi: SpaceApi = !inForge()
  ? localSpace
  : {
      get: async () => ((await (await bridge()).invoke('getSpace', {})) as { space: SpaceSetting | null }).space ?? null,
      setup: async () => (await (await bridge()).invoke('spaceSetup', {})) as SpaceSetup,
      choose: async (requestTypeId) => ((await (await bridge()).invoke('chooseSpace', { requestTypeId })) as { space: SpaceSetting | null }).space,
      clear: async () => {
        await (await bridge()).invoke('clearSpace', {})
      },
    }

/** Room notes in app storage (src/notes.js). The stand-in and the sample office outside Jira keep them in this tab. */
export interface NotesApi {
  list: () => Promise<StoredNote[]>
  save: (n: { roomId: string; text: string; fromKey: string | null; category: string; author: string; approved: boolean }) => Promise<StoredNote>
  approve: (roomId: string, id: string) => Promise<StoredNote>
  remove: (roomId: string, id: string) => Promise<void>
}

const localNotes: StoredNote[] = []
export const notesApi: NotesApi = STAND_IN
  ? {
      list: async () => [...localNotes],
      save: async (n) => {
        const note: StoredNote = { ...n, id: `note-${Date.now().toString(36)}`, createdAt: new Date().toISOString(), category: n.category as StoredNote['category'] }
        localNotes.unshift(note)
        return note
      },
      approve: async (_roomId, id) => {
        const n = localNotes.find((x) => x.id === id)!
        n.approved = true
        return n
      },
      remove: async (_roomId, id) => {
        // a note that's already gone (the stand-in keeps notes for this visit only) is fine
        const i = localNotes.findIndex((x) => x.id === id)
        if (i >= 0) localNotes.splice(i, 1)
      },
    }
  : {
      list: async () => (await (await bridge()).invoke('listNotes', { drafts: true })) as StoredNote[],
      save: async (n) => (await (await bridge()).invoke('saveRoomNote', n)) as StoredNote,
      approve: async (roomId, id) => (await (await bridge()).invoke('approveRoomNote', { roomId, id })) as StoredNote,
      remove: async (roomId, id) => {
        await (await bridge()).invoke('deleteRoomNote', { roomId, id })
      },
    }

/** The company's own office plan (src/officePlan.js). Outside Forge (vite dev, the stand-in) it lives in this browser. */
export interface PlanApi {
  get: () => Promise<{ plan: OfficePlan | null; savedAt: string | null }>
  /** admin: sees "Set up your office"; canEdit: may save (admins and the project's agents) */
  access: () => Promise<{ admin: boolean; agent: boolean; canEdit: boolean }>
  save: (plan: OfficePlan) => Promise<{ plan: OfficePlan; savedAt: string }>
  reset: () => Promise<void>
}

const LOCAL_PLAN = 'office-map.plan.v1'
const localPlan: PlanApi = {
  get: async () => {
    try {
      const raw = JSON.parse(localStorage.getItem(LOCAL_PLAN) ?? 'null') as (OfficePlan & { savedAt?: string }) | null
      const checked = raw ? checkPlan(raw) : null
      return checked?.plan ? { plan: checked.plan, savedAt: raw?.savedAt ?? null } : { plan: null, savedAt: null }
    } catch {
      return { plan: null, savedAt: null }
    }
  },
  // `?viewer` on the URL previews what someone who may not edit sees
  access: async () => (new URLSearchParams(location.search).has('viewer') ? { admin: false, agent: false, canEdit: false } : { admin: true, agent: false, canEdit: true }),
  save: async (plan) => {
    await new Promise((r) => setTimeout(r, 300))
    const checked = checkPlan(plan)
    if (!checked.plan) throw new Error(checked.error)
    const savedAt = new Date().toISOString()
    localStorage.setItem(LOCAL_PLAN, JSON.stringify({ ...checked.plan, savedAt }))
    return { plan: checked.plan, savedAt }
  },
  reset: async () => localStorage.removeItem(LOCAL_PLAN),
}

export const planApi: PlanApi = !inForge()
  ? localPlan
  : {
      get: async () => (await (await bridge()).invoke('getOfficePlan', {})) as { plan: OfficePlan | null; savedAt: string | null },
      access: async () => (await (await bridge()).invoke('officePlanAccess', {})) as { admin: boolean; agent: boolean; canEdit: boolean },
      save: async (plan) => (await (await bridge()).invoke('saveOfficePlan', { plan })) as { plan: OfficePlan; savedAt: string },
      reset: async () => {
        await (await bridge()).invoke('resetOfficePlan', {})
      },
    }

/**
 * "Upload a floor plan" (brief 20, src/planTrace.js): start a trace, then poll it. In Forge the picture goes to
 * the backend, which asks the vision model behind the ai-proxy Worker. Outside Forge there is no model: the
 * preview answers from replies recorded on the test floor plans (shared/planTraceRecorded.js), and says so.
 */
export interface TraceRequest {
  image: string
  width: number
  height: number
  planW: number
  planD: number | null
  floor: FloorId
  taken: string[]
  name: string
}
export type TraceResult =
  | { state: 'running'; id?: string; seconds?: number }
  | { state: 'done'; traced: Traced; tries: number; seconds: number; model: string }
  | { state: 'failed'; status: string; message: string }

export const traceIsPreview = !inForge()

async function previewTrace(req: TraceRequest): Promise<TraceResult> {
  const [{ traceImage, traceRooms, mockAdapter }, { RECORDED }] = await Promise.all([import('../../../shared/planTrace.js'), import('../../../shared/planTraceRecorded.js')])
  const t0 = performance.now()
  await new Promise((r) => setTimeout(r, 900))
  const r = await traceImage(mockAdapter(RECORDED as Record<string, string>), { dataUrl: req.image, name: req.name })
  if (!r.ok) return { state: 'failed', status: r.status, message: r.message }
  const traced = traceRooms(r.read, req)
  if (!traced.rooms.length) return { state: 'failed', status: 'failed', message: 'No rooms could be traced from this picture.' }
  return { state: 'done', traced, tries: r.tries, seconds: Math.round((performance.now() - t0) / 100) / 10, model: 'recorded replies (preview)' }
}

export async function traceFloorPlan(req: TraceRequest, onTick?: (seconds: number) => void): Promise<TraceResult> {
  if (traceIsPreview) return previewTrace(req)
  const b = await bridge()
  const first = (await b.invoke('startPlanTrace', req as unknown as Record<string, unknown>)) as TraceResult
  if (first.state !== 'running' || !first.id) return first
  const t0 = Date.now()
  while (Date.now() - t0 < 210_000) {
    await new Promise((r) => setTimeout(r, 2000))
    onTick?.(Math.round((Date.now() - t0) / 1000))
    const r = (await b.invoke('planTraceStatus', { id: first.id })) as TraceResult
    if (r.state !== 'running') return r
  }
  return { state: 'failed', status: 'failed', message: 'Tracing took too long. Try again, or a clearer picture.' }
}

/**
 * "Apps › Office Map" (brief 38, src/home.js): the site's service spaces, a way into each one's queue page, and
 * for a Jira admin "Create a Facilities space for me". Outside Forge the preview answers from this tab:
 * `?home` two spaces, `?home=empty` none, `&viewer` someone who isn't an admin.
 */
export interface HomeApi {
  get: () => Promise<HomeInfo>
  create: () => Promise<HomeSpace>
  /** go to that space's Queues › Office Map */
  open: (key: string) => Promise<void>
}
const localSpaces: HomeSpace[] = new URLSearchParams(globalThis.location?.search ?? '').get('home') === 'empty' ? [] : [{ key: 'FAC', name: 'Facilities' }, { key: 'ITS', name: 'IT Support' }]
const localHome: HomeApi = {
  get: async () => {
    await new Promise((r) => setTimeout(r, 250))
    if (new URLSearchParams(location.search).has('viewer')) return { admin: false, spaces: [], chosen: null }
    return { admin: true, spaces: [...localSpaces], chosen: localSpaces.some((s) => s.key === 'FAC') && !localSpaces.some((s) => s.key === 'FAC2') ? 'FAC' : (localSpaces[1]?.key ?? null) }
  },
  create: async () => {
    await new Promise((r) => setTimeout(r, 1600))
    if (new URLSearchParams(location.search).has('fail')) throw new Error("There was an error invoking the function - Jira didn't create the space (HTTP 400): The project type service_desk is not licensed on this site. To make one by hand: Spaces › +, then the Facilities template.") // as the bridge hands a refusal over, its own words first
    const made = localSpaces.some((s) => s.key === 'FAC') ? { key: 'FAC2', name: 'Facilities 2' } : { key: 'FAC', name: 'Facilities' }
    if (new URLSearchParams(location.search).has('slow')) {
      // what the fresh site did: the call ends early, the space turns up a little later
      setTimeout(() => localSpaces.push(made), 4000)
      throw new TypeError('Failed to fetch')
    }
    localSpaces.push(made)
    return made
  },
  // the preview's stand-in for the new space's queue page: empty, nothing chosen, so the one-click start shows
  open: async () => location.assign(`${location.pathname}?standin=empty`),
}
export const homeApi: HomeApi = !inForge()
  ? localHome
  : {
      get: async () => (await (await bridge()).invoke('officeMapHome', {})) as HomeInfo,
      create: async () => (await (await bridge()).invoke('createFacilitiesSpace', {})) as HomeSpace,
      open: async (key) => {
        const b = await bridge()
        const ctx = (await b.view.getContext()) as { localId?: string }
        const path = queuePagePath(ctx.localId, key)
        if (!path) throw new Error(`not a space key: ${key}`)
        await b.router.navigate(path)
      },
    }
