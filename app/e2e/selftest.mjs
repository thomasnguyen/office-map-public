// Proves judge-path.mjs without an Atlassian login: serves the built app locally and runs the
// judge path against it in four cases. Run `npm run build` first.
//
//   node app/e2e/selftest.mjs [--out <dir>]
//
// 1. host page on one origin with the app in an iframe on another, like Jira and the Forge CDN.
//    The host page logs a console error of its own: expect exit 0 and 4 screenshots.
// 2. same, with --strict: the host page's error fails the run, expect exit 1.
// 3. the app frame logs a console error: expect exit 1.
// 4. the app frame throws a string (not an Error): expect exit 1.
// 5. the app frame requests a missing file on another origin (a 404): expect exit 1.
// 6. a page with no canvas: expect exit 1 (missing element).
// 7. no auth file: expect exit 0 and no screenshots.
// 8. the app on its local stand-in for Jira (`?standin`): a FAC project with three requests, one labelled
//    office-map-sample by hand. --sample-office loads the sample office, then removes it: expect exit 0,
//    11 screenshots, the same three requests before and after.
// 9. the same on an empty stand-in project (`?standin=empty`), like a judge's new site: nothing to place,
//    so 8 screenshots, and no requests left after the undo.
// 10. a stand-in project that won't take the label and refuses two deletes (`?standin=nolabel`): the
//    load must fail, and its error must still be on screen after the map refreshes: expect exit 1 and
//    the app's own words naming the two requests that remain.
import { createServer } from 'node:http'
import { readFile, mkdtemp, mkdir, writeFile } from 'node:fs/promises'
import { existsSync, readdirSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { dirname, extname, join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { parseArgs } from './lib.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const build = resolve(here, '..', 'static', 'office-map', 'build')
if (!existsSync(join(build, 'index.html'))) { console.error(`no build at ${build}; run npm run build`); process.exit(2) }
const args = parseArgs(process.argv.slice(2), { out: 'str' })
const outRoot = resolve(args.out ?? (await mkdtemp(join(tmpdir(), 'jp-selftest-'))))

let hostUrl = ''
const INJECT = {
  consoleError: () => '<script>console.error("selftest: error inside the app frame")</script>',
  throwString: () => '<script>setTimeout(() => { throw "selftest: string thrown in the app frame" }, 50)</script>',
  cross404: () => `<img src="${hostUrl}/selftest-missing-on-another-origin.png">`,
}
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.json': 'application/json' }
function serve(handler) {
  return new Promise((ok) => { const s = createServer(handler); s.listen(0, '127.0.0.1', () => ok(s)) })
}
// "Forge CDN": the built app. ?inject=<key> adds a script or tag that misbehaves inside the app frame.
const cdn = await serve(async (req, res) => {
  const u = new URL(req.url, 'http://x')
  const path = u.pathname === '/' ? '/index.html' : u.pathname
  try {
    let body = await readFile(join(build, path))
    const inject = INJECT[u.searchParams.get('inject')]
    if (path === '/index.html' && inject) body = body.toString().replace('<head>', '<head>' + inject())
    res.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream' }).end(body)
  } catch { res.writeHead(404).end() }
})
const cdnUrl = `http://127.0.0.1:${cdn.address().port}`
// "Jira": a host page that frames the app and logs an error of its own, like Jira's console does.
const host = await serve((req, res) => {
  const u = new URL(req.url, 'http://x')
  if (u.pathname !== '/' && u.pathname !== '/no-canvas') return res.writeHead(404).end()
  const html = u.pathname === '/no-canvas'
    ? '<!doctype html><title>no app</title><p>queue page without Office Map</p>'
    : `<!doctype html><title>Queue</title><style>body{margin:0}iframe{position:fixed;inset:0;border:0;width:100%;height:100%}</style>
       <script>console.error("selftest: host page noise")</script>
       <iframe src="${cdnUrl}/${u.searchParams.get('inject') ? '?inject=' + u.searchParams.get('inject') : u.searchParams.has('standin') ? '?standin=' + u.searchParams.get('standin') : ''}"></iframe>`
  res.writeHead(200, { 'content-type': 'text/html' }).end(html)
})
hostUrl = `http://localhost:${host.address().port}` // different origin from the 127.0.0.1 "CDN"

await mkdir(outRoot, { recursive: true })
const emptyAuth = join(outRoot, 'empty-auth.json')
await writeFile(emptyAuth, JSON.stringify({ cookies: [], origins: [] }))
const jp = resolve(here, 'judge-path.mjs')
const cases = [
  { name: 'app-in-iframe', url: `${hostUrl}/`, auth: emptyAuth, wantExit: 0, wantShots: 7, wantText: 'still in Level 1' },
  { name: 'host-error-strict', url: `${hostUrl}/`, auth: emptyAuth, wantExit: 1, wantText: 'selftest: host page noise', extra: ['--strict'] },
  { name: 'app-console-error', url: `${hostUrl}/?inject=consoleError`, auth: emptyAuth, wantExit: 1, wantText: 'selftest: error inside the app frame' },
  { name: 'app-throws-string', url: `${hostUrl}/?inject=throwString`, auth: emptyAuth, wantExit: 1, wantText: 'string thrown in the app frame' },
  { name: 'app-404-other-origin', url: `${hostUrl}/?inject=cross404`, auth: emptyAuth, wantExit: 1, wantText: 'selftest-missing-on-another-origin.png' },
  { name: 'missing-canvas', url: `${hostUrl}/no-canvas`, auth: emptyAuth, wantExit: 1, wantText: 'no visible 3D canvas', extra: ['--timeout', '5000'] },
  { name: 'no-auth', url: `${hostUrl}/`, auth: join(outRoot, 'does-not-exist.json'), wantExit: 0, wantShots: 0 },
  { name: 'sample-office-standin', url: `${hostUrl}/?standin`, auth: emptyAuth, wantExit: 0, wantShots: 11, wantText: 'other requests, same as before', extra: ['--sample-office'] },
  { name: 'sample-office-label-refused', url: `${hostUrl}/?standin=nolabel`, auth: emptyAuth, wantExit: 1, wantText: '2 remain in FAC (FAC-4, FAC-5)', extra: ['--sample-office'] },
  { name: 'sample-office-empty-standin', url: `${hostUrl}/?standin=empty`, auth: emptyAuth, wantExit: 0, wantShots: 8, wantText: '0 other requests, same as before', extra: ['--sample-office'] },
]
/** async, so this process keeps serving the pages while the judge path loads them */
function run(argv) {
  return new Promise((ok) => {
    const p = spawn(process.execPath, argv)
    let stdout = '', stderr = ''
    p.stdout.on('data', (d) => (stdout += d))
    p.stderr.on('data', (d) => (stderr += d))
    p.on('close', (status) => ok({ status, stdout, stderr }))
  })
}
let allOk = true
for (const c of cases) {
  const out = join(outRoot, c.name)
  const r = await run([jp, '--out', out, '--url', c.url, '--auth', c.auth, ...(c.extra ?? [])])
  const shots = existsSync(out) ? readdirSync(out).filter((f) => /^\d\d-.*\.png$/.test(f)).length : 0
  const ok = r.status === c.wantExit && (c.wantShots === undefined || shots === c.wantShots) &&
    (!c.wantText || (r.stdout + r.stderr).includes(c.wantText))
  allOk &&= ok
  console.log(`${ok ? 'ok  ' : 'BAD '} ${c.name}: exit ${r.status} (want ${c.wantExit}), ${shots} screenshots${c.wantShots !== undefined ? ` (want ${c.wantShots})` : ''}`)
  for (const line of (r.stdout + r.stderr).trim().split('\n')) console.log(`       ${line}`)
}
cdn.close(); host.close()
console.log(`${allOk ? 'SELFTEST PASS' : 'SELFTEST FAIL'}: output in ${outRoot}`)
process.exit(allOk ? 0 : 1)
