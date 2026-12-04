// Builds the public judges' guide, docs/legal/judges/index.html, from docs/judges.md, and copies the screenshots it
// uses next to it (docs/legal/judges/img/). Run after any edit to judges.md:  node docs/legal/build-judges.mjs
// Small on purpose: it handles the markdown judges.md uses (headings, paragraphs, lists, tables, images, bold, code,
// inline and reference links), nothing more. It fails if the output would contain an email address.
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const docs = resolve(here, '..')
const outDir = join(here, 'judges')
const imgDir = join(outDir, 'img')
const md = readFileSync(join(docs, 'judges.md'), 'utf8')

const refs = {}
const body = md.replace(/^\[([^\]]+)\]:\s*(\S+)\s*$/gm, (_, k, url) => ((refs[k.toLowerCase()] = url), ''))

rmSync(imgDir, { recursive: true, force: true })
mkdirSync(imgDir, { recursive: true })
const copied = new Set()
function image(src) {
  if (/^https?:/.test(src)) return src
  const from = resolve(docs, src)
  const name = basename(from)
  if (copied.has(name) && !copied.has(from)) throw new Error(`two screenshots named ${name}`)
  copyFileSync(from, join(imgDir, name))
  copied.add(name).add(from)
  return `img/${name}`
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
function inline(s) {
  const codes = []
  s = s.replace(/`([^`]+)`/g, (_, c) => `\u0000${codes.push(c) - 1}\u0000`)
  s = esc(s)
  s = s.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_, alt, src) => `<img src="${image(src)}" alt="${alt}" loading="lazy">`)
  s = s.replace(/\[([^\]]+)\]\[([^\]]*)\]/g, (_, t, k) => `<a href="${esc(refs[(k || t).toLowerCase()])}">${t}</a>`)
  s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, t, u) => `<a href="${u}">${t}</a>`)
  s = s.replace(/(^|[\s(])(https:\/\/[^\s<)]+[^\s<).,:;])/g, '$1<a href="$2">$2</a>')
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${esc(codes[i])}</code>`)
}
const slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

// Item text: continuation lines join the text; an image line inside an item becomes its own block.
function itemHtml(lines) {
  const parts = []
  let text = []
  const flush = () => text.length && (parts.push(inline(text.join(' '))), (text = []))
  for (const l of lines) {
    if (/^!\[/.test(l)) flush(), parts.push(`<figure>${inline(l)}</figure>`)
    else text.push(l)
  }
  flush()
  return parts.join('\n')
}

const lines = body.split('\n')
const out = []
let title = 'Office Map: setup for judges'
for (let i = 0; i < lines.length; ) {
  const line = lines[i]
  if (!line.trim()) { i++; continue }
  let m
  if ((m = line.match(/^(#{1,3}) (.*)$/))) {
    const n = m[1].length
    if (n === 1) title = m[2]
    out.push(n === 1 ? `<h1>${inline(m[2])}</h1>` : `<h${n} id="${slug(m[2])}">${inline(m[2])}</h${n}>`)
    i++
  } else if (/^!\[/.test(line)) {
    out.push(`<figure>${inline(line)}</figure>`)
    i++
  } else if (line.startsWith('|')) {
    const rows = []
    while (i < lines.length && lines[i].startsWith('|')) rows.push(lines[i++])
    const cells = (r) => r.slice(1, -1).split('|').map((c) => c.trim())
    const head = cells(rows[0]).map((c) => `<th>${inline(c)}</th>`).join('')
    const trs = rows.slice(2).map((r) => `<tr>${cells(r).map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`)
    out.push(`<div class="table"><table><thead><tr>${head}</tr></thead><tbody>\n${trs.join('\n')}\n</tbody></table></div>`)
  } else if ((m = line.match(/^(\d+\.|-) /))) {
    const tag = m[1] === '-' ? 'ul' : 'ol'
    const items = []
    while (i < lines.length && (lines[i].match(/^(\d+\.|-) /) || /^ {2,}\S/.test(lines[i]))) {
      if (/^(\d+\.|-) /.test(lines[i])) items.push([lines[i].replace(/^(\d+\.|-) /, '')])
      else items.at(-1).push(lines[i].trim())
      i++
    }
    out.push(`<${tag}>\n${items.map((it) => `<li>${itemHtml(it)}</li>`).join('\n')}\n</${tag}>`)
  } else {
    const para = []
    while (i < lines.length && lines[i].trim() && !/^(#|!\[|\||\d+\. |- )/.test(lines[i])) para.push(lines[i++].trim())
    out.push(`<p>${inline(para.join(' '))}</p>`)
  }
}

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<!-- Built from docs/judges.md by docs/legal/build-judges.mjs. Edit the markdown, then run the script. -->
<style>
  body { font: 16px/1.55 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #172b4d; max-width: 44rem; margin: 3rem auto; padding: 0 1.25rem; }
  h1 { font-size: 1.6rem; margin-bottom: .25rem; }
  h2 { font-size: 1.15rem; margin-top: 2rem; }
  h3 { font-size: 1rem; margin-top: 1.5rem; }
  p.meta { color: #626f86; margin-top: 0; }
  a { color: #0c66e4; overflow-wrap: anywhere; }
  li { margin: .35rem 0; }
  code { font: .88em ui-monospace, SFMono-Regular, Menlo, monospace; background: #f1f2f4; padding: .1em .3em; border-radius: 3px; }
  figure { margin: .75rem 0 1.25rem; }
  img { display: block; max-width: 100%; height: auto; border: 1px solid #dcdfe4; border-radius: 6px; }
  .table { overflow-x: auto; }
  table { border-collapse: collapse; font-size: .92rem; margin: 1rem 0; }
  th, td { text-align: left; vertical-align: top; padding: .4rem .6rem; border-bottom: 1px solid #dcdfe4; }
  th { color: #626f86; font-weight: 600; }
</style>
</head>
<body>
${out[0]}
<p class="meta">Codegeist 2026 · <a href="../">Privacy, terms and support</a></p>
${out.slice(1).join('\n')}
</body>
</html>
`

const email = html.match(/[\w.+-]+@[\w-]+\.[\w.-]+/)
if (email) throw new Error(`email address in the public page: ${email[0]}`)
writeFileSync(join(outDir, 'index.html'), html)
console.log(`docs/legal/judges/index.html: ${out.length} blocks, ${[...copied].filter((c) => !c.includes('/')).length} screenshots`)
