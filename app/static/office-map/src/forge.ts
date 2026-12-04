// The thin edge between the app and Jira: is this running inside a Forge page, which project is it
// on, a fetch that goes through the Forge bridge (as the signed-in user), and the app-storage record
// of sample requests (through the app's resolver, src/index.js).
// @forge/bridge is loaded only inside Forge: it throws on import anywhere else (vite dev, the
// judge-path self-test), and those run on sample data, or on the local stand-in below.
import { DEFAULT_PROJECT_KEY, isProjectKey, type JiraFetch } from './data/jira'
import { parseBatch, type BeginResult, type SampleStore } from './data/sample'
import { standIn, standInFetch, standInStore } from './standin'
import type { StoredNote } from './data/notes'
import type { OfficePlan } from './data/office'
import { checkPlan } from '../../../shared/plan.js'

/** True inside a Forge Custom UI iframe. */
export function inForge(): boolean {
  return !!(globalThis as { __bridge?: { callBridge?: unknown } }).__bridge?.callBridge
}

/**
 * The judge-path self-test's stand-in for Jira (`?standin` on the page URL, never set by Forge): a fake
 * Jira in this browser tab, so "Load sample office" and its undo can be clicked through without a site.
 * The data tag says "local stand-in" so its screenshots can't pass for a real site.
 */
export const STAND_IN = !inForge() && standIn()

/** Talks to a Jira project: Forge, or the local stand-in. */
export const inJira = (): boolean => inForge() || STAND_IN

const bridge = () => import('@forge/bridge')

export const jiraFetch: JiraFetch = STAND_IN ? standInFetch : async (path, init) => (await bridge()).requestJira(path, init)

export const sampleStore: SampleStore = STAND_IN
  ? standInStore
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
 * The project whose requests go on the map: the one the queue page is in. The app's default
 * (`DEFAULT_PROJECT_KEY`, "FAC") is only for a page that doesn't say.
 */
export async function projectKey(): Promise<string> {
  if (STAND_IN) return DEFAULT_PROJECT_KEY
  const ctx = (await (await bridge()).view.getContext()) as { extension?: { project?: { key?: unknown } } }
  const key = ctx.extension?.project?.key
  return typeof key === 'string' && isProjectKey(key) ? key : DEFAULT_PROJECT_KEY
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
      remove: async (_roomId, id) => void localNotes.splice(localNotes.findIndex((x) => x.id === id), 1),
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
