#!/usr/bin/env node
/**
 * A logged-out crawl of every URL in the public sitemap, read the way a visitor and a
 * search engine read it: not only "does it answer 200" but "does the page read right".
 *
 * Why it exists. A page can answer 200 and still be wrong, and nothing else here sees
 * it. On Nov 27, 2026, 200 blog posts printed their <h2> and <p> tags (#844), and on
 * Dec 2 another 371 printed **bold**, ### headings and [links](/x) (#876). Both passed
 * every status-code crawl and the claims check, because neither reads the page. The
 * crawl that found the second also found 24 posts whose meta description was a
 * one-line tagline (#878) and a page with no canonical. So this reads each page's title,
 * canonical, robots tag, meta description, <h1> count and visible text, and lists what
 * looks wrong.
 *
 * It also reads what a page's text does not show: the structured data a search or answer
 * engine uses (every JSON-LD block must parse, an Article needs its headline, description
 * and a real ISO date, a FAQPage its questions and answers) and the tags a link preview
 * uses (og:image and twitter:image, then one request for each distinct image to see that
 * it answers as an image). #881 and #882 came from reading these by hand: all 702 blog
 * Articles had no date and 167 pages were shared as a bare link, and every one answered 200.
 * The same tags are read for their text and address: #884 found 138 pages whose card on X
 * carried the layout's title under their own picture, and 11 public pages that shared as
 * the home page (its title, its description and its address).
 *
 * Read-only and polite: GET requests only, five at a time with a short pause, an honest
 * user agent. About 900 pages take two or three minutes, most from Vercel's cache.
 *
 *   node scripts/crawl-site.mjs                               # the live site
 *   node scripts/crawl-site.mjs --base http://localhost:3000  # a local `npm run build && npm start`
 *   node scripts/crawl-site.mjs --json crawl.json             # also keep every page's record
 *   node scripts/crawl-site.mjs --limit 50                    # only the first 50 sitemap URLs
 *
 * Exit code: 1 when a sitemap URL does not answer 200 (a phantom page), 2 when the
 * sitemap cannot be read, else 0. Everything else is a lead to read, not a verdict (the
 * structured-data and share-image lists included): the "reads wrong" list is a set of
 * patterns, and KNOWN_ON_PURPOSE names the few pages that match one on purpose (a title
 * that says "Under $5/Month", a post that shows Discord's **bold** syntax as an example).
 */
import { writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

export const SITE = 'https://socialmate.studio'
export const USER_AGENT = 'SocialMateSiteCheck/1.0 (+own-site health check)'
/** A meta description under this reads as a tagline in a result (Google tends to write its own). */
export const DESCRIPTION_MIN = 70
/** Over this, a result cuts it off mid-sentence. */
export const DESCRIPTION_MAX = 200
/** Visible text under this many characters is a thin page. */
export const THIN_TEXT = 600
export const SLOW_MS = 4000
const TIMEOUT_MS = 25000

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }

/** One pass, so "&amp;lt;" becomes "&lt;" and not "<". An entity it does not know is left as written. */
export function decodeEntities(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, body) => {
    if (body[0] === '#') {
      const code = body[1].toLowerCase() === 'x' ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10)
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole
    }
    return NAMED[body.toLowerCase()] ?? whole
  })
}

/**
 * The text a visitor sees: no scripts, styles, comments or tags. Entities are left as
 * written on purpose, so a page that prints the characters "<h2>" shows up as "&lt;h2&gt;".
 */
export function visibleText(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
}

/** Patterns that mean a page reads wrong: markup or a bug showing through, or a retired price. */
export const SMELLS = [
  ['escaped-html-tag', /&lt;\/?(h[1-6]|p|ul|ol|li|div|span|a|br|strong|em|table|tr|td)\b/i],
  ['undefined', /\bundefined\b/],
  ['NaN', /\bNaN\b/],
  ['object-object', /\[object Object\]/],
  ['template-braces', /\{\{[^}]{1,40}\}\}/],
  ['markdown-bold', /\*\*[A-Za-z][^*]{2,60}\*\*/],
  ['markdown-link', /\]\((\/|https?:)[^)]{2,80}\)/],
  ['markdown-heading', /(^|\s)#{2,3} [A-Z][a-z]+/],
  ['lorem', /lorem ipsum/i],
  ['old-price-pro5', /\bPro\b[^.$]{0,25}\$5(\.00)?\s*(\/|per)\s*(mo|month)/i],
  ['old-price-agency20', /\bAgency\b[^.$]{0,25}\$20(\.00)?\s*(\/|per)\s*(mo|month)/i],
]

/** "<smell> <path>" for the pages that match a pattern on purpose, with why. Checked Dec 2, 2026. */
export const KNOWN_ON_PURPOSE = {
  'old-price-pro5 /blog': 'the card for "How to Get SocialMate Pro for Under $5/Month in Your First Year"',
  'old-price-pro5 /blog/socialmate-under-4-dollars-month': 'its title says "Under $5/Month"',
  'template-braces /hermes': 'names {{FirstName}} as what a HERMES message is not',
  'template-braces /blog/rss-to-social-media-automation': 'a posting-template example',
  'markdown-bold /blog/discord-announcement-scheduling-bots': "shows Discord's **bold** syntax as an example",
}

// ── Structured data and share tags ───────────────────────────────────────────

/** What a page's JSON-LD can be wrong about, in the order the crawl lists them. Each has an example in the tests. */
export const SCHEMA_PROBLEMS = [
  'json-ld-unparseable',
  'article-no-headline',
  'article-no-description',
  'article-no-date',
  'article-date-unreadable',
  'article-date-in-future',
  'faq-no-questions',
  'faq-blank-question',
  'faq-blank-answer',
  'faq-markdown',
]

const ARTICLE_TYPES = new Set(['Article', 'BlogPosting', 'NewsArticle', 'TechArticle'])
/** A date more than a day ahead is a typo or a draft, not a clock that is a few hours off. */
const FUTURE_SLACK_MS = 24 * 60 * 60 * 1000
/** Markdown showing through in a FAQ: the same three patterns the page text is held to. Text such as Discord's <t:123> is not markdown. */
const MARKDOWN = SMELLS.filter(([name]) => name.startsWith('markdown-'))
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/

/**
 * Milliseconds for an ISO 8601 date, or date and time, that is a real day on the calendar;
 * NaN for anything else ("Mar 1, 2026", "2026-02-30", a number). Date.parse alone takes the
 * first two and rolls the third over to March, and a search engine wants ISO 8601.
 */
export function isoTime(value) {
  const text = typeof value === 'string' ? value.trim() : ''
  const m = ISO_DATE.exec(text)
  if (!m) return NaN
  const [year, month, day] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const real = new Date(Date.UTC(year, month - 1, day))
  if (real.getUTCFullYear() !== year || real.getUTCMonth() !== month - 1 || real.getUTCDate() !== day) return NaN
  return Date.parse(text)
}

/** The `content` of the first <meta> whose property or name is `key` ("og:image"), decoded; empty when there is none. */
export function metaContent(html, key) {
  for (const [tag] of html.matchAll(/<meta\s[^>]*>/gi)) {
    const named = /\b(?:property|name)=(?:"([^"]*)"|'([^']*)')/i.exec(tag)
    if ((named?.[1] ?? named?.[2] ?? '').toLowerCase() !== key) continue
    const content = /\bcontent=(?:"([^"]*)"|'([^']*)')/i.exec(tag)
    return decodeEntities((content?.[1] ?? content?.[2] ?? '').trim())
  }
  return ''
}

/** A page's JSON-LD blocks, parsed. `unparseable` counts the ones that are not valid JSON, which an engine drops whole. */
export function jsonLdBlocks(html) {
  const blocks = []
  let unparseable = 0
  for (const m of html.matchAll(/<script\b[^>]*\btype=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try { blocks.push(JSON.parse(m[1])) } catch { unparseable++ }
  }
  return { blocks, unparseable }
}

/** Every object in the blocks: a block is one object, a list of them, or a @graph. */
function schemaNodes(blocks) {
  const nodes = []
  const add = n => {
    if (Array.isArray(n)) n.forEach(add)
    else if (n && typeof n === 'object') { nodes.push(n); add(n['@graph']) }
  }
  blocks.forEach(add)
  return nodes
}

const typesOf = node => [].concat(node['@type'] ?? []).map(String)
const isBlank = v => typeof v !== 'string' || !v.trim()
const isMissing = v => v === undefined || v === null || v === ''

/** What a search or answer engine reads from a page's JSON-LD. `now` is for tests. */
export function readStructured(html, { now = Date.now() } = {}) {
  const { blocks, unparseable } = jsonLdBlocks(html)
  const nodes = schemaNodes(blocks)
  const found = new Set(unparseable ? ['json-ld-unparseable'] : [])
  for (const node of nodes) {
    const types = typesOf(node)
    if (types.some(t => ARTICLE_TYPES.has(t))) {
      if (isBlank(node.headline)) found.add('article-no-headline')
      if (isBlank(node.description)) found.add('article-no-description')
      if (isMissing(node.datePublished)) found.add('article-no-date')
      else {
        const t = isoTime(node.datePublished)
        if (Number.isNaN(t)) found.add('article-date-unreadable')
        else if (t > now + FUTURE_SLACK_MS) found.add('article-date-in-future')
      }
    }
    if (types.includes('FAQPage')) {
      const questions = [].concat(node.mainEntity ?? []).filter(q => q && typeof q === 'object')
      if (!questions.length) found.add('faq-no-questions')
      for (const q of questions) {
        const answer = [].concat(q.acceptedAnswer ?? [])[0]?.text
        if (isBlank(q.name)) found.add('faq-blank-question')
        if (isBlank(answer)) found.add('faq-blank-answer')
        const said = [q.name, answer].filter(v => typeof v === 'string').join(' ')
        if (MARKDOWN.some(([, re]) => re.test(said))) found.add('faq-markdown')
      }
    }
  }
  return {
    jsonLd: blocks.length + unparseable,
    schemaTypes: Array.from(new Set(nodes.flatMap(typesOf))).sort(),
    schema: SCHEMA_PROBLEMS.filter(p => found.has(p)),
  }
}

/** What one page looks like to a crawler. `xRobotsTag` is the response header of that name. */
export function readPage(html, { xRobotsTag = '' } = {}) {
  const titles = Array.from(html.matchAll(/<title[^>]*>([\s\S]*?)<\/title>/gi), m => decodeEntities(m[1].trim()))
  const canonicalTag = /<link[^>]+rel=["']canonical["'][^>]*>/i.exec(html)?.[0] ?? ''
  const robots = Array.from(html.matchAll(/<meta[^>]+name=["']robots["'][^>]*>/gi), m => m[0]).join(' ')
  const descriptionTag = /<meta[^>]+name=["']description["'][^>]*>/i.exec(html)?.[0] ?? ''
  const content = /content=(?:"([^"]*)"|'([^']*)')/i.exec(descriptionTag)
  const text = visibleText(html)
  return {
    title: titles[0] ?? '',
    titleCount: titles.length,
    canonical: /href=["']([^"']+)["']/i.exec(canonicalTag)?.[1] ?? '',
    noindex: /noindex/i.test(robots) || /noindex/i.test(xRobotsTag),
    // Measured as a reader sees it: "Here&#x27;s" is six characters, not eleven.
    descLen: decodeEntities((content?.[1] ?? content?.[2] ?? '').trim()).length,
    h1: (html.match(/<h1[\s>]/gi) ?? []).length,
    textLen: text.length,
    smells: SMELLS.filter(([, re]) => re.test(text)).map(([name]) => name),
    ogImage: metaContent(html, 'og:image'),
    twitterImage: metaContent(html, 'twitter:image'),
    ogTitle: metaContent(html, 'og:title'),
    ogDescription: metaContent(html, 'og:description'),
    ogUrl: metaContent(html, 'og:url'),
    twitterTitle: metaContent(html, 'twitter:title'),
    twitterDescription: metaContent(html, 'twitter:description'),
    ...readStructured(html),
  }
}

export function sitemapLocs(xml) {
  return Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g), m => decodeEntities(m[1].trim()))
}

/** The sitemap lists production addresses; crawling a local build wants the same paths on its own origin. */
export function rewriteToBase(url, base) {
  const u = new URL(url)
  return base.replace(/\/$/, '') + u.pathname + u.search
}

async function sitemapUrls(base, fetchFn) {
  const get = async url => {
    const r = await fetchFn(url, { headers: { 'user-agent': USER_AGENT } })
    if (r.status !== 200) throw new Error(`${url} answered ${r.status}`)
    return r.text()
  }
  let locs = sitemapLocs(await get(`${base}/sitemap.xml`))
  // A sitemap index lists more sitemaps; follow them one level down.
  if (locs.some(u => u.endsWith('.xml'))) {
    const all = []
    for (const u of locs) {
      if (u.endsWith('.xml')) all.push(...sitemapLocs(await get(rewriteToBase(u, base))))
      else all.push(u)
    }
    locs = all
  }
  return Array.from(new Set(locs.map(u => rewriteToBase(u, base))))
}

async function fetchOne(url, fetchFn) {
  const t0 = Date.now()
  const abort = new AbortController()
  const clock = setTimeout(() => abort.abort(), TIMEOUT_MS)
  try {
    const r = await fetchFn(url, { redirect: 'manual', headers: { 'user-agent': USER_AGENT, accept: 'text/html' }, signal: abort.signal })
    const rec = { url, status: r.status, cache: r.headers.get('x-vercel-cache') ?? undefined }
    const location = r.headers.get('location')
    if (location) rec.location = location
    if (r.status === 200 && (r.headers.get('content-type') ?? '').includes('text/html')) {
      const html = await r.text()
      rec.bytes = html.length
      Object.assign(rec, readPage(html, { xRobotsTag: r.headers.get('x-robots-tag') ?? '' }))
    }
    rec.ms = Date.now() - t0
    return rec
  } catch (e) {
    return { url, status: 0, error: String(e?.message ?? e).slice(0, 80), ms: Date.now() - t0 }
  } finally {
    clearTimeout(clock)
  }
}

/** Reads the sitemap at `base`, then every URL in it. `fetchFn` is for tests. */
export async function crawl(base, { fetchFn = fetch, limit = Infinity, concurrency = 5, pauseMs = 60, onProgress = () => {} } = {}) {
  const urls = (await sitemapUrls(base, fetchFn)).slice(0, limit)
  const results = new Array(urls.length)
  let next = 0
  async function worker() {
    while (next < urls.length) {
      const i = next++
      results[i] = await fetchOne(urls[i], fetchFn)
      onProgress(i + 1, urls.length)
      if (pauseMs) await new Promise(r => setTimeout(r, pauseMs))
    }
  }
  await Promise.all(Array.from({ length: concurrency }, worker))
  return results
}

async function askForImage(url, fetchFn) {
  const abort = new AbortController()
  const clock = setTimeout(() => abort.abort(), TIMEOUT_MS)
  try {
    // A preview follows a redirect, so this does too: what matters is what finally answers.
    const r = await fetchFn(url, { headers: { 'user-agent': USER_AGENT, accept: 'image/*' }, signal: abort.signal })
    const type = r.headers.get('content-type') ?? ''
    const bytes = r.status === 200 ? (await r.arrayBuffer()).byteLength : 0
    const problem = r.status !== 200 ? `answered ${r.status}`
      : !/^image\//i.test(type) ? `answered 200 as ${type || 'no content type'}, not an image`
      : bytes === 0 ? 'answered 200 with an empty file'
      : ''
    return { status: r.status, type, bytes, problem }
  } catch (e) {
    return { status: 0, type: '', bytes: 0, problem: `no answer: ${String(e?.message ?? e).slice(0, 60)}` }
  } finally {
    clearTimeout(clock)
  }
}

/**
 * Asks once for each distinct share image the pages name (og:image and twitter:image), at most `max`.
 * A page whose preview image answers 404, or answers with a web page, is shared as a bare link
 * just like one with no tag. This site's own address is asked on `base`, so a local build checks its own file.
 */
export async function checkShareImages(results, base, { fetchFn = fetch, max = 20 } = {}) {
  const named = new Map()
  for (const r of results) {
    for (const address of new Set([r.ogImage, r.twitterImage])) {
      if (address) named.set(address, (named.get(address) ?? 0) + 1)
    }
  }
  const mine = new Set([new URL(SITE).origin, new URL(base).origin])
  const all = Array.from(named)
  const checked = []
  for (const [address, pages] of all.slice(0, max)) {
    let url
    try { url = new URL(address) } catch { checked.push({ address, pages, status: 0, type: '', bytes: 0, problem: 'not a full web address' }); continue }
    const ours = mine.has(url.origin) || /^(localhost|127\.0\.0\.1)$/.test(url.hostname)
    checked.push({ address, pages, ...await askForImage(ours ? rewriteToBase(address, base) : address, fetchFn) })
  }
  return { checked, skipped: Math.max(0, all.length - max) }
}

/** Sorts the records into the lists worth reading. */
export function summarize(results) {
  const pathOf = r => new URL(r.url).pathname
  const norm = u => u.replace(/\/$/, '')
  // A page's canonical is always the production address, even when the crawl is of a local build.
  const expectedCanonical = r => SITE + pathOf(r) + new URL(r.url).search
  const pages = results.filter(r => r.status === 200 && r.title !== undefined)
  const titleCounts = new Map()
  for (const r of pages) titleCounts.set(r.title, (titleCounts.get(r.title) ?? 0) + 1)
  const typeCounts = new Map()
  for (const r of pages) for (const type of r.schemaTypes) typeCounts.set(type, (typeCounts.get(type) ?? 0) + 1)
  // A layout hands every page that says nothing of its own the home page's share text, so
  // the home page's text is what to look for on a page that has text of its own.
  const home = pages.find(r => pathOf(r) === '/')
  const leaksHome = (r, x, og) => Boolean(home && home[x] && r[x] === home[x] && r[og] && r[og] !== home[x])
  // Paths, not whole addresses: a local build's og:url names its own origin, its canonical the live one.
  const addressPath = u => { try { return norm(new URL(u).pathname) } catch { return norm(u) } }
  const smelly = pages.filter(r => r.smells.length)
  const known = [], unknown = []
  for (const r of smelly) {
    const own = r.smells.filter(s => !(`${s} ${pathOf(r)}` in KNOWN_ON_PURPOSE))
    if (own.length) unknown.push({ ...r, smells: own })
    if (own.length < r.smells.length) known.push(r)
  }
  return {
    pages,
    notOk: results.filter(r => r.status !== 200),
    noTitle: pages.filter(r => !r.title),
    multiTitle: pages.filter(r => r.titleCount > 1),
    noCanonical: pages.filter(r => !r.canonical),
    canonicalDiffers: pages.filter(r => r.canonical && norm(r.canonical) !== norm(expectedCanonical(r))),
    noindexed: pages.filter(r => r.noindex),
    shortDescription: pages.filter(r => r.descLen < DESCRIPTION_MIN),
    longDescription: pages.filter(r => r.descLen > DESCRIPTION_MAX),
    h1NotOne: pages.filter(r => r.h1 !== 1),
    thin: pages.filter(r => r.textLen < THIN_TEXT),
    noJsonLd: pages.filter(r => r.jsonLd === 0),
    schemaBroken: pages.filter(r => r.schema.length),
    schemaTypeCounts: Array.from(typeCounts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])),
    noOgImage: pages.filter(r => !r.ogImage),
    noTwitterImage: pages.filter(r => !r.twitterImage),
    // The card on X says the home page's words (title or description) over a page that has its own.
    xCardLeaks: pages.filter(r => leaksHome(r, 'twitterTitle', 'ogTitle') || leaksHome(r, 'twitterDescription', 'ogDescription')),
    // The link preview is the home page's, though the page has a title of its own.
    shareCardGeneric: pages.filter(r => home && r.ogTitle && r.ogTitle === home.ogTitle && r.title && r.title !== home.title),
    // og:url names another page: Facebook counts the share there and may show that page's card.
    ogUrlElsewhere: pages.filter(r => r.ogUrl && r.canonical && addressPath(r.ogUrl) !== addressPath(r.canonical)),
    slow: results.filter(r => r.status === 200 && r.ms > SLOW_MS),
    duplicateTitles: Array.from(titleCounts).filter(([t, n]) => t && n > 1).sort((a, b) => b[1] - a[1]),
    readsWrong: unknown,
    knownOnPurpose: known,
  }
}

function parseArgs(argv) {
  const args = { base: SITE, json: '', limit: Infinity }
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--base') args.base = argv[++i]
    else if (argv[i] === '--json') args.json = argv[++i]
    else if (argv[i] === '--limit') args.limit = Number(argv[++i])
    else { console.error(`Unknown argument: ${argv[i]}`); return null }
  }
  if (!/^https?:\/\//.test(args.base ?? '') || !(args.limit > 0) || (argv.includes('--json') && !args.json)) {
    console.error('Usage: node scripts/crawl-site.mjs [--base https://host] [--json file] [--limit n]')
    return null
  }
  args.base = args.base.replace(/\/$/, '')
  return args
}

// Returns the exit code instead of calling process.exit(), which can cut a long report short on a Windows terminal.
async function main() {
  const args = parseArgs(process.argv.slice(2))
  if (!args) return 2
  const { base, json, limit } = args
  let results
  try {
    results = await crawl(base, { limit, onProgress: (n, total) => { if (n % 100 === 0) console.log(`... ${n} of ${total}`) } })
  } catch (e) {
    console.error('Could not read the sitemap:', e.message)
    return 2
  }
  if (json) writeFileSync(json, JSON.stringify(results, null, 1))

  const s = summarize(results)
  const statuses = {}
  for (const r of results) statuses[r.status] = (statuses[r.status] ?? 0) + 1
  const show = (label, list, n = 8, extra = () => '') => {
    console.log(`${label}: ${list.length}`)
    for (const r of list.slice(0, n)) console.log('   ', r.url.replace(base, '') || '/', extra(r))
  }
  console.log(`\n${results.length} sitemap URLs on ${base}. Status counts:`, statuses)
  show('not 200', s.notOk, 25, r => (r.location ? `-> ${r.location.replace(base, '')}` : r.error ?? ''))
  console.log(`\nhtml pages: ${s.pages.length}`)
  show('missing <title>', s.noTitle)
  show('more than one <title>', s.multiTitle)
  show('missing canonical', s.noCanonical)
  show('canonical differs from the URL', s.canonicalDiffers, 8, r => `| canonical ${r.canonical}`)
  show('noindex but in the sitemap', s.noindexed)
  show(`meta description under ${DESCRIPTION_MIN} characters`, s.shortDescription, 8, r => `| ${r.descLen}`)
  show(`meta description over ${DESCRIPTION_MAX} characters`, s.longDescription, 3, r => `| ${r.descLen}`)
  show('<h1> count is not 1', s.h1NotOne, 8, r => `| ${r.h1}`)
  show(`thin (under ${THIN_TEXT} characters of visible text)`, s.thin, 8, r => `| ${r.textLen}`)
  show('no JSON-LD block at all', s.noJsonLd)
  show('structured data with a problem', s.schemaBroken, 10, r => `| ${r.schema.join(', ')}`)
  console.log('structured data types, by pages:', s.schemaTypeCounts.map(([type, n]) => `${type} ${n}`).join(', ') || 'none')
  show('no og:image (a link shares as a bare link)', s.noOgImage)
  show('no twitter:image', s.noTwitterImage)
  show("X card says the home page's words over a page with its own", s.xCardLeaks, 8, r => `| X: ${r.twitterTitle.slice(0, 50)}`)
  show("link preview is the home page's, though the page has its own title", s.shareCardGeneric, 8)
  show("og:url is another page's address", s.ogUrlElsewhere, 8, r => `| og:url ${r.ogUrl}`)
  const images = await checkShareImages(results, base)
  const brokenImages = images.checked.filter(i => i.problem)
  console.log(`share images: ${images.checked.length} distinct${images.skipped ? `, ${images.skipped} more not asked for` : ''}; ${brokenImages.length} do not answer as an image`)
  for (const i of images.checked.slice(0, 10)) {
    console.log('   ', i.problem ? `PROBLEM ${i.problem}` : `ok ${i.type}, ${Math.round(i.bytes / 1024)} KB`, '|', i.address, `| named by ${i.pages} pages`)
  }
  show(`slow (over ${SLOW_MS / 1000} s)`, s.slow, 5, r => `| ${r.ms} ms`)
  console.log(`duplicate titles across pages: ${s.duplicateTitles.length}`)
  for (const [t, n] of s.duplicateTitles.slice(0, 8)) console.log('   ', n, t.slice(0, 80))
  console.log(`\nPAGES THAT READ WRONG: ${s.readsWrong.length}`)
  for (const r of s.readsWrong.slice(0, 40)) console.log('   ', r.smells.join(','), r.url.replace(base, ''))
  console.log(`(${s.knownOnPurpose.length} more match a pattern on purpose: see KNOWN_ON_PURPOSE)`)

  return s.notOk.length ? 1 : 0
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = await main()
