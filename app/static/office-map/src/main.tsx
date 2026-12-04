import '@fontsource-variable/inter'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { inForge } from './forge'
import { PortalPanel } from './portal/PortalPanel'
import './styles.css'
import './forge.css'
import './portal/portal.css'

/** One bundle, two places: the queue page, and the help center's raise-request form. */
const PORTAL_MODULE = 'office-map-portal-panel'

async function isPortal(): Promise<boolean> {
  if (!inForge()) return new URLSearchParams(location.search).has('portal')
  const { view } = await import('@forge/bridge')
  const ctx = (await view.getContext()) as { moduleKey?: string }
  return ctx.moduleKey === PORTAL_MODULE
}

const root = createRoot(document.getElementById('root')!)

// No StrictMode: its double mount makes drei's <Html> labels warn about unmounting during render (dev-only noise).
isPortal().then(
  (portal) => {
    // the help center frame sizes itself to the content, so the page can't be 100% tall there
    if (portal) document.documentElement.classList.add('in-portal')
    root.render(portal ? <PortalPanel /> : <App />)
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
