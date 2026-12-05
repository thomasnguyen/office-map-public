import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const root = fileURLToPath(new URL('.', import.meta.url))

/** the install link the public preview's bar points at: the one in the judges' guide, so there's one copy to keep */
function installLink(): string {
  const md = readFileSync(resolve(root, '../../../docs/judges.md'), 'utf8')
  const url = /^\[install\]:\s*(https:\/\/developer\.atlassian\.com\/console\/install\/\S+)\s*$/m.exec(md)?.[1]
  if (!url) throw new Error('docs/judges.md has no [install] link for the preview bar')
  return url
}

/** the app's icon, small cut (assets/app-icon-small.svg), as the preview tab's icon, inline: the page asks for no file outside its own folder */
const favicon = () => `data:image/svg+xml,${encodeURIComponent(readFileSync(resolve(root, '../../assets/app-icon-small.svg'), 'utf8').replace(/\s*\n\s*/g, ' ').trim())}`

// Custom UI is served from a sub-path inside an iframe, so every asset URL stays relative.
// `--mode preview` (npm run build:preview) is the public, no-install preview: the same page on its local stand-in
// for Jira, with the sample office already loaded and a bar on top that says so. It writes docs/legal/preview/ (the
// Pages site), and @forge/bridge is swapped for a stub so nothing of the bridge ships in it.
export default defineConfig(({ mode }) => {
  const preview = mode === 'preview'
  return {
    root,
    base: './',
    plugins: [
      react(),
      // the preview is a public page of its own: a title that says what it is, and search engines stay out of it
      preview && {
        name: 'office-map-preview-head',
        transformIndexHtml: (html: string) =>
          html.replace(
            '<title>Office Map</title>',
            `<title>Office Map: preview with sample data</title>\n    <meta name="description" content="A preview of Office Map with sample data. The real app runs inside Jira Service Management, on your requests." />\n    <meta name="robots" content="noindex" />\n    <link rel="icon" type="image/svg+xml" href="${favicon()}" />`,
          ),
      },
    ],
    define: {
      __OFFICE_MAP_PREVIEW__: JSON.stringify(preview),
      __OFFICE_MAP_INSTALL__: JSON.stringify(preview ? installLink() : ''),
    },
    resolve: preview ? { alias: { '@forge/bridge': resolve(root, 'src/preview/noBridge.ts') } } : {},
    build: { outDir: preview ? resolve(root, '../../../docs/legal/preview') : 'build', emptyOutDir: true },
    server: { port: 5191, strictPort: true },
  }
})
