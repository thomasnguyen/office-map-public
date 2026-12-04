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

// No StrictMode: its double mount makes drei's <Html> labels warn about unmounting during render (dev-only noise).
void isPortal().then((portal) => {
  // the help center frame sizes itself to the content, so the page can't be 100% tall there
  if (portal) document.documentElement.classList.add('in-portal')
  createRoot(document.getElementById('root')!).render(portal ? <PortalPanel /> : <App />)
})
