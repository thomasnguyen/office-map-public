// "Apps › Office Map" (brief 38): where Office Map starts on a site that has no service space yet. Office Map
// itself is a page in a service space's queue, so this page is the way in: it lists the site's service spaces,
// each with "Open Office Map", and for a Jira admin it makes one ("Create a Facilities space for me", src/home.js)
// and goes straight to its queue page, where "Try it with sample data" is waiting.
// Same shell as the queue page: the app's bar, a white column, and the model on its mat (both floors, no requests).
import { useEffect, useState } from 'react'
import { Scene } from '../scene/Scene'
import { mainSpace, newSpace, refusalText, type HomeInfo, type HomeSpace } from '../data/home'
import { homeApi } from '../forge'
import { useOfficeRev } from '../builder/Preview'
import { useStore } from '../store'
import { AppIcon } from './AppIcon'
import './home.css'

const message = (e: unknown) => (e instanceof Error ? e.message.replace(/^.*?Error: /, '') : String(e))
const WHAT = "A Jira Service Management space called Facilities, from Atlassian's Facilities template. You can rename or delete it later."

type Create = { state: 'idle' } | { state: 'busy' } | { state: 'made'; space: HomeSpace } | { state: 'failed'; why: string }

export function Home() {
  const [info, setInfo] = useState<HomeInfo | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [create, setCreate] = useState<Create>({ state: 'idle' })
  const [opening, setOpening] = useState<string | null>(null)
  useOfficeRev()

  useEffect(() => {
    // the model stands on its own here: both floors, no requests, no notes
    useStore.setState({ tickets: [], notes: [], drops: {} })
    useStore.getState().setView('all')
    homeApi.get().then(setInfo, (e) => {
      console.error('[office-map] could not read the service spaces:', e)
      setError(`Office Map couldn't read this site's service spaces. ${message(e)}`)
    })
  }, [])

  async function open(key: string) {
    setOpening(key)
    try {
      await homeApi.open(key)
    } catch (e) {
      console.error('[office-map] could not open the queue page:', e)
      setOpening(null)
      setError(`Office Map couldn't open ${key}. In Jira, open the space, then Queues › Office Map.`)
    }
  }

  async function createSpace() {
    if (create.state === 'busy') return
    setCreate({ state: 'busy' })
    setError(null)
    const before = info?.spaces ?? []
    try {
      let space: HomeSpace | null = null
      try {
        space = await homeApi.create()
      } catch (e) {
        // Jira's refusals come back in our words and are shown as they are. Anything else is the call ending before
        // Jira did (it takes about 20 s to build a space): look for the new space for a while before calling it failed
        const refusal = refusalText(message(e))
        if (refusal) throw new Error(refusal)
        console.warn('[office-map] the create call ended early; looking for the new space:', e)
        for (let i = 0; i < 25 && !space; i++) {
          await new Promise((r) => setTimeout(r, 3000))
          space = newSpace(before, (await homeApi.get().catch(() => null))?.spaces ?? before)
        }
        if (!space) throw new Error("Jira hasn't shown a new space after a minute. Reload this page before trying again: it may still be on its way.")
      }
      setCreate({ state: 'made', space })
      const made = space
      setInfo((i) => (i ? { ...i, spaces: [...i.spaces.filter((s) => s.key !== made.key), made].sort((a, b) => a.name.localeCompare(b.name)) } : i))
      // a beat to read "is ready", then its queue page, where "Try it with sample data" is the next click
      setTimeout(() => void open(made.key), 1200)
    } catch (e) {
      console.error('[office-map] could not create the Facilities space:', e)
      setCreate({ state: 'failed', why: message(e) })
    }
  }

  const state = error && !info ? 'error' : !info ? 'loading' : !info.admin ? 'viewer' : info.spaces.length ? 'list' : 'none'
  const main = info ? mainSpace(info) : null
  const busy = create.state === 'busy'
  const made = create.state === 'made' ? create.space : null

  return (
    <div className="app home" data-testid="office-map-home" data-state={state} data-spaces={info?.spaces.length ?? ''} data-chosen={info?.chosen ?? ''} data-create={create.state}>
      <header className="appbar" data-testid="om-home-bar">
        <AppIcon size={28} />
        <div className="appbar-name">
          {/* Jira prints the page's name right above the frame, so the bar says what the page found (as the queue page's does) */}
          <b className="vh">Office Map</b>
          <span data-testid="home-found">
            {state === 'loading' ? 'Looking for service spaces…' : state === 'list' && info ? `${info.spaces.length} service ${info.spaces.length === 1 ? 'space' : 'spaces'} on this site` : state === 'none' ? 'No service space on this site yet' : ''}
          </span>
        </div>
      </header>
      <div className="home-body">
        <section className="home-side">
          <h1>Facilities requests on a map of your office</h1>

          {state === 'loading' && (
            <p className="home-lead" role="status">
              <span className="spinner" aria-hidden /> Looking for this site's service spaces…
            </p>
          )}

          {state === 'viewer' && (
            <p className="home-lead" data-testid="home-viewer">
              A Jira admin sets Office Map up. Once they have, it's in your service space under <b>Queues › Office Map</b>.
            </p>
          )}

          {state === 'none' && (
            <>
              <p className="home-lead">Office Map is a page in a service space's queue, and this site has no service space yet.</p>
              <div className="home-create">
                <button type="button" className="primary" data-testid="home-create" disabled={busy || !!made} onClick={() => void createSpace()}>
                  {busy ? 'Creating Facilities…' : 'Create a Facilities space for me'}
                </button>
                <p className="home-what">{WHAT}</p>
              </div>
            </>
          )}

          {state === 'list' && info && (
            <>
              <p className="home-lead">Office Map is a page in a service space's queue. Open it in one of yours.</p>
              <ul className="home-spaces" aria-label="Service spaces" data-testid="om-home-spaces">
                {/* the space Office Map uses leads, so the filled button is the first thing in the list */}
                {[...info.spaces.filter((s) => s.key === info.chosen), ...info.spaces.filter((s) => s.key !== info.chosen)].map((s) => (
                  <li key={s.key} data-space={s.key} data-chosen={info.chosen === s.key ? 'yes' : 'no'} data-new={made?.key === s.key ? 'yes' : undefined}>
                    <span className="home-space">
                      <b>{s.name}</b>
                      <span className="home-key">{s.key}</span>
                      {info.chosen === s.key && <span className="home-chosen">Office Map uses this space</span>}
                      {made?.key === s.key && <span className="home-chosen">Just created</span>}
                    </span>
                    <button type="button" className={`${(made ? made.key === s.key : main === s.key) ? 'primary' : 'ghost'} small`} disabled={!!opening} onClick={() => void open(s.key)}>
                      {opening === s.key ? 'Opening…' : 'Open Office Map'}
                    </button>
                  </li>
                ))}
              </ul>
              {!made && (
                <div className="home-create is-quiet">
                  <button type="button" className="linkish" data-testid="home-create" disabled={busy} onClick={() => void createSpace()}>
                    {busy ? 'Creating a Facilities space…' : 'Create a Facilities space for me'}
                  </button>
                  <p className="home-what">For a fresh one to try it in. {WHAT}</p>
                </div>
              )}
            </>
          )}

          {busy && (
            <p className="home-status" role="status" data-testid="home-status">
              <span className="spinner" aria-hidden /> Jira is building the space from its Facilities template. This takes about 20 seconds.
            </p>
          )}
          {made && (
            <p className="home-status is-done" role="status" data-testid="home-status">
              <b>
                {made.name} ({made.key}) is ready.
              </b>{' '}
              Opening its Office Map, where <b>Try it with sample data</b> is the next click.
            </p>
          )}
          {create.state === 'failed' && (
            <p className="home-status is-error" role="alert" data-testid="home-error">
              {create.why}
            </p>
          )}
          {error && (
            <p className="home-status is-error" role="alert" data-testid="home-error">
              {error}
            </p>
          )}
        </section>
        <main className="stage home-stage" data-testid="om-home-stage">
          <Scene />
          <p className="home-caption">The sample office, both floors. You draw your own later, with Set up your office.</p>
        </main>
      </div>
    </div>
  )
}
