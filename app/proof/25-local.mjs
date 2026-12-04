// Brief 25: every surface of the queue page outside the 3D scene, on the local stand-in (never proof of the real site).
//   node proof/25-local.mjs <outDir> [--base http://localhost:5193] [--only name,name] [--sizes jira,wide]
// Run the preview first: npx vite --config static/office-map/vite.config.ts --port 5193 --strictPort (from app/).
// "jira" is the app's frame inside Jira at a 1440px window (1040 x 684); "wide" is a desktop window (1600 x 900).
// States a click can't reach quickly (loading, a read error, a load in progress) are set straight on the store.
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

const args = process.argv.slice(2)
const outDir = args[0]
if (!outDir) {
  console.error('usage: 25-local.mjs <outDir> [--base url] [--only a,b] [--sizes jira,wide]')
  process.exit(2)
}
const flag = (name, fallback) => {
  const i = args.indexOf(`--${name}`)
  return i === -1 ? fallback : args[i + 1]
}
const base = flag('base', 'http://localhost:5193')
const only = flag('only', '')?.split(',').filter(Boolean)
const SIZES = { jira: [1040, 684], wide: [1600, 900] }
const sizes = flag('sizes', 'jira,wide').split(',')
mkdirSync(outDir, { recursive: true })

const browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })

/** run fn with the app's own store (the module the page already loaded) */
const withStore = (page, fn, arg) =>
  page.evaluate(
    async ([src, a]) => {
      const url = performance.getEntriesByType('resource').map((r) => r.name).find((n) => /\/src\/store\.ts/.test(n))
      const { useStore } = await import(/* @vite-ignore */ url)
      return new Function('useStore', 'arg', `return (${src})(useStore, arg)`)(useStore, a)
    },
    [fn.toString(), arg],
  )

async function open(size, query) {
  const [width, height] = SIZES[size]
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2 })
  await context.addInitScript(() => {
    window.__officeMapE2E = true
  })
  const page = await context.newPage()
  page.on('pageerror', (e) => console.log(`page error: ${e.message}`))
  await page.goto(`${base}/?${query}`)
  await page.locator('canvas').first().waitFor({ timeout: 30_000 })
  await page.waitForTimeout(2500)
  return page
}

async function loadSample(page) {
  await page.locator('.queue .queue-head[aria-expanded="false"]').click({ timeout: 500 }).catch(() => {})
  await page.getByRole('button', { name: 'Load sample office', exact: true }).click()
  await page.locator('[data-testid="sample-office"][data-busy="idle"]:not([data-sample-count="0"])').waitFor({ timeout: 60_000 })
  await page.waitForTimeout(2500)
}

const reset = (page) =>
  withStore(page, (useStore) => {
    const s = useStore.getState()
    s.cancelMode()
    s.skipNote()
    s.selectRoom(null)
    s.selectTicket(null)
    s.activateInsight(null)
    s.setHistory(false)
    s.setView(1)
  })

/** each surface: [name, query, needs the sample office, steps] */
const SURFACES = [
  ['01-queue', 'standin', false, async () => {}],
  ['02-empty', 'standin=empty', false, async () => {}],
  ['03-loading', 'standin', false, (page) => withStore(page, (useStore) => useStore.setState({ source: 'loading', tickets: [] }))],
  ['04-read-error', 'standin', false, (page) => withStore(page, (useStore) => useStore.setState({ tickets: [], jiraError: "Couldn't read FAC requests. Jira answered 403: you don't have permission to browse this project." }))],
  ['05-sample-list', 'standin', true, async () => {}],
  ['06-show-resolved', 'standin', true, async (page) => {
    await page.getByLabel('Show resolved').check()
  }],
  ['07-room-panel', 'standin', true, async (page) => {
    await withStore(page, (useStore) => useStore.getState().selectRoom('l1-harbour'))
    await page.waitForTimeout(1800)
    await page.locator('[data-testid="room-panel"] .card').first().click()
  }],
  ['08-resolve', 'standin', true, async (page) => {
    await withStore(page, (useStore) => useStore.getState().selectRoom('l1-harbour'))
    await page.waitForTimeout(1500)
    await page.locator('[data-testid="room-panel"] .card:not(.is-done)').first().click()
    await page.locator('.resolve-btn').click()
    await page.locator('[data-testid="resolve-dialog"] textarea').fill('Reset the thermostat zone and opened the damper above the door. It had been left shut after the ceiling work.')
  }],
  ['09-save-note', 'standin', true, async (page) => {
    await page.getByRole('button', { name: 'Resolve', exact: true }).click()
    await page.locator('[data-testid="resolve-dialog"][data-step="note"]').waitFor({ timeout: 20_000 })
  }, 'keep'],
  ['10-room-note', 'standin', true, async (page) => {
    await page.getByRole('button', { name: 'Approve and save', exact: true }).click()
    await page.locator('[data-testid="room-note"]').first().waitFor({ timeout: 20_000 })
    // a draft beside it, so both states of the card are in the shot
    await withStore(page, (useStore) => {
      const s = useStore.getState()
      useStore.setState({
        notes: [...s.notes, { id: 'note-draft-shot', roomId: 'l1-harbour', category: 'av', text: 'Sample: the screen needs its HDMI lead reseated at the wall plate. Repeat problem: 3 AV requests in this room in 90 days.', fromKey: 'FAC-12', approvedBy: 'You', daysAgo: 0, status: 'active', approved: false }],
      })
    })
  }, 'keep'],
  ['11-repeat-list', 'standin', true, async (page) => {
    const pill = page.locator('[data-testid="repeat-problems"][data-state="pill"]')
    if (await pill.count()) await pill.click()
    await page.waitForTimeout(2500)
  }],
  ['12-both-floors', 'standin', true, async (page) => {
    const pill = page.locator('[data-testid="repeat-problems"][data-state="pill"]')
    if (await pill.count()) await pill.click()
    await page.locator('[data-testid="repeat-problems"] .insight').first().click()
    await page.waitForTimeout(4500)
  }],
  ['13-place-banner', 'standin', true, async (page) => {
    await page.locator('.queue .queue-head[aria-expanded="false"]').click({ timeout: 500 }).catch(() => {})
    await page.locator('.queue button.place').first().click()
  }],
  ['14-chat-empty', 'standin', true, async (page) => {
    await page.locator('[data-testid="agent-open"]').click()
  }],
  ['15-chat-replies', 'standin', true, async (page) => {
    await page.locator('[data-testid="agent-open"]').click()
    await page.getByRole('button', { name: 'What keeps breaking in the office?' }).click()
    await page.locator('[data-testid="agent-reply"]').first().waitFor({ timeout: 20_000 })
    await page.locator('[data-testid="agent-input"]').fill('The aircon in Harbour is freezing')
    await page.keyboard.press('Enter')
    await page.locator('[data-testid="agent-reply"]').nth(1).waitFor({ timeout: 20_000 })
  }],
  ['16-chat-room', 'standin', true, async (page) => {
    await page.locator('[data-testid="agent-open"]').click()
    await page.getByRole('button', { name: 'What do we know about Harbour?' }).click()
    await page.locator('[data-testid="agent-reply"]').first().waitFor({ timeout: 20_000 })
    await withStore(page, (useStore) => useStore.getState().selectRoom('l1-harbour'))
  }],
  ['17-sample-confirm', 'standin', true, async (page) => {
    await page.locator('.queue .queue-head[aria-expanded="false"]').click({ timeout: 500 }).catch(() => {})
    await page.getByRole('button', { name: 'Remove sample requests', exact: true }).click()
  }],
  ['18-sample-progress', 'standin', false, (page) => withStore(page, (useStore) => useStore.setState({ sampleBusy: 'load', sampleProgress: 'Adding sample requests: 12 of 25' }))],
  ['19-sample-error', 'standin', false, (page) => withStore(page, (useStore) => useStore.setState({ sampleError: "The sample office wasn't added. FAC has no request type Office Map can use: add one, then try again." }))],
  ['20-list-collapsed', 'standin', true, async (page) => {
    await page.locator('.queue .queue-head').click()
  }],
  ['21-chat-over-repeat-list', 'standin', true, async (page) => {
    const pill = page.locator('[data-testid="repeat-problems"][data-state="pill"]')
    if (await pill.count()) await pill.click()
    await page.locator('[data-testid="agent-open"]').click()
    await page.getByRole('button', { name: 'What keeps breaking in the office?' }).click()
    await page.locator('[data-testid="agent-reply"]').first().waitFor({ timeout: 20_000 })
    await page.waitForTimeout(2500)
  }],
]

for (const size of sizes) {
  let shared = null // one page with the sample office loaded, reused across the surfaces that need it
  for (const [name, query, needsSample, steps, keep] of SURFACES) {
    if (only?.length && !only.includes(name) && !only.includes(name.slice(0, 2))) continue
    let page
    if (needsSample) {
      if (!shared) {
        shared = await open(size, query)
        await loadSample(shared)
      } else if (!keep) {
        await shared.reload()
        await shared.locator('canvas').first().waitFor({ timeout: 30_000 })
        await shared.waitForTimeout(2500)
      }
      page = shared
    } else page = await open(size, query)
    try {
      await steps(page)
      await page.waitForTimeout(1600)
      const file = resolve(outDir, `${name}-${size}.png`)
      await page.screenshot({ path: file })
      console.log(`shot ${file}`)
    } catch (e) {
      console.log(`FAIL ${name}-${size}: ${e.message.split('\n')[0]}`)
      await page.screenshot({ path: resolve(outDir, `${name}-${size}-FAILED.png`) }).catch(() => {})
    }
    if (!needsSample) await page.context().close()
  }
  if (shared) await shared.context().close()
}
await browser.close()
void reset
