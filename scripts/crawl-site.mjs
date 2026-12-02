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
 * Read-only and polite: GET requests only, five at a time with a short pause, an honest
 * user agent. About 900 pages take two or three minutes, most from Vercel's cache.
 *
 *   node scripts/crawl-site.mjs                               # the live site
 *   node scripts/crawl-site.mjs --base http://localhost:3000  # a local `npm run build && npm start`
 *   node scripts/crawl-site.mjs --json crawl.json             # also keep every page's record
 *   node scripts/crawl-site.mjs --limit 50                    # only the first 50 sitemap URLs
 *
 * Exit code: 1 when a sitemap URL does not answer 200 (a phantom page), 2 when the
 * sitemap cannot be read, else 0. Everything else is a lead to read, not a verdict: the
 * "reads wrong" list is a set of patterns, and KNOWN_ON_PURPOSE names the few pages
 * that match one on purpose (a title that says "Under $5/Month", a post that shows
 * Discord's **bold** syntax as an example).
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

/** Sorts the records into the lists worth reading. */
export function summarize(results) {
  const pathOf = r => new URL(r.url).pathname
  const norm = u => u.replace(/\/$/, '')
  // A page's canonical is always the production address, even when the crawl is of a local build.
  const expectedCanonical = r => SITE + pathOf(r) + new URL(r.url).search
  const pages = results.filter(r => r.status === 200 && r.title !== undefined)
  const titleCounts = new Map()
  for (const r of pages) titleCounts.set(r.title, (titleCounts.get(r.title) ?? 0) + 1)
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
  show(`slow (over ${SLOW_MS / 1000} s)`, s.slow, 5, r => `| ${r.ms} ms`)
  console.log(`duplicate titles across pages: ${s.duplicateTitles.length}`)
  for (const [t, n] of s.duplicateTitles.slice(0, 8)) console.log('   ', n, t.slice(0, 80))
  console.log(`\nPAGES THAT READ WRONG: ${s.readsWrong.length}`)
  for (const r of s.readsWrong.slice(0, 40)) console.log('   ', r.smells.join(','), r.url.replace(base, ''))
  console.log(`(${s.knownOnPurpose.length} more match a pattern on purpose: see KNOWN_ON_PURPOSE)`)

  return s.notOk.length ? 1 : 0
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = await main()
