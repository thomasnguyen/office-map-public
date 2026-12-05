// The public preview's start (brief 39): a fresh visit every time, with the sample office already loaded into the
// stand-in before the first paint, so the tour is there the moment the page opens. No "Try it" wait.
import { DEFAULT_PROJECT_KEY } from '../data/jira'
import { loadSampleOffice } from '../data/sample'
import { jiraFetch, notesApi, planApi, sampleStore, spaceApi } from '../forge'
import { pace } from '../preview'
import { useStore } from '../store'
import { useTour } from '../ui/tourState'

export { HelpCenterFrame, PreviewBar } from './PreviewBar'

/** the stand-in's "Report a maintenance issue" (LOCAL_TYPES in forge.ts) */
const REQUEST_TYPE = '44'

/** Before the office is read: an office someone drew on an earlier visit is gone, and the tour starts unticked. */
export async function freshVisit() {
  pace.on = false
  await planApi.reset().catch(() => {})
  await spaceApi.clear().catch(() => {})
  useTour.getState().set({ phase: 'idle', hidden: false, done: [], last: null })
}

/** The same load the "Try it with sample data" click does, without the made-up latency. A failure leaves that click. */
export async function loadSample() {
  try {
    await spaceApi.choose(REQUEST_TYPE)
    await loadSampleOffice(jiraFetch, sampleStore, DEFAULT_PROJECT_KEY, () => {}, REQUEST_TYPE, notesApi)
  } catch (e) {
    console.error('[office-map] the preview could not load its sample office; "Try it with sample data" still can:', e)
  }
  // the page's first read of the requests is instant too; after that the stand-in is paced like a site again
  const back = () => void (pace.on = true)
  const off = useStore.subscribe((s) => {
    if (s.source !== 'jira') return
    off()
    back()
  })
  setTimeout(back, 4000)
}
