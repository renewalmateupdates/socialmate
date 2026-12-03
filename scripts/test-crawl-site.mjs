#!/usr/bin/env node
/**
 * Tests for scripts/crawl-site.mjs (no network: the crawl runs against a fake site).
 *
 * The crawl reads every sitemap URL the way a visitor does. These check what it reads
 * (title, canonical, description, headings, visible text, structured data and share
 * tags), what it calls wrong, and that it stays a polite, read-only visitor: GET only, an
 * honest user agent, a few pages at a time.
 *
 *   node scripts/test-crawl-site.mjs
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  USER_AGENT, SMELLS, SCHEMA_PROBLEMS, KNOWN_ON_PURPOSE, DESCRIPTION_MIN, DESCRIPTION_MAX,
  decodeEntities, visibleText, isoTime, metaContent, readStructured, readPage, sitemapLocs, rewriteToBase,
  summarize, crawl, checkShareImages,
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

// ── Structured data and share tags ───────────────────────────────────────────

const ld = block => `<script type="application/ld+json">${typeof block === 'string' ? block : JSON.stringify(block)}</script>`
const article = (o = {}) => ({ '@context': 'https://schema.org', '@type': 'Article', headline: 'A headline', description: 'A description.', datePublished: '2026-03-01', ...o })
const faq = (...pairs) => ({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: pairs.map(([name, text]) => ({ '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text } })) })
const NOW = Date.parse('2026-12-02T12:00:00Z')
const structured = (...blocks) => readStructured(page({ head: blocks.map(ld).join('') }), { now: NOW })

// Each problem, with a block that has it and a near miss that does not.
const SCHEMA_EXAMPLES = {
  'json-ld-unparseable': ['{"@type": "Article",}', article()],
  'article-no-headline': [article({ headline: '  ' }), article()],
  'article-no-description': [article({ description: '' }), article()],
  'article-no-date': [article({ datePublished: undefined }), article()],
  'article-date-unreadable': [article({ datePublished: 'Mar 1, 2026' }), article({ datePublished: '2026-03-01T12:30:00.000Z' })],
  'article-date-in-future': [article({ datePublished: '2026-12-05' }), article({ datePublished: '2026-12-03T10:00:00Z' })],
  'faq-no-questions': [{ '@type': 'FAQPage', mainEntity: [] }, faq(['What?', 'This.'])],
  'faq-blank-question': [faq(['', 'This.']), faq(['What?', 'This.'])],
  'faq-blank-answer': [faq(['What?', '  ']), faq(['What?', 'This.'])],
  'faq-markdown': [faq(['What?', 'See **this** now']), faq(['What is <t:1700000000>?', 'It shows <t:1700000000:R> in Discord.'])],
}

test('every structured-data problem fires alone on its example and stays quiet on a near miss', () => {
  assert.deepEqual(Object.keys(SCHEMA_EXAMPLES).sort(), SCHEMA_PROBLEMS.slice().sort(), 'a new problem needs an example here')
  for (const [name, [bad, fine]] of Object.entries(SCHEMA_EXAMPLES)) {
    assert.deepEqual(structured(bad).schema, [name], `${name} should fire, and only it`)
    assert.deepEqual(structured(fine).schema, [], `${name} should not fire on a near miss`)
  }
})

test('an Article inside a @graph or typed BlogPosting is held to the same fields; a FAQ answer can be a list', () => {
  assert.deepEqual(structured({ '@context': 'https://schema.org', '@graph': [article({ datePublished: undefined })] }).schema, ['article-no-date'])
  assert.deepEqual(structured(article({ '@type': 'BlogPosting', description: '' })).schema, ['article-no-description'])
  assert.deepEqual(structured({ '@type': 'FAQPage', mainEntity: { '@type': 'Question', name: 'What?', acceptedAnswer: [{ '@type': 'Answer', text: 'This.' }] } }).schema, [])
  assert.deepEqual(structured({ '@type': 'WebPage', name: 'No date is asked of a page that is not an article' }).schema, [])
})

test('several problems on one page come out in the order the list names them, not the order they were found', () => {
  const r = structured('{', article({ headline: '', datePublished: 'soon' }), faq(['', '']))
  assert.deepEqual(r.schema, SCHEMA_PROBLEMS.filter(p => ['json-ld-unparseable', 'article-no-headline', 'article-date-unreadable', 'faq-blank-question', 'faq-blank-answer'].includes(p)))
})

test('a page lists the types its structured data declares, whether in one block, a list or a @graph', () => {
  const r = structured(article(), faq(['What?', 'This.']), { '@context': 'https://schema.org', '@graph': [{ '@type': 'BreadcrumbList' }, { '@type': ['WebPage', 'CollectionPage'] }] })
  assert.equal(r.jsonLd, 3)
  assert.deepEqual(r.schemaTypes, ['Article', 'BreadcrumbList', 'CollectionPage', 'FAQPage', 'WebPage'])
  assert.deepEqual(r.schema, [])
  assert.deepEqual(readStructured(page()), { jsonLd: 0, schemaTypes: [], schema: [] }, 'no block at all')
  assert.equal(structured('{ not json').jsonLd, 1, 'a block that does not parse is still a block')
})

test('a date is readable only when it is ISO 8601 and a real day', () => {
  assert.equal(isoTime('2026-03-01'), Date.UTC(2026, 2, 1))
  assert.equal(isoTime(' 2026-03-01T12:30:00.000Z '), Date.UTC(2026, 2, 1, 12, 30))
  assert.equal(isoTime('2026-03-01T12:30:00+02:00'), Date.UTC(2026, 2, 1, 10, 30))
  // Date.parse alone takes "Mar 1, 2026" and rolls "2026-02-30" over to March.
  for (const bad of ['Mar 1, 2026', '2026-02-30', '2026-13-01', '2026-3-1', '2026-03-01T25:00:00Z', '', '2026', null, undefined, 20260301]) {
    assert.ok(Number.isNaN(isoTime(bad)), `${String(bad)} is not a date`)
  }
})

test('share tags are read in either attribute order, and a sub-property is not taken for the image', () => {
  const head = [
    '<meta property="og:image:width" content="1270"/>',
    '<meta content="https://socialmate.studio/og-image.png" property="og:image"/>',
    `<meta name='twitter:image' content='https://socialmate.studio/t.png'>`,
  ].join('')
  const r = readPage(page({ head }))
  assert.equal(r.ogImage, 'https://socialmate.studio/og-image.png')
  assert.equal(r.twitterImage, 'https://socialmate.studio/t.png')
  const bare = readPage(page({ head: '<meta property="og:image:width" content="1270"/><meta property="og:title" content="x"/>' }))
  assert.equal(bare.ogImage, '', 'a width is not an image')
  assert.equal(bare.twitterImage, '')
  assert.equal(metaContent('<meta property="og:image" content="https://x.test/a.png?a=1&amp;b=2"/>', 'og:image'), 'https://x.test/a.png?a=1&b=2')
  assert.equal(metaContent('<meta property="og:image"/>', 'og:image'), '', 'a tag with no content')
})

test("a page's share text and address are read from its tags, in either attribute order", () => {
  const head = [
    '<meta property="og:title" content="Buffer &amp; us"/>',
    '<meta content="One line" property="og:description"/>',
    '<meta property="og:url" content="https://socialmate.studio/vs/buffer"/>',
    `<meta name='twitter:title' content='X title'>`,
    '<meta name="twitter:description" content="X line"/>',
  ].join('')
  const r = readPage(page({ head }))
  assert.deepEqual([r.ogTitle, r.ogDescription, r.ogUrl, r.twitterTitle, r.twitterDescription],
    ['Buffer & us', 'One line', 'https://socialmate.studio/vs/buffer', 'X title', 'X line'])
  const bare = readPage(page())
  assert.deepEqual([bare.ogTitle, bare.ogDescription, bare.ogUrl, bare.twitterTitle, bare.twitterDescription], ['', '', '', '', ''])
})

test('the sitemap is read with its entities decoded, and moved onto the origin being crawled', () => {
  assert.deepEqual(sitemapLocs('<urlset><url><loc>https://socialmate.studio/a?x=1&amp;y=2</loc></url><url><loc> https://socialmate.studio/b </loc></url></urlset>'),
    ['https://socialmate.studio/a?x=1&y=2', 'https://socialmate.studio/b'])
  assert.equal(rewriteToBase('https://socialmate.studio/blog/x?page=2', 'http://localhost:3000'), 'http://localhost:3000/blog/x?page=2')
  assert.equal(rewriteToBase('https://socialmate.studio/', 'http://localhost:3000/'), 'http://localhost:3000/')
})

const rec = (path, o = {}) => ({
  url: `https://socialmate.studio${path}`, status: 200, ms: 200, title: `Title ${path}`, titleCount: 1,
  canonical: `https://socialmate.studio${path}`, noindex: false, descLen: 120, h1: 1, textLen: 2000, smells: [],
  ogImage: 'https://socialmate.studio/og-image.png', twitterImage: 'https://socialmate.studio/og-image.png',
  ogTitle: `Card ${path}`, ogDescription: `Text ${path}`, ogUrl: `https://socialmate.studio${path}`,
  twitterTitle: `Card ${path}`, twitterDescription: `Text ${path}`,
  jsonLd: 3, schemaTypes: ['Organization'], schema: [], ...o,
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

test('pages with no JSON-LD, a broken block or no share image are listed, and the types are counted', () => {
  const s = summarize([
    rec('/ok', { schemaTypes: ['Article', 'Organization'] }),
    rec('/bare', { jsonLd: 0, schemaTypes: [] }),
    rec('/broken', { schema: ['article-no-date'], schemaTypes: ['Article'] }),
    rec('/no-og', { ogImage: '' }),
    rec('/no-twitter', { twitterImage: '' }),
    { url: 'https://socialmate.studio/gone', status: 404, ms: 50 },
  ])
  assert.deepEqual(paths(s.noJsonLd), ['/bare'])
  assert.deepEqual(paths(s.schemaBroken), ['/broken'])
  assert.deepEqual(paths(s.noOgImage), ['/no-og'])
  assert.deepEqual(paths(s.noTwitterImage), ['/no-twitter'])
  assert.deepEqual(s.schemaTypeCounts, [['Organization', 3], ['Article', 2]], 'most common first; a page that did not answer is not counted')
})

test("a page shared under the home page's words or address is listed, and a page with its own is not", () => {
  const generic = { ogTitle: 'Home card', twitterTitle: 'Home card', ogDescription: 'Home text', twitterDescription: 'Home text' }
  const s = summarize([
    rec('/', { title: 'Home page', ...generic, ogUrl: 'https://socialmate.studio' }),
    rec('/fine'),
    rec('/x-title', { twitterTitle: 'Home card' }),
    rec('/x-text', { twitterDescription: 'Home text' }),
    rec('/x-shorter', { twitterDescription: 'Text /x-shorter, cut for X' }),
    rec('/generic', { ...generic }),
    rec('/de', { title: 'Home page', ...generic, canonical: 'https://socialmate.studio', ogUrl: 'https://socialmate.studio' }),
    rec('/wrong-url', { ogUrl: 'https://socialmate.studio' }),
    rec('/other-origin', { ogUrl: 'http://localhost:3000/other-origin' }),
    rec('/no-url', { ogUrl: '' }),
    rec('/slash', { ogUrl: 'https://socialmate.studio/slash/' }),
    { url: 'https://socialmate.studio/gone', status: 404, ms: 50 },
  ])
  assert.deepEqual(paths(s.xCardLeaks), ['/x-title', '/x-text'], 'the home words on X over a page with its own; shorter text of its own is fine')
  assert.deepEqual(paths(s.shareCardGeneric), ['/generic'], 'the home title over a page with its own; a translation of the home page is the home page')
  assert.deepEqual(paths(s.ogUrlElsewhere), ['/wrong-url'], 'compared by path: another origin, a trailing slash or no og:url is not another page')
})

test('with no home page in the crawl there is nothing to compare a share card to', () => {
  const s = summarize([rec('/a', { twitterTitle: 'Same everywhere', ogTitle: 'Card /a' }), rec('/b', { twitterTitle: 'Same everywhere', ogTitle: 'Card /b' })])
  assert.deepEqual([s.xCardLeaks, s.shareCardGeneric], [[], []])
})

// ── The crawl, against a fake site ────────────────────────────────────────────

const res = (status, body = '', headers = {}) => ({
  status,
  headers: { get: name => headers[name.toLowerCase()] ?? null },
  text: async () => body,
  arrayBuffer: async () => new TextEncoder().encode(body).buffer,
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

test("the crawl records each page's share tags and structured data", async () => {
  const shared = '<meta property="og:image" content="https://socialmate.studio/og-image.png"/><meta name="twitter:image" content="https://socialmate.studio/og-image.png"/>'
  const site = fakeSite({
    '/sitemap.xml': res(200, urlset('/post', '/plain')),
    '/post': html(page({ head: shared + ld(article({ datePublished: undefined })) })),
    '/plain': html(page()),
  })
  const r = await crawl('https://socialmate.studio', { fetchFn: site.fetchFn, pauseMs: 0 })
  assert.equal(r[0].ogImage, 'https://socialmate.studio/og-image.png')
  assert.equal(r[0].twitterImage, 'https://socialmate.studio/og-image.png')
  assert.deepEqual(r[0].schema, ['article-no-date'])
  assert.deepEqual(r[0].schemaTypes, ['Article'])
  assert.equal(r[1].ogImage, '')
  assert.equal(r[1].jsonLd, 0)
  const s = summarize(r)
  assert.deepEqual(paths(s.noOgImage), ['/plain'])
  assert.deepEqual(paths(s.noJsonLd), ['/plain'])
  assert.deepEqual(paths(s.schemaBroken), ['/post'])
})

const png = (body = 'PNGDATA') => res(200, body, { 'content-type': 'image/png' })

test('each distinct share image is asked for once, and one that does not answer as an image is reported', async () => {
  const site = fakeSite({
    '/og-image.png': png(),
    '/missing.png': res(404),
    '/page.png': html('<html>not an image</html>'),
    '/empty.png': png(''),
    '/boom.png': new Error('socket hang up'),
    '/untyped.png': res(200, 'DATA'),
  })
  const both = address => ({ ogImage: address, twitterImage: address })
  const results = [
    rec('/a', both('https://socialmate.studio/og-image.png')),
    rec('/b', both('https://socialmate.studio/og-image.png')),
    rec('/c', { ogImage: 'https://socialmate.studio/missing.png', twitterImage: 'https://socialmate.studio/og-image.png' }),
    rec('/d', both('https://socialmate.studio/page.png')),
    rec('/e', both('https://socialmate.studio/empty.png')),
    rec('/f', both('https://socialmate.studio/boom.png')),
    rec('/g', both('https://socialmate.studio/untyped.png')),
    rec('/h', both('')),
    { url: 'https://socialmate.studio/gone', status: 404, ms: 5 },
  ]
  const { checked, skipped } = await checkShareImages(results, 'https://socialmate.studio', { fetchFn: site.fetchFn })
  const by = Object.fromEntries(checked.map(i => [new URL(i.address).pathname, i]))
  assert.equal(skipped, 0)
  assert.equal(site.calls.length, 6, 'one request for each distinct image, none for a page with no image')
  assert.equal(by['/og-image.png'].problem, '')
  assert.equal(by['/og-image.png'].bytes, 7)
  assert.equal(by['/og-image.png'].pages, 3, 'counted by pages, not by tags')
  assert.equal(by['/missing.png'].problem, 'answered 404')
  assert.match(by['/page.png'].problem, /answered 200 as text\/html.*not an image/)
  assert.match(by['/empty.png'].problem, /empty file/)
  assert.match(by['/boom.png'].problem, /no answer: socket hang up/)
  assert.match(by['/untyped.png'].problem, /no content type/)
  assert.ok(site.calls.every(c => c.init.method === undefined), 'GET only')
  assert.ok(site.calls.every(c => c.init.headers['user-agent'] === USER_AGENT), 'an honest user agent')
})

test("this site's own image is asked for on the origin being crawled, another host's as written, and no more than the limit", async () => {
  const site = fakeSite({ '/og-image.png': png(), '/local.png': png(), '/cdn.png': png(), '/1.png': png(), '/2.png': png(), '/3.png': png() })
  const results = [
    rec('/a', { ogImage: 'https://socialmate.studio/og-image.png', twitterImage: 'http://localhost:3000/local.png' }),
    rec('/b', { ogImage: 'https://cdn.example.com/cdn.png', twitterImage: 'https://cdn.example.com/cdn.png' }),
  ]
  const own = await checkShareImages(results, 'http://localhost:3111', { fetchFn: site.fetchFn })
  assert.deepEqual(site.calls.map(c => c.url), ['http://localhost:3111/og-image.png', 'http://localhost:3111/local.png', 'https://cdn.example.com/cdn.png'])
  assert.deepEqual(own.checked.map(i => i.problem), ['', '', ''])

  const many = ['1', '2', '3'].map(n => rec(`/p${n}`, { ogImage: `https://socialmate.studio/${n}.png`, twitterImage: `https://socialmate.studio/${n}.png` }))
  const capped = await checkShareImages(many, 'https://socialmate.studio', { fetchFn: fakeSite({ '/1.png': png(), '/2.png': png(), '/3.png': png() }).fetchFn, max: 2 })
  assert.equal(capped.checked.length, 2)
  assert.equal(capped.skipped, 1)
})

test('an image address that is not a full web address is reported without a request', async () => {
  const site = fakeSite({ '/og-image.png': png() })
  const { checked } = await checkShareImages([rec('/a', { ogImage: '/og-image.png', twitterImage: '/og-image.png' })], 'https://socialmate.studio', { fetchFn: site.fetchFn })
  assert.equal(checked.length, 1)
  assert.equal(checked[0].problem, 'not a full web address')
  assert.equal(site.calls.length, 0)
})

test('the script never sends anything but a GET, and exits 1 on a page that does not answer 200 and 2 when it cannot start', () => {
  const src = readFileSync(join(here, 'crawl-site.mjs'), 'utf8')
  assert.doesNotMatch(src, /method\s*:/, 'no request sets a method')
  assert.doesNotMatch(src, /body\s*:\s*(JSON|['"`])/, 'no request sends a body')
  assert.match(src, /return s\.notOk\.length \? 1 : 0/)
  assert.match(src, /Could not read the sitemap[\s\S]{0,60}return 2/)
  assert.doesNotMatch(src.replace(/\/\/.*$/gm, ''), /process\.exit\(/, 'a long report is not cut short by process.exit()')
})
