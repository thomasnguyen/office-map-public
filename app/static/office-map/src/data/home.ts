// "Apps › Office Map" (brief 38): the plain parts of the page (ui/Home.tsx), so test/tour.test.mjs can run them.

export interface HomeSpace {
  key: string
  name: string
}
export interface HomeInfo {
  /** a Jira admin: sees the list and may create a space. Anyone else is told an admin sets Office Map up */
  admin: boolean
  spaces: HomeSpace[]
  /** the space Office Map is set to, if any */
  chosen: string | null
}

const KEY = /^[A-Z][A-Z0-9_]{0,49}$/
const ID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'
const LOCAL_ID = new RegExp(`extension/(${ID})/(${ID})/`)

/**
 * A space's Office Map queue page, from this page's own Forge id
 * (ari:cloud:ecosystem::extension/<app>/<environment>/static/<module>): the app and the environment are the same
 * ones. When the id can't be read, the space's queues, where Office Map is in the list.
 */
export function queuePagePath(localId: string | null | undefined, projectKey: string): string | null {
  if (!KEY.test(projectKey)) return null
  const m = typeof localId === 'string' ? localId.match(LOCAL_ID) : null
  return m ? `/jira/servicedesk/projects/${projectKey}/queues/apps/${m[1]}/${m[2]}` : `/jira/servicedesk/projects/${projectKey}/queues`
}

/** which row gets the page's one filled button: the space Office Map uses, or the only space there is */
export function mainSpace(info: HomeInfo): string | null {
  if (info.chosen && info.spaces.some((s) => s.key === info.chosen)) return info.chosen
  return info.spaces.length === 1 ? info.spaces[0].key : null
}

/**
 * Did Jira (or our own check) refuse the create, in words we wrote? Anything else is the call itself ending early:
 * on the fresh site the browser's request failed with "Failed to fetch" about 8 s in, while Jira finished making
 * the space about 18 s in. Then the page looks for the new space instead of saying it failed.
 */
export function createRefused(message: string): boolean {
  return /^(Jira didn't create the space|Only a Jira admin can create a space|The keys [A-Z0-9]+ to [A-Z0-9]+ are all taken|Office Map couldn't tell who you are)/.test(message.trim())
}

/** The space that is in the list now and wasn't before the click: a Facilities one first, if there are several. */
export function newSpace(before: HomeSpace[], after: HomeSpace[]): HomeSpace | null {
  const had = new Set(before.map((s) => s.key))
  const fresh = after.filter((s) => !had.has(s.key))
  return fresh.find((s) => /^Facilities\b/.test(s.name)) ?? fresh[0] ?? null
}
