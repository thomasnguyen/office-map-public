// judge-path.mjs --notes: room notes on a real site, with the owner's saved login.
//
//  1. Queue page: "Load sample office" (only if the project has no sample requests from Office Map).
//  2. Pick an open sample request that has a spot, open its room, Resolve it with what fixed it. The app
//     moves it to a Done status through the workflow and drafts a room note; "Save draft"; then
//     "Approve" in the room panel.
//  3. Help center, in a second tab: the raise-request form, click the same room on the map panel, pick
//     the same kind of problem: the approved note shows. The form is never sent.
//  4. Always: delete the note this run saved (by id, from the room panel), then "Remove sample requests"
//     and check the project's other open requests are as they were. Nothing else is touched.

export async function runNotes({ page, context, step, shot, timeout, origin, authFile, projectKey, findFrame, queueUrl, log }) {
  const { request } = await import('playwright')
  const result = { site: origin }
  const api = await request.newContext({ baseURL: origin, storageState: authFile, extraHTTPHeaders: { Accept: 'application/json' } })
  const call = async (path) => {
    const res = await api.get(path)
    if (!res.ok()) throw new Error(`GET ${path} -> HTTP ${res.status()}`)
    return res.json()
  }
  let app = null
  let noteId = null
  let loaded = false

  const openKeys = () => app.locator('.queue li').evaluateAll((lis) => lis.filter((li) => !li.querySelector('.sample-tag')).map((li) => li.getAttribute('data-key')).sort())
  const settle = async (wantSamples) => {
    await app.waitForFunction((want) => {
      const p = document.querySelector('[data-testid="sample-office"]')
      const t = document.querySelector('[data-testid="data-source"]')
      if (!p || p.getAttribute('data-busy') !== 'idle') return false
      if (p.querySelector('.sample-msg.is-error')) return true
      const n = Number(t?.getAttribute('data-sample'))
      return want ? n > 0 : n === 0
    }, wantSamples, { timeout: Math.max(timeout, 180_000) })
    const err = app.locator('[data-testid="sample-office"] .sample-msg.is-error span')
    if (await err.count()) throw new Error(`the app says: ${(await err.textContent()).trim()}`)
  }

  /** open the room's panel by clicking the room on the map, the way a person does */
  const openRoom = async () => {
    const panel = app.locator(`[data-testid="room-panel"][data-room="${result.roomId}"]`)
    if (await panel.count()) return
    await app.getByRole('tab', { name: result.roomId.startsWith('l2') ? 'Level 2' : 'Level 1', exact: true }).click()
    await page.waitForTimeout(1500)
    const canvas = app.locator('canvas').first()
    for (const [fx, fz] of [[0.5, 0.5], [0.3, 0.7], [0.7, 0.3], [0.25, 0.25], [0.75, 0.75]]) {
      const pt = await app.evaluate(([room, a, b]) => window.__officeMapScreenPoint?.(room, a, b), [result.roomId, fx, fz])
      if (!pt) throw new Error('the map has no screen probe')
      await canvas.click({ position: pt })
      if (await panel.waitFor({ timeout: 2000 }).then(() => true, () => false)) return
    }
    throw new Error(`clicking ${result.roomName} on the map didn't open its panel`)
  }

  try {
    await step('notes-open-queue', async () => {
      await page.goto(queueUrl, { waitUntil: 'domcontentloaded', timeout })
      app = await findFrame('[data-testid="sample-office"]')
      const count = Number(await app.locator('[data-testid="sample-office"]').getAttribute('data-sample-count'))
      if (count > 0) throw new Error(`${projectKey} already has ${count} sample requests from Office Map; remove them first`)
      result.realBefore = await openKeys()
    }) &&
    await step('notes-load-sample', async () => {
      await app.getByRole('button', { name: 'Load sample office', exact: true }).click({ timeout: 10_000 })
      loaded = true
      await settle(true)
      log(`  sample office loaded: ${await app.locator('[data-testid="data-source"]').textContent()}`)
    }) &&
    await step('notes-resolve', async () => {
      const row = app.locator('.queue li[data-pin="placed"]:has(.sample-tag):not(.is-done)').first()
      const key = await row.getAttribute('data-key')
      result.request = { key, summary: (await row.locator('.summary').textContent()).trim() }
      await row.click()
      const panel = app.locator('[data-testid="room-panel"]')
      await panel.waitFor({ timeout: 10_000 })
      result.roomId = await panel.getAttribute('data-room')
      result.roomName = (await panel.locator('h2').textContent()).trim()
      await page.waitForTimeout(1500)
      await panel.locator(`.card[data-key="${key}"] .resolve-btn`).click({ timeout: 10_000 })
      const dialog = app.locator('[data-testid="resolve-dialog"]')
      await dialog.locator('textarea').first().fill('Sample: reset the unit and checked it again an hour later.')
      await page.waitForTimeout(600)
      await shot('notes-resolve', `Resolve ${key} in ${result.roomName}: "What fixed it?"`)
      await dialog.getByRole('button', { name: 'Resolve', exact: true }).click()
      await app.locator('[data-testid="resolve-dialog"][data-step="note"], [data-testid="resolve-dialog"] [role="alert"]').first().waitFor({ timeout: 60_000 })
      const err = dialog.locator('[role="alert"]')
      if (await err.count()) throw new Error(`the app says: ${(await err.textContent()).trim()}`)
      result.request.status = (await dialog.locator('.pill').textContent()).trim()
      // the request really moved in Jira
      const issue = await call(`/rest/api/3/issue/${key}?fields=status`)
      result.request.jiraStatus = issue.fields.status.name
      result.request.jiraStatusCategory = issue.fields.status.statusCategory.key
      if (issue.fields.status.statusCategory.key !== 'done') throw new Error(`${key} is "${issue.fields.status.name}" in Jira, not done`)
      result.draft = (await dialog.locator('.rnote textarea').first().inputValue()).trim()
      log(`  ${key} resolved (Jira: ${result.request.jiraStatus}); drafted note: "${result.draft}"`)
      await page.waitForTimeout(600)
      await shot('notes-drafted', `${key} is ${result.request.jiraStatus}: the room note is drafted from the fix`)
    }) &&
    await step('notes-save-draft', async () => {
      await app.locator('[data-testid="resolve-dialog"]').getByRole('button', { name: 'Save draft', exact: true }).click()
      const note = app.locator('[data-testid="room-panel"] [data-testid="room-note"][data-approved="no"]').first()
      await note.waitFor({ timeout: 30_000 })
      noteId = await note.getAttribute('data-note')
      result.noteId = noteId
      await page.waitForTimeout(800)
      await shot('notes-draft-saved', `draft room note on ${result.roomName}, not shown to reporters yet`)
    }) &&
    await step('notes-approve', async () => {
      const note = app.locator(`[data-testid="room-note"][data-note="${noteId}"]`)
      await note.getByRole('button', { name: 'Approve', exact: true }).click()
      await app.locator(`[data-testid="room-note"][data-note="${noteId}"][data-approved="yes"]`).waitFor({ timeout: 30_000 })
      result.category = (await note.locator('.rnote-h span').textContent()).replace(/^Room note · /, '').trim()
      await page.waitForTimeout(800)
      await shot('notes-approved', `approved: the room note on ${result.roomName}`)
    }) &&
    await step('notes-on-the-room-after-reload', async () => {
      await page.reload({ waitUntil: 'domcontentloaded', timeout })
      app = await findFrame('[data-testid="sample-office"]')
      await settle(true)
      await openRoom()
      await app.locator(`[data-testid="room-note"][data-note="${noteId}"][data-approved="yes"]`).waitFor({ timeout: 30_000 })
      await page.waitForTimeout(1500)
      await shot('notes-room-after-reload', `reloaded: the note is still on ${result.roomName} (app storage)`)
    }) &&
    await step('notes-help-center', async () => {
      const sds = await call('/rest/servicedeskapi/servicedesk?limit=100')
      const sd = sds.values.find((v) => v.projectKey === projectKey)
      if (!sd) throw new Error(`no help center for ${projectKey}`)
      const types = await call(`/rest/servicedeskapi/servicedesk/${sd.id}/requesttype?limit=100`)
      const rt = types.values.find((t) => t.name === 'Report a maintenance issue') ?? types.values[0]
      const tab = await context.newPage()
      try {
        await tab.goto(`${origin}/servicedesk/customer/portal/${sd.id}/create/${rt.id}`, { waitUntil: 'domcontentloaded', timeout })
        await tab.getByRole('button', { name: 'Only necessary' }).click({ timeout: 15_000 }).catch(() => {})
        let frame = null
        const until = Date.now() + timeout
        while (!frame && Date.now() < until) {
          for (const f of tab.frames()) if (await f.locator('[data-testid="portal-panel"][data-show="yes"]').count().catch(() => 0)) frame = f
          if (!frame) await tab.waitForTimeout(500)
        }
        if (!frame) throw new Error('no Office Map panel on the raise-request form')
        if (result.roomId.startsWith('l2')) {
          await frame.getByRole('tab', { name: 'Level 2', exact: true }).click()
          await tab.waitForTimeout(1500)
        }
        await (await frame.frameElement()).scrollIntoViewIfNeeded()
        await tab.waitForTimeout(2000)
        const canvas = frame.locator('canvas').first()
        for (const [fx, fz] of [[0.5, 0.5], [0.35, 0.6], [0.6, 0.4]]) {
          const pt = await frame.evaluate(([room, a, b]) => window.__officeMapScreenPoint?.(room, a, b), [result.roomId, fx, fz])
          if (!pt) throw new Error('the panel has no screen probe')
          await canvas.click({ position: pt })
          await tab.waitForTimeout(500)
          if ((await frame.locator('[data-testid="portal-where"]').getAttribute('data-room')) === result.roomId) break
        }
        const where = await frame.locator('[data-testid="portal-where"]').getAttribute('data-room')
        if (where !== result.roomId) throw new Error(`clicked ${result.roomId} but the panel says ${where || 'no spot'}`)
        await frame.getByRole('radio', { name: result.category }).click()
        const shown = frame.locator(`[data-testid="portal-room-note"][data-note="${noteId}"]`)
        await shown.waitFor({ timeout: 30_000 })
        result.helpCenter = { portal: sd.id, requestType: rt.name, shown: (await shown.innerText()).replace(/\s+/g, ' ').trim() }
        log(`  help center "${rt.name}": ${result.helpCenter.shown}`)
        await shown.scrollIntoViewIfNeeded()
        await tab.waitForTimeout(1000)
        await shot('notes-help-center', `help center: reporting ${result.category} in ${result.roomName} shows the approved room note`, tab)
      } finally {
        await tab.close()
      }
    })
  } finally {
    // clean up: the note this run saved, then the sample office
    if (noteId && app) {
      await step('notes-delete-note', async () => {
        const note = app.locator(`[data-testid="room-note"][data-note="${noteId}"]`)
        if (!(await note.count())) await openRoom()
        await note.getByRole('button', { name: 'Delete', exact: true }).click({ timeout: 10_000 })
        await note.waitFor({ state: 'detached', timeout: 30_000 })
        // and it's gone from storage, not just the page
        await page.reload({ waitUntil: 'domcontentloaded', timeout })
        app = await findFrame('[data-testid="sample-office"]')
        await settle(true)
        await openRoom()
        await page.waitForTimeout(2000)
        if (await app.locator(`[data-testid="room-note"][data-note="${noteId}"]`).count()) throw new Error('the note came back after a reload')
        result.noteDeleted = true
        log(`  deleted note ${noteId}`)
      })
    }
    if (loaded && app) {
      await step('notes-undo-sample', async () => {
        await app.getByRole('button', { name: 'Remove sample requests', exact: true }).click({ timeout: 10_000 })
        await app.getByRole('alertdialog').getByRole('button', { name: /^Delete \d+ sample requests?$/ }).click({ timeout: 10_000 })
        await settle(false)
        result.realAfter = await openKeys()
        if (JSON.stringify(result.realAfter) !== JSON.stringify(result.realBefore)) throw new Error(`open real requests changed: ${result.realBefore} -> ${result.realAfter}`)
        log(`  sample office removed; ${result.realAfter.length} other open requests, same as before`)
        await page.waitForTimeout(1500)
        await shot('notes-cleaned-up', 'clean-up: note deleted, sample office removed')
      })
    }
    await api.dispose()
  }
  return result
}
