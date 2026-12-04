// Shared plumbing for the factory: running Claude and Codex headless, catching usage limits, the roadmap, the log.
import { spawn } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const FACTORY = dirname(fileURLToPath(import.meta.url))
export const REPO = resolve(FACTORY, '..')
export const STATE = join(FACTORY, 'state')
mkdirSync(STATE, { recursive: true })

/** model ids, in one place */
export const MODELS = {
  lead: 'claude-opus-5-5',
  builder: 'claude-sonnet-5-5',
  design: 'claude-fable-5-2',
  scout: 'claude-haiku-5-5',
  astra: 'gpt-6-astra',
}

export const now = () => new Date().toISOString()
export function log(event) {
  appendFileSync(join(STATE, 'log.jsonl'), JSON.stringify({ at: now(), ...event }) + '\n')
}
export function readJson(file, fallback) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'))
  } catch {
    return fallback
  }
}
export const config = () => ({ ...readJson(join(FACTORY, 'config.json'), {}), ...readJson(join(FACTORY, 'config.local.json'), {}) })

/** run a command, capture everything, never throw */
export function run(cmd, args, { cwd = REPO, input, timeoutMs = 60 * 60 * 1000, env } = {}) {
  return new Promise((done) => {
    const child = spawn(cmd, args, { cwd, env: { ...process.env, ...env }, stdio: ['pipe', 'pipe', 'pipe'] })
    let out = ''
    let err = ''
    const timer = setTimeout(() => child.kill('SIGTERM'), timeoutMs)
    child.stdout.on('data', (b) => (out += b))
    child.stderr.on('data', (b) => (err += b))
    child.on('error', (e) => {
      clearTimeout(timer)
      done({ code: -1, out, err: String(e) })
    })
    child.on('close', (code) => {
      clearTimeout(timer)
      done({ code, out, err })
    })
    if (input) child.stdin.end(input)
    else child.stdin.end()
  })
}

// ---------- usage limits: pause the provider, keep the rest of the factory going ----------

const PAUSE = join(STATE, 'pause.json')
const LIMIT_RE = /(usage limit|hit your limit|limit reached|rate.?limit|too many requests|\b429\b|quota exceeded|out of credits)/i

export function pausedUntil(provider) {
  const p = readJson(PAUSE, {})[provider]
  return p && Date.parse(p) > Date.now() ? p : null
}

export function pause(provider, text) {
  // honour a reset time when the message names one, else wait five hours
  let until = Date.now() + 5 * 3600e3
  const epoch = text.match(/\|(\d{10})\b/)
  if (epoch) until = Number(epoch[1]) * 1000 + 60e3
  const all = readJson(PAUSE, {})
  all[provider] = new Date(until).toISOString()
  writeFileSync(PAUSE, JSON.stringify(all, null, 2))
  log({ kind: 'paused', provider, until: all[provider], why: text.slice(0, 300) })
  return all[provider]
}

export const isLimit = (text) => LIMIT_RE.test(text)

/**
 * One headless Claude Code run. Returns { ok, text, limited }.
 * tools: the allow-list for the run (edits + the shell commands a builder needs; reviewers get none).
 */
export async function claude(model, prompt, { cwd = REPO, tools = [], timeoutMs, addDirs = [] } = {}) {
  if (pausedUntil('claude')) return { ok: false, limited: true, text: `claude paused until ${pausedUntil('claude')}` }
  const args = ['-p', '--model', model, '--output-format', 'json', '--permission-mode', 'acceptEdits']
  if (tools.length) args.push('--allowedTools', tools.join(','))
  else args.push('--tools', '')
  for (const d of addDirs) args.push('--add-dir', d)
  const r = await run(claude_bin(), args, { cwd, input: prompt, timeoutMs })
  let text = ''
  let isError = r.code !== 0
  try {
    const j = JSON.parse(r.out)
    text = String(j.result ?? '')
    isError = isError || j.is_error
  } catch {
    text = r.out || r.err
  }
  const all = `${text}\n${r.err}`
  if (isError && isLimit(all)) return { ok: false, limited: true, text: pause('claude', all) && all }
  return { ok: !isError, limited: false, text: isError ? all.slice(-2000) : text }
}

/** one headless Codex run (Astra); images ride along for reviews */
export async function codex(prompt, { cwd = REPO, images = [], sandbox = 'read-only', timeoutMs } = {}) {
  if (pausedUntil('codex')) return { ok: false, limited: true, text: `codex paused until ${pausedUntil('codex')}` }
  const last = join(STATE, `codex-last-${process.pid}.txt`)
  const args = ['exec', '--skip-git-repo-check', '--ephemeral', '-s', sandbox, '-m', MODELS.astra]
  const dir = resolve(cwd)
  for (const i of images) args.push('-i', resolve(i))
  args.push('-C', dir, '-o', last, prompt)
  const r = await run('codex', args, { cwd: dir, timeoutMs })
  const text = existsSync(last) ? readFileSync(last, 'utf8') : ''
  const all = `${text}\n${r.err}`
  if ((r.code !== 0 || !text) && isLimit(all)) return { ok: false, limited: true, text: pause('codex', all) && all }
  return { ok: r.code === 0 && !!text, limited: false, text: text || all.slice(-2000) }
}

function claude_bin() {
  return process.env.CLAUDE_BIN || 'claude'
}

/** first {...} block in a model's answer */
export function parseJson(text) {
  const m = text.match(/\{[\s\S]*\}/)
  if (!m) return null
  try {
    return JSON.parse(m[0])
  } catch {
    return null
  }
}

// ---------- the roadmap: a markdown table, first `ready` row wins ----------

export const ROADMAP = join(FACTORY, 'roadmap.md')
const ROW = /^\|\s*(\S+)\s*\|\s*(\w[\w-]*)\s*\|\s*([^|]*)\|\s*([^|]*)\|/

export function readRoadmap() {
  return readFileSync(ROADMAP, 'utf8')
    .split('\n')
    .map((line) => line.match(ROW))
    .filter((m) => m && m[1] !== 'id' && !/^-+$/.test(m[1]))
    .map((m) => ({ id: m[1], status: m[2], tags: m[3].trim().split(/[\s,]+/).filter(Boolean), title: m[4].trim() }))
}

export function setStatus(id, status) {
  const text = readFileSync(ROADMAP, 'utf8').replace(new RegExp(`^(\\|\\s*${id}\\s*\\|\\s*)\\w[\\w-]*`, 'm'), `$1${status}`)
  writeFileSync(ROADMAP, text)
}

export const briefPath = (id) => join(FACTORY, 'briefs', `${id}.md`)
