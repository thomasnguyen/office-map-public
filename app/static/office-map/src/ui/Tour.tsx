// One click to try it, and a tour inside the app (brief 36). One row under the app's bar does all of it, so a
// judge's eye never has to move: first the one primary button, "Try it with sample data" (an admin of a space
// with nothing chosen and no sample office yet), then the load's progress with the five steps already laid out,
// then the tour: five numbered steps on a progress line; each does what it names when clicked, ticks, and says in
// one line what you're looking at. A phone shows one step at a time. The row never covers the map. "Hide tour" is remembered in this browser; "Take the tour" in the bar brings it back.
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { useChatAsk } from '../agent/chat'
import { findRoom } from '../data/office'
import { deskPlan } from '../data/sample'
import { SEED_TICKETS } from '../data/tickets'
import { TOUR_QUESTION, TOUR_ROOM, TOUR_STEPS, nextStep, reportFormPath, roomNoteStep, tourInsight, type StepId } from '../data/tour'
import { inForge, jiraFetch, spaceApi } from '../forge'
import { computeInsights } from '../insights'
import { PREVIEW } from '../preview'
import { useStore } from '../store'
import { firstRequestType, useSpace, useStartShowing } from './SpacePicker'
import { CheckIcon } from './icons'
import { useTour } from './tourState'
import './tour.css'

const message = (e: unknown) => (e instanceof Error ? e.message.replace(/^.*?Error: /, '') : String(e))
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

/**
 * The one click: choose this space with the request type the sample office itself would pick (data/sample.ts
 * deskPlan: maintenance first, and only a form it can fill), then load the sample office. A second try after a
 * failed load keeps the space it already chose.
 */
async function tryIt() {
  const tour = useTour.getState()
  if (tour.phase === 'choosing' || tour.phase === 'loading') return
  const { setup, setSpace } = useSpace.getState()
  const key = useStore.getState().projectKey
  if (!setup || !key) return
  // a fresh sample office gets a fresh tour, shown even if an earlier one was hidden. Reset now, not after the
  // load: "See both floors" can be clicked meanwhile, and its tick stays
  tour.set({ phase: 'choosing', startError: null, hidden: false, done: [], last: null, noRepeat: false })
  try {
    // nothing chosen, or Office Map is set to another space and this one is new: this space becomes the chosen one
    if (setup.space?.projectKey !== setup.here) {
      const plan = await deskPlan(jiraFetch, key).catch(() => null)
      const best = plan && setup.requestTypes.some((t) => t.id === plan.requestType.id) ? plan.requestType.id : firstRequestType(setup)
      if (!best) throw new Error(`${setup.hereName ?? key} has no request types to raise requests with.`)
      setSpace(await spaceApi.choose(best))
    }
  } catch (e) {
    console.error('[office-map] the one-click start could not choose the space:', e)
    return tour.set({ phase: 'failed', startError: `Office Map couldn't be set to this space. ${message(e)}` })
  }
  tour.set({ phase: 'loading' })
  await useStore.getState().loadSample()
  const after = useStore.getState()
  // the line under the steps starts over, so the first thing it says after the load is where to begin
  if (after.sampleCount > 0) return tour.set({ phase: 'idle', last: null })
  tour.set({ phase: 'failed', startError: after.sampleError ?? "The sample office wasn't added." })
  after.dismissSample()
}

/**
 * Just after a load, Jira's search can take a while to list the newest requests (seen on the demo site: 24 of 25,
 * and step 3 had no request to offer). While the list shows fewer sample requests than the app made, read again
 * every few seconds, quietly: pins already on the map stay put. Gives up after a minute.
 */
function useCatchUp() {
  const behind = useStore((s) => s.source === 'jira' && s.sampleBusy === null && s.sampleCount > 0 && s.tickets.filter((t) => t.sample).length < s.sampleCount)
  const tries = useRef(0)
  const [round, setRound] = useState(0)
  useEffect(() => {
    if (!behind) return void (tries.current = 0)
    if (tries.current >= 15) return
    const id = setTimeout(() => {
      tries.current++
      void useStore
        .getState()
        .loadRequests(true, true)
        .finally(() => setRound((n) => n + 1))
    }, 4000)
    return () => clearTimeout(id)
  }, [behind, round])
}

/** the room step 3 opens: Harbour, or on a company's own plan the first room with an approved note or a sample request */
function tourRoom(): string | null {
  if (findRoom(TOUR_ROOM)) return TOUR_ROOM
  const s = useStore.getState()
  return s.notes.find((n) => n.status === 'active' && n.approved !== false && findRoom(n.roomId))?.roomId ?? s.tickets.find((t) => t.sample && findRoom(t.roomId))?.roomId ?? null
}

async function openHelpCenter(path: string) {
  if (inForge()) return (await import('@forge/bridge')).router.open(path)
  // the local preview's stand-in for the help center form
  window.open(`${location.pathname}?portal`, '_blank', 'noopener')
}

async function runStep(id: StepId) {
  const tour = useTour.getState()
  if (tour.working) return
  const store = useStore.getState()
  // a step starts from the map as it is at rest: no half-placed pin, no open resolve dialog
  if (store.mode !== 'browse') store.cancelMode()
  if (store.resolving && !store.resolving.busy) store.skipNote()
  switch (id) {
    case 1:
      store.setView('all')
      return tour.tick(1)
    case 2: {
      const find = () => tourInsight(computeInsights(useStore.getState().tickets))
      let hit = find()
      if (!hit) {
        // just after a load, Jira's search can take a while to return the new requests: read again for a bit
        tour.set({ working: 2, last: 2, noRepeat: false })
        for (let i = 0; i < 5 && !hit; i++) {
          await useStore.getState().loadRequests(true, true)
          hit = find()
          if (!hit) await wait(4000)
        }
        tour.set({ working: null })
      }
      if (!hit) return tour.set({ last: 2, noRepeat: true })
      useStore.getState().activateInsight(hit.id)
      tour.set({ noRepeat: false })
      return tour.tick(2)
    }
    case 3: {
      // the room on its own floor, close up: the two-floor view would put Level 2 in the way
      const room = findRoom(tourRoom())
      if (room) {
        if (store.view !== room.floor) store.setView(room.floor)
        useStore.getState().selectRoom(room.id)
      }
      return tour.tick(3)
    }
    case 4:
      await openHelpCenter(reportFormPath(useSpace.getState().setup?.space ?? null)).catch((e) => console.error('[office-map] could not open the help center:', e))
      return tour.tick(4)
    case 5:
      // one supporting panel at a time: the room panel steps out for the chat, and the map pulls back to the whole floor
      store.setView(store.view)
      useChatAsk.getState().ask(TOUR_QUESTION)
      return tour.tick(5)
  }
}

/** What the step clicked last shows you, in one line. Says what the data shows; never a cause. */
function StepLine({ step }: { step: StepId | null }) {
  const tickets = useStore((s) => s.tickets)
  const notes = useStore((s) => s.notes)
  const working = useTour((s) => s.working)
  const noRepeat = useTour((s) => s.noRepeat)
  const some = useTour((s) => s.done.length > 0)
  switch (step) {
    case null:
      return <>{some ? 'Carry on from the raised step: each one opens the thing it names.' : <>Five clicks, about a minute.<span className="tour-line-more"> Each step opens the thing it names.</span></>}</>
    case 1:
      return <>Level 2 lifts off Level 1. A room's shading is how many requests are open there now.</>
    case 2:
      if (working === 2)
        return (
          <>
            <span className="spinner" aria-hidden /> Jira is still listing the new requests. Looking again…
          </>
        )
      if (noRepeat) return <>No repeat problem on the map yet. Jira can take a minute to list new requests: try this step again.</>
      return <>One kind of problem, in one room and in the room directly above or below it. The panel on the map says what's worth checking.</>
    case 3: {
      const room = findRoom(TOUR_ROOM) ?? findRoom(useStore.getState().selectedRoom)
      const name = room?.name ?? 'This room'
      const { hasNote, sampleNote, resolveKey } = roomNoteStep(tickets, notes, room?.id)
      if (hasNote)
        return (
          <>
            {name}'s room note is what fixed it last time; whoever reports that there next sees it first.{sampleNote ? ' This one is a sample.' : ''}
          </>
        )
      return (
        <>
          {name} has no approved room note yet. {resolveKey ? 'Resolve its sample request and Office Map drafts one from what fixed it.' : 'Resolving a request there drafts one from what fixed it.'}
          {resolveKey && (
            <button
              type="button"
              className="linkish"
              data-testid="tour-resolve"
              onClick={() => {
                useStore.getState().selectTicket(resolveKey)
                useStore.getState().startResolve(resolveKey)
              }}
            >
              Resolve {resolveKey}
            </button>
          )}
        </>
      )
    }
    case 4:
      if (PREVIEW) return <>The report form's map opened in a new tab: click the Kitchen, pick Plumbing. In the real app this is your help center's own form.</>
      return <>The report form opened in a new tab. Scroll to its map, click the Kitchen, pick Plumbing.</>
    case 5:
      return <>Asked for you: "{TOUR_QUESTION}" The answer comes from the same requests, and each row opens its place on the map.</>
  }
}

function Steps({ loading }: { loading: boolean }) {
  const done = useTour((s) => s.done)
  const last = useTour((s) => s.last)
  const working = useTour((s) => s.working)
  // while the sample office loads, "See both floors" is the one step with something to show: it's the raised one
  const next = loading ? (done.includes(1) ? null : 1) : nextStep(done)
  // a phone shows one step at a time: the one to click next, else the one clicked last
  const now = next ?? last ?? TOUR_STEPS[TOUR_STEPS.length - 1].id
  return (
    <ol className="tour-steps">
      {TOUR_STEPS.map((s, i) => {
        const ticked = done.includes(s.id)
        return (
          <li key={s.id} className={now === s.id ? 'is-now' : undefined} style={{ '--i': i } as CSSProperties}>
            <button
              type="button"
              className="tour-step"
              data-testid={`om-tour-step-${s.id}`}
              data-tour-step={s.id}
              data-done={ticked ? 'yes' : 'no'}
              data-next={next === s.id ? 'yes' : undefined}
              aria-current={last === s.id ? 'step' : undefined}
              // while the sample office loads, only "See both floors" has something to show
              disabled={(loading && s.id !== 1) || working !== null}
              onClick={() => void runStep(s.id)}
            >
              {/* the number is drawn by CSS from data-n, so the button's own text stays the step's name */}
              <span className="tour-tick" data-n={s.id} aria-hidden>
                {ticked && <CheckIcon size={12} />}
              </span>
              <span className="tour-label" data-n={s.id} data-of={TOUR_STEPS.length}>
                {s.label}
              </span>
              {ticked && <span className="vh"> (done)</span>}
            </button>
          </li>
        )
      })}
    </ol>
  )
}

/** Under the app's bar: the one-click start, then the tour. Nothing for anyone else. */
export function TourRow() {
  const phase = useTour((s) => s.phase)
  const startError = useTour((s) => s.startError)
  const hidden = useTour((s) => s.hidden)
  const done = useTour((s) => s.done)
  const last = useTour((s) => s.last)
  const working = useTour((s) => s.working)
  const noRepeat = useTour((s) => s.noRepeat)
  const setHidden = useTour((s) => s.setHidden)
  const start = useStartShowing()
  const setup = useSpace((s) => s.setup)
  const changing = useSpace((s) => s.changing)
  const setManual = useSpace((s) => s.setManual)
  const startChange = useSpace((s) => s.startChange)
  // Office Map is set to another space (this one is new and empty): the click moves it here, and the line says so
  const from = setup?.space && setup.space.projectKey !== setup.here ? setup.space.projectName : null
  const source = useStore((s) => s.source)
  const sampleCount = useStore((s) => s.sampleCount)
  const sampleBusy = useStore((s) => s.sampleBusy)
  const progress = useStore((s) => s.sampleProgress)
  const name = setup?.hereName ?? setup?.here ?? 'this space'
  const loading = phase === 'choosing' || phase === 'loading'
  useCatchUp()

  if (start && !loading)
    return (
      <section className="tour is-start" data-testid="tour-start" data-phase={phase} aria-label="Try Office Map with sample data">
        <button type="button" className="primary" onClick={() => void tryIt()}>
          {phase === 'failed' ? 'Try again' : 'Try it with sample data'}
        </button>
        <p className="tour-pitch">
          {phase === 'failed' ? (
            <b className="tour-error" role="alert">
              {startError}
            </b>
          ) : (
            <b>See Office Map working on a sample office, then take a five-step tour.</b>
          )}
          <span>
            {PREVIEW
              ? `Adds ${SEED_TICKETS.length} made-up requests to this preview, labelled Sample. In the real app this adds them to your Jira space, and removes them again.`
              : `${from ? `Moves Office Map from ${from} to ${name}` : `Sets Office Map to ${name}`} and adds ${SEED_TICKETS.length} made-up requests, labelled Sample. Remove them any time.`}
          </span>
        </p>
        {setup?.space?.projectKey !== setup?.here && (
          <button type="button" className="linkish tour-manual" onClick={() => (from ? startChange() : setManual(true))}>
            Choose a request type instead
          </button>
        )}
      </section>
    )

  if (!loading && (source !== 'jira' || !sampleCount || hidden || changing || sampleBusy === 'remove')) return null
  return (
    <section
      className="tour"
      data-testid="tour"
      data-phase={loading ? 'loading' : 'ready'}
      data-done={done.join(',')}
      data-last={last ?? ''}
      aria-label={`Take the tour: ${done.length} of ${TOUR_STEPS.length} steps done`}
      style={{ '--tour-p': done.length / TOUR_STEPS.length } as CSSProperties}
    >
      <Steps loading={loading} />
      {!loading && (
        <button type="button" className="linkish tour-hide" onClick={() => setHidden(true)}>
          Hide tour
        </button>
      )}
      {/* keyed by what it says, so each new line arrives instead of swapping in place */}
      <p key={loading ? 'loading' : `${last}-${working}-${noRepeat}`} className="tour-line" role="status" data-testid="tour-line">
        {loading ? (
          <>
            <span className="spinner" aria-hidden /> {phase === 'choosing' ? `Setting Office Map to ${name}…` : (progress ?? 'Starting…')} Up to a minute.{' '}
            {done.includes(1) ? 'The other steps open when the pins land.' : 'Meanwhile, try See both floors.'}
          </>
        ) : (
          <StepLine step={last} />
        )}
      </p>
    </section>
  )
}

/** In the app's bar, once the tour is hidden and while the sample office is there: bring it back. */
export function TourLink() {
  const show = useTour((s) => s.hidden && s.phase === 'idle')
  const there = useStore((s) => s.source === 'jira' && s.sampleCount > 0)
  const setHidden = useTour((s) => s.setHidden)
  if (!show || !there) return null
  return (
    <button type="button" className="ghost small appbar-setup appbar-tour" data-testid="tour-open" onClick={() => setHidden(false)}>
      Take the tour
    </button>
  )
}
