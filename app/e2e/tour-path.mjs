// The judge path's first minute (brief 36), on a real site, for judge-path.mjs --tour: from "no space chosen",
// one click on "Try it with sample data" chooses the space and loads the sample office, the tour appears, and
// each of its five steps opens what it names. Then it puts the site back: the sample office it loaded is removed
// (the app's own undo, which deletes only what the app made) and the space setting is the one it found.
//
// It refuses to start unless the page's space is the chosen one and no sample office is loaded, so it never
// clears someone else's setting for good and never removes a sample office it didn't load.
// Writes: the app's setting (KVS settings:space), 25 labelled sample requests (created, then deleted).

export async function runTour({ page, context, step, shot, timeout, findFrame, queueUrl, projectKey, log }) {
  const result = { project: projectKey, steps: {} }
  let app = null
  let cleared = false // this run set the space to "nothing chosen"
  let loaded = false // this run's click loaded the sample office

  const sleep = (ms) => page.waitForTimeout(ms)
  const link = () => app.locator('[data-testid="space-link"]')
  const tour = () => app.locator('[data-testid="tour"]')
  const line = async () => (await tour().locator('[data-testid="tour-line"]').textContent()).replace(/\s+/g, ' ').trim()
  const samples = async () => Number(await app.locator('[data-testid="data-source"]').getAttribute('data-sample'))
  const showList = async () => {
    if (await app.locator('.queue.collapsed').count()) {
      await app.locator('.queue .queue-head').click()
      await app.locator('.queue:not(.collapsed)').waitFor({ timeout: 10_000 })
      await sleep(800)
    }
  }
  const clickStep = async (n, opened) => {
    await tour().locator(`[data-tour-step="${n}"]:not(:disabled)`).click({ timeout: 10_000 })
    await opened()
    await app.locator(`[data-tour-step="${n}"][data-done="yes"]`).waitFor({ timeout: 15_000 })
    await sleep(n === 2 ? 5000 : 3000) // the camera settles
    result.steps[n] = await line()
    log(`  step ${n}: ${result.steps[n]}`)
  }

  const ok =
    (await step('tour-open-queue', async () => {
      await page.goto(queueUrl, { waitUntil: 'domcontentloaded', timeout })
      app = await findFrame('[data-source="jira"]')
      await app.locator('canvas').first().waitFor({ timeout })
      await link().waitFor({ timeout: 30_000 }).catch(() => {
        throw new Error(`"Office Map uses …" didn't show: the run needs an admin of ${projectKey}, with ${projectKey} already chosen (it puts that back at the end)`)
      })
      result.before = { space: await link().getAttribute('data-space'), requestType: await link().getAttribute('data-request-type') }
      if (result.before.space !== projectKey || !result.before.requestType) throw new Error(`Office Map is set to ${result.before.space}, not ${projectKey} with a request type: not touching it`)
      await app.locator('[data-testid="data-source"][data-sample]').waitFor({ timeout })
      await showList()
      const panel = app.locator('[data-testid="sample-office"]')
      await panel.waitFor({ timeout: 20_000 })
      if (Number(await panel.getAttribute('data-sample-count')) > 0 || (await samples()) > 0) throw new Error('a sample office is already loaded here: the one-click start only shows without one, and this run removes only what it loads')
      log(`  before: Office Map uses ${result.before.space}, request type ${result.before.requestType}; no sample office`)
    })) &&
    (await step('tour-one-click-start', async () => {
      await app.evaluate(() => window.__officeMapClearSpace())
      cleared = true
      const start = app.locator('[data-testid="tour-start"]')
      await start.waitFor({ timeout: 20_000 })
      if (await app.locator('[data-testid="space-prompt"]').count()) throw new Error('the old prompt shows beside the start')
      await sleep(600)
      await shot('tour-start', 'nothing chosen: one primary button, "Try it with sample data", and the quiet "Choose a request type instead"')
      await start.getByRole('button', { name: 'Try it with sample data', exact: true }).click()
      await app.locator('[data-testid="tour"][data-phase="loading"]').waitFor({ timeout: 15_000 })
      await sleep(2500)
      // the wait says what to do meanwhile, and that step works (brief 37)
      result.meanwhile = await line()
      if (!/Meanwhile, try See both floors\.$/.test(result.meanwhile)) throw new Error(`the loading line doesn't say what to do meanwhile: ${result.meanwhile}`)
      await shot('tour-loading', `the click: the sample office is loading, the five steps are laid out: "${result.meanwhile}"`)
      await tour().locator('[data-tour-step="1"]').click({ timeout: 10_000 })
      await app.getByRole('tab', { name: 'Both floors', exact: true, selected: true }).waitFor({ timeout: 10_000 })
      await sleep(1500)
      result.meanwhileClicked = { phase: await tour().getAttribute('data-phase'), done: await tour().getAttribute('data-done'), line: await line() }
      if (result.meanwhileClicked.done !== '1') throw new Error(`"See both floors" during the load didn't tick: ${JSON.stringify(result.meanwhileClicked)}`)
      await shot('tour-loading-both-floors', `meanwhile: "See both floors" clicked while it loads (${result.meanwhileClicked.phase}): "${result.meanwhileClicked.line}"`)
      await app.locator('[data-testid="tour"][data-phase="ready"], [data-testid="tour-start"][data-phase="failed"]').first().waitFor({ timeout: Math.max(timeout, 240_000) })
      loaded = true // from here some sample requests may exist, even if the load says it failed
      if (await start.count()) throw new Error(`the app says: ${(await start.locator('.tour-error').textContent()).trim()}`)
      await link().waitFor({ timeout: 15_000 })
      result.chose = { space: await link().getAttribute('data-space'), requestType: await link().getAttribute('data-request-type') }
      if (result.chose.space !== projectKey) throw new Error(`the click chose ${result.chose.space}, not ${projectKey}`)
      await sleep(3500)
      if ((await tour().getAttribute('data-done')) !== '1') throw new Error(`the tick from the wait was lost: ${await tour().getAttribute('data-done')}`)
      result.sampleText = (await app.locator('[data-testid="data-source"]').textContent()).trim()
      await shot('tour-ready', `one click later: Office Map uses ${result.chose.space} (request type ${result.chose.requestType}), "${result.sampleText}", and the tour`)
    })) &&
    (await step('tour-step-1-both-floors', async () => {
      await clickStep(1, () => app.getByRole('tab', { name: 'Both floors', exact: true, selected: true }).waitFor({ timeout: 10_000 }))
      await shot('tour-1-both-floors', 'step 1, See both floors, with the pins in')
    })) &&
    (await step('tour-step-2-repeat-problem', async () => {
      const focused = app.locator('[data-testid="repeat-problems"][data-state="focused"]')
      // just after a load Jira's search can lag: the step looks again by itself, and can be clicked again
      for (let i = 0; i < 4 && !(await focused.count()); i++) {
        await tour().locator('[data-tour-step="2"]:not(:disabled)').click({ timeout: 60_000 })
        await focused.waitFor({ timeout: 45_000 }).catch(() => {})
      }
      if (!(await focused.count())) throw new Error(`no repeat problem opened; the tour says: ${await line()}`)
      await clickStep(2, async () => {})
      result.hint = (await focused.locator('.ins-d').textContent()).trim()
      if (!/may be|worth/i.test(result.hint)) throw new Error(`the hint isn't hedged: ${result.hint}`)
      await shot('tour-2-repeat-problem', `step 2, Find the repeat problem: ${await focused.getAttribute('data-insight')}, "${result.hint}"`)
    })) &&
    (await step('tour-step-3-room-note', async () => {
      const panel = app.locator('[data-testid="room-panel"]')
      await clickStep(3, () => panel.waitFor({ timeout: 15_000 }))
      result.room = await panel.getAttribute('data-room')
      // one click shows a note: the sample office seeds one for Harbour, tagged Sample (brief 37)
      const card = panel.locator('[data-testid="room-note"][data-approved="yes"]')
      await card.first().waitFor({ timeout: 30_000 }).catch(() => {})
      result.approvedNotes = await card.count()
      if (!result.approvedNotes) throw new Error(`no room note in ${result.room}: ${await line()}`)
      result.note = { id: await card.first().getAttribute('data-note'), lead: (await card.first().locator('.rnote-lead').textContent()).trim(), sampleTag: await card.first().locator('.rnote-sample').count(), meta: (await card.first().locator('.rnote-m').textContent()).replace(/\s+/g, ' ').trim() }
      if (!result.note.sampleTag) throw new Error('the seeded note has no Sample tag')
      result.steps[3] = await line()
      if (await tour().locator('[data-testid="tour-resolve"]').count()) throw new Error('a note is there, and the line still offers Resolve')
      await shot('tour-3-room-note', `step 3, Read a room note: ${result.room}, "${result.note.lead}" (Sample; ${result.note.meta})`)
    })) &&
    (await step('tour-step-4-help-center', async () => {
      const [tab] = await Promise.all([context.waitForEvent('page', { timeout: 30_000 }), tour().locator('[data-tour-step="4"]').click()])
      await tab.waitForLoadState('domcontentloaded', { timeout }).catch(() => {})
      await tab.getByRole('button', { name: 'Only necessary' }).click({ timeout: 8000 }).catch(() => {}) // cookie banner
      await tab.waitForTimeout(2500)
      await tab.mouse.wheel(0, 1500) // the panel sits below the fold
      let panel = null
      for (const until = Date.now() + 60_000; Date.now() < until && !panel; ) {
        for (const f of tab.frames()) if (await f.locator('[data-testid="portal-panel"][data-show="yes"]').count().catch(() => 0)) panel = f
        if (!panel) await tab.waitForTimeout(500)
      }
      result.helpCenterPath = new URL(tab.url()).pathname
      if (panel) {
        await panel.frameElement().then((el) => el.scrollIntoViewIfNeeded()).catch(() => {}) // the local preview's form is the page itself
        await tab.waitForTimeout(2500)
      }
      await shot('tour-4-help-center-tab', `step 4, the new tab: ${result.helpCenterPath}${panel ? ', the map panel showing' : ', NO map panel'}`, tab)
      await tab.close()
      if (!panel) throw new Error(`the new tab (${result.helpCenterPath}) never showed the map panel`)
      await app.locator('[data-tour-step="4"][data-done="yes"]').waitFor({ timeout: 15_000 })
      result.steps[4] = await line()
      log(`  step 4: ${result.steps[4]}`)
      await shot('tour-4-help-center', 'step 4, Report from the help center: ticked, with its one line')
    })) &&
    (await step('tour-step-5-ask', async () => {
      await clickStep(5, () => app.locator('[data-testid="agent-panel"][data-busy="no"] [data-testid="agent-reply"]').first().waitFor({ timeout: 90_000 }))
      result.asked = (await app.locator('.ag-user').first().textContent()).trim()
      result.answer = (await app.locator('[data-testid="agent-reply"] p').first().textContent()).trim()
      if (result.asked !== 'What keeps breaking in the office?') throw new Error(`asked "${result.asked}"`)
      if (/couldn't answer/i.test(result.answer)) throw new Error(`the agent said: ${result.answer}`)
      // the chat opens at the start of the answer: the question is at the top of its list (brief 37)
      result.chatTop = await app.evaluate(() => {
        const list = document.querySelector('.ag-body')
        return Math.round(list.querySelector('.ag-user').getBoundingClientRect().top - list.getBoundingClientRect().top)
      })
      if (result.chatTop < 0 || result.chatTop > 16) throw new Error(`the chat opened scrolled: the question is ${result.chatTop}px from the top of its list`)
      result.done = await tour().getAttribute('data-done')
      if (result.done !== '1,2,3,4,5') throw new Error(`ticked ${result.done}, not all five`)
      await shot('tour-5-ask', `step 5, Ask Office Map: "${result.answer.slice(0, 120)}"`)
    })) &&
    (await step('tour-hide-and-reopen', async () => {
      await tour().getByRole('button', { name: 'Hide tour', exact: true }).click()
      await app.locator('[data-testid="tour-open"]').waitFor({ timeout: 10_000 })
      await app.locator('[data-testid="agent-panel"] .ag-close').click().catch(() => {})
      await sleep(800)
      await shot('tour-hidden', '"Hide tour": the row is gone, "Take the tour" is in the app\'s bar')
      await app.locator('[data-testid="tour-open"]').click()
      await tour().waitFor({ timeout: 10_000 })
    }))

  // Put the site back, pass or fail. Only what this run did: its own sample office, its own change of setting.
  await step('tour-cleanup-sample-office', async () => {
    if (!loaded) return log('  cleanup: this run loaded no sample office')
    await page.goto(queueUrl, { waitUntil: 'domcontentloaded', timeout })
    app = await findFrame('[data-source="jira"]')
    await app.locator('[data-testid="data-source"][data-sample]').waitFor({ timeout })
    await showList()
    const panel = app.locator('[data-testid="sample-office"]')
    await panel.waitFor({ timeout: 20_000 })
    const n = Number(await panel.getAttribute('data-sample-count'))
    if (!n && !(await app.getByRole('button', { name: 'Remove sample requests', exact: true }).count())) return log('  cleanup: no sample requests left to remove')
    await app.getByRole('button', { name: 'Remove sample requests', exact: true }).click({ timeout: 10_000 })
    await app.getByRole('alertdialog').getByRole('button', { name: /^Delete \d+ sample requests?$/ }).click({ timeout: 10_000 })
    await app.waitForFunction(() => document.querySelector('[data-testid="sample-office"]')?.getAttribute('data-busy') === 'idle' && document.querySelector('[data-testid="sample-office"]')?.getAttribute('data-sample-count') === '0', null, { timeout: Math.max(timeout, 180_000) })
    const err = panel.locator('.sample-msg.is-error span')
    if (await err.count()) throw new Error(`the app says: ${(await err.textContent()).trim()}`)
    result.removed = (await panel.locator('.sample-msg span').textContent().catch(() => '')).trim()
    log(`  cleanup: ${result.removed}`)
    if (result.note && !/The sample room note went with them\./.test(result.removed)) throw new Error(`the sample room note ${result.note.id} may still be there: "${result.removed}"`)
  })
  await step('tour-cleanup-space', async () => {
    if (!cleared) return
    if (!app || !(await app.locator('[data-testid="data-source"]').count().catch(() => 0))) {
      await page.goto(queueUrl, { waitUntil: 'domcontentloaded', timeout })
      app = await findFrame('[data-source="jira"]')
    }
    // wait for one of the three states: chosen, the one-click start, or the prompt
    await app.locator('[data-testid="space-link"], [data-testid="tour-start"], [data-testid="space-prompt"]').first().waitFor({ timeout: 30_000 })
    const now = (await link().count()) ? { space: await link().getAttribute('data-space'), requestType: await link().getAttribute('data-request-type') } : null
    if (now?.space !== result.before.space || now?.requestType !== result.before.requestType) {
      const prompt = app.locator('[data-testid="space-prompt"]')
      const start = app.locator('[data-testid="tour-start"]')
      if (await start.count()) await start.getByRole('button', { name: 'Choose a request type instead', exact: true }).click()
      else if (!(await prompt.count())) await link().getByRole('button', { name: 'Change', exact: true }).click()
      await prompt.waitFor({ timeout: 10_000 })
      await prompt.getByLabel('Request type for new requests').selectOption(result.before.requestType)
      await prompt.getByRole('button', { name: 'Use this space for Office Map', exact: true }).click()
      await link().waitFor({ timeout: 30_000 })
    }
    result.after = { space: await link().getAttribute('data-space'), requestType: await link().getAttribute('data-request-type') }
    if (result.after.space !== result.before.space || result.after.requestType !== result.before.requestType) throw new Error(`the setting is ${JSON.stringify(result.after)}, it was ${JSON.stringify(result.before)}: set it back by hand`)
    await sleep(800)
    await shot('tour-site-as-found', `put back: Office Map uses ${result.after.space}, request type ${result.after.requestType}; the sample office removed`)
    log(`  after: Office Map uses ${result.after.space}, request type ${result.after.requestType}`)
  })
  result.ok = ok
  return result
}
