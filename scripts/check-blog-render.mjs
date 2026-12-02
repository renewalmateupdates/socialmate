#!/usr/bin/env node
/**
 * Reads every row of blog_posts through the same reader the post page uses and
 * says whether any of them would still print markup, or lose a word.
 *
 * A page that answers 200 can still read wrong: on Nov 27, 2026 200 posts printed
 * their HTML tags (#844), and on Dec 2 a crawl found 371 more printing **bold**,
 * ### headings, [links](/x) and pipe tables (the line reader understood three
 * shapes). Status-code crawls and the claims check passed both times, because
 * neither reads the text. Run this after inserting blog rows, before the page is
 * visited: one post is enough to find a shape the reader does not know.
 *
 * Read-only. Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in
 * .env.local. Prints slugs and counts, never post text. Exits 1 on any finding.
 *
 *   node scripts/check-blog-render.mjs
 */
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(join(root, 'package.json'))
const ts = require('typescript')
const { createClient } = require('@supabase/supabase-js')

const env = { ...process.env }
try {
  for (const l of readFileSync(join(root, '.env.local'), 'utf8').split(/\r?\n/)) {
    const m = /^([A-Z0-9_]+)=(.*)$/.exec(l)
    if (m && !(m[1] in env)) env[m[1]] = m[2].replace(/^"|"$/g, '')
  }
} catch { /* the environment may already hold them */ }
if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
  console.error('NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are needed (.env.local).')
  process.exit(2)
}
const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY)

const cache = new Map()
function load(rel) {
  if (cache.has(rel)) return cache.get(rel).exports
  const mod = { exports: {} }
  cache.set(rel, mod)
  const localRequire = id => (id.startsWith('./') ? load(join(dirname(rel), `${id.slice(2)}.ts`).replace(/\\/g, '/')) : require(id))
  new Function('module', 'exports', 'require', ts.transpileModule(readFileSync(join(root, rel), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText)(mod, mod.exports, localRequire)
  return mod.exports
}
const { inlineText, looksLikeHtml, htmlToBlocks } = load('lib/blog/html-blocks.ts')
const { linesToBlocks } = load('lib/blog/markdown-lines.ts')

const rows = []
for (let from = 0; ; from += 500) {
  const { data, error } = await db.from('blog_posts').select('slug,title,content').range(from, from + 499)
  if (error) {
    console.error('blog_posts read failed:', error.message)
    process.exit(2)
  }
  rows.push(...data)
  if (data.length < 500) break
}

// Text as a reader sees it. `code` is left out of the markup test: a post about Discord
// formatting shows **bold** inside a code span on purpose.
const noCode = nodes => nodes.map(n => (n.kind === 'text' ? n.text : n.kind === 'code' ? '' : n.kind === 'br' ? ' ' : noCode(n.children))).join('')
const cellsOf = b => [b.head, ...b.rows].flat()
const blockText = (b, f) => (b.kind === 'spacer' || b.kind === 'rule') ? '' : b.kind === 'table' ? cellsOf(b).map(f).join(' | ') : f(b.children ?? b.items?.flat() ?? [])
const words = s => s.match(/[\p{L}\p{N}]+/gu) ?? []
const SHAPES = [
  ['bold markers', /\*\*[^*]/],
  ['link markup', /\]\((\/|https?:|mailto:)/],
  ['heading markers', /(^|\n)#{1,4} /],
  ['pipe table', /\|\s*-{3,}/],
  ['escaped HTML tag', /(^|[^\\])<\/?(h[1-6]|p|ul|ol|li|strong|br|table|div|span)\b/i],
]

const findings = []
let line = 0
let html = 0
for (const r of rows) {
  const content = String(r.content ?? '')
  const isHtml = looksLikeHtml(content)
  isHtml ? html++ : line++
  const blocks = isHtml ? htmlToBlocks(content) : linesToBlocks(content, r.title)
  const seen = blocks.map(b => blockText(b, noCode)).join('\n')
  for (const [name, re] of SHAPES) if (re.test(seen)) findings.push(`${r.slug}: still shows ${name}`)
  if (!isHtml) {
    // Every word that goes in must come out, in order (link addresses are not words; a
    // first-line "# Title" that repeats the title is dropped on purpose).
    let expected = words(content.replace(/\]\([^)\s]*\)/g, ']'))
    const first = content.replace(/\r\n?/g, '\n').trim().split('\n')[0].trim()
    const norm = s => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
    if (/^# \S/.test(first) && norm(first.slice(2)) === norm(r.title)) expected = expected.slice(words(first).length)
    const got = words(blocks.map(b => blockText(b, inlineText)).join('\n'))
    if (got.length !== expected.length || got.some((w, i) => w !== expected[i])) findings.push(`${r.slug}: words changed (${expected.length} in, ${got.length} out)`)
  }
}
console.log(`${rows.length} posts: ${line} written as lines, ${html} stored as HTML`)
if (findings.length) {
  console.log(`\n${findings.length} finding(s):`)
  for (const f of findings.slice(0, 60)) console.log('  ' + f)
  process.exit(1)
}
console.log('every post reads clean: no markup shown, no word lost.')
