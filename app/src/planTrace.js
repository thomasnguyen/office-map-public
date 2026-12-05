// Brief 20: "Upload a floor plan" in the room builder. The page sends a picture (shrunk to fit Forge's 100 KB
// async event) and the footprint the admin typed; a queue consumer asks the vision model behind the owner's
// ai-proxy Worker (OpenAI-compatible chat completions on Cloudflare Workers AI) to trace the rooms, cleans the
// answer up with shared/planTrace.js and leaves the rooms in KVS for the page to pick up. The page opens them in
// the builder as an unsaved draft. Nothing here writes the office plan.
//
// Why a queue: a UI resolver gets 25 seconds and a 20-room answer from Llama 4 Scout can take longer. The
// consumer gets up to 180 (manifest timeoutSeconds).
//
// Secrets: AI_PROXY_URL and AI_PROXY_TOKEN are Forge environment variables (the token encrypted), read here
// and nowhere else. They are never logged, stored or sent to the page.
import { TRACE_MAX_TOKENS, TRACE_MODEL, TRACE_SCHEMA, MAX_IMAGE_CHARS, traceImage, traceRooms } from '../shared/planTrace.js'
import { LIMITS } from '../shared/plan.js'
import { accessOf } from './officePlan.js'

const TRY_TIMEOUT_MS = 75_000
const JOB = /^[a-z0-9]{12,40}$/
const IMAGE = /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/
const jobKey = (id) => `trace:${id}`

/** the proxy's chat completions URL: AI_PROXY_URL may be the Worker's root or its /v1 base */
export const completionsUrl = (base) => `${String(base).replace(/\/+$/, '').replace(/\/v1$/, '')}/v1/chat/completions`

/** The configured provider, or null when the Forge variables aren't set (the reader is then switched off). */
export function proxyFromEnv(env = process.env, fetchImpl = fetch) {
  const url = env.AI_PROXY_URL
  const token = env.AI_PROXY_TOKEN
  if (!url || !token) return null
  return proxyAdapter({ url, token, model: TRACE_MODEL, fetch: fetchImpl })
}

/** One OpenAI-compatible chat completion through the proxy. Never puts the token in an error or a log. */
export function proxyAdapter({ url, token, model, fetch: fetchImpl }) {
  return {
    complete: async ({ messages, guided }) => {
      const body = { model, messages, max_tokens: TRACE_MAX_TOKENS, temperature: 0 }
      // the proxy hands this to Workers AI as guided JSON for the Llama models
      if (guided) body.response_format = { type: 'json_schema', json_schema: { name: 'office_floor_plan', schema: TRACE_SCHEMA } }
      const ctl = new AbortController()
      const timer = setTimeout(() => ctl.abort(), TRY_TIMEOUT_MS)
      try {
        const res = await fetchImpl(completionsUrl(url), {
          method: 'POST',
          headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
          body: JSON.stringify(body),
          signal: ctl.signal,
        })
        const raw = await res.text()
        let json = null
        try {
          json = JSON.parse(raw)
        } catch {
          // a plain-text error body
        }
        if (!res.ok) return { status: res.status, text: '', error: (json?.error?.message ?? raw).slice(0, 200).replaceAll(token, '…') }
        const content = json?.choices?.[0]?.message?.content
        // a runtime that returns JSON mode's answer as an object rather than a string
        return { status: 200, text: typeof content === 'string' ? content : content && typeof content === 'object' ? JSON.stringify(content) : '', error: '' }
      } catch (e) {
        return { status: 0, text: '', error: e?.name === 'AbortError' ? 'timeout' : 'network' }
      } finally {
        clearTimeout(timer)
      }
    },
  }
}

/** What the page sent, checked. Returns { job } or { error } in words. */
export function checkTraceRequest(p) {
  if (!p || typeof p !== 'object') return { error: 'Pick a floor plan picture first.' }
  if (typeof p.image !== 'string' || !IMAGE.test(p.image)) return { error: 'The floor plan has to be a PNG, JPEG or one-page PDF.' }
  if (p.image.length > MAX_IMAGE_CHARS) return { error: 'The picture is too big to send. Try a smaller one.' }
  const width = Number(p.width)
  const height = Number(p.height)
  if (!(Number.isInteger(width) && Number.isInteger(height) && width >= 64 && height >= 64 && width <= 8000 && height <= 8000)) return { error: "The picture's size couldn't be read." }
  const planW = Number(p.planW)
  if (!(planW >= LIMITS.minSide && planW <= LIMITS.maxSide)) return { error: `Give the building's width, ${LIMITS.minSide} to ${LIMITS.maxSide} metres.` }
  const planD = p.planD == null || p.planD === '' ? null : Number(p.planD)
  if (planD !== null && !(planD >= LIMITS.minSide && planD <= LIMITS.maxSide)) return { error: `The depth has to be ${LIMITS.minSide} to ${LIMITS.maxSide} metres, or left empty.` }
  const floor = p.floor === 2 ? 2 : 1
  const taken = Array.isArray(p.taken) ? p.taken.filter((t) => typeof t === 'string' && t.length <= 40).slice(0, LIMITS.maxRooms) : []
  return { job: { image: p.image, width, height, planW, planD, floor, taken, name: typeof p.name === 'string' ? p.name.slice(0, 80) : '' } }
}

/** the whole trace for one picture: the model call with its repair try, then rooms in metres */
export async function runTrace(adapter, job) {
  const t0 = Date.now()
  const r = await traceImage(adapter, { dataUrl: job.image, name: job.name })
  const seconds = Math.round((Date.now() - t0) / 100) / 10
  if (!r.ok) return { state: 'failed', status: r.status, message: r.message, detail: r.detail, tries: r.tries, seconds }
  const traced = traceRooms(r.read, { floor: job.floor, planW: job.planW, planD: job.planD, width: job.width, height: job.height, taken: job.taken })
  if (!traced.rooms.length) return { state: 'failed', status: 'failed', message: "No rooms could be traced from this picture. Try a clearer one, or draw the rooms by hand.", detail: 'no usable rooms', tries: r.tries, seconds }
  return { state: 'done', traced, tries: r.tries, seconds, model: TRACE_MODEL }
}

const newId = () => (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}${Math.random()}`).replace(/[^a-z0-9]/gi, '').toLowerCase().slice(0, 32)

/**
 * The resolvers and the consumer. kvs: @forge/kvs; queue: { push } (@forge/events Queue); jiraAsUser for the
 * permission check; provider(): the adapter, or null when the proxy isn't configured.
 */
export function planTrace({ kvs, queue, jiraAsUser, provider, now = () => Date.now() }) {
  return {
    resolvers: {
      /** queue a trace; only people who may save the office plan may trace one */
      startPlanTrace: async (req) => {
        const a = await accessOf(jiraAsUser, req)
        if (!a.admin && !a.agent) throw new Error("Only a Jira admin or one of this project's agents can set up the office.")
        if (!provider()) return { state: 'failed', status: 'unavailable', message: "The floor plan reader isn't switched on for this site yet. You can still draw the rooms by hand." }
        const checked = checkTraceRequest(req.payload)
        if (checked.error) return { state: 'failed', status: 'failed', message: checked.error }
        const id = newId()
        await kvs.set(jobKey(id), { state: 'running', startedAt: now(), by: req.context?.accountId ?? null })
        try {
          await queue.push({ body: { id, ...checked.job } })
        } catch (e) {
          await kvs.delete(jobKey(id))
          console.error(`[office-map] plan trace ${id}: queue refused the job: ${e?.message ?? e}`)
          return { state: 'failed', status: 'failed', message: 'That picture is too big to send. Crop it to the one floor and try again.' }
        }
        return { state: 'running', id }
      },

      /** the page polls this; a finished trace is handed over once and then deleted */
      planTraceStatus: async (req) => {
        const id = req.payload?.id
        if (typeof id !== 'string' || !JOB.test(id)) return { state: 'failed', status: 'failed', message: 'That trace is unknown.' }
        const v = await kvs.get(jobKey(id))
        if (!v) return { state: 'failed', status: 'failed', message: 'That trace is unknown.' }
        if (v.by && v.by !== (req.context?.accountId ?? null)) return { state: 'failed', status: 'failed', message: 'That trace is unknown.' }
        if (v.state === 'running') {
          if (now() - v.startedAt > 200_000) {
            await kvs.delete(jobKey(id))
            return { state: 'failed', status: 'failed', message: 'Tracing took too long. Try again, or a clearer picture.' }
          }
          return { state: 'running', seconds: Math.round((now() - v.startedAt) / 1000) }
        }
        await kvs.delete(jobKey(id))
        const { by: _by, startedAt: _s, ...out } = v
        return out
      },
    },

    /** the queue consumer: one picture per event */
    consume: async (event) => {
      const body = event?.body ?? event
      const id = body?.id
      if (typeof id !== 'string' || !JOB.test(id)) return
      const prev = await kvs.get(jobKey(id))
      if (!prev) return
      const checked = checkTraceRequest(body)
      const adapter = provider()
      let out
      if (checked.error) out = { state: 'failed', status: 'failed', message: checked.error }
      else if (!adapter) out = { state: 'failed', status: 'unavailable', message: "The floor plan reader isn't switched on for this site yet." }
      else {
        try {
          out = await runTrace(adapter, checked.job)
        } catch (e) {
          out = { state: 'failed', status: 'failed', message: "The rooms couldn't be traced. Try again.", detail: String(e?.message ?? e).slice(0, 120) }
        }
      }
      // what went wrong, for the developer console: never the picture, the reply text or the token
      console.log(`[office-map] plan trace ${id}: ${out.state}${out.state === 'done' ? `, ${out.traced.rooms.length} rooms, ${out.traced.openings.length} doors` : `, ${out.detail ?? out.message}`}${out.seconds ? `, ${out.seconds}s, ${out.tries} tries` : ''}`)
      await kvs.set(jobKey(id), { ...out, by: prev.by, startedAt: prev.startedAt })
    },
  }
}
