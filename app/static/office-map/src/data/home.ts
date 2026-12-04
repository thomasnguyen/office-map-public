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
