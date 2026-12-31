// Applies a file of corrections to existing blog_posts rows.
//
//   node scripts/apply-blog-corrections.mjs scripts/blog-corrections-dec5.mjs          dry run
//   node scripts/apply-blog-corrections.mjs scripts/blog-corrections-dec5.mjs --apply  write
//
// Every edit must match exactly the number of times it says, or that whole post
// is left alone and reported. Before writing, the rows being changed are saved
// to a JSON file in your home folder, so any of them can be put back.
//
// Edit shapes (see the corrections file):
//   r: [old, new, count = 1]   replace exact text
//   line: [has, newLine]       replace the one line containing `has`
//   del: has                   remove the one line containing `has`
//   after: [has, newLine]      add a line under the one containing `has`
//   span: [from, to, new]      replace from `from` through the next `to`
// A post may also set title, category, author, tags, excerpt, excerptR: [old, new] or content (a rewrite).

import { readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { createClient } from '@supabase/supabase-js'

const root = fileURLToPath(new URL('..', import.meta.url))
const specPath = process.argv[2]
const apply = process.argv.includes('--apply')
if (!specPath) {
  console.error('Usage: node scripts/apply-blog-corrections.mjs <corrections.mjs> [--apply]')
  process.exit(2)
}
const { default: spec } = await import(pathToFileURL(resolve(specPath)).href)

const env = Object.fromEntries(
  readFileSync(join(root, '.env.local'), 'utf8')
    .split(/\r?\n/)
    .filter(l => /^[A-Z0-9_]+=/.test(l))
    .map(l => { const i = l.indexOf('='); return [l.slice(0, i), l.slice(i + 1).replace(/^"|"$/g, '')] }),
)
const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY)

async function readRow(slug) {
  const { data, error } = await db.from('blog_posts').select('*').eq('slug', slug).maybeSingle()
  if (error) throw new Error(`${slug}: ${error.message}`)
  return data
}

// Returns { patch } or { failures } for one post. Nothing is written here.
function correct(post, row) {
  const failures = []
  const eol = row.content.includes('\r\n') ? '\r\n' : '\n'
  const conv = s => s.replace(/\n/g, eol)
  const lineEnd = eol === '\r\n' ? '\r' : ''
  let content = row.content

  for (const e of post.edits) {
    if (e.r) {
      const [oldS, newS, count = 1] = e.r
      const parts = content.split(conv(oldS))
      if (parts.length - 1 !== count) { failures.push(`found ${parts.length - 1}x, wanted ${count}: ${oldS.slice(0, 80)}`); continue }
      content = parts.join(conv(newS))
    } else if (e.span) {
      const [from, to, newS] = e.span
      const a = content.indexOf(conv(from))
      const b = a < 0 ? -1 : content.indexOf(conv(to), a)
      if (a < 0 || b < 0 || content.indexOf(conv(from), a + 1) >= 0) { failures.push(`span not found once: ${from.slice(0, 80)}`); continue }
      content = content.slice(0, a) + conv(newS) + content.slice(b + conv(to).length)
    } else {
      const has = e.line ? e.line[0] : e.after ? e.after[0] : e.del
      const lines = content.split('\n')
      const found = lines.map((l, i) => (l.includes(has) ? i : -1)).filter(i => i >= 0)
      if (found.length !== 1) { failures.push(`line found ${found.length}x: ${has.slice(0, 80)}`); continue }
      const i = found[0]
      if (e.line) {
        lines[i] = conv(e.line[1]) + lineEnd
      } else if (e.after) {
        lines.splice(i + 1, 0, e.after[1] + lineEnd)
      } else {
        lines.splice(i, 1)
        if (i > 0 && lines[i - 1].trim() === '' && (lines[i] ?? '').trim() === '') lines.splice(i, 1)
      }
      content = lines.join('\n')
    }
  }

  if (post.content) content = conv(post.content)
  const patch = {}
  if (content !== row.content) patch.content = content
  if (post.title && post.title !== row.title) patch.title = post.title
  if (post.excerpt && post.excerpt !== row.excerpt) patch.excerpt = post.excerpt
  for (const k of ['category', 'author']) if (post[k] && post[k] !== row[k]) patch[k] = post[k]
  if (post.tags && JSON.stringify(post.tags) !== JSON.stringify(row.tags)) patch.tags = post.tags
  if (post.excerptR) {
    const [oldS, newS] = post.excerptR
    if (row.excerpt?.includes(oldS)) patch.excerpt = row.excerpt.replace(oldS, newS)
    else if (!row.excerpt?.includes(newS)) failures.push(`excerpt lacks: ${oldS}`)
  }
  return failures.length ? { failures } : { patch }
}

const ready = []
let unchanged = 0
let skipped = 0
for (const post of spec) {
  const row = await readRow(post.slug)
  if (!row) { console.log(`SKIP ${post.slug}: no such row`); skipped++; continue }
  const { patch, failures } = correct(post, row)
  if (failures) { console.log(`SKIP ${post.slug}`); for (const f of failures) console.log(`     ${f}`); skipped++; continue }
  if (!Object.keys(patch).length) { unchanged++; continue }
  ready.push({ row, patch })
}
console.log(`${spec.length} posts listed: ${ready.length} to change, ${unchanged} already right, ${skipped} skipped`)

// No process.exit after network calls: it trips an assertion in Node on Windows.
if (!apply) {
  console.log('Dry run. Add --apply to write.')
} else if (ready.length) {
  const backup = join(homedir(), `socialmate-blog-backup-${new Date().toISOString().replace(/[:.]/g, '-')}.json`)
  writeFileSync(backup, JSON.stringify(ready.map(r => r.row), null, 1))
  console.log(`Saved the current rows to ${backup}`)

  let done = 0
  for (const { row, patch } of ready) {
    const now = await readRow(row.slug)
    if (!now || now.content !== row.content || now.title !== row.title || now.excerpt !== row.excerpt) {
      console.log(`SKIP ${row.slug}: changed while this ran`)
      continue
    }
    const { data, error } = await db.from('blog_posts')
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq('id', row.id)
      .select('id')
    if (error || data?.length !== 1) { console.log(`FAIL ${row.slug}: ${error?.message ?? 'no row updated'}`); continue }
    done++
  }
  console.log(`Updated ${done} of ${ready.length} posts. Now run: node scripts/check-blog-render.mjs`)
}
