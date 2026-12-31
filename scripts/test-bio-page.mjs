#!/usr/bin/env node
/**
 * Link in Bio saves, opens and counts clicks (lib/bio-page.ts, app/api/bio/*,
 * app/l/[slug]). No network, no database.
 *
 * Until Dec 24, 2026 no page had ever been saved: the browser sent a `name`
 * column the table doesn't have and left out `username`, which it requires.
 * COLUMNS and REQUIRED below are the live table's, so a save that drifts from
 * it again fails here.
 *
 *   node scripts/test-bio-page.mjs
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
const read = p => readFileSync(join(root, p), 'utf8')

const COLUMNS = ['id', 'user_id', 'username', 'display_name', 'bio', 'avatar_url', 'theme', 'background_color', 'button_style', 'is_published', 'view_count', 'created_at', 'updated_at', 'slug', 'btn_style', 'links', 'socials', 'custom_domain']
const REQUIRED = ['user_id', 'username']
const UUID = /^[0-9a-f-]{36}$/

function load(rel, stubs = {}) {
  const { outputText } = ts.transpileModule(read(rel), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } })
  const mod = { exports: {} }
  new Function('module', 'exports', 'require', 'console', outputText)(mod, mod.exports, id => {
    if (id in stubs) return stubs[id]
    return id.startsWith('@/lib/') ? load(`lib/${id.slice(6)}.ts`, stubs) : require(id)
  }, { ...console, warn() {}, error() {} })
  return mod.exports
}
const { cleanBioPage, cleanDomain, customHost, openableUrl } = load('lib/bio-page.ts')

/** bio_pages as the database keeps it: unknown columns and missing required ones are refused, slugs are unique. */
function fakeDb({ pages = [], plan = 'pro', unlocked = false } = {}) {
  const tables = { bio_pages: pages, bio_link_clicks: [], feedback: [], user_settings: [{ user_id: 'ann', custom_domain_unlocked: unlocked }] }
  const from = table => {
    const where = []
    let op = 'select', row = null
    const run = () => {
      const rows = tables[table], hit = r => where.every(([k, v, not]) => (r[k] === v) !== Boolean(not))
      if (op === 'select') return { data: rows.filter(hit), error: null }
      if (table === 'bio_pages') {
        const bad = Object.keys(row).find(k => !COLUMNS.includes(k))
        if (bad) return { data: null, error: { code: 'PGRST204', message: `Could not find the '${bad}' column` } }
        if (op === 'insert' && REQUIRED.some(k => row[k] == null)) return { data: null, error: { code: '23502', message: 'null value' } }
        if (row.slug && rows.some(r => r.slug === row.slug && !(op === 'update' && hit(r)))) return { data: null, error: { code: '23505', message: 'duplicate key' } }
      }
      if (op === 'insert') { const made = { id: `p${rows.length + 1}`, created_at: String(rows.length), ...row }; rows.push(made); return { data: [made], error: null } }
      const found = rows.filter(hit); found.forEach(r => Object.assign(r, row)); return { data: found, error: null }
    }
    const q = {
      select: () => q, order: () => q, limit: () => q,
      insert: r => { op = 'insert'; row = r; return q }, update: r => { op = 'update'; row = r; return q },
      eq: (k, v) => { where.push([k, v]); return q }, neq: (k, v) => { where.push([k, v, true]); return q },
      single: async () => { const r = run(); return r.error ? r : { data: r.data[0] ?? null, error: null } },
      maybeSingle: async () => { const r = run(); return r.error ? r : { data: r.data[0] ?? null, error: null } },
      then: (a, b) => Promise.resolve(run()).then(a, b),
    }
    return q
  }
  return { from, tables, plan }
}
function app(options, user = { id: 'ann', email: 'ann@example.com' }) {
  const db = fakeDb(options), events = [], mail = []
  const stubs = {
    'next/server': { NextResponse: { json: (body, init) => ({ status: init?.status ?? 200, body }) } },
    'next/headers': { cookies: async () => ({ getAll: () => [], set() {} }) },
    '@supabase/ssr': { createServerClient: () => ({}) },
    '@/lib/supabase-admin': { getSupabaseAdmin: () => db },
    '@/lib/mfa': { getSignedInUser: async () => ({ data: { user } }) },
    '@/lib/usage': { recordFunnel: (_db, who, event, meta) => events.push({ who, event, ...meta }) },
    '@/lib/plan': { resolveWorkspacePlan: async () => db.plan },
    '@/lib/mail': { logIfRejected: async (_l, p) => p, sendMail: async m => { mail.push(m); return {} } },
    '@/lib/contact': { SUPPORT_EMAIL: 'team@example.com' },
  }
  const request = (body, slug) => ({ json: async () => body, headers: new Headers(), nextUrl: new URL(`https://x.test/${slug ? `?slug=${slug}` : ''}`) })
  const page = load('app/api/bio/page/route.ts', stubs), domain = load('app/api/bio/domain/route.ts', stubs), click = load('app/api/bio/click/route.ts', stubs)
  return { ...db, events, mail, save: b => page.PUT(request(b)), read: slug => page.GET(request(null, slug)), domain: d => domain.PUT(request({ domain: d })), click: b => click.POST(request(b)) }
}
const FORM = { name: 'Ann', bio: 'Hi', slug: 'Ann-B', avatar_url: '', theme: 'neon', btn_style: 'pill', links: [{ id: 'x1', title: 'Shop', url: 'myshop.com', active: true, type: 'custom' }], socials: { tiktok: '@ann' } }

test('a first save is a row the table takes, and the page opens with it', async () => {
  const a = app()
  const res = await a.save(FORM)
  assert.equal(res.status, 200)
  const row = a.tables.bio_pages[0]
  assert.deepEqual([row.user_id, row.username, row.slug, row.display_name, row.is_published], ['ann', 'ann-b', 'ann-b', 'Ann', true])
  assert.equal(row.links[0].url, 'https://myshop.com/')
  assert.match(row.links[0].id, UUID, 'clicks are kept in a column that only takes a UUID')
  assert.equal(row.socials.tiktok, 'https://tiktok.com/@ann')
  assert.deepEqual((await a.read()).body.page, row)
  assert.deepEqual(a.events.map(e => [e.event, e.first]), [['bio_page_saved', true]])
  assert.match(read('app/l/[slug]/page.tsx'), /p\.display_name\)/)
  assert.doesNotMatch(read('app/l/[slug]/page.tsx'), /\bp\.name\b/)
})
test('saving again changes the same page and keeps its link ids', async () => {
  const a = app()
  const first = (await a.save(FORM)).body.page.links[0].id
  await a.save({ ...FORM, name: 'Ann Two', links: a.tables.bio_pages[0].links })
  assert.equal(a.tables.bio_pages.length, 1)
  assert.deepEqual([a.tables.bio_pages[0].display_name, a.tables.bio_pages[0].links[0].id], ['Ann Two', first])
})
test('a taken page URL is said before and during the save, and nobody else’s page changes', async () => {
  const bens = { id: 'b', user_id: 'ben', username: 'ann-b', slug: 'ann-b', display_name: 'Ben' }
  const a = app({ pages: [{ ...bens }] })
  assert.equal((await a.read('ann-b')).body.available, false)
  assert.equal((await a.read('free-one')).body.available, true)
  assert.equal((await a.save(FORM)).status, 409)
  assert.deepEqual(a.tables.bio_pages, [bens])
})
test('signed out: nothing is read or saved', async () => {
  const a = app({}, null)
  assert.deepEqual([(await a.save(FORM)).status, (await a.read()).status, (await a.domain('links.a.com')).status], [401, 401, 401])
  assert.equal(a.tables.bio_pages.length, 0)
})
test('what can’t be saved is explained, not dropped', () => {
  const bad = change => cleanBioPage({ ...FORM, ...change }).error
  assert.match(bad({ name: ' ' }), /display name/)
  for (const slug of ['', 'a', '-ab', 'a b', 'x'.repeat(41)]) assert.match(bad({ slug }), /2 to 40/, slug)
  assert.match(bad({ slug: 'socialmate' }), /reserved/)
  assert.match(bad({ links: [{ title: 'Shop', url: '' }] }), /Add an address for “Shop”/)
  assert.match(bad({ links: [{ title: '', url: 'a.com' }] }), /button label/)
  assert.match(bad({ links: [{ title: 'Bad', url: 'javascript:alert(1)' }] }), /doesn’t open/)
  assert.match(bad({ socials: { discord: '@ann' } }), /full link to your Discord/)
  assert.match(bad({ links: Array.from({ length: 51 }, () => ({ title: 'a', url: 'a.com' })) }), /50 links/)
  assert.equal(cleanBioPage({ ...FORM, links: [{ title: '', url: '' }] }).page.links.length, 0, 'the empty row the page starts with')
})
test('a page we took down stays down, whatever its owner saves', async () => {
  const a = app(); await a.save(FORM)
  assert.equal(a.tables.bio_pages[0].is_published, true)
  a.tables.bio_pages[0].is_published = false
  const before = structuredClone(a.tables.bio_pages[0])
  const answer = await a.save({ ...FORM, bio: 'back again' })
  assert.equal(answer.status, 403)
  assert.match(answer.body.error, /taken down/)
  assert.deepEqual(a.tables.bio_pages, [before])
  // Read before the plan and domain checks, so it holds for /l/name and a person's own domain.
  assert.match(read('app/l/[slug]/page.tsx'), /if \(page\?\.is_published === false\) return null\s+if \(!page \|\| !byDomain/)
})
test('only addresses that open get through', () => {
  for (const [typed, opens] of [['myshop.com', 'https://myshop.com/'], ['http://a.co/x?y=1#z', 'http://a.co/x?y=1#z'], ['me@site.com', 'mailto:me@site.com'], ['mailto:me@site.com', 'mailto:me@site.com'], ['tel:+15551234', 'tel:+15551234'], ['site.com:8080/a', 'https://site.com:8080/a']]) assert.equal(openableUrl(typed), opens)
  for (const typed of ['', 'shop', 'javascript:alert(1)', 'javascript://a.com/%0aalert(1)', 'data:text/html,x', 'JaVaScRiPt:x', 'https://a.com@evil.com', 'file:///etc/x', 'two words.com', 'https://localhost', null, 5, {}]) assert.equal(openableUrl(typed), null, String(typed))
})
test('a click counts only for a link that is on that person’s page', async () => {
  const a = app(); await a.save(FORM)
  const id = a.tables.bio_pages[0].links[0].id
  await a.click({ link_id: id, user_id: 'ann' })
  await a.click({ link_id: crypto.randomUUID(), user_id: 'ann' })
  await a.click({ link_id: id, user_id: 'ben' })
  assert.deepEqual(a.tables.bio_link_clicks.map(c => c.link_id), [id])
})
test('a custom domain is a request someone hears about, for the plans that include it', async () => {
  const a = app(); await a.save(FORM)
  assert.equal((await a.domain('https://Links.Ann.com/')).body.domain, 'links.ann.com')
  assert.equal(a.tables.bio_pages[0].custom_domain, 'links.ann.com')
  assert.equal(a.tables.feedback.length + a.mail.length, 2)
  await a.domain('links.ann.com'); assert.equal(a.mail.length, 1, 'saving the same one again asks nothing new')
  assert.equal((await a.domain('')).body.domain, null)
  const free = app({ plan: 'free' }); await free.save(FORM); assert.equal((await free.domain('links.ann.com')).status, 403)
  const earned = app({ plan: 'free', unlocked: true }); await earned.save(FORM); assert.equal((await earned.domain('links.ann.com')).status, 200)
  const taken = app({ pages: [{ id: 'b', user_id: 'ben', slug: 'ben', custom_domain: 'links.ann.com' }] }); await taken.save(FORM); assert.equal((await taken.domain('links.ann.com')).status, 409)
  assert.equal((await app().domain('links.ann.com')).status, 400, 'no page yet')
})
test('the proxy serves a page on its own domain and leaves ours alone', () => {
  for (const host of ['links.ann.com', 'Links.Ann.com:443']) assert.equal(customHost(host), 'links.ann.com')
  for (const host of ['socialmate.studio', 'www.socialmate.studio', 'socialmate-git-x.vercel.app', 'socialmate-studio.fly.dev', 'socialmate-production.up.railway.app', 'localhost:3000', '127.0.0.1:3111', '10.0.2.2:3000', '', null]) assert.equal(customHost(host), null, String(host))
  assert.equal(cleanDomain('socialmate.studio'), null)
  assert.match(read('proxy.ts'), /customHost\(request\.headers\.get\('host'\)\)[\s\S]{0,120}NextResponse\.rewrite\(new URL\(`\/l\/\$\{ownDomain\}`/)
})
test('the screen saves through the route, and copies only an address that works', () => {
  const page = read('app/link-in-bio/page.tsx')
  assert.doesNotMatch(page, /from\('bio_pages'\)/, 'saving from the browser is how the missing column went unseen')
  assert.match(page, /const pageUrl = `https:\/\/\$\{PUBLIC_BASE\}\/\$\{savedSlug\}`/)
  assert.doesNotMatch(page, /https:\/\/\$\{customDomain\}/)
})
