import '@fontsource-variable/inter'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { Guide } from './ui/Guide'
import { inForge } from './forge'
import './styles.css'
import './forge.css'

/** The Confluence macro (module office-map-guide) gets the read-only guide; everything else gets the queue page. `?guide` previews it outside Forge. */
async function isGuide(): Promise<boolean> {
  if (!inForge()) return new URLSearchParams(location.search).has('guide')
  try {
    const ctx = (await (await import('@forge/bridge')).view.getContext()) as { moduleKey?: string; extension?: { type?: string } }
    return ctx.moduleKey === 'office-map-guide' || ctx.extension?.type === 'macro'
  } catch {
    return false
  }
}

// No StrictMode: its double mount makes drei's <Html> labels warn about unmounting during render (dev-only noise).
void isGuide().then((guide) => {
  if (guide) document.documentElement.classList.add('in-guide')
  createRoot(document.getElementById('root')!).render(guide ? <Guide /> : <App />)
})
