#!/usr/bin/env node
/**
 * Our own visit and speed counts (Dec 31, 2026): what is kept, what is refused, and the sums
 * on /admin/analytics and /admin/speed.
 *
 *   node scripts/test-visits.mjs
 */
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(join(root, 'package.json'))
const ts = require('typescript')
const read = rel => readFileSync(join(root, rel), 'utf8')
function load(rel, stubs = {}) {
  const { outputText } = ts.transpileModule(read(rel), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } })
  const mod = { exports: {} }
  new Function('module', 'exports', 'require', outputText)(mod, mod.exports, id => stubs[id] ?? (id.startsWith('@/lib/') ? load(`lib/${id.slice(6)}.ts`, stubs) : require(id)))
  return mod.exports
}
const { pageOf, browserOf, isBot, cameFrom, countryOf, vitalsOf, makeRoom, VISIT_DAYS_KEPT } = load('lib/visits.ts')
const { visitSummary, speedSummary, p75, gradeOf } = load('lib/visit-summary.ts')

const PHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'
const DESK = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36'

test('a page is kept without its query, ids, names or invitations', () => {
  for (const [given, kept] of [
    ['/', '/'], ['/pricing/', '/pricing'], ['/Blog/how-to-schedule-telegram-posts?x=1#top', '/blog/how-to-schedule-telegram-posts'],
    ['/for/telegram-channels', '/for/telegram-channels'], ['/clips?email=a@b.co', '/clips'], ['/llms-full.txt', '/llms-full.txt'],
    ['/invite/abc', '/invite/[name]'], ['/l/annsmith', '/l/[name]'], ['/refer/k3j', '/refer/[name]'], ['/z/k3j', '/z/[name]'],
    ['/campaigns/3eca1afe-bfc2-48b3-86bc-907a2edc4b62', '/campaigns/[id]'], ['/team/8842', '/team/[id]'], ['/x/eyJhbGciOiJIUzI1NiJ9', '/x/[id]'], ['/x/me@site.com', '/x/[id]'],
  ]) assert.equal(pageOf(given), kept, given)
  for (const given of ['/admin', '/admin/users/1', '/auth/confirm', '/api/up', 'https://evil.co/', '//evil.co', '', null, 7, '/<script>']) assert.equal(pageOf(given), null, String(given))
})
test('robots that say so are not people', () => {
  for (const ua of ['', 'Googlebot/2.1', 'Mozilla/5.0 (compatible; GPTBot/1.2)', 'curl/8.4', 'HeadlessChrome/143', 'python-requests/2.3']) assert.ok(isBot(ua), ua)
  for (const ua of [PHONE, DESK]) assert.ok(!isBot(ua))
})
test('devices and browsers', () => {
  assert.deepEqual(browserOf(PHONE), { device: 'Phone', browser: 'Safari', os: 'iOS' })
  assert.deepEqual(browserOf(DESK), { device: 'Computer', browser: 'Chrome', os: 'Windows' })
  assert.equal(browserOf(`${DESK} Edg/143.0`).browser, 'Edge')
  assert.equal(browserOf('Mozilla/5.0 (Linux; Android 15; Pixel 9) Chrome/143 Mobile Safari/537.36').device, 'Phone')
  assert.equal(browserOf('Mozilla/5.0 (Linux; Android 15; SM-X910) Chrome/143 Safari/537.36').device, 'Tablet')
})
test('where a visit came from', () => {
  assert.equal(cameFrom('ChatGPT.com', 'https://google.com/'), 'chatgpt.com')
  assert.equal(cameFrom(null, 'https://www.google.com/search?q=secret'), 'google.com')
  for (const r of ['', null, 'not a url', 'https://socialmate.studio/pricing', 'https://www.socialmate.studio/']) assert.equal(cameFrom(null, r), null, String(r))
  assert.equal(cameFrom('<script>', null), null)
  assert.deepEqual(['US', 'XX', 'T1', null, 'usa'].map(countryOf), ['US', null, null, null, null])
})
test('a speed is a number that could be one', () => {
  assert.deepEqual(vitalsOf({ lcp: 1234.6, cls: 0.01234, inp: -1, fcp: 'x', ttfb: 9e9, extra: 1 }), { lcp: 1235, cls: 0.012 })
  for (const bad of [null, 'x', {}, { lcp: NaN }]) assert.equal(vitalsOf(bad), null)
})
test('one visitor, or everyone, runs out of room for the day', () => {
  const room = makeRoom(2, 3)
  assert.deepEqual(['a', 'a', 'a', 'b', 'b', 'c'].map(v => room(v, 'mon')), [true, true, false, true, false, false])
  assert.ok(room('a', 'tue'))
})

function route() {
  const rows = []
  const db = { from: t => ({ insert: async row => { rows.push({ t, ...row }); return { error: null } } }) }
  const { POST } = load('app/api/visit/route.ts', {
    'next/server': { NextResponse: Response }, '@/lib/admin-account': { adminAccountId: async () => 'admin' }, '@/lib/supabase-admin': { getSupabaseAdmin: () => db },
  })
  const post = async (body, headers = {}) => (await POST(new Request('https://socialmate.studio/api/visit', {
    method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body),
    headers: { 'user-agent': DESK, 'cf-connecting-ip': '203.0.113.9', 'cf-ipcountry': 'US', 'sec-fetch-site': 'same-origin', ...headers },
  }))).status
  return { rows, post }
}
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test'
test('the route keeps a visit and never the address', async () => {
  const { rows, post } = route()
  assert.equal(await post({ path: '/pricing?email=a@b.co', from: 'https://www.google.com/', tag: null }), 204)
  await post({ path: '/clips' }); await post({ path: '/clips' }, { 'cf-connecting-ip': '203.0.113.10' })
  await post({ path: '/clips', speed: { lcp: 1800, cls: 0.02 } })
  assert.deepEqual(rows.map(r => r.event_type), ['page_view', 'page_view', 'page_view', 'page_speed'])
  assert.deepEqual({ ...rows[0].metadata, v: 'x' }, { v: 'x', path: '/pricing', from: 'google.com', country: 'US', device: 'Computer', browser: 'Chrome', os: 'Windows' })
  assert.equal(rows[0].metadata.v, rows[1].metadata.v)
  assert.notEqual(rows[1].metadata.v, rows[2].metadata.v)
  assert.deepEqual(rows[3].metadata, { path: '/clips', device: 'Computer', country: 'US', lcp: 1800, cls: 0.02 })
  assert.doesNotMatch(JSON.stringify(rows), /203\.0|a@b|Mozilla/)
})
test('the route drops robots, other sites, our own screens and nonsense, and still answers 204', async () => {
  const { rows, post } = route()
  for (const [body, headers] of [[{ path: '/' }, { 'user-agent': 'GPTBot/1.2' }], [{ path: '/' }, { 'sec-fetch-site': 'cross-site' }], [{ path: '/admin' }], ['{'], ['null'], ['x'.repeat(3000)], [{ path: '/', speed: {} }], [{ path: '/', speed: null }]]) assert.equal(await post(body, headers), 204)
  assert.equal(rows.length, 0)
})

const NOW = Date.parse('2026-12-31T17:20:00Z')
const view = (created_at, v, path = '/', from = null, more = {}) => ({ created_at, metadata: { v, path, from, country: 'US', device: 'Phone', browser: 'Safari', os: 'iOS', ...more } })
test('visitors, bounces, days and lists add up', () => {
  const rows = [
    view('2026-12-30T04:30:00Z', 'a', '/', 'google.com'), // 11:30 PM on the 29th in Indiana
    view('2026-12-31T15:00:00Z', 'b', '/', 'chatgpt.com'), view('2026-12-31T15:01:00Z', 'b', '/signup'), view('2026-12-31T15:02:00Z', 'b', '/signup'),
    view('2026-12-31T17:18:00Z', 'c', '/pricing', null, { country: null }), view('2026-12-31T16:55:00Z', 'd', '/pricing'),
  ]
  const s = visitSummary(rows, [view('2026-12-20T15:00:00Z', 'z')], 7, NOW)
  assert.deepEqual([s.visitors, s.views, s.bounce], [4, 6, 75])
  assert.deepEqual(s.before, { visitors: 1, views: 1, bounce: 100 })
  assert.equal(s.series.length, 7)
  assert.deepEqual(s.series.filter(p => p.views), [{ at: '2026-12-29', visitors: 1, views: 1 }, { at: '2026-12-31', visitors: 3, views: 5 }])
  assert.deepEqual(s.pages, [{ name: '/', count: 2 }, { name: '/pricing', count: 2 }, { name: '/signup', count: 1 }])
  assert.deepEqual(s.sources, [{ name: 'Typed in, or not said', count: 2 }, { name: 'chatgpt.com', count: 1 }, { name: 'google.com', count: 1 }])
  assert.deepEqual(s.countries, [{ name: 'US', count: 3 }, { name: 'Unknown', count: 1 }])
  assert.deepEqual([s.now.online, s.now.halfHour], [1, 2])
  const hours = visitSummary(rows.slice(1), null, 1, NOW).series
  assert.equal(hours.length, 24)
  assert.deepEqual([hours.at(-1).views, hours.at(-2).views, hours.at(-3).views], [1, 1, 3])
  const none = visitSummary([], null, 7, NOW)
  assert.deepEqual([none.visitors, none.bounce, none.before], [0, null, null])
})
test('speeds are what three out of four visits did, and a page is as good as its worst number', () => {
  assert.equal(p75([]), null)
  assert.equal(p75([4, 1, 3, 2]), 3)
  assert.deepEqual([2500, 2501, 4001].map(n => gradeOf('lcp', n)), ['good', 'fair', 'poor'])
  const at = '2026-12-31T15:00:00Z', row = (path, m) => ({ created_at: at, metadata: { path, device: 'Phone', country: null, ...m } })
  const s = speedSummary([row('/', { lcp: 1000, cls: 0.3 }), row('/', { lcp: 2000, cls: 0.3 }), row('/clips', { lcp: 3000 }), row('/x', { ttfb: 5 })], 7, NOW)
  assert.deepEqual(s.pages.map(p => [p.path, p.visits, p.grade]), [['/', 2, 'poor'], ['/clips', 1, 'fair'], ['/x', 1, null]])
  assert.deepEqual(s.vitals.lcp, { p75: 3000, grade: 'fair', visits: 3, good: 67, poor: 0 })
  assert.deepEqual(s.series.at(-1), { at: '2026-12-31', lcp: 3000, visits: 3 })
  assert.equal(s.series[0].lcp, null)
})
test('what the Privacy Policy says is what happens', () => {
  assert.match(read('app/privacy/page.tsx'), new RegExp(`deleted after ${VISIT_DAYS_KEPT} days`))
  assert.match(read('app/api/cron/host-use/route.ts'), /delete\(\)\.in\('event_type', \[PAGE_VIEW_EVENT, PAGE_SPEED_EVENT\]\)\s+\.lt\('created_at'.+VISIT_DAYS_KEPT/)
  assert.match(read('components/VisitCounter.tsx'), /if \(isInternalDevice\(\)\) return/)
})
