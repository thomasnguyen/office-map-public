// The company's own office plan, drawn in the room builder on the queue page and kept in Forge KVS under
// `office:plan` ({ building, planW, planD, floors, rooms, openings } plus savedAt). With nothing saved,
// everyone sees the sample office. Written against the calls it needs so app/test/officePlan.test.mjs runs
// it on an in-memory KVS and a fake Jira; src/index.js wires it to @forge/kvs and asUser().requestJira.
//
// Anyone the app shows a map to can read the plan (queue page, help center, Confluence, Rovo). Only the
// queue page can change it, and only for a Jira admin, the project's admin or one of the project's agents,
// checked here as the caller (GET /rest/api/3/mypermissions), never trusted from the page.
import { PLAN_KEY, checkPlan } from '../shared/plan.js'

const PROJECT_KEY = /^[A-Z][A-Z0-9_]{0,49}$/
const ADMIN = ['ADMINISTER', 'ADMINISTER_PROJECTS']
const AGENT = 'SERVICEDESK_AGENT'

const onQueuePage = (req) => {
  const type = req.context?.extension?.type
  return typeof type === 'string' && type.includes('queuePage')
}

/** the saved plan, checked; null when there is none (or what's stored can't be used: the sample office shows) */
export async function readPlan(kvs) {
  const raw = await kvs.get(PLAN_KEY)
  if (!raw) return null
  const checked = checkPlan(raw)
  if (checked.error) {
    console.error(`[office-map] the saved office plan can't be used (${checked.error}); showing the sample office`)
    return null
  }
  return { plan: checked.plan, savedAt: typeof raw.savedAt === 'string' ? raw.savedAt : null }
}

/**
 * jiraAsUser(path, init): a Jira REST call as the person on the page.
 * Returns { admin, agent } for that person in the page's project.
 */
export async function accessOf(jiraAsUser, req) {
  if (!onQueuePage(req)) return { admin: false, agent: false }
  const projectKey = req.context?.extension?.project?.key
  if (typeof projectKey !== 'string' || !PROJECT_KEY.test(projectKey)) return { admin: false, agent: false }
  const ask = async (keys) => {
    const res = await jiraAsUser(`/rest/api/3/mypermissions?projectKey=${encodeURIComponent(projectKey)}&permissions=${keys.join(',')}`, { headers: { Accept: 'application/json' } })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return (await res.json())?.permissions ?? {}
  }
  let perms
  try {
    perms = await ask([...ADMIN, AGENT])
  } catch (e) {
    // a site without Jira Service Management doesn't know the agent permission: ask for the admin ones alone
    console.warn(`[office-map] permission check with ${AGENT} failed (${e?.message ?? e}); asking for admin only`)
    perms = await ask(ADMIN)
  }
  const has = (k) => perms?.[k]?.havePermission === true
  return { admin: ADMIN.some(has), agent: has(AGENT) }
}

export function officePlanStore(kvs, jiraAsUser, now = () => new Date()) {
  const mayEdit = async (req) => {
    const a = await accessOf(jiraAsUser, req)
    if (!a.admin && !a.agent) throw new Error("Only a Jira admin or one of this project's agents can change the office plan.")
  }
  return {
    /** read-only, for every place the map shows */
    getOfficePlan: async () => (await readPlan(kvs)) ?? { plan: null, savedAt: null },

    /** whether the person on the queue page sees "Set up your office" (admins) and may save (admins and agents) */
    officePlanAccess: async (req) => {
      try {
        const a = await accessOf(jiraAsUser, req)
        return { ...a, canEdit: a.admin || a.agent }
      } catch (e) {
        console.error(`[office-map] couldn't check who may edit the office plan: ${e?.message ?? e}`)
        return { admin: false, agent: false, canEdit: false }
      }
    },

    saveOfficePlan: async (req) => {
      await mayEdit(req)
      const checked = checkPlan(req.payload?.plan)
      if (checked.error) throw new Error(checked.error)
      const savedAt = now().toISOString()
      await kvs.set(PLAN_KEY, { ...checked.plan, savedAt })
      return { plan: checked.plan, savedAt }
    },

    /** "Reset to sample": deletes the saved plan, so every map shows the sample office again */
    resetOfficePlan: async (req) => {
      await mayEdit(req)
      await kvs.delete(PLAN_KEY)
      return { plan: null, savedAt: null }
    },
  }
}
