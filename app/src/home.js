// "Apps › Office Map" (brief 38): the page in Jira's Apps menu, for a judge (or an admin) whose site has no
// service space yet. It lists the site's service spaces, each with a way into its Office Map queue page, and
// for a Jira admin it can make one: a Jira Service Management space called Facilities, from Atlassian's
// Facilities template, with the person as its lead.
//
// Creating a project is a Jira administrator's job, so the create is checked here as the caller
// (GET /rest/api/3/mypermissions?permissions=ADMINISTER) and runs as the caller, never as the app. The page
// sends nothing: the key, the name and the template are chosen here. Written against injected calls so
// test/home.test.mjs runs it on a fake Jira.
import { readSpace } from './space.js'

/** Atlassian's "Facilities service management" template, company-managed (the Create project docs' table for service_desk) */
export const FACILITIES_TEMPLATE = 'com.atlassian.servicedesk:simplified-facilities-service-desk'
export const SPACE_NAME = 'Facilities'
/** the key a Facilities space gets, then what's tried when it's taken */
export const KEY_CANDIDATES = ['FAC', 'FACS', 'FAC2', 'FAC3', 'FAC4', 'FAC5', 'FAC6', 'FAC7', 'FAC8', 'FAC9']
/** tried in turn when Jira says the name is taken */
export const NAME_FALLBACKS = ['Facilities 2', 'Facilities 3', 'Facilities 4', 'Facilities 5']
export const BY_HAND = 'To make one by hand: Spaces › +, then the Facilities template.'

const PROJECT_KEY = /^[A-Z][A-Z0-9_]{0,49}$/
const ACCOUNT_ID = /^[A-Za-z0-9:_-]{1,128}$/
const JSON_HEADERS = { Accept: 'application/json', 'Content-Type': 'application/json' }
const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '')
const get = (jira, path) => jira(path, { headers: { Accept: 'application/json' } })

/** Jira's own words for a refused call: its error messages, then its per-field errors */
function jiraWords(b) {
  return [...(Array.isArray(b?.errorMessages) ? b.errorMessages : []), ...Object.values(b?.errors ?? {})].filter((w) => typeof w === 'string' && w).join(' ').slice(0, 300)
}

export function homeStore(kvs, jiraAsUser) {
  /** the Administer Jira global permission, as the caller */
  const isAdmin = async () => {
    const res = await get(jiraAsUser, '/rest/api/3/mypermissions?permissions=ADMINISTER')
    if (!res.ok) throw new Error(`Checking your Jira permissions failed (HTTP ${res.status})`)
    return (await res.json())?.permissions?.ADMINISTER?.havePermission === true
  }

  /** the service spaces the caller can see: [{ key, name }] */
  const spaces = async () => {
    const out = []
    for (let start = 0; start < 1000; start += 50) {
      const res = await get(jiraAsUser, `/rest/servicedeskapi/servicedesk?start=${start}&limit=50`)
      if (!res.ok) throw new Error(`Reading service spaces failed (HTTP ${res.status})`)
      const page = await res.json()
      for (const d of page.values ?? []) if (typeof d.projectKey === 'string' && PROJECT_KEY.test(d.projectKey)) out.push({ key: d.projectKey, name: str(d.projectName, 200) || d.projectKey })
      if (page.isLastPage !== false || !(page.values ?? []).length) break
    }
    return out.sort((a, b) => a.name.localeCompare(b.name))
  }

  /** the first candidate key Jira says is free; a check that can't be read doesn't rule a key out */
  const freeKey = async () => {
    for (const key of KEY_CANDIDATES) {
      const res = await get(jiraAsUser, `/rest/api/3/projectvalidate/key?key=${key}`).catch(() => null)
      if (!res?.ok) return key
      const b = await res.json().catch(() => ({}))
      if (!(b?.errorMessages ?? []).length && !Object.keys(b?.errors ?? {}).length) return key
    }
    throw new Error(`The keys ${KEY_CANDIDATES[0]} to ${KEY_CANDIDATES.at(-1)} are all taken on this site. ${BY_HAND}`)
  }

  /**
   * "Facilities", or what Jira offers when a space already has that name. Jira answers with the bare name, not JSON
   * ("Facilities 1" on the fresh site, where reading it as JSON failed and the create was refused: brief 38).
   */
  const freeName = async () => {
    const res = await get(jiraAsUser, `/rest/api/3/projectvalidate/validProjectName?name=${encodeURIComponent(SPACE_NAME)}`).catch(() => null)
    const raw = res?.ok ? await res.text().catch(() => '') : ''
    const name = String(raw ?? '').trim().replace(/^"|"$/g, '').trim()
    return name ? name.slice(0, 80) : SPACE_NAME
  }

  return {
    /**
     * What the Apps page shows. A Jira admin gets the site's service spaces and which one Office Map uses.
     * Anyone else gets admin: false and nothing more: the page tells them an admin sets Office Map up.
     */
    officeMapHome: async () => {
      let admin = false
      try {
        admin = await isAdmin()
      } catch (e) {
        console.error(`[office-map] home: couldn't check for a Jira admin: ${e?.message ?? e}`)
      }
      if (!admin) return { admin: false, spaces: [], chosen: null }
      const chosen = await readSpace(kvs)
      return { admin: true, spaces: await spaces(), chosen: chosen?.projectKey ?? null }
    },

    /** "Create a Facilities space for me": a JSM space from the Facilities template, the caller as lead */
    createFacilitiesSpace: async (req) => {
      if (!(await isAdmin())) throw new Error(`Only a Jira admin can create a space. ${BY_HAND}`)
      const lead = req.context?.accountId
      if (typeof lead !== 'string' || !ACCOUNT_ID.test(lead)) throw new Error("Office Map couldn't tell who you are, so it didn't create anything. Reload the page and try again.")
      const key = await freeKey()
      // the name Jira offered, then plain numbered ones: a taken name is refused quickly (HTTP 400), so trying the
      // next costs little, and the checks above can be wrong (a space in the trash, a race)
      const names = [...new Set([await freeName(), ...NAME_FALLBACKS])]
      let name = names[0]
      let res
      let refused = null // Jira's answer to a refused create, read once
      for (name of names) {
        res = await jiraAsUser('/rest/api/3/project', {
          method: 'POST',
          headers: JSON_HEADERS,
          body: JSON.stringify({
            key,
            name,
            projectTypeKey: 'service_desk',
            projectTemplateKey: FACILITIES_TEMPLATE,
            leadAccountId: lead,
            description: "Created by Office Map from Atlassian's Facilities template.",
          }),
        })
        if (res.ok) break
        refused = await res.json().catch(() => null)
        const nameTaken = res.status === 400 && (typeof refused?.errors?.projectName === 'string' || /name already exists/i.test(jiraWords(refused)))
        if (!nameTaken) break
      }
      if (!res.ok) {
        const why = jiraWords(refused)
        const hint = res.status === 401 || res.status === 403 ? " If Office Map was just updated, a Jira admin may need to accept its new permission under Apps › Manage apps." : ''
        throw new Error(`Jira didn't create the space (HTTP ${res.status})${why ? `: ${why}` : '.'}${hint} ${BY_HAND}`)
      }
      const made = await res.json().catch(() => ({}))
      console.log(`[office-map] home: created service space ${key} ("${name}") from ${FACILITIES_TEMPLATE}`)
      return { key: typeof made?.key === 'string' && PROJECT_KEY.test(made.key) ? made.key : key, name }
    },
  }
}
