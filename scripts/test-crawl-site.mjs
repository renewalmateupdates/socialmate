#!/usr/bin/env node
/**
 * Tests for scripts/crawl-site.mjs (no network: the crawl runs against a fake site).
 *
 * The crawl reads every sitemap URL the way a visitor does. These check what it reads
 * (title, canonical, description, headings, visible text), what it calls wrong, and that
 * it stays a polite, read-only visitor: GET only, an honest user agent, a few pages at
 * a time.
 *
 *   node scripts/test-crawl-site.mjs
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  USER_AGENT, SMELLS, KNOWN_ON_PURPOSE, DESCRIPTION_MIN, DESCRIPTION_MAX,
  decodeEntities, visibleText, readPage, sitemapLocs, rewriteToBase, summarize, crawl,
} from './crawl-site.mjs'

const here = dirname(fileURLToPath(import.meta.url))

const page = ({ title = 'A page', canonical = 'https://socialmate.studio/a', description = 'd'.repeat(100), body = `<h1>Hi</h1><p>${'word '.repeat(200)}</p>`, head = '' } = {}) =>
  `<!DOCTYPE html><html><head><title>${title}</title>${canonical ? `<link rel="canonical" href="${canonical}"/>` : ''}<meta name="description" content="${description}"/>${head}</head><body>${body}</body></html>`

test('entities are decoded in one pass, and ones it does not know are left as written', () => {
  assert.equal(decodeEntities('Tom &amp; Jerry &#x27;s &#39;t &quot;q&quot; &lt;b&gt; &apos;'), `Tom & Jerry 's 't "q" <b> '`)
  assert.equal(decodeEntities('&amp;lt;'), '&lt;', 'not decoded twice')
  assert.equal(decodeEntities('&#x1F600; &bogus; &#0; &#99999999;'), '\u{1F600} &bogus; &#0; &#99999999;')
})

test('a page is read as its title, canonical, robots tag, description, headings and text', () => {
  const r = readPage(page({ title: 'Hello &amp; welcome', description: 'A description.' }))
  assert.equal(r.title, 'Hello & welcome')
  assert.equal(r.titleCount, 1)
  assert.equal(r.canonical, 'https://socialmate.studio/a')
  assert.equal(r.noindex, false)
  assert.equal(r.descLen, 'A description.'.length)
  assert.equal(r.h1, 1)
  assert.ok(r.textLen > 900)
  assert.deepEqual(r.smells, [])
})

test('a description is measured as a reader sees it, whichever quote it was written in', () => {
  // "Here&#x27;s" is six characters on the screen and eleven in the source; the first crawl counted the source.
  assert.equal(readPage(page({ description: 'Here&#x27;s how' })).descLen, "Here's how".length)
  const single = page().replace(/<meta name="description" content="[^"]*"\/>/, `<meta name='description' content='single quoted'>`)
  assert.equal(readPage(single).descLen, 'single quoted'.length)
  assert.equal(readPage(page().replace(/<meta name="description"[^>]*>/, '')).descLen, 0, 'no description at all')
})

test('no canonical, a second title and noindex (in the page or the header) are all seen', () => {
  assert.equal(readPage(page({ canonical: '' })).canonical, '')
  assert.equal(readPage(page({ body: '<svg><title>An icon</title></svg><h1>x</h1>' })).titleCount, 2)
  assert.equal(readPage(page({ head: '<meta name="robots" content="noindex, nofollow"/>' })).noindex, true)
  assert.equal(readPage(page({ head: '<meta name="robots" content="index, follow"/>' })).noindex, false)
  assert.equal(readPage(page(), { xRobotsTag: 'noindex' }).noindex, true)
})

test('scripts, styles, comments and tags are not text; entities in the text are left as written', () => {
  const text = visibleText('<style>.a{color:red}</style><script>var x = undefined</script><!-- NaN --><noscript>undefined</noscript><p>Hello <b>there</b></p>')
  assert.equal(text.trim(), 'Hello there')
  assert.equal(visibleText('<p>&lt;h2&gt;</p>').trim(), '&lt;h2&gt;')
})

// Each pattern, with a page that has the problem and a near miss that does not.
const EXAMPLES = {
  'escaped-html-tag': ['<p>&lt;h2&gt;Video Creation&lt;/h2&gt;</p>', '<p>Use a heading tag for sections.</p>'],
  'undefined': ['<p>Hello undefined</p>', '<p>Hello world</p>'],
  'NaN': ['<p>Total: NaN</p>', '<p>Nano banana</p>'],
  'object-object': ['<p>[object Object]</p>', '<p>[an object]</p>'],
  'template-braces': ['<p>Hi {{name}}</p>', '<p>Hi {name}</p>'],
  'markdown-bold': ['<p>This is **bold** text</p>', '<p>Two ** asterisks</p>'],
  'markdown-link': ['<p>See [pricing](/pricing) now</p>', '<p>See pricing (now)</p>'],
  'markdown-heading': ['<p>text ### Step 1</p>', '<p>Issue #3 is fixed</p>'],
  'lorem': ['<p>Lorem ipsum dolor</p>', '<p>Loren ipsum</p>'],
  'old-price-pro5': ['<p>SocialMate Pro is $5/month</p>', '<p>SocialMate Pro is $8/month</p>'],
  'old-price-agency20': ['<p>Agency plan $20 per month</p>', '<p>Agency plan $29 per month</p>'],
}

test('every "reads wrong" pattern fires on its example and stays quiet on a near miss', () => {
  assert.deepEqual(Object.keys(EXAMPLES).sort(), SMELLS.map(([name]) => name).sort(), 'a new pattern needs an example here')
  for (const [name, [bad, fine]] of Object.entries(EXAMPLES)) {
    assert.ok(readPage(page({ body: `<h1>x</h1>${bad}` })).smells.includes(name), `${name} should fire`)
    assert.ok(!readPage(page({ body: `<h1>x</h1>${fine}` })).smells.includes(name), `${name} should not fire on a near miss`)
  }
})

test('the sitemap is read with its entities decoded, and moved onto the origin being crawled', () => {
  assert.deepEqual(sitemapLocs('<urlset><url><loc>https://socialmate.studio/a?x=1&amp;y=2</loc></url><url><loc> https://socialmate.studio/b </loc></url></urlset>'),
    ['https://socialmate.studio/a?x=1&y=2', 'https://socialmate.studio/b'])
  assert.equal(rewriteToBase('https://socialmate.studio/blog/x?page=2', 'http://localhost:3000'), 'http://localhost:3000/blog/x?page=2')
  assert.equal(rewriteToBase('https://socialmate.studio/', 'http://localhost:3000/'), 'http://localhost:3000/')
})

const rec = (path, o = {}) => ({
  url: `https://socialmate.studio${path}`, status: 200, ms: 200, title: `Title ${path}`, titleCount: 1,
  canonical: `https://socialmate.studio${path}`, noindex: false, descLen: 120, h1: 1, textLen: 2000, smells: [], ...o,
})
const paths = list => list.map(r => new URL(r.url).pathname)

test('records are sorted into the lists worth reading, on the lines the thresholds draw', () => {
  const s = summarize([
    rec('/ok'),
    rec('/short', { descLen: DESCRIPTION_MIN - 1 }), rec('/edge', { descLen: DESCRIPTION_MIN }),
    rec('/long', { descLen: DESCRIPTION_MAX + 1 }), rec('/edge-long', { descLen: DESCRIPTION_MAX }),
    rec('/no-description', { descLen: 0 }),
    rec('/nocanon', { canonical: '' }),
    rec('/elsewhere', { canonical: 'https://socialmate.studio/other' }),
    rec('/two-h1', { h1: 2 }), rec('/no-h1', { h1: 0 }),
    rec('/thin', { textLen: 599 }),
    rec('/slow', { ms: 4001 }),
    rec('/noindex', { noindex: true }),
    rec('/notitle', { title: '' }),
    rec('/dup-a', { title: 'Same' }), rec('/dup-b', { title: 'Same' }),
    rec('/bad', { smells: ['markdown-bold'] }),
    rec('/hermes', { smells: ['template-braces'] }),
    { url: 'https://socialmate.studio/gone', status: 308, location: '/new', ms: 50 },
    { url: 'https://socialmate.studio/down', status: 0, error: 'timeout', ms: 25000 },
  ])
  assert.deepEqual(paths(s.notOk), ['/gone', '/down'])
  assert.deepEqual(paths(s.shortDescription), ['/short', '/no-description'])
  assert.deepEqual(paths(s.longDescription), ['/long'])
  assert.deepEqual(paths(s.noCanonical), ['/nocanon'])
  assert.deepEqual(paths(s.canonicalDiffers), ['/elsewhere'])
  assert.deepEqual(paths(s.h1NotOne), ['/two-h1', '/no-h1'])
  assert.deepEqual(paths(s.thin), ['/thin'])
  assert.deepEqual(paths(s.slow), ['/slow'])
  assert.deepEqual(paths(s.noindexed), ['/noindex'])
  assert.deepEqual(paths(s.noTitle), ['/notitle'])
  assert.deepEqual(s.duplicateTitles, [['Same', 2]])
  assert.deepEqual(paths(s.readsWrong), ['/bad'])
  assert.deepEqual(paths(s.knownOnPurpose), ['/hermes'])
})

test('a page that matches a pattern on purpose is listed apart, and only for that pattern', () => {
  assert.ok('template-braces /hermes' in KNOWN_ON_PURPOSE)
  const s = summarize([rec('/hermes', { smells: ['template-braces', 'markdown-bold'] })])
  assert.deepEqual(s.readsWrong.map(r => r.smells), [['markdown-bold']], 'a second problem on the same page still shows')
  assert.deepEqual(paths(s.knownOnPurpose), ['/hermes'])
})

test('a local build is held to the production canonical, not to its own address', () => {
  const local = (path, canonical) => rec(path, { url: `http://localhost:3000${path}`, canonical })
  const s = summarize([
    local('/a', 'https://socialmate.studio/a'),
    local('/', 'https://socialmate.studio'),
    local('/b', 'http://localhost:3000/b'),
    local('/c', 'https://www.socialmate.studio/c'),
  ])
  assert.deepEqual(paths(s.canonicalDiffers), ['/b', '/c'])
})

// ── The crawl, against a fake site ────────────────────────────────────────────

const res = (status, body = '', headers = {}) => ({
  status,
  headers: { get: name => headers[name.toLowerCase()] ?? null },
  text: async () => body,
})
const html = (body, headers = {}) => res(200, body, { 'content-type': 'text/html; charset=utf-8', ...headers })

function fakeSite(files) {
  const calls = []
  let inFlight = 0, widest = 0
  const fetchFn = async (url, init = {}) => {
    calls.push({ url, init })
    inFlight++
    widest = Math.max(widest, inFlight)
    await new Promise(r => setTimeout(r, 5))
    inFlight--
    const file = files[new URL(url).pathname]
    if (file instanceof Error) throw file
    return file ?? res(404)
  }
  return { fetchFn, calls, widest: () => widest }
}

const urlset = (...paths) => `<urlset>${paths.map(p => `<url><loc>https://socialmate.studio${p}</loc></url>`).join('')}</urlset>`

test('the crawl follows a sitemap index, keeps the sitemap order and visits each page once', async () => {
  const site = fakeSite({
    '/sitemap.xml': res(200, '<sitemapindex><sitemap><loc>https://socialmate.studio/sitemap-a.xml</loc></sitemap></sitemapindex>'),
    '/sitemap-a.xml': res(200, urlset('/', '/b', '/a', '/b')),
    '/': html(page({ title: 'Home', canonical: 'https://socialmate.studio/' })),
    '/a': html(page({ title: 'A' })),
    '/b': html(page({ title: 'B' })),
  })
  const results = await crawl('http://localhost:3000', { fetchFn: site.fetchFn, pauseMs: 0 })
  assert.deepEqual(results.map(r => r.url), ['http://localhost:3000/', 'http://localhost:3000/b', 'http://localhost:3000/a'])
  assert.deepEqual(results.map(r => r.title), ['Home', 'B', 'A'])
  assert.equal(site.calls.filter(c => c.url.endsWith('/b')).length, 1)
})

test('the crawl is a polite, read-only visitor', async () => {
  const site = fakeSite({
    '/sitemap.xml': res(200, urlset('/a', '/b', '/c', '/d', '/e', '/f', '/g', '/h')),
    ...Object.fromEntries(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map(p => [`/${p}`, html(page())])),
  })
  await crawl('https://socialmate.studio', { fetchFn: site.fetchFn, pauseMs: 0, concurrency: 3 })
  assert.equal(site.calls.length, 9)
  assert.ok(site.calls.every(c => c.init.method === undefined), 'GET only')
  assert.ok(site.calls.every(c => c.init.headers['user-agent'] === USER_AGENT), 'an honest user agent, sitemap included')
  assert.ok(site.calls.slice(1).every(c => c.init.redirect === 'manual'), 'a redirect is reported, not followed')
  assert.ok(site.widest() <= 3, `${site.widest()} requests at once`)
})

test('a redirect, an error, a missing page and a file that is not a page are each recorded as what they are', async () => {
  const site = fakeSite({
    '/sitemap.xml': res(200, urlset('/moved', '/boom', '/gone', '/feed', '/fine')),
    '/moved': res(308, '', { location: '/fine' }),
    '/boom': new Error('socket hang up'),
    '/feed': res(200, '<rss></rss>', { 'content-type': 'application/xml' }),
    '/fine': html(page(), { 'x-vercel-cache': 'HIT', 'x-robots-tag': 'noindex' }),
  })
  const r = await crawl('https://socialmate.studio', { fetchFn: site.fetchFn, pauseMs: 0 })
  assert.deepEqual(r.map(x => x.status), [308, 0, 404, 200, 200])
  assert.equal(r[0].location, '/fine')
  assert.match(r[1].error, /socket hang up/)
  assert.equal(r[3].title, undefined, 'a feed is not read as a page')
  assert.equal(r[4].cache, 'HIT')
  assert.equal(r[4].noindex, true, 'the header counts')
  const s = summarize(r)
  assert.deepEqual(paths(s.notOk), ['/moved', '/boom', '/gone'])
  assert.deepEqual(paths(s.pages), ['/fine'])
})

test('--limit stops after the first URLs, and a sitemap that cannot be read stops the crawl', async () => {
  const site = fakeSite({ '/sitemap.xml': res(200, urlset('/a', '/b', '/c')), '/a': html(page()), '/b': html(page()), '/c': html(page()) })
  assert.equal((await crawl('https://socialmate.studio', { fetchFn: site.fetchFn, pauseMs: 0, limit: 2 })).length, 2)
  await assert.rejects(crawl('https://socialmate.studio', { fetchFn: fakeSite({ '/sitemap.xml': res(500) }).fetchFn, pauseMs: 0 }), /sitemap\.xml answered 500/)
})

test('the script never sends anything but a GET, and exits 1 on a page that does not answer 200 and 2 when it cannot start', () => {
  const src = readFileSync(join(here, 'crawl-site.mjs'), 'utf8')
  assert.doesNotMatch(src, /method\s*:/, 'no request sets a method')
  assert.doesNotMatch(src, /body\s*:\s*(JSON|['"`])/, 'no request sends a body')
  assert.match(src, /return s\.notOk\.length \? 1 : 0/)
  assert.match(src, /Could not read the sitemap[\s\S]{0,60}return 2/)
  assert.doesNotMatch(src.replace(/\/\/.*$/gm, ''), /process\.exit\(/, 'a long report is not cut short by process.exit()')
})
