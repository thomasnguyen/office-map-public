import '@fontsource-variable/inter'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { inForge, planApi } from './forge'
import { setOffice } from './data/office'
import { PREVIEW } from './preview'
import { useStore } from './store'
import { PortalPanel } from './portal/PortalPanel'
import { Guide } from './ui/Guide'
import { Home } from './ui/Home'
import './styles.css'
import './forge.css'
import './portal/portal.css'
import './ui/queue-page.css'

/** One bundle, four places: the queue page, the help center's raise-request form, the Confluence guide macro, and Apps › Office Map. */
const PORTAL_MODULE = 'office-map-portal-panel'
const GUIDE_MODULE = 'office-map-guide'
const HOME_MODULE = 'office-map-home'

type Where = 'queue' | 'portal' | 'guide' | 'home'

async function where(): Promise<Where> {
  if (!inForge()) {
    const q = new URLSearchParams(location.search)
    return q.has('portal') ? 'portal' : q.has('guide') ? 'guide' : q.has('home') ? 'home' : 'queue'
  }
  const { view } = await import('@forge/bridge')
  const ctx = (await view.getContext()) as { moduleKey?: string }
  return ctx.moduleKey === PORTAL_MODULE ? 'portal' : ctx.moduleKey === GUIDE_MODULE ? 'guide' : ctx.moduleKey === HOME_MODULE ? 'home' : 'queue'
}

const root = createRoot(document.getElementById('root')!)

/**
 * The company's own office, if the room builder saved one (src/officePlan.js); else the sample office stays.
 * Read before the first render, so the map never shows the sample first. A slow or failed read keeps the sample.
 */
async function loadOffice() {
  try {
    const got = await Promise.race([planApi.get(), new Promise<null>((r) => setTimeout(() => r(null), 8000))])
    if (got?.plan) {
      setOffice(got.plan, 'saved')
      useStore.getState().officeChanged(false)
    }
  } catch (e) {
    console.error('[office-map] could not read the office plan; showing the sample office:', e)
  }
}

/**
 * The public preview (brief 39): its bar goes on top of every view, and the queue page starts as a fresh visit with
 * the sample office already loaded. The code is fetched only by the preview build.
 */
async function startPreview(): Promise<[Where, typeof import('./preview/boot') | null]> {
  const [w, preview] = await Promise.all([where(), import('./preview/boot')])
  document.documentElement.classList.add('is-preview')
  if (w === 'queue') await preview.freshVisit()
  await loadOffice()
  if (w === 'queue') await preview.loadSample()
  return [w, preview]
}

// No StrictMode: its double mount makes drei's <Html> labels warn about unmounting during render (dev-only noise).
;(PREVIEW ? startPreview() : Promise.all([where(), loadOffice()]).then(([w]): [Where, null] => [w, null])).then(
  ([w, preview]) => {
    // the help center frame and the macro frame size themselves to the content, so the page can't be 100% tall there
    if (w === 'portal') document.documentElement.classList.add('in-portal')
    if (w === 'guide') document.documentElement.classList.add('in-guide')
    const page = w === 'portal' ? <PortalPanel /> : w === 'guide' ? <Guide /> : w === 'home' ? <Home /> : <App />
    root.render(
      preview ? (
        <>
          <preview.PreviewBar />
          {w === 'portal' ? <preview.HelpCenterFrame>{page}</preview.HelpCenterFrame> : page}
        </>
      ) : (
        page
      ),
    )
  },
  (e) => {
    console.error('[office-map] could not read where Office Map is running:', e)
    root.render(
      <p className="boot-error" role="alert">
        Office Map couldn't start here. Reload the page; if it keeps happening, tell your Jira admin.
      </p>,
    )
  },
)
