// The thin edge between the app and Jira: is this running inside a Forge page, which project is it
// on, and a fetch that goes through the Forge bridge (as the signed-in user).
// @forge/bridge is loaded only inside Forge: it throws on import anywhere else (vite dev, the
// judge-path self-test), and those run on sample data.
import { DEFAULT_PROJECT_KEY, isProjectKey, type JiraFetch } from './data/jira'

/** True inside a Forge Custom UI iframe. */
export function inForge(): boolean {
  return !!(globalThis as { __bridge?: { callBridge?: unknown } }).__bridge?.callBridge
}

const bridge = () => import('@forge/bridge')

export const jiraFetch: JiraFetch = async (path, init) => (await bridge()).requestJira(path, init)

/**
 * The project whose requests go on the map: the one the queue page is in. The app's default
 * (`DEFAULT_PROJECT_KEY`, "FAC") is only for a page that doesn't say.
 */
export async function projectKey(): Promise<string> {
  const ctx = (await (await bridge()).view.getContext()) as { extension?: { project?: { key?: unknown } } }
  const key = ctx.extension?.project?.key
  return typeof key === 'string' && isProjectKey(key) ? key : DEFAULT_PROJECT_KEY
}
