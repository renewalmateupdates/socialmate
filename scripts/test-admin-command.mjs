#!/usr/bin/env node
/**
 * The admin command center (Dec 22, 2026): one shell, one gate, one header,
 * and the two readings its first screen works out for itself.
 *
 *   node scripts/test-admin-command.mjs
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const ts = createRequire(join(root, 'package.json'))('typescript')
const read = rel => readFileSync(join(root, rel), 'utf8')
const walk = dir => readdirSync(join(root, dir)).flatMap(n => {
  const rel = `${dir}/${n}`
  return statSync(join(root, rel)).isDirectory() ? walk(rel) : [rel]
})
function load(rel) {
  const { outputText } = ts.transpileModule(read(rel), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } })
  const mod = { exports: {} }
  new Function('module', 'exports', 'require', outputText)(mod, mod.exports, () => ({}))
  return mod.exports
}
const { byDay, easternDay, lastEasternDays, leakStages } = load('lib/admin-pulse.ts')

test('a day is an Eastern day, not a UTC one', () => {
  assert.equal(easternDay('2026-12-22T04:30:00Z'), '2026-12-21') // 11:30 PM Monday in Indiana
  assert.equal(easternDay('2026-12-22T05:00:00Z'), '2026-12-22')
})

test('the last days run oldest first, end today, and survive a clock change', () => {
  assert.deepEqual(lastEasternDays(3, Date.parse('2027-01-01T12:00:00Z')), ['2026-12-30', '2026-12-31', '2027-01-01'])
  // Clocks go back on Nov 1, 2026: a 25-hour day must not appear twice.
  const days = lastEasternDays(14, Date.parse('2026-11-08T03:00:00Z'))
  assert.equal(new Set(days).size, 14)
  assert.equal(days.at(-1), '2026-11-07')
})

test('activity lands on its day, and anything outside the window is left out', () => {
  const rows = byDay(['2026-12-20', '2026-12-21'],
    ['2026-12-21T04:59:00Z', '2026-12-21T05:01:00Z', '2026-12-01T12:00:00Z'], ['2026-12-22T01:00:00Z'])
  assert.deepEqual(rows, [{ day: '2026-12-20', signups: 1, posts: 0 }, { day: '2026-12-21', signups: 1, posts: 1 }])
})

test('the leak detector counts people, and names the biggest loss', () => {
  const people = Array.from({ length: 26 }, (_, i) => `u${i}`)
  const { stages, worst } = leakStages(people, {
    connected: new Set(people.slice(0, 14)), opened: new Set(people.slice(0, 6)), posted: new Set(people.slice(0, 3)),
  })
  assert.deepEqual(stages.map(s => s.people), [26, 14, 6, 3])
  assert.deepEqual(stages.map(s => s.lost), [0, 12, 8, 3])
  assert.equal(worst, 'Connected an account')
})

test('someone who posted counts as having opened the composer, and no stage grows', () => {
  const { stages } = leakStages(['a', 'b'], { connected: new Set(['a']), opened: new Set(), posted: new Set(['a', 'b']) })
  assert.deepEqual(stages.map(s => s.people), [2, 1, 1, 1])
  assert.deepEqual(leakStages([], { connected: new Set(), opened: new Set(), posted: new Set() }).worst, null)
})

const pages = walk('app/admin').filter(f => f.endsWith('/page.tsx'))
const nav = read('components/admin/nav.ts')
const hrefs = Array.from(nav.matchAll(/href: '([^']+)'/g), m => m[1])

test('every admin screen is in the rail, and every rail link is a screen', () => {
  for (const p of pages) {
    const route = p.replace(/^app/, '').replace(/\/page\.tsx$/, '')
    if (route.includes('[')) continue
    assert.ok(hrefs.includes(route), `${route} is not in components/admin/nav.ts`)
  }
  for (const h of hrefs) assert.ok(existsSync(join(root, `app${h}/page.tsx`)), `${h} has no page`)
})

test('a path belongs to its own screen, and a page under one belongs to it too', () => {
  const { screenFor } = load('components/admin/nav.ts')
  for (const h of hrefs) assert.equal(screenFor(h).screen.href, h)
  assert.equal(screenFor('/admin/users/3f2a').screen.href, '/admin/users')
  assert.equal(screenFor('/admin/usage').screen.href, '/admin/usage')
})

test('the layout lets only an admin in', () => {
  assert.match(read('app/admin/layout.tsx'), /if \(!\(await requireAdmin\(\)\)\) redirect\('\/dashboard'\)/)
})

test('every admin route checks for itself', () => {
  for (const f of walk('app/api/admin').filter(f => f.endsWith('route.ts'))) {
    assert.match(read(f), /requireAdmin\(\)|user\.email !== (ADMIN_EMAIL|adminEmail|'socialmatehq@gmail\.com')|user\.email === adminEmail/, `${f} has no admin check`)
  }
})

test('no screen brings its own frame back', () => {
  const files = walk('app/admin').filter(f => f.endsWith('.tsx'))
  for (const f of files) {
    // A component nothing imports is never on screen.
    const name = f.split('/').pop().replace('.tsx', '')
    if (name !== 'page' && name !== 'layout' && !files.some(o => o !== f && read(o).includes(`/${name}'`))) continue
    assert.doesNotMatch(read(f), /min-h-dvh|min-h-screen|minHeight: '100|← Admin|Admin hub/i, `${f} draws its own page frame`)
  }
})

// Partner Admin kept a "Send Launch Email to All Users" button from April until
// Dec 22, 2026: one press, one loop over every account, past the daily limit
// that sign-up confirmations and password resets share.
test('no admin screen can send the April launch email', () => {
  assert.ok(!existsSync(join(root, 'app/api/newsletter/launch')), 'the launch email route is back')
  for (const f of walk('app/admin').filter(f => /\.tsx?$/.test(f))) assert.doesNotMatch(read(f), /newsletter\/launch/, f)
})
