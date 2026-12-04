// Which JSM service space Office Map works with, picked once per site by an admin on the queue page (brief 31).
// Forge KVS `settings:space` = { v: 1, projectKey, projectName, serviceDeskId, requestTypeId, requestTypeName,
// setAt, setBy }. Read by every surface: the Rovo actions and chat, the Confluence guide, the help-center
// panel, the sample office and create-request. With nothing chosen, each keeps its old behaviour.
//
// Only the queue page can change it, only for the space the page is in, and only for a Jira admin or that
// project's admin, checked here as the caller (GET /rest/api/3/mypermissions, accessOf in officePlan.js).
// The page sends a request type id and nothing else; the project comes from Forge's context, and the request
// type must be one the space lists. Written against injected calls so test/space.test.mjs runs on a fake Jira.
import { accessOf } from './officePlan.js'

export const SPACE_KEY = 'settings:space'
const PROJECT_KEY = /^[A-Z][A-Z0-9_]{0,49}$/
const ID = /^\d{1,18}$/
const ACCOUNT_ID = /^[A-Za-z0-9:_-]{1,128}$/
const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '')

/** the stored setting, checked; null when nothing (usable) is chosen */
export function checkSpace(raw) {
  if (!raw || typeof raw !== 'object') return null
  if (typeof raw.projectKey !== 'string' || !PROJECT_KEY.test(raw.projectKey)) return null
  const id = (v) => (ID.test(String(v ?? '')) ? String(v) : null)
  return {
    projectKey: raw.projectKey,
    projectName: str(raw.projectName, 200) || raw.projectKey,
    serviceDeskId: id(raw.serviceDeskId),
    requestTypeId: id(raw.requestTypeId),
    requestTypeName: str(raw.requestTypeName, 200),
    setAt: str(raw.setAt, 40),
    setBy: str(raw.setBy, 128),
  }
}

export async function readSpace(kvs) {
  try {
    return checkSpace(await kvs.get(SPACE_KEY))
  } catch (e) {
    console.error(`[office-map] couldn't read the chosen service space: ${e?.message ?? e}`)
    return null
  }
}

async function json(res, what) {
  if (!res.ok) throw new Error(`${what} failed (HTTP ${res.status})`)
  return res.json()
}

/** The service desk of a project, as the caller sees it; null when the project isn't a service space. */
export async function deskOf(jira, projectKey) {
  for (let start = 0; start < 1000; start += 50) {
    const page = await json(await jira(`/rest/servicedeskapi/servicedesk?start=${start}&limit=50`, { headers: { Accept: 'application/json' } }), 'Reading service spaces')
    const hit = (page.values ?? []).find((d) => d.projectKey === projectKey)
    if (hit) return { id: String(hit.id), projectName: str(hit.projectName, 200) || projectKey }
    if (page.isLastPage !== false || !(page.values ?? []).length) return null
  }
  return null
}

/** The space's request types: [{ id, name }] */
export async function requestTypesOf(jira, serviceDeskId) {
  const page = await json(await jira(`/rest/servicedeskapi/servicedesk/${encodeURIComponent(serviceDeskId)}/requesttype?limit=100`, { headers: { Accept: 'application/json' } }), 'Reading request types')
  return (page.values ?? []).filter((t) => ID.test(String(t.id ?? ''))).map((t) => ({ id: String(t.id), name: str(t.name, 200) }))
}

export function spaceStore(kvs, jiraAsUser, now = () => new Date()) {
  const pageProject = (req) => {
    const key = req.context?.extension?.project?.key
    return typeof key === 'string' && PROJECT_KEY.test(key) ? key : null
  }
  const mustAdmin = async (req) => {
    const a = await accessOf(jiraAsUser, req)
    if (!a.admin) throw new Error("Only a Jira admin or this space's admin can choose the space Office Map uses.")
  }

  return {
    /** read-only, for every surface */
    getSpace: async () => ({ space: await readSpace(kvs) }),

    /**
     * The queue page: what's chosen, and for an admin of the page's project, this space's request types to
     * pick from. A non-admin gets canChoose: false and no list.
     */
    spaceSetup: async (req) => {
      const space = await readSpace(kvs)
      const here = pageProject(req)
      let admin = false
      try {
        admin = here ? (await accessOf(jiraAsUser, req)).admin : false
      } catch (e) {
        console.error(`[office-map] couldn't check who may choose the space: ${e?.message ?? e}`)
      }
      if (!admin) return { space, here, canChoose: false, requestTypes: [] }
      const desk = await deskOf(jiraAsUser, here).catch(() => null)
      if (!desk) return { space, here, canChoose: false, requestTypes: [], why: `${here} isn't a service space.` }
      return { space, here, hereName: desk.projectName, canChoose: true, requestTypes: await requestTypesOf(jiraAsUser, desk.id).catch(() => []) }
    },

    /** "Use this space for Office Map": the page's own project, with one of its request types */
    chooseSpace: async (req) => {
      await mustAdmin(req)
      const projectKey = pageProject(req)
      if (!projectKey) throw new Error('No project on this page.')
      const desk = await deskOf(jiraAsUser, projectKey)
      if (!desk) throw new Error(`${projectKey} isn't a service space.`)
      const types = await requestTypesOf(jiraAsUser, desk.id)
      const wanted = String(req.payload?.requestTypeId ?? '')
      const type = types.find((t) => t.id === wanted)
      if (!type) throw new Error(`That request type isn't one of ${projectKey}'s.`)
      const by = req.context?.accountId
      const space = {
        v: 1,
        projectKey,
        projectName: desk.projectName,
        serviceDeskId: desk.id,
        requestTypeId: type.id,
        requestTypeName: type.name,
        setAt: now().toISOString(),
        setBy: typeof by === 'string' && ACCOUNT_ID.test(by) ? by : '',
      }
      await kvs.set(SPACE_KEY, space)
      return { space: checkSpace(space) }
    },

    /** back to nothing chosen (every surface keeps its old behaviour) */
    clearSpace: async (req) => {
      await mustAdmin(req)
      await kvs.delete(SPACE_KEY)
      return { space: null }
    },
  }
}

/**
 * Which project a surface without one of its own talks about, and with which request type:
 * the page's project if it has one, else the chosen space, else the demo default.
 * The chosen request type only applies when the project is the chosen space.
 */
export function projectFor(pageKey, space, fallback) {
  const projectKey = (typeof pageKey === 'string' && PROJECT_KEY.test(pageKey) ? pageKey : null) ?? space?.projectKey ?? fallback
  const requestType = space && space.projectKey === projectKey && space.serviceDeskId && space.requestTypeId ? { serviceDeskId: space.serviceDeskId, requestTypeId: space.requestTypeId } : null
  return { projectKey, requestType }
}
