// Lane 45: the queue page checks Jira for new requests every 3 s while it's visible. A request the agent
// pinned (brief 43, `placedBy: "agent"`) is added to the map first, then the scene plays its landing.
import { useEffect } from 'react'
import { create } from 'zustand'
import { roomById } from '../data/office'
import { fetchAgentComment, fetchRecent } from '../data/jira'
import { inForge, jiraFetch } from '../forge'
import { computeInsights } from '../insights'
import { useStore } from '../store'
import { arrivals, isRepeat } from './rules'

export const LIVE_MS = 3000

interface Live {
  /** requests whose spot the agent chose, with its reading of the words */
  placed: Record<string, { reason: string }>
  /** the agent's internal note per request: undefined = not read yet, null = none */
  notes: Record<string, string | null | undefined>
  /** the last landing this page played, for the proof runs */
  last: { key: string; at: number } | null
  readNote: (key: string) => void
}

export const useAgentLive = create<Live>((set, get) => ({
  placed: {},
  notes: {},
  last: null,
  readNote: (key) => {
    if (get().notes[key] !== undefined) return
    set((s) => ({ notes: { ...s.notes, [key]: null } }))
    void fetchAgentComment(jiraFetch, key)
      .then((text) => set((s) => ({ notes: { ...s.notes, [key]: text } })))
      .catch(() => set((s) => ({ notes: { ...s.notes, [key]: undefined } })))
  },
}))

/** the keys the last check saw, to notice one deleted since (lane 46) */
let seen: string[] = []

async function tick() {
  const s = useStore.getState()
  // not while something else is changing the list (placing a pin, a sample load) or before the first read
  if (s.source !== 'jira' || !s.projectKey || s.mode !== 'browse' || s.sampleBusy || Object.keys(s.saving).length) return
  const recent = await fetchRecent(jiraFetch, s.projectKey)
  const placed = Object.fromEntries(recent.filter((r) => r.agent).map((r) => [r.key, r.agent!]))
  if (Object.keys(placed).length) useAgentLive.setState((l) => ({ placed: { ...l.placed, ...placed } }))
  const { reload, lands } = arrivals(useStore.getState().tickets, recent, seen)
  seen = recent.map((r) => r.key)
  if (!reload) return
  // the request goes into the store first, then the cue, and nothing after it (lane 44's note)
  await useStore.getState().loadRequests(false, true)
  const land = lands[0]
  if (!land?.roomId) return
  const tickets = useStore.getState().tickets
  const t = tickets.find((x) => x.key === land.key)
  const repeat = isRepeat(computeInsights(tickets), t)
  console.log(`[office-map] live: ${land.key} placed by the agent in ${land.roomId}${repeat ? ', repeat problem' : ''}`)
  useAgentLive.setState({ last: { key: land.key, at: Date.now() } })
  useStore.getState().playAgentCue({ kind: 'land', key: land.key, roomId: land.roomId, floor: roomById(land.roomId).floor, repeat })
}

/** Runs the live check while the page is visible (inside Jira only). Mount once, on the queue page. */
export function useLiveRequests() {
  useEffect(() => {
    if (!inForge()) return
    let timer: ReturnType<typeof setTimeout> | undefined
    let running = false
    let stopped = false
    const loop = async () => {
      timer = undefined
      if (stopped || document.hidden || running) return
      running = true
      await tick().catch((e) => console.warn('[office-map] live check failed:', e))
      running = false
      if (!stopped && !document.hidden) timer = setTimeout(loop, LIVE_MS)
    }
    // hidden: stop; visible again: check straight away (a running check reschedules itself)
    const onVis = () => {
      if (document.hidden) {
        if (timer) clearTimeout(timer)
        timer = undefined
      } else if (!timer && !running) void loop()
    }
    document.addEventListener('visibilitychange', onVis)
    timer = setTimeout(loop, LIVE_MS)
    return () => {
      stopped = true
      if (timer) clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [])
}
