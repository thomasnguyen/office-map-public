// Flags AI-speak in the words people will read: README, Devpost drafts, video script, app copy.
//   node factory/copy-lint.mjs [files...]   (default: README.md and docs/**/*.md)  → exit 1 on any hit
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { REPO } from './lib.mjs'

const BANNED = [
  /\bseamless(ly)?\b/i, /\bleverag(e|es|ing)\b/i, /\bempower(s|ing)?\b/i, /\brevolutioni[sz]e/i, /\bgame.?changer\b/i,
  /\bunlock(s|ing)?\b/i, /\bdelve\b/i, /\brobust\b/i, /\bcutting.?edge\b/i, /fast.?paced world/i, /\bit'?s not just\b/i,
  /\belevate(s|d)?\b/i, /\bharness(es|ing)? the power\b/i, /\bin today'?s\b/i, /\bcrucial\b/i, /\bembark\b/i, /\btapestry\b/i,
  /\bnavigat(e|ing) the complexit/i, /\bstreamlin(e|es|ed|ing)\b/i, /—/,
]

function files(dir) {
  if (!existsSync(dir)) return []
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f)
    return statSync(p).isDirectory() ? (f === 'node_modules' ? [] : files(p)) : p.endsWith('.md') ? [p] : []
  })
}

const targets = process.argv.slice(2).length ? process.argv.slice(2) : [join(REPO, 'README.md'), ...files(join(REPO, 'docs'))].filter(existsSync)
let hits = 0
for (const f of targets) {
  readFileSync(f, 'utf8')
    .split('\n')
    .forEach((line, i) => {
      for (const re of BANNED)
        if (re.test(line)) {
          hits++
          console.log(`${f}:${i + 1}: ${re.source === '—' ? 'em dash' : line.match(re)[0]}: ${line.trim().slice(0, 120)}`)
        }
    })
}
console.log(hits ? `${hits} AI-speak hits` : 'copy-lint: clean')
process.exit(hits ? 1 : 0)
