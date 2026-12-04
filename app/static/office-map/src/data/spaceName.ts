// The space's name for the bar, the request list and the guide (brief 33): "Workplace has no requests yet", not "WOR".
/** the bits of SpaceSetup (forge.ts) it reads */
interface Known {
  space: { projectKey: string; projectName: string } | null
  here: string | null
  hereName?: string
}

/**
 * The space's name for a project key ("Workplace" for WOR), when the queue page knows it: from the chosen space,
 * or the page's own space for an admin. Otherwise the key, as before (brief 33).
 */
export function spaceName<K extends string | null>(setup: Known | null, key: K): string | K {
  if (!key) return key
  if (setup?.space?.projectKey === key && setup.space.projectName) return setup.space.projectName
  if (setup?.here === key && setup.hereName) return setup.hereName
  return key
}
