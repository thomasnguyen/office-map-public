// The local stand-in for Jira that the judge-path self-test uses (`?standin` on the page URL). A fake
// Facilities project with three real-looking requests, one of them labelled office-map-sample by hand
// (`?standin=empty`: no requests at all, like a judge's new site; `?standin=nolabel`: a project that
// won't take the label and refuses two deletes, for the error path), kept in this tab's sessionStorage
// so a reload keeps it. Never used inside Forge.
import { addIssue, emptyState, fakeJira, type FakeState } from './data/fakeJira'
import { memoryStore, SAMPLE_LABEL, type SampleStore } from './data/sample'
import type { JiraFetch } from './data/jira'
import { PREVIEW, pace } from './preview'

function param(): string | null {
  try {
    return new URLSearchParams(globalThis.location?.search ?? '').get('standin')
  } catch {
    return null
  }
}
// the public preview (brief 39) starts empty, like a new site: everything on its map is the sample office, labelled
const EMPTY = PREVIEW || param() === 'empty'
const NOLABEL = param() === 'nolabel'
const KEY = `office-map.standin.v2.${param() ?? ''}`

export function standIn(): boolean {
  return PREVIEW || param() !== null
}

interface Saved {
  jira: FakeState
  storage: Record<string, unknown>
}

function seed(): Saved {
  const jira = emptyState()
  if (EMPTY) return { jira, storage: {} }
  addIssue(jira, 'FAC', 'Meeting room door sticks', { reporter: 'Robin Q.' })
  addIssue(jira, 'FAC', 'Printer on level 2 jams', { reporter: 'Kim L.', labels: [SAMPLE_LABEL], properties: { 'officeMap.location': { roomId: 'l2-open', x: 6.5, z: 8.2 } } })
  addIssue(jira, 'FAC', 'Kitchen fridge is warm', { reporter: 'Alex T.', status: 'In progress', properties: { 'officeMap.location': { roomId: 'l1-kitchen', x: 2.4, z: 1.6 } } })
  return { jira, storage: {} }
}

function loadSaved(): Saved {
  // the preview starts over on every visit: a reload is the way back to the sample office as it was
  if (PREVIEW) return seed()
  try {
    const raw = sessionStorage.getItem(KEY)
    if (raw) return JSON.parse(raw) as Saved
  } catch {
    // fall through
  }
  return seed()
}

const saved = standIn() ? loadSaved() : seed()
const persist = () => {
  if (PREVIEW) return
  try {
    sessionStorage.setItem(KEY, JSON.stringify(saved))
  } catch {
    // this tab only
  }
}
const OPTIONS = NOLABEL ? { labelsOnScreen: false, labelsOnEdit: false, failDelete: { 'FAC-4': 403, 'FAC-5': 403 } } : {}
const jira = fakeJira(saved.jira, OPTIONS, (s) => {
  saved.jira = s
  persist()
})
const store = memoryStore(saved.storage, (data) => {
  saved.storage = data
  persist()
})

/** a little latency, like a real site, so the progress text is visible */
const wait = () => (pace.on ? new Promise((r) => setTimeout(r, 40)) : Promise.resolve())

export const standInFetch: JiraFetch = async (path, init) => {
  await wait()
  return jira.fetch(path, init)
}

export const standInStore: SampleStore = store
