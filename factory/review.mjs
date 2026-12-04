// Gate 1: validation by different models. Opus (Claude) and Astra (OpenAI) judge the same evidence on their own:
// the brief's "Done when" lines, the diff, the check results and the screenshots. Both PASS → pass. A split goes to
// a third voter (Fable). Either side out of usage → the other side plus the third voter decide, and the digest says so.
//   node factory/review.mjs <briefFile> <laneDir> <runDir>
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { MODELS, claude, codex, parseJson, run } from './lib.mjs'

const RULES = `You are an independent reviewer in an overnight software factory. Judge only the evidence given.
- Go through every "Done when" line in the brief. A line passes only if the diff, the check results or a screenshot shows it is true. Unproven = FAIL.
- Honesty rules for this product (Office Map, an Atlassian Forge app for Jira Service Management facilities teams): use JSM's real status names (Waiting for support / In progress / Resolved); "request participants", never votes; insight copy is hedged ("may be", "worth checking") and never claims a cause; no feature may be claimed that isn't built; sample data is invented.
- Look for regressions: anything the diff breaks or removes that the brief didn't ask for.
- For UI work, read the screenshots: clipped text, overlapping panels, broken layout, toy-like or corny visuals are FAILs.
Answer with JSON only: {"verdict":"PASS"|"FAIL","lines":[{"line":"<done-when line>","pass":true|false,"why":"<short>"}],"regressions":["..."],"fix":"<what the builder should do next, if FAIL>"}`

async function evidence(briefFile, lane, runDir) {
  const brief = readFileSync(briefFile, 'utf8')
  const diff = (await run('git', ['diff', '--stat', 'main...HEAD'], { cwd: lane })).out + '\n' + (await run('git', ['diff', 'main...HEAD'], { cwd: lane })).out
  const checks = existsSync(join(runDir, 'checks.json')) ? readFileSync(join(runDir, 'checks.json'), 'utf8') : '{}'
  const shots = existsSync(runDir)
    ? readdirSync(runDir)
        .filter((f) => /\.(png|jpe?g)$/i.test(f))
        .sort()
        .slice(0, 8)
        .map((f) => join(runDir, f))
    : []
  const report = existsSync(join(runDir, 'builder.txt')) ? readFileSync(join(runDir, 'builder.txt'), 'utf8').slice(-4000) : '(no builder report)'
  const text = `# Brief\n${brief}\n\n# Builder's report (its own words; trust only what the evidence backs up)\n${report}\n\n# Check results\n${checks.slice(0, 6000)}\n\n# Diff (truncated)\n${diff.slice(0, 60000)}\n\n# Screenshots\n${shots.map((s) => s.split('/').pop()).join(', ') || 'none'}`
  return { text, shots }
}

export async function review(briefFile, lane, runDir) {
  const { text, shots } = await evidence(briefFile, lane, runDir)
  const ask = `${RULES}\n\n${text}`
  const claudePrompt = `${ask}\n\nThe screenshots are files you can Read: ${shots.join(' ') || 'none'}`
  const [a, b] = await Promise.all([
    claude(MODELS.lead, claudePrompt, { cwd: lane, tools: ['Read'], addDirs: [runDir] }),
    codex(ask, { cwd: lane, images: shots }),
  ])
  writeFileSync(join(runDir, 'review-opus.txt'), a.text ?? '')
  writeFileSync(join(runDir, 'review-astra.txt'), b.text ?? '')
  const votes = []
  if (a.ok) votes.push({ who: 'opus', ...(parseJson(a.text) ?? { verdict: 'FAIL', fix: 'unparseable verdict', raw: a.text.slice(0, 500) }) })
  if (b.ok) votes.push({ who: 'astra', ...(parseJson(b.text) ?? { verdict: 'FAIL', fix: 'unparseable verdict', raw: b.text.slice(0, 500) }) })
  const missing = [!a.ok && `opus (${a.limited ? 'usage limit' : 'error'})`, !b.ok && `astra (${b.limited ? 'usage limit' : 'error'})`].filter(Boolean)

  const passes = votes.filter((v) => v.verdict === 'PASS').length
  let ruling
  if (votes.length === 2 && passes === 2) ruling = 'PASS'
  else if (votes.length === 2 && passes === 0) ruling = 'FAIL'
  else {
    // a split, or only one reviewer answered: a third model from the other side of the table decides with the first votes in hand
    const tie = await claude(MODELS.design, `${RULES}\n\nOther reviewers' verdicts:\n${JSON.stringify(votes, null, 2)}\n\n${text}\n\nScreenshots you can Read: ${shots.join(' ') || 'none'}`, {
      cwd: lane,
      tools: ['Read'],
      addDirs: [runDir],
    })
    const t = tie.ok ? parseJson(tie.text) : null
    if (t) votes.push({ who: 'fable (tie-break)', ...t })
    const all = votes.filter((v) => v.verdict === 'PASS').length
    ruling = votes.length >= 2 && all > votes.length / 2 ? 'PASS' : votes.length === 0 ? 'NO-REVIEW' : 'FAIL'
  }
  const result = { ruling, votes, missing, at: new Date().toISOString() }
  writeFileSync(join(runDir, 'review.json'), JSON.stringify(result, null, 2))
  return result
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [briefFile, lane, runDir] = process.argv.slice(2).map((p) => resolve(p))
  console.log(JSON.stringify(await review(briefFile, lane, runDir), null, 2))
}
