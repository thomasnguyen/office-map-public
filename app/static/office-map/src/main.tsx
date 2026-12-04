import '@fontsource-variable/inter'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import './styles.css'
import './forge.css'

// No StrictMode: its double mount makes drei's <Html> labels warn about unmounting during render (dev-only noise).
createRoot(document.getElementById('root')!).render(<App />)
