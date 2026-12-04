// Draws the floor plan reader's test pictures from known plans, so the eval has ground truth (brief 20).
// Each is drawn like an architect's plan: black walls, door gaps with swing arcs, printed room names. One is
// the sample office's Level 1 (clean PNG), one an invented corridor office (PNG with desks drawn in), and one
// the sample's Level 2 as a poor scan (grey paper, title block, blur, low-quality JPEG).
//   node e2e/plan-fixtures.mjs   -> test/fixtures/plans/<id>.(png|jpg) and <id>.truth.json
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { SAMPLE_PLAN } from '../shared/plan.js'

const here = dirname(fileURLToPath(import.meta.url))
const out = resolve(here, '../test/fixtures/plans')
mkdirSync(out, { recursive: true })

const r = (id, name, kind, x0, z0, x1, z1) => ({ id, floor: 1, name, kind, x0, z0, x1, z1 })
const o = (axis, x, z, width) => ({ floor: 1, axis, x, z, width })
const MILL = {
  building: 'Mill Street office',
  planW: 30,
  planD: 14,
  rooms: [
    r('l1-reception', 'Reception', 'reception', 0, 0, 6, 6),
    r('l1-meeting-room-1', 'Meeting room 1', 'meeting', 6, 0, 11, 6),
    r('l1-meeting-room-2', 'Meeting room 2', 'meeting', 11, 0, 16, 6),
    r('l1-office', 'Office', 'meeting', 16, 0, 20, 6),
    r('l1-kitchen', 'Kitchen', 'kitchen', 20, 0, 26, 6),
    r('l1-bathrooms', 'Bathrooms', 'bath', 26, 0, 30, 6),
    r('l1-corridor', 'Corridor', 'hall', 0, 6, 30, 8),
    r('l1-open-office', 'Open office', 'open', 0, 8, 16, 14),
    r('l1-phone-booths', 'Phone booths', 'booth', 16, 8, 19, 14),
    r('l1-print-room', 'Print room', 'utility', 19, 8, 22, 14),
    r('l1-boardroom', 'Boardroom', 'meeting', 22, 8, 30, 14),
  ],
  openings: [o('x', 3, 6, 1.6), o('x', 8.5, 6, 1), o('x', 13.5, 6, 1), o('x', 18, 6, 0.9), o('x', 23, 6, 1.2), o('x', 28, 6, 1), o('x', 8, 8, 1.8), o('x', 17.5, 8, 0.9), o('x', 20.5, 8, 0.9), o('x', 26, 8, 1.2), o('z', 0, 3, 1.4)],
  desks: true,
}
const floorOf = (plan, f) => ({ building: plan.building, planW: plan.planW, planD: plan.planD, rooms: plan.rooms.filter((x) => x.floor === f).map((x) => ({ ...x, floor: 1 })), openings: plan.openings.filter((x) => x.floor === f).map((x) => ({ ...x, floor: 1 })) })

const FIXTURES = [
  { id: 'harbourside-level-1', ext: 'png', plan: floorOf(SAMPLE_PLAN, 1), title: 'Harbourside HQ, Level 1' },
  { id: 'mill-street', ext: 'png', plan: MILL, title: 'Mill Street office, ground floor' },
  { id: 'harbourside-level-2-scan', ext: 'jpg', plan: floorOf(SAMPLE_PLAN, 2), title: 'HARBOURSIDE HQ — LEVEL 2 — FOR INFORMATION ONLY', messy: true },
]

function svgOf(f) {
  const P = 38
  const M = 70
  const { planW: W, planD: D } = f.plan
  const X = (x) => M + x * P
  const Z = (z) => M + 34 + z * P
  const w = W * P + M * 2
  const h = D * P + M * 2 + 60
  const ink = f.messy ? '#2b2b2b' : '#111'
  const parts = []
  parts.push(`<rect width="${w}" height="${h}" fill="${f.messy ? '#e9e6df' : '#fff'}"/>`)
  parts.push(`<text x="${M}" y="${M - 8}" font-family="Arial" font-size="${f.messy ? 13 : 16}" font-weight="700" fill="${ink}">${f.title}</text>`)
  // walls: every room edge, then door gaps painted over in the paper colour
  const paper = f.messy ? '#e9e6df' : '#fff'
  for (const room of f.plan.rooms) parts.push(`<rect x="${X(room.x0)}" y="${Z(room.z0)}" width="${(room.x1 - room.x0) * P}" height="${(room.z1 - room.z0) * P}" fill="none" stroke="${ink}" stroke-width="4"/>`)
  parts.push(`<rect x="${X(0)}" y="${Z(0)}" width="${W * P}" height="${D * P}" fill="none" stroke="${ink}" stroke-width="9"/>`)
  for (const op of f.plan.openings) {
    const hw = (op.width / 2) * P
    if (op.axis === 'x') {
      parts.push(`<rect x="${X(op.x) - hw}" y="${Z(op.z) - 6}" width="${hw * 2}" height="12" fill="${paper}"/>`)
      parts.push(`<path d="M ${X(op.x) - hw} ${Z(op.z)} L ${X(op.x) - hw} ${Z(op.z) - hw * 2} A ${hw * 2} ${hw * 2} 0 0 1 ${X(op.x) + hw} ${Z(op.z)}" fill="none" stroke="${ink}" stroke-width="1.2"/>`)
    } else {
      parts.push(`<rect x="${X(op.x) - 6}" y="${Z(op.z) - hw}" width="12" height="${hw * 2}" fill="${paper}"/>`)
      parts.push(`<path d="M ${X(op.x)} ${Z(op.z) - hw} L ${X(op.x) + hw * 2} ${Z(op.z) - hw} A ${hw * 2} ${hw * 2} 0 0 1 ${X(op.x)} ${Z(op.z) + hw}" fill="none" stroke="${ink}" stroke-width="1.2"/>`)
    }
  }
  if (f.plan.desks) {
    const open = f.plan.rooms.find((x) => x.kind === 'open')
    for (let x = open.x0 + 1.5; x < open.x1 - 2; x += 3) for (const z of [open.z0 + 2, open.z0 + 3.6]) parts.push(`<rect x="${X(x)}" y="${Z(z)}" width="${1.6 * P}" height="${0.8 * P}" fill="none" stroke="#666" stroke-width="1"/>`)
    const board = f.plan.rooms.find((x) => x.id === 'l1-boardroom')
    parts.push(`<rect x="${X(board.x0 + 1.5)}" y="${Z(board.z0 + 2)}" width="${5 * P}" height="${2 * P}" rx="12" fill="none" stroke="#666" stroke-width="1"/>`)
  }
  for (const room of f.plan.rooms) {
    const cx = X((room.x0 + room.x1) / 2)
    const cz = Z((room.z0 + room.z1) / 2)
    const wide = (room.x1 - room.x0) * P
    const size = Math.min(f.messy ? 11 : 13, wide / (room.name.length * 0.62))
    parts.push(`<text x="${cx}" y="${cz}" text-anchor="middle" font-family="Arial" font-size="${size}" font-weight="700" fill="${ink}">${room.name.toUpperCase()}</text>`)
    parts.push(`<text x="${cx}" y="${cz + size + 3}" text-anchor="middle" font-family="Arial" font-size="${size - 2}" fill="#444">${Math.round((room.x1 - room.x0) * (room.z1 - room.z0))} m²</text>`)
  }
  // a scale bar and, on the scan, a title block
  parts.push(`<g font-family="Arial" font-size="11" fill="${ink}"><rect x="${M}" y="${h - 40}" width="${5 * P}" height="6" fill="${ink}"/><text x="${M}" y="${h - 46}">0</text><text x="${M + 5 * P}" y="${h - 46}" text-anchor="middle">5 m</text></g>`)
  if (f.messy) parts.push(`<g font-family="Arial" font-size="10" fill="#333"><rect x="${w - 250}" y="${h - 56}" width="230" height="44" fill="none" stroke="#333"/><text x="${w - 240}" y="${h - 38}">DRG No. HQ-L2-001   REV C</text><text x="${w - 240}" y="${h - 22}">SCALE 1:100 @ A3   NOT FOR CONSTRUCTION</text></g>`)
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${parts.join('')}</svg>`, w, h }
}

const browser = await chromium.launch()
const page = await browser.newPage({ deviceScaleFactor: 1 })
for (const f of FIXTURES) {
  const { svg, w, h } = svgOf(f)
  await page.setViewportSize({ width: w, height: h })
  await page.setContent(`<html><body style="margin:0">${f.messy ? `<div style="filter: blur(0.7px) contrast(0.9); transform: rotate(0.6deg); transform-origin: center">${svg}</div>` : svg}</body></html>`)
  const file = `${f.id}.${f.ext}`
  await page.screenshot({ path: resolve(out, file), type: f.ext === 'jpg' ? 'jpeg' : 'png', quality: f.ext === 'jpg' ? 45 : undefined })
  writeFileSync(resolve(out, `${f.id}.truth.json`), JSON.stringify({ file, width: w, height: h, planW: f.plan.planW, planD: f.plan.planD, rooms: f.plan.rooms, openings: f.plan.openings }, null, 1))
  console.log(`wrote ${file} (${w}x${h}), ${f.plan.rooms.length} rooms`)
}
await browser.close()
