import '@fontsource-variable/inter'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { inForge } from './forge'
import { PortalPanel } from './portal/PortalPanel'
import { Guide } from './ui/Guide'
import './styles.css'
import './forge.css'
import './portal/portal.css'

/** One bundle, three places: the queue page, the help center's raise-request form, and the Confluence guide macro. */
const PORTAL_MODULE = 'office-map-portal-panel'
const GUIDE_MODULE = 'office-map-guide'

type Where = 'queue' | 'portal' | 'guide'

async function where(): Promise<Where> {
  if (!inForge()) {
    const q = new URLSearchParams(location.search)
    return q.has('portal') ? 'portal' : q.has('guide') ? 'guide' : 'queue'
  }
  const { view } = await import('@forge/bridge')
  const ctx = (await view.getContext()) as { moduleKey?: string }
  return ctx.moduleKey === PORTAL_MODULE ? 'portal' : ctx.moduleKey === GUIDE_MODULE ? 'guide' : 'queue'
}

const root = createRoot(document.getElementById('root')!)

// No StrictMode: its double mount makes drei's <Html> labels warn about unmounting during render (dev-only noise).
where().then(
  (w) => {
    // the help center frame and the macro frame size themselves to the content, so the page can't be 100% tall there
    if (w === 'portal') document.documentElement.classList.add('in-portal')
    if (w === 'guide') document.documentElement.classList.add('in-guide')
    root.render(w === 'portal' ? <PortalPanel /> : w === 'guide' ? <Guide /> : <App />)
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
