#!/usr/bin/env node
/**
 * Reads that mean "every row" go through lib/supabase-paging.ts (no network).
 *
 * PostgREST returns at most 1,000 rows per request on this project, whatever
 * `.limit()` asks for, and says nothing when it stops. In November that cap
 * hid real numbers on /admin (#777) and the Dashboard (#831). By Dec 11, 2026
 * blog_posts held 657 rows and the account tables about 350, so every read of
 * a whole table was months from losing rows without an error.
 *
 * This test fails on:
 *   - an auth `listUsers` call with no `page` (it reads one page of 1,000);
 *   - a select on a table that grows with users or content that has no filter,
 *     no limit and no range, and isn't inside `selectAll`.
 * A read that really wants one page says so with `.limit()` or `.range()`.
 *
 *   node scripts/test-paged-reads.mjs
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

export const GROWING_TABLES = [
  'blog_posts', 'posts', 'usage_events', 'user_settings', 'profiles', 'workspaces',
  'workspace_members', 'connected_accounts', 'post_destinations', 'tiktok_posts', 'notifications',
]

// Files whose whole-table reads are on purpose, with the reason.
export const ALLOWED = {
  'lib/hq/renewalmate.ts': "RenewalMate's own database, not SocialMate's; a handful of rows",
}

const NARROWING = /\.(eq|neq|in|is|not|or|gt|gte|lt|lte|like|ilike|match|contains|containedBy|overlaps|filter|textSearch|single|maybeSingle|limit|range|csv|insert|upsert|update|delete)\(|head:\s*true/

/** The chained calls that follow a `.from('table')`, up to the end of the statement. */
function chainAt(src, index) {
  const lines = src.slice(index).split('\n')
  let chain = lines[0]
  for (let i = 1; i < lines.length && /^\s*\./.test(lines[i]); i++) chain += '\n' + lines[i]
  return chain
}

/** Unpaged whole-table selects and unpaged listUsers calls in one file's source. */
export function unpagedReads(src) {
  const found = []
  const code = src.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' ')).replace(/(^|[^:])\/\/.*$/gm, (m, p) => p + ' '.repeat(m.length - p.length))
  const fromRe = /\.from\(\s*['"`]([a-z_]+)['"`]\s*\)/g
  let m
  while ((m = fromRe.exec(code))) {
    if (!GROWING_TABLES.includes(m[1])) continue
    const chain = chainAt(code, m.index)
    if (!/\.select\(/.test(chain) || NARROWING.test(chain)) continue
    // Inside selectAll(..., () => ...): the helper adds the range. Still inside
    // the call when more parentheses have opened since it than closed.
    const at = code.lastIndexOf('selectAll', m.index)
    if (at !== -1 && m.index - at < 300) {
      const between = code.slice(at, m.index)
      const open = (between.match(/\(/g) ?? []).length - (between.match(/\)/g) ?? []).length
      if (open > 0) continue
    }
    found.push({ line: code.slice(0, m.index).split('\n').length, table: m[1] })
  }
  const listRe = /\.listUsers\(([^)]*)\)/g
  while ((m = listRe.exec(code))) {
    if (!/\bpage\b/.test(m[1])) found.push({ line: code.slice(0, m.index).split('\n').length, table: 'auth.users' })
  }
  return found
}

function sourceFiles(dir) {
  const out = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name)
    if (entry.isDirectory()) { if (!['node_modules', '.next'].includes(entry.name)) out.push(...sourceFiles(p)) }
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(p)
  }
  return out
}

test('finds an unpaged whole-table read and an unpaged listUsers', () => {
  assert.deepEqual(unpagedReads(`
    const { data } = await db.from('blog_posts').select('slug')
    const { data: s } = await db
      .from('user_settings')
      .select('user_id, plan')
    const { data: { users } } = await admin.auth.admin.listUsers({ perPage: 1000 })
  `).map(f => f.table), ['blog_posts', 'user_settings', 'auth.users'])
})

test('leaves filtered, limited, counted and paged reads alone', () => {
  assert.deepEqual(unpagedReads(`
    await db.from('posts').select('id').eq('user_id', id)
    await db.from('posts').select('*', { count: 'exact', head: true })
    await db.from('blog_posts').select('slug').order('published_at').limit(100)
    await db.from('profiles').select('id').in('id', ids)
    const rows = await selectAll('blog', () => oldestFirst(db.from('blog_posts').select('slug')))
    const all = await selectAll<{ id: string }>('profiles', () =>
      oldestFirst(db.from('profiles').select('id, created_at')))
    await db.from('campaigns').select('*')
    await db.from('user_settings').update({ plan: 'pro' }).eq('user_id', id)
    for (let page = 1; ; page++) await db.auth.admin.listUsers({ page, perPage: 1000 })
    // await db.from('blog_posts').select('slug')
  `), [])
})

test('no read of a growing table stops silently at 1,000 rows', () => {
  const offenders = []
  for (const file of [...sourceFiles('app'), ...sourceFiles('lib')]) {
    const rel = file.split(path.sep).join('/')
    if (ALLOWED[rel] || rel === 'lib/supabase-paging.ts') continue
    for (const f of unpagedReads(fs.readFileSync(file, 'utf8'))) offenders.push(`${rel}:${f.line} ${f.table}`)
  }
  assert.deepEqual(offenders, [], 'Page these through selectAll or listAllAuthUsers (lib/supabase-paging.ts), or add a filter or .limit():\n' + offenders.join('\n'))
})

test('every allowed file still exists', () => {
  for (const rel of Object.keys(ALLOWED)) assert.ok(fs.existsSync(rel), `${rel} is in ALLOWED but gone`)
})
