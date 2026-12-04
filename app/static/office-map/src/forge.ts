// The thin edge between the app and Jira: is this running inside a Forge page, which project is it
// on, a fetch that goes through the Forge bridge (as the signed-in user), and the app-storage record
// of sample requests (through the app's resolver, src/index.js).
// @forge/bridge is loaded only inside Forge: it throws on import anywhere else (vite dev, the
// judge-path self-test), and those run on sample data, or on the local stand-in below.
import { DEFAULT_PROJECT_KEY, isProjectKey, type JiraFetch } from './data/jira'
import { parseRecord, type SampleStore } from './data/sample'
import { standIn, standInFetch, standInStore } from './standin'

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
      get: async (projectKey) => parseRecord(await (await bridge()).invoke('getSampleRecord', { projectKey }), projectKey),
      set: async (projectKey, record) => {
        await (await bridge()).invoke('setSampleRecord', { projectKey, record })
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
