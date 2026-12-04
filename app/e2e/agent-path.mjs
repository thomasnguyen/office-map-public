// judge-path.mjs --rovo: the Office Map agent on the real site.
//  1. Queue page: "Load sample office" (labelled Sample: / office-map-sample), so there is something to ask about.
//  2. In-app chat panel: the two judge questions, then the confirm cards: "Add me" on the sample Harbour
//     request (UPDATE: add-participant) and "Raise request" for a "Sample:" report (CREATE: create-request).
//  3. Rovo chat (demo site only): the same two questions to "Office Map agent" (e2e/rovo-path.mjs).
//  4. Always: delete the request this run raised (by key, only if it still says Sample: and carries the
//     label), then "Remove sample requests", and check the project's other open requests are as they were.
import { runRovo } from './rovo-path.mjs'

const REPORT = 'Sample: the chair in the Boardroom wobbles'

export async function runAgent({ page, context, step, shot, timeout, origin, authFile, findFrame, queueUrl, log, outDir }) {
  const { request } = await import('playwright')
  const api = await request.newContext({ baseURL: origin, storageState: authFile, extraHTTPHeaders: { Accept: 'application/json', 'X-Atlassian-Token': 'no-check' } })
  const result = { site: origin, chat: [], created: null }
  let app = null
  let loaded = false

  const openKeys = () => app.locator('.queue li').evaluateAll((lis) => lis.filter((li) => !li.querySelector('.sample-tag')).map((li) => li.getAttribute('data-key')).sort())
  const settle = async (want) => {
    await app.waitForFunction((w) => {
      const p = document.querySelector('[data-testid="sample-office"]')
      const t = document.querySelector('[data-testid="data-source"]')
      if (!p || p.getAttribute('data-busy') !== 'idle') return false
      if (p.querySelector('.sample-msg.is-error')) return true
      const n = Number(t?.getAttribute('data-sample'))
      return w ? n > 0 : n === 0
    }, want, { timeout: Math.max(timeout, 180_000) })
    const err = app.locator('[data-testid="sample-office"] .sample-msg.is-error span')
    if (await err.count()) throw new Error(`the app says: ${(await err.textContent()).trim()}`)
  }
  const askChat = async (q) => {
    const before = await app.locator('[data-testid="agent-reply"]').count()
    await app.getByTestId('agent-input').fill(q)
    await app.getByRole('button', { name: 'Send' }).click()
    await app.locator('[data-testid="agent-reply"]').nth(before).waitFor({ timeout: 60_000 })
    const text = (await app.locator('[data-testid="agent-reply"]').nth(before).innerText()).trim()
    result.chat.push({ question: q, answer: text })
    log(`  chat: ${q}\n    ${text.replace(/\n+/g, ' | ').slice(0, 400)}`)
    return app.locator('[data-testid="agent-reply"]').nth(before)
  }
  const lastReply = () => app.locator('[data-testid="agent-reply"]').last()

  try {
    await step('agent-open-queue', async () => {
      await page.goto(queueUrl, { waitUntil: 'domcontentloaded', timeout })
      app = await findFrame('[data-testid="sample-office"]')
      const count = Number(await app.locator('[data-testid="sample-office"]').getAttribute('data-sample-count'))
      if (count > 0) throw new Error(`there are already ${count} sample requests from Office Map; remove them first`)
      result.realBefore = await openKeys()
    }) &&
    await step('agent-load-sample', async () => {
      await app.getByRole('button', { name: 'Load sample office', exact: true }).click({ timeout: 10_000 })
      await settle(true)
      // only a load that finished is ever followed by a remove
      loaded = true
      log(`  sample office loaded: ${await app.locator('[data-testid="data-source"]').textContent()}`)
    }) &&
    await step('agent-chat-repeat-problems', async () => {
      await app.getByTestId('agent-open').click({ timeout: 10_000 })
      const r = await askChat('What keeps breaking in the office?')
      if (!/repeat problem/i.test(await r.innerText())) throw new Error('no repeat problems in the answer')
      await shot('agent-chat-what-keeps-breaking', 'In-app chat: "What keeps breaking in the office?"')
    }) &&
    await step('agent-chat-harbour', async () => {
      const r = await askChat('The aircon in Harbour is freezing')
      if (!(await r.locator('[data-testid="agent-confirm"]').count())) throw new Error('no confirm card')
      await shot('agent-chat-harbour', 'In-app chat: "The aircon in Harbour is freezing" offers Add me')
      const n = await app.locator('[data-testid="agent-reply"]').count()
      await r.getByRole('button', { name: 'Add me' }).click()
      await app.locator('[data-testid="agent-reply"]').nth(n).waitFor({ timeout: 60_000 })
      result.addMe = (await lastReply().innerText()).trim()
      if (!/Added you/.test(result.addMe)) throw new Error(`add-participant: ${result.addMe}`)
      await shot('agent-chat-added', 'Confirmed: added as a request participant (UPDATE add-participant)')
    }) &&
    await step('agent-chat-create', async () => {
      const r = await askChat(REPORT)
      const n = await app.locator('[data-testid="agent-reply"]').count()
      await r.getByRole('button', { name: 'Raise request' }).click({ timeout: 10_000 })
      await app.locator('[data-testid="agent-reply"]').nth(n).waitFor({ timeout: 60_000 })
      const text = (await lastReply().innerText()).trim()
      const m = text.match(/Raised ([A-Z][A-Z0-9_]*-\d+)/)
      if (!m) throw new Error(`create-request: ${text}`)
      result.created = m[1]
      await shot('agent-chat-raised', `Confirmed: raised ${result.created} (CREATE create-request), labelled sample`)
    })
  } finally {
    // the request this run raised: deleted by key, only if it is still the labelled Sample: one
    if (result.created) {
      await step('agent-delete-created', async () => {
        const res = await api.get(`/rest/api/3/issue/${result.created}?fields=summary,labels`)
        const issue = await res.json()
        if (!String(issue.fields?.summary).startsWith('Sample:') || !issue.fields?.labels?.includes('office-map-sample')) throw new Error(`${result.created} isn't labelled sample; left alone`)
        const del = await api.delete(`/rest/api/3/issue/${result.created}`)
        if (del.status() !== 204) throw new Error(`DELETE ${result.created} -> HTTP ${del.status()}`)
        result.createdDeleted = true
        log(`  deleted ${result.created} (labelled office-map-sample, created by this run)`)
      })
    }
  }

  // Rovo chat, with the sample office still loaded so the answers have something to find
  if (loaded) {
    await step('agent-rovo-chat', async () => {
      result.rovo = await runRovo(context, { outDir, host: new URL(origin).host, shot: async (p, name, note) => { await shot(name, note, p); return name } })
      for (const a of result.rovo) log(`  rovo: ${a.question}\n    ${a.panelText.split('Sent by Rovo').pop().split('Good response')[0].trim().replace(/\n+/g, ' | ')}`)
    })
  }

  if (loaded) {
    await step('agent-remove-sample', async () => {
      await page.goto(queueUrl, { waitUntil: 'domcontentloaded', timeout })
      app = await findFrame('[data-testid="sample-office"]')
      await app.getByRole('button', { name: 'Remove sample requests', exact: true }).click({ timeout: 30_000 })
      await app.getByRole('alertdialog').getByRole('button', { name: /^Delete \d+ sample requests?$/ }).click({ timeout: 10_000 })
      await settle(false)
      result.realAfter = await openKeys()
      if (JSON.stringify(result.realAfter) !== JSON.stringify(result.realBefore)) throw new Error(`open real requests changed: ${result.realBefore} -> ${result.realAfter}`)
      log(`  sample office removed; ${result.realAfter.length} other open requests, same as before`)
    })
  }
  await api.dispose()
  return result
}
