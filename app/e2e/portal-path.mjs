// judge-path.mjs --portal: the help center side, on a real site, with the owner's saved login.
//
//  1. Head count of the project (keys, and anything labelled office-map-sample).
//  2. Make the duplicate: one open test request in the Kitchen, raised on behalf of another customer of
//     the project (so "Add me" has someone else's request to join). "Sample:" summary, the
//     office-map-sample label, the officeMap.sample mark, a spot in the Kitchen.
//  3. Open the help center, pick "Report a maintenance issue", fill the form, click the Kitchen on the
//     map panel, pick Plumbing: the panel shows the duplicate. "Add me": check with the REST API that
//     the owner is now a request participant on it.
//  4. Send the form. Label the new request as test data, then check its spot: the app-id property JSM
//     wrote from the panel, and officeMap.location copied by the trigger. Open the queue page and check
//     the new request has its pin.
//  5. Always, even after a failure: take the owner off the duplicate's participants, delete the requests
//     this run created (by key, and only if the summary still starts "Sample:"), and count again. The
//     project must have exactly the keys it had before and nothing labelled office-map-sample.
import { request } from 'playwright'

const LABEL = 'office-map-sample'
const ROOM = 'l1-kitchen'
const CATEGORY_LABEL = 'Plumbing'

export async function runPortal({ page, context, step, shot, timeout, origin, authFile, appId, projectKey, findFrame, queueUrl, log }) {
  const run = Math.random().toString(36).slice(2, 8)
  const result = { run, site: origin, room: ROOM, created: [], deleted: [], notDeleted: [] }
  const api = await request.newContext({
    baseURL: origin,
    storageState: authFile,
    // cookie-session writes to Jira's REST API need this header (XSRF check)
    extraHTTPHeaders: { Accept: 'application/json', 'X-Atlassian-Token': 'no-check' },
  })
  const call = async (method, path, data) => {
    const res = await api.fetch(path, { method, ...(data !== undefined ? { data, headers: { 'Content-Type': 'application/json' } } : {}) })
    const text = await res.text()
    let body = null
    try { body = text ? JSON.parse(text) : null } catch { body = text }
    if (!res.ok()) throw new Error(`${method} ${path} -> HTTP ${res.status()} ${typeof body === 'string' ? body.slice(0, 200) : JSON.stringify(body).slice(0, 300)}`)
    return body
  }
  const search = async (jql, fields = 'summary,labels,status') => {
    const out = []
    let token
    do {
      const q = new URLSearchParams({ jql, fields, maxResults: '100', ...(token ? { nextPageToken: token } : {}) })
      const body = await call('GET', `/rest/api/3/search/jql?${q}`)
      out.push(...body.issues)
      token = body.isLast === false ? body.nextPageToken : undefined
    } while (token)
    return out
  }
  const census = async () => ({
    keys: (await search(`project = "${projectKey}" ORDER BY key ASC`, 'summary')).map((i) => i.key),
    labelled: (await search(`labels = "${LABEL}" ORDER BY key ASC`, 'summary')).map((i) => i.key),
  })
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

  let me = null
  let dup = null
  let portalFrame = null
  const filled = new Set()

  /**
   * The request type's form may have its own required selects (the demo's has two, and they render one
   * after another): take each one's first option. Scans again until a pass finds nothing new.
   */
  async function fillRequiredSelects() {
    for (let pass = 0; pass < 4; pass++) {
      await page.waitForTimeout(1000)
      const required = (await page.locator('label').allTextContents())
        .filter((t) => /\*/.test(t) && !/behalf|^Summar/i.test(t))
        .map((t) => t.replace(/\*.*$/, '').trim())
        .filter((name) => !filled.has(name))
      let found = 0
      for (const name of required) {
        const input = page.getByLabel(name, { exact: false }).first()
        if ((await input.getAttribute('role').catch(() => null)) !== 'combobox') continue
        // open it from the keyboard (its placeholder sits over the input, so a click can miss), and
        // again if its options haven't loaded yet ("Loading...", "No options")
        const option = page.getByRole('option').filter({ hasNotText: /^\s*(Loading|No options)/ }).first()
        for (let tries = 0; tries < 6; tries++) {
          await input.focus()
          await page.keyboard.press('ArrowDown')
          if (await option.waitFor({ timeout: 3000 }).then(() => true, () => false)) break
          await page.keyboard.press('Escape')
          await page.waitForTimeout(1000)
        }
        if (!(await option.count())) throw new Error(`"${name}" never offered an option`)
        const label = (await option.textContent()).trim()
        // Enter takes the highlighted first option; a click can miss when "Suggested articles" shifts the page
        await page.keyboard.press('Enter')
        await page.waitForTimeout(500)
        // a menu still open would show the option's text too
        if (await page.getByRole('option').count()) await page.keyboard.press('Escape')
        const shown = await input.evaluate((el) => {
          let n = el
          for (let i = 0; i < 6 && n; i++) n = n.parentElement
          return n?.textContent ?? ''
        })
        if (!shown.includes(label)) continue // not taken; the next pass tries again
        result.request.selects.push(`${name}: ${label}`)
        filled.add(name)
        found++
      }
      if (!found && pass > 0 && !required.length) return
    }
  }
  try {
    await step('portal-census-before', async () => {
      me = (await call('GET', '/rest/api/3/myself')).accountId
      result.before = await census()
      log(`  before: ${result.before.keys.length} ${projectKey} requests, ${result.before.labelled.length} labelled ${LABEL}`)
      if (result.before.labelled.length) throw new Error(`the site already has requests labelled ${LABEL} (${result.before.labelled.join(', ')}); remove them first`)
    }) &&
    await step('portal-find-help-center', async () => {
      const sds = await call('GET', '/rest/servicedeskapi/servicedesk?limit=100')
      const sd = sds.values.find((v) => v.projectKey === projectKey)
      if (!sd) throw new Error(`no help center portal for ${projectKey}`)
      const types = await call('GET', `/rest/servicedeskapi/servicedesk/${sd.id}/requesttype?limit=100`)
      const rt = types.values.find((t) => t.name === 'Report a maintenance issue') ?? types.values[0]
      const fields = await call('GET', `/rest/servicedeskapi/servicedesk/${sd.id}/requesttype/${rt.id}/field`)
      result.portal = { id: sd.id, requestTypeId: rt.id, requestType: rt.name }
      result.requiredFields = fields.requestTypeFields.filter((f) => f.required && f.fieldId !== 'summary').map((f) => ({ id: f.fieldId, name: f.name, type: f.jiraSchema?.type, options: (f.validValues ?? []).map((v) => ({ value: v.value, label: v.label })) }))
      log(`  help center: portal ${sd.id}, request type "${rt.name}" (${rt.id}), required: ${result.requiredFields.map((f) => f.name).join(', ') || 'summary only'}`)
    }) &&
    await step('portal-make-duplicate', async () => {
      // another customer who has raised a request in this project: the duplicate is theirs, not the owner's
      const recent = await search(`project = "${projectKey}" AND reporter != currentUser() ORDER BY created DESC`, 'reporter')
      const others = [...new Map(recent.map((i) => i.fields.reporter).filter((r) => r && r.accountId !== me && r.accountType !== 'app').map((r) => [r.accountId, r])).values()]
      const values = {}
      for (const f of result.requiredFields) {
        if (!f.options.length) throw new Error(`required field "${f.name}" has no options to pick from`)
        values[f.id] = f.type === 'array' ? [{ id: f.options[0].value }] : { id: f.options[0].value }
      }
      const summary = `Sample: Kitchen tap drips under the sink (judge path ${run})`
      let created = null
      let lastError = null
      for (const other of others.slice(0, 5)) {
        try {
          created = await call('POST', '/rest/servicedeskapi/request', {
            serviceDeskId: result.portal.id,
            requestTypeId: result.portal.requestTypeId,
            raiseOnBehalfOf: other.accountId,
            requestFieldValues: { summary, ...values },
          })
          result.duplicateReporter = 'another customer of the project (not the owner)'
          break
        } catch (e) {
          lastError = e
        }
      }
      if (!created) throw new Error(`couldn't raise the duplicate on behalf of another customer: ${lastError?.message ?? 'no other reporters in the project'}`)
      dup = created.issueKey
      result.created.push(dup)
      await call('PUT', `/rest/api/3/issue/${dup}`, { update: { labels: [{ add: LABEL }] } })
      await call('PUT', `/rest/api/3/issue/${dup}/properties/officeMap.sample`, { v: 1, category: 'plumbing', channel: 'portal', batch: `judge-path-${run}` })
      await call('PUT', `/rest/api/3/issue/${dup}/properties/officeMap.location`, { roomId: ROOM, x: 2.2, z: 1.6 })
      // the officeMapRoom index catches up a moment later
      const until = Date.now() + 60_000
      while (!(await search(`key = ${dup} AND officeMapRoom = "${ROOM}"`, 'summary')).length) {
        if (Date.now() > until) throw new Error(`${dup} never showed up in officeMapRoom = "${ROOM}"`)
        await sleep(2000)
      }
      result.duplicate = { key: dup, summary }
      log(`  duplicate: ${dup} "${summary}", open, in the Kitchen, raised for another customer`)
    }) &&
    await step('portal-open-form', async () => {
      await page.goto(`${origin}/servicedesk/customer/portal/${result.portal.id}`, { waitUntil: 'domcontentloaded', timeout })
      await page.getByRole('button', { name: 'Only necessary' }).click({ timeout: 15_000 }).catch(() => {})
      // the tile is a link laid over its text
      const tile = page.getByRole('link', { name: result.portal.requestType, exact: true }).filter({ visible: true }).first()
      await tile.waitFor({ timeout })
      await page.waitForTimeout(1500)
      await shot('help-center', `the ${projectKey} help center on ${new URL(origin).hostname}`)
      await tile.click()
      await page.waitForURL(/\/create\/\d+/, { timeout })
      portalFrame = await findFrame('[data-testid="portal-panel"][data-show="yes"]')
      const summary = `Sample: Water pooling under the kitchen sink (judge path ${run})`
      result.request = { summary }
      await page.getByLabel(/^Summar/).first().fill(summary)
      // typing a summary brings up "Suggested articles", which moves everything below it
      await page.waitForTimeout(3000)
      result.request.selects = []
      await fillRequiredSelects()
      const frameEl = await portalFrame.frameElement()
      await frameEl.scrollIntoViewIfNeeded()
      await page.waitForTimeout(2500)
      await shot('portal-form-map', `"${result.portal.requestType}" with Office Map's panel: "Where is it?"`)
    }) &&
    await step('portal-click-map', async () => {
      const canvas = portalFrame.locator('canvas').first()
      for (const [fx, fz] of [[0.35, 0.6], [0.6, 0.4], [0.25, 0.3]]) {
        const pt = await portalFrame.evaluate(([room, a, b]) => window.__officeMapScreenPoint?.(room, a, b), [ROOM, fx, fz])
        if (!pt) throw new Error('the panel has no screen probe')
        await canvas.click({ position: pt })
        await page.waitForTimeout(500)
        if ((await portalFrame.locator('[data-testid="portal-where"]').getAttribute('data-room')) === ROOM) break
      }
      const where = await portalFrame.locator('[data-testid="portal-where"]').getAttribute('data-room')
      if (where !== ROOM) throw new Error(`clicked the Kitchen but the panel says ${where || 'no spot'}`)
      result.request.where = (await portalFrame.locator('[data-testid="portal-where"] b').textContent()).trim()
      await portalFrame.getByRole('radio', { name: CATEGORY_LABEL }).click()
      await portalFrame.locator('[data-testid="portal-panel"][data-check="done"]').waitFor({ timeout: 30_000 })
      const found = await portalFrame.locator('[data-testid="portal-panel"]').getAttribute('data-dup')
      if (found !== dup) throw new Error(`the duplicate check showed "${found}", expected ${dup}`)
      const box = portalFrame.locator('[data-testid="portal-dup"]')
      result.duplicateShown = (await box.innerText()).replace(/\s+/g, ' ').trim()
      await page.waitForTimeout(800)
      await box.scrollIntoViewIfNeeded()
      await page.mouse.wheel(0, 200)
      await page.waitForTimeout(600)
      await shot('portal-duplicate', `Kitchen + Plumbing: the panel shows ${dup} and offers "Add me"`)
    }) &&
    await step('portal-add-me', async () => {
      await portalFrame.getByRole('button', { name: `Add me to ${dup}` }).click()
      // what the customer saw must not name anyone: the duplicate's reporter is someone else
      result.duplicateShownNamesNobody = !/@|raised by|reporter/i.test(result.duplicateShown)
      await portalFrame.locator('[data-testid="portal-panel"][data-join="joined"], [data-testid="portal-panel"] .dup-err').first().waitFor({ timeout: 30_000 })
      const err = portalFrame.locator('[data-testid="portal-panel"] .dup-err')
      if (await err.count()) throw new Error(`the panel says: ${(await err.textContent()).trim()}`)
      const parts = await call('GET', `/rest/servicedeskapi/request/${dup}/participant`)
      result.participantsAfterAddMe = parts.values.length
      if (!parts.values.some((u) => u.accountId === me)) throw new Error(`the owner isn't a request participant on ${dup} after "Add me"`)
      result.joinedText = (await portalFrame.locator('[data-testid="portal-joined"] .dup-h').textContent()).trim()
      if (result.joinedText !== `You're now a request participant on ${dup}`) throw new Error(`the panel says "${result.joinedText}"`)
      log(`  Add me: the owner is a request participant on ${dup} (Jira lists ${parts.values.length})`)
      await page.waitForTimeout(800)
      await shot('portal-added', `"Add me": a request participant on ${dup}, checked with the REST API`)
    }) &&
    await step('portal-send', async () => {
      await fillRequiredSelects()
      await page.getByRole('button', { name: 'Send', exact: true }).click()
      const sent = new RegExp(`/portal/${result.portal.id}/${projectKey}-\\d+`)
      const refused = page.getByText(/ is required\.$/).first()
      await Promise.race([page.waitForURL(sent, { timeout }), refused.waitFor({ timeout }).catch(() => {})])
      if (!sent.test(page.url())) throw new Error(`the form wasn't sent: ${(await refused.textContent().catch(() => 'no message')).trim()}`)
      const key = page.url().match(new RegExp(`(${projectKey}-\\d+)`))[1]
      result.created.push(key)
      result.request.key = key
      await call('PUT', `/rest/api/3/issue/${key}`, { update: { labels: [{ add: LABEL }] } })
      await page.waitForTimeout(2500)
      await shot('portal-sent', `sent: ${key}, labelled ${LABEL} as test data`)
    }) &&
    await step('portal-spot-saved', async () => {
      const key = result.request.key
      const props = await call('GET', `/rest/api/3/issue/${key}/properties`)
      result.request.propertyKeys = props.keys.map((k) => k.key)
      const panel = await call('GET', `/rest/api/3/issue/${key}/properties/${appId}`)
      result.request.panelProperty = panel.value
      log(`  ${key} property ${appId}: ${JSON.stringify(panel.value)}`)
      // the trigger copies it to officeMap.location
      const until = Date.now() + 90_000
      let loc = null
      while (!loc) {
        loc = await call('GET', `/rest/api/3/issue/${key}/properties/officeMap.location`).then((b) => b.value).catch(() => null)
        if (loc) break
        if (Date.now() > until) throw new Error(`${key} has no officeMap.location 90 s after it was sent`)
        await sleep(3000)
      }
      result.request.location = loc
      if (loc.roomId !== ROOM) throw new Error(`${key} officeMap.location is in ${loc.roomId}, expected ${ROOM}`)
      const indexed = await search(`key = ${key} AND officeMapRoom = "${ROOM}"`, 'summary').catch(() => [])
      result.request.inJqlIndex = indexed.length === 1
      log(`  ${key} officeMap.location: ${JSON.stringify(loc)}; JQL officeMapRoom finds it: ${result.request.inJqlIndex}`)
    }) &&
    await step('portal-queue-pin', async () => {
      const key = result.request.key
      // Jira's search is eventually consistent: a request sent seconds ago can be missing from the first
      // read, so reload the queue page until it's listed (the number of reloads goes in the summary)
      let app = null
      let row = null
      result.request.queueReloads = 0
      for (let n = 0; n < 5; n++) {
        if (n) result.request.queueReloads = n
        await page.goto(queueUrl, { waitUntil: 'domcontentloaded', timeout })
        app = await findFrame('[data-source="jira"]')
        row = app.locator(`.queue li[data-key="${key}"]`)
        if (await row.waitFor({ timeout: 20_000 }).then(() => true, () => false)) break
      }
      await row.waitFor({ timeout: 5_000 })
      const pin = await row.getAttribute('data-pin')
      const where = (await row.locator('.where').textContent()).trim()
      result.request.queue = { pin, where }
      if (pin !== 'placed') throw new Error(`${key} on the queue page: pin ${pin}`)
      await row.click()
      await page.waitForTimeout(2500)
      await shot('queue-page-new-pin', `the queue page: ${key} has its pin in ${where}`)
    }) &&
    await step('portal-not-on-other-help-centers', async () => {
      // another help center on the site (not Facilities, no requests on the map) must not get the map
      const sds = await call('GET', '/rest/servicedeskapi/servicedesk?limit=100')
      const other = sds.values.find((v) => v.projectKey !== projectKey && !/facilit/i.test(`${v.projectKey} ${v.projectName}`) && /^IT/i.test(v.projectName)) ??
        sds.values.find((v) => v.projectKey !== projectKey && !/facilit/i.test(`${v.projectKey} ${v.projectName}`))
      if (!other) throw new Error('no other help center on the site to compare with')
      const types = await call('GET', `/rest/servicedeskapi/servicedesk/${other.id}/requesttype?limit=1`)
      const url = `${origin}/servicedesk/customer/portal/${other.id}/create/${types.values[0].id}`
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout })
      const panel = await findFrame('[data-testid="portal-panel"]:not([data-show="loading"])')
      const show = await panel.locator('[data-testid="portal-panel"]').getAttribute('data-show')
      result.otherHelpCenter = { project: other.projectKey, name: other.projectName, requestType: types.values[0].name, panelShows: show }
      log(`  ${other.projectName} (${other.projectKey}) "${types.values[0].name}": the panel ${show === 'no' ? 'stays empty, no map' : 'SHOWS THE MAP'}`)
      if (show !== 'no') throw new Error(`the map shows on ${other.projectName}'s help center`)
      // the bottom of the form, where the map would be
      await page.getByRole('button', { name: /^(Send|Create)$/ }).first().scrollIntoViewIfNeeded().catch(() => {})
      await page.waitForTimeout(1500)
      await shot('other-help-center-no-map', `${other.projectName}'s raise-request form: no office map`)
    })
  } finally {
    // clean up whatever happened above
    if (dup && me) {
      try {
        await call('DELETE', `/rest/servicedeskapi/request/${dup}/participant`, { accountIds: [me] })
        const parts = await call('GET', `/rest/servicedeskapi/request/${dup}/participant`)
        result.participantReverted = !parts.values.some((u) => u.accountId === me)
      } catch (e) {
        result.participantReverted = `failed: ${e.message.split('\n')[0]}`
      }
    }
    // a request sent from the form but not caught by the URL: find it by this run's token
    if (result.request?.summary && !result.request.key) {
      const strays = await search(`project = "${projectKey}" AND reporter = currentUser() AND summary ~ "${run}" AND created >= -1h`, 'summary').catch(() => [])
      for (const s of strays) if (s.fields.summary === result.request.summary && !result.created.includes(s.key)) result.created.push(s.key)
    }
    for (const key of result.created) {
      try {
        const issue = await call('GET', `/rest/api/3/issue/${key}?fields=summary,labels`)
        if (!issue.fields.summary.startsWith('Sample:') || !issue.fields.summary.includes(run)) {
          result.notDeleted.push({ key, why: 'summary changed; left alone' })
          continue
        }
        await call('DELETE', `/rest/api/3/issue/${key}`)
        result.deleted.push(key)
      } catch (e) {
        result.notDeleted.push({ key, why: e.message.split('\n')[0] })
      }
    }
    log(`  clean-up: deleted ${result.deleted.join(', ') || 'nothing'}${result.notDeleted.length ? `; NOT deleted ${result.notDeleted.map((n) => `${n.key} (${n.why})`).join(', ')}` : ''}; participant reverted: ${result.participantReverted}`)
    await step('portal-census-after', async () => {
      result.after = await census()
      const was = new Set(result.before?.keys ?? [])
      const now = new Set(result.after.keys)
      result.missing = [...was].filter((k) => !now.has(k))
      result.extra = [...now].filter((k) => !was.has(k))
      log(`  after: ${result.after.keys.length} ${projectKey} requests; ${result.missing.length} missing, ${result.extra.length} extra, ${result.after.labelled.length} labelled ${LABEL}`)
      if (!result.before) throw new Error('no head count from before the run')
      if (result.missing.length || result.extra.length || result.after.labelled.length) throw new Error(`the project changed: missing ${result.missing}, extra ${result.extra}, labelled ${result.after.labelled}`)
      if (result.participantReverted !== true && dup) throw new Error(`the participant change on ${dup} wasn't reverted: ${result.participantReverted}`)
    })
    await api.dispose()
  }
  return result
}
