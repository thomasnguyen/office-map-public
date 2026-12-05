// The public, no-install preview (brief 39): `npm run build:preview` builds this same page on its local stand-in
// for Jira, with the sample office already loaded, into docs/legal/preview/. It's a trailer: the real app is the
// Forge app, and the preview's bar says so on every view. The flag is set by the build (vite.config.ts); it is
// false inside Forge, in vite dev and in the tests.
declare const __OFFICE_MAP_PREVIEW__: boolean | undefined
declare const __OFFICE_MAP_INSTALL__: string | undefined

export const PREVIEW: boolean = typeof __OFFICE_MAP_PREVIEW__ !== 'undefined' && __OFFICE_MAP_PREVIEW__ === true

/** "Install it on your site": the install link from the judges' guide, read at build time */
export const INSTALL_LINK: string = typeof __OFFICE_MAP_INSTALL__ !== 'undefined' ? (__OFFICE_MAP_INSTALL__ ?? '') : ''
export const GUIDE_LINK = 'https://officemap-1pt.pages.dev/judges/'

/**
 * The stand-in's made-up latency (a fake Jira that answers at once looks broken: no progress text). The preview
 * turns it off while it loads the sample office before the first paint, so the page opens already loaded.
 */
export const pace = { on: true }
