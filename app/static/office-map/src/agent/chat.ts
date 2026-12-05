// The in-app chat's link to the Office Map agent. Inside Jira it calls the app's resolver (agentAsk /
// agentRun in src/index.js), which runs the same actions as the Rovo agent, as the signed-in person.
// Outside Jira (vite dev, the self-test) the same agent code runs in this tab on the map's sample requests.
import { create } from 'zustand'
import { inForge } from '../forge'
import { PREVIEW } from '../preview'
import { useStore } from '../store'
// plain JS shared with the backend: the very code behind the Rovo actions. Inside Jira the resolver runs it, so
// the browser fetches it (14 KB) only outside Jira
// @ts-expect-error no types for the backend module
const rovoCode = () => import('../../../../src/rovo.js')

export type Verb = 'GET' | 'CREATE' | 'UPDATE'
export interface ReqCard { key: string; summary: string; status: string; room: string; kind: string; raised: string }
export interface InsightCard { where: string; kind: string; requests: number; detail: string; worthChecking: string; id: string }
export type Card =
  | { type: 'choice'; options: string[] }
  | { type: 'requests'; requests: ReqCard[] }
  | { type: 'insights'; insights: InsightCard[] }
  | { type: 'notes'; notes: { room: string; text: string }[] }
  | { type: 'brief'; title: string; body: string }
  | { type: 'confirm'; verb: Verb; action: string; inputs: Record<string, unknown>; title: string; confirmLabel: string; detail?: string }
export interface Reply { text: string; actions: { key: string; verb: Verb }[]; cards: Card[] }

const bridge = () => import('@forge/bridge')

/** Something outside the panel asking a question for the person (the tour's last step): the panel opens and sends it. */
export const useChatAsk = create<{ asked: { text: string; n: number } | null; ask: (text: string) => void }>((set, get) => ({
  asked: null,
  ask: (text) => set({ asked: { text, n: (get().asked?.n ?? 0) + 1 } }),
}))

/** A Jira that answers the agent's search from the requests on the map (outside Jira only). */
async function localAgent() {
  const { officeAgent } = await rovoCode()
  const tickets = useStore.getState().tickets
  const now = Date.now()
  const cat = { open: 'new', progress: 'indeterminate', done: 'done' } as const
  const issues = tickets.map((t) => ({
    key: t.key,
    fields: { summary: t.summary, status: { name: t.statusName, statusCategory: { key: cat[t.status] } }, created: new Date(now - t.daysAgo * 86_400_000).toISOString() },
    properties: { 'officeMap.sample': { v: 1, category: t.category, channel: t.channel === 'email' ? 'email' : 'portal' }, ...(t.roomId ? { 'officeMap.location': { roomId: t.roomId, x: t.x ?? 0, z: t.z ?? 0 } } : {}) },
  }))
  // the agent reads a reply as text and parses it (src/rovo.js body), so the stand-in answers both ways
  const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body, text: async () => JSON.stringify(body) })
  const jira = async (path: string) => (path === '/rest/api/3/search/jql' ? ok({ issues, isLast: true }) : { ok: false, status: 501, json: async () => ({}), text: async () => 'not outside Jira' })
  const notes = { list: async () => useStore.getState().notes.filter((n) => (n as { approved?: boolean }).approved !== false), addDraft: async () => ({ id: 'note-local' }) }
  return officeAgent({ jira, confluence: jira, notes, accountId: null, now })
}

export async function askAgent(text: string): Promise<Reply> {
  if (inForge()) return (await (await bridge()).invoke('agentAsk', { text })) as Reply
  // outside Jira the answer is instant; a shot script may hold it back to film the thinking state (e2e/local-shot.mjs)
  const hold = (window as { __officeMapAskDelay?: number }).__officeMapAskDelay
  if (hold) await new Promise((r) => setTimeout(r, hold))
  return (await rovoCode()).ask(await localAgent(), text)
}

/** What each action that writes does in the real app. The public preview has no Jira to write to, and says so. */
const PREVIEW_SAYS: Record<string, (inputs: Record<string, unknown>) => string> = {
  'create-request': () => 'In the real app this raises the request in Jira Service Management, with its place on the map. This preview has no Jira, so nothing was raised.',
  'add-participant': (i) => `In the real app this adds you as a request participant on ${typeof i.issueKey === 'string' ? i.issueKey : 'the request'}, so you get its updates. This preview has no Jira, so nothing changed.`,
  'save-confluence-page': () => 'In the real app this saves the brief as a Confluence page and gives you its link. This preview has no Confluence, so nothing was saved.',
}
export const previewSays = (action: string, inputs: Record<string, unknown>) =>
  PREVIEW_SAYS[action]?.(inputs) ?? 'In the real app this changes the request in Jira, after you say yes. This preview has no Jira, so nothing changed.'

export async function runAction(action: string, inputs: Record<string, unknown>): Promise<{ answer: string; key?: string }> {
  if (PREVIEW) return { answer: previewSays(action, inputs) }
  if (inForge()) return (await (await bridge()).invoke('agentRun', { action, inputs })) as { answer: string; key?: string }
  return (await rovoCode()).run(await localAgent(), action, inputs)
}

/** Rovo chat with the Office Map agent, where the site has Rovo. False anywhere else. */
export async function rovoAvailable(): Promise<boolean> {
  if (!inForge()) return false
  try {
    const { rovo } = (await bridge()) as unknown as { rovo?: { isEnabled: () => Promise<boolean> } }
    return !!(await rovo?.isEnabled())
  } catch {
    return false
  }
}

export async function openInRovo(prompt?: string) {
  const { rovo } = (await bridge()) as unknown as { rovo: { open: (o: Record<string, unknown>) => Promise<void> } }
  await rovo.open({ type: 'forge', agentKey: 'office-map-agent', agentName: 'Office Map agent', ...(prompt ? { prompt } : {}) })
}
