// Which service space Office Map works with (brief 31, src/space.js). On the queue page, for an admin of the
// page's space only: with nothing chosen, a one-line prompt under the app's bar, "Use this space for Office Map",
// with the request type new requests use. Once chosen, "Office Map uses <Space> · Change" sits in the bar.
// Someone who isn't an admin sees neither; the resolver checks again on save.
import { useEffect } from 'react'
import { create } from 'zustand'
import { spaceApi, type SpaceSetup } from '../forge'
import { spaceName } from '../data/spaceName'
import { useStore } from '../store'
import { useStarting } from './tourState'

interface SpaceState {
  setup: SpaceSetup | null
  changing: boolean
  /** "Choose a request type instead" on the one-click start (ui/Tour.tsx): the prompt shows in its place */
  manual: boolean
  setManual: (manual: boolean) => void
  /** the one-click start chose the space: take the answer, no second read */
  setSpace: (space: SpaceSetup['space']) => void
  busy: boolean
  error: string | null
  pick: string
  load: () => Promise<void>
  setPick: (id: string) => void
  startChange: () => void
  cancel: () => void
  choose: () => Promise<void>
}

/** exported for the one-click start, when the sample's own pick (data/sample.ts deskPlan) finds no form it can fill */
export const firstRequestType = (s: SpaceSetup) => firstPick(s)

/** a sensible first pick: the space's chosen type, else one that sounds like reporting a fault */
function firstPick(s: SpaceSetup): string {
  if (s.space && s.space.projectKey === s.here && s.space.requestTypeId && s.requestTypes.some((t) => t.id === s.space!.requestTypeId)) return s.space.requestTypeId
  for (const re of [/maintenance/i, /repair|fix|broken|fault|problem|issue/i, /facilit/i]) {
    const hit = s.requestTypes.find((t) => re.test(t.name))
    if (hit) return hit.id
  }
  return s.requestTypes[0]?.id ?? ''
}

export const useSpace = create<SpaceState>((set, get) => ({
  setup: null,
  changing: false,
  manual: false,
  setManual: (manual) => set({ manual, error: null }),
  setSpace: (space) => {
    const setup = get().setup
    if (setup) set({ setup: { ...setup, space }, changing: false, manual: false })
  },
  busy: false,
  error: null,
  pick: '',
  load: async () => {
    try {
      const setup = await spaceApi.setup()
      set({ setup, pick: firstPick(setup) })
    } catch (e) {
      console.error('[office-map] could not read the chosen service space:', e)
    }
  },
  setPick: (pick) => set({ pick }),
  startChange: () => {
    const s = get().setup
    set({ changing: true, error: null, pick: s ? firstPick(s) : '' })
  },
  cancel: () => set({ changing: false, error: null }),
  choose: async () => {
    const { pick, setup } = get()
    if (!pick || !setup) return
    set({ busy: true, error: null })
    try {
      const space = await spaceApi.choose(pick)
      set({ setup: { ...setup, space }, changing: false, manual: false, busy: false })
    } catch (e) {
      set({ busy: false, error: e instanceof Error ? e.message.replace(/^.*?Error: /, '') : String(e) })
    }
  },
}))

// the e2e driver's way back to "nothing chosen" (drive.mjs space:clear); only with __officeMapE2E set
if (typeof window !== 'undefined' && (window as { __officeMapE2E?: boolean }).__officeMapE2E) {
  ;(window as unknown as { __officeMapClearSpace?: () => Promise<void> }).__officeMapClearSpace = async () => {
    await spaceApi.clear()
    useSpace.setState({ changing: false, manual: false })
    await useSpace.getState().load()
  }
}

/**
 * The one-click start shows (brief 36): an admin of this space, nothing chosen, no sample office here yet, and
 * they haven't asked for the request types. A space that already has the sample office keeps the prompt as it was.
 */
export function useStartShowing(): boolean {
  const can = useSpace((s) => !!s.setup?.canChoose && !s.manual && !s.changing)
  // Office Map is set to another space: the start shows here only while this space is empty, as one just made
  // from Apps › Office Map is (brief 38). A space with requests of its own keeps the quiet "Change" in the bar.
  const elsewhere = useSpace((s) => !!s.setup?.space && s.setup.space.projectKey !== s.setup.here)
  const chosenHere = useSpace((s) => !!s.setup?.space && s.setup.space.projectKey === s.setup.here)
  const fresh = useStore((s) => s.source === 'jira' && !s.sampleCount && !s.sampleBatches && !s.samplePending && !s.sampleBusy)
  const empty = useStore((s) => s.tickets.length === 0 && !s.jiraError)
  const starting = useStarting()
  return starting || (can && fresh && !chosenHere && (!elsewhere || empty))
}

export function useSpaceName<K extends string | null>(key: K): string | K {
  return useSpace((s) => spaceName(s.setup, key))
}

export function useLoadSpace() {
  const load = useSpace((s) => s.load)
  useEffect(() => void load(), [load])
}

/** in the app's bar: "Office Map uses Facilities · Change" (admins of this space only) */
export function SpaceLink() {
  const setup = useSpace((s) => s.setup)
  const changing = useSpace((s) => s.changing)
  const startChange = useSpace((s) => s.startChange)
  if (!setup?.canChoose || !setup.space || changing) return null
  const { space } = setup
  return (
    <span className="appbar-space" data-testid="space-link" data-space={space.projectKey} data-request-type={space.requestTypeId ?? ''} title={space.requestTypeName ? `New requests: ${space.requestTypeName}` : undefined}>
      Office Map uses <b>{space.projectName}</b>
      <span aria-hidden="true"> · </span>
      <button type="button" className="linkish" onClick={startChange}>
        Change
      </button>
    </span>
  )
}

/** under the app's bar: the one-line prompt, when nothing is chosen yet or "Change" was clicked */
export function SpacePrompt() {
  const { setup, changing, manual, setManual, busy, error, pick, setPick, choose, cancel } = useSpace()
  // nothing chosen and no sample office yet: the one-click start (ui/Tour.tsx) takes this row, until "Choose a request type instead"
  const start = useStartShowing()
  if (!setup?.canChoose || (setup.space && !changing) || start) return null
  const elsewhere = setup.space && setup.space.projectKey !== setup.here ? setup.space : null
  const name = setup.hereName ?? setup.here ?? 'this space'
  return (
    <form
      className="space-prompt"
      data-testid="space-prompt"
      data-state={setup.space ? 'change' : 'choose'}
      data-busy={busy ? 'yes' : 'no'}
      onSubmit={(e) => {
        e.preventDefault()
        void choose()
      }}
    >
      <span className="space-lead">
        {elsewhere ? (
          <>
            Office Map uses <b>{elsewhere.projectName}</b>. Switch it to <b>{name}</b>?
          </>
        ) : setup.space ? (
          <>
            Office Map uses <b>{name}</b>.
          </>
        ) : (
          <>
            Office Map isn't set to a service space yet.
          </>
        )}
      </span>
      <label className="space-type">
        <span>New requests</span>
        <select aria-label="Request type for new requests" value={pick} onChange={(e) => setPick(e.target.value)} disabled={busy || !setup.requestTypes.length}>
          {setup.requestTypes.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </label>
      <button type="submit" className="primary small" disabled={busy || !pick}>
        {busy ? 'Saving…' : 'Use this space for Office Map'}
      </button>
      {setup.space ? (
        <button type="button" className="ghost small" onClick={cancel} disabled={busy}>
          Cancel
        </button>
      ) : manual ? (
        <button type="button" className="ghost small" onClick={() => setManual(false)} disabled={busy}>
          Back
        </button>
      ) : null}
      {error && (
        <span className="space-error" role="alert">
          {error}
        </span>
      )}
    </form>
  )
}
