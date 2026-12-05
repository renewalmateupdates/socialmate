#!/usr/bin/env node
/**
 * What the site says is coming must be what is actually coming, and SOMA is
 * not free.
 *
 * Nov 27, 2026: /pricing's FAQ, /features (in nine languages), /best-times,
 * /templates, /roadmap, six /for pages and a blog post still said Pinterest
 * and Reddit were coming or planned, long after both declined SocialMate's
 * applications. Eleven /for pages kept their own "coming" lists (one named
 * LinkedIn, live since May; another named Kick, which nothing supports).
 * /best-times filed TikTok and X under "Planned". About 20 /vs pages listed
 * SOMA with "starting free", and SOMA comes with Pro.
 *
 * Dec 4, 2026, with YouTube newly open: pages said one post goes to all eight
 * platforms at once (TikTok posts from TikTok Studio, YouTube takes video
 * only), that SOMA writes TikTok content (it doesn't), that a free account
 * has no cap on connected accounts (it's one a platform), and that RSS import
 * schedules new posts by itself (it saves drafts when you import).
 *
 *   node scripts/test-platform-status-claims.mjs
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(join(root, 'package.json'))
const ts = require('typescript')
const read = p => readFileSync(join(root, p), 'utf8')

function load(path) {
  const mod = { exports: {} }
  // site-facts.ts imports its lib/ siblings (./plan, ./tiktok-pack) relatively.
  const req = id => (id.startsWith('./') ? load(`lib/${id.slice(2)}.ts`) : require(id))
  new Function('module', 'exports', 'require', ts.transpileModule(read(path), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2017 },
  }).outputText)(mod, mod.exports, req)
  return mod.exports
}
const facts = load('lib/site-facts.ts')

function walk(dir, exts, out = []) {
  for (const name of readdirSync(join(root, dir))) {
    const p = join(dir, name)
    const st = statSync(join(root, p))
    if (st.isDirectory()) walk(p, exts, out)
    else if (exts.some(e => name.endsWith(e))) out.push(p.split('\\').join('/'))
  }
  return out
}
const SOURCES = [
  ...walk('app', ['.ts', '.tsx']),
  ...walk('lib', ['.ts', '.tsx']),
  ...walk('components', ['.ts', '.tsx']),
  ...walk('messages', ['.json']),
]
/** Code comments explain history ("this said Pinterest was coming"); readers never see them. */
const isComment = line => /^\s*(\/\/|\*|\/\*|\{\s*\/\*)/.test(line)

test('the coming list names only platforms that wait on an approval', () => {
  const soon = facts.SOON_PLATFORM_NAMES
  assert.ok(soon.length > 0)
  for (const name of soon) {
    assert.ok(!facts.DECLINED_PLATFORM_NAMES.includes(name), `${name} declined, so it is not coming`)
    assert.ok(!facts.LIVE_PLATFORM_NAMES.includes(name), `${name} is live, so it is not coming`)
  }
  assert.match(facts.SENTENCES.soon, /Pinterest and Reddit declined/)
})

test('no /for page keeps its own coming list', () => {
  const pages = SOURCES.filter(p => /^app\/for\/[^/]+\/page\.tsx$/.test(p))
  for (const p of pages) {
    const src = read(p)
    if (!src.includes('COMING_PLATFORMS')) continue
    assert.doesNotMatch(src, /const COMING_PLATFORMS = \[/, `${p} lists its own coming platforms`)
    assert.match(src, /import \{ SOON_PLATFORMS \} from '@\/lib\/site-facts'/, p)
  }
})

test('nothing calls Pinterest or Reddit coming, planned or on the roadmap', () => {
  const near = /(Pinterest|Reddit)[^.\n]{0,120}\b(coming|roadmap|soon|planned)\b|\b(coming|roadmap|soon|planned)\b[^.\n]{0,80}(Pinterest|Reddit)/i
  // A line that says they declined, or are not coming, is the correction itself.
  const negated = /declin|turned down|no longer names|not coming|aren.t coming|are not coming|isn.t coming|not listed as planned|not shown as if/i
  const hits = []
  for (const p of SOURCES) {
    read(p).split(/\r?\n/).forEach((line, i) => {
      if (near.test(line) && !negated.test(line) && !isComment(line)) hits.push(`${p}:${i + 1}: ${line.trim().slice(0, 140)}`)
    })
  }
  assert.deepEqual(hits, [])
})

test('/best-times files every live platform as live', () => {
  const src = read('app/best-times/page.tsx')
  for (const [name, id] of [['TikTok', 'tiktok'], ['X/Twitter', 'twitter'], ['LinkedIn', 'linkedin']]) {
    assert.match(src, new RegExp(`platform: '${name.replace('/', '\\/')}',\\s*id: '${id}',\\s*status: 'live'`), name)
  }
  assert.doesNotMatch(src, />4 platforms</, 'the live count is derived')
})

test('the free plan is described by its real numbers', () => {
  const hits = []
  for (const p of SOURCES) {
    read(p).split(/\r?\n/).forEach((line, i) => {
      if (/50 credits\/month across|that's 50 posts|connect multiple accounts per platform|No social set restriction/i.test(line)) {
        hits.push(`${p}:${i + 1}`)
      }
    })
  }
  assert.deepEqual(hits, [], 'Free is 250 posts and 50 AI credits a month, one account per platform')
})

test('Free is not sold as every AI tool', () => {
  // Free gets 50 AI credits a month; Post Score and SOMA are Pro.
  const hits = []
  for (const p of SOURCES.filter(f => f.startsWith('app/vs/'))) {
    read(p).split(/\r?\n/).forEach((line, i) => {
      if (/15\+ (social )?(AI )?(writing )?tools (free|on free tier)|\d+ AI writing tools free|AI tools on free tier|includes 15\+ AI tools free/i.test(line)) hits.push(`${p}:${i + 1}`)
    })
  }
  assert.deepEqual(hits, [])
})

test('SOMA is never sold as part of the free start', () => {
  const free = /starting free|starting completely free|starting at \$0|\$0 to start|all for \$0|free plan|Free to start|starts at \$0/i
  const hits = []
  for (const p of SOURCES.filter(f => f.startsWith('app/vs/'))) {
    read(p).split(/\r?\n/).forEach((line, i) => {
      if (/\bSOMA\b/.test(line) && free.test(line) && !/SOMA[^.]{0,40}\bPro\b|\bPro\b[^.]{0,40}SOMA|\$8/.test(line)) {
        hits.push(`${p}:${i + 1}: ${line.trim().slice(0, 140)}`)
      }
    })
  }
  assert.deepEqual(hits, [])
})

/** Lines a reader sees, in every source file but the history and admin screens. */
function readerLines() {
  const out = []
  for (const p of SOURCES) {
    if (/^app\/(admin|api|changelog)\//.test(p) || p === 'lib/changelog.ts') continue
    read(p).split(/\r?\n/).forEach((line, i) => {
      if (!isComment(line)) out.push({ where: `${p}:${i + 1}`, line })
    })
  }
  return out
}
const shown = hit => `${hit.where}: ${hit.line.trim().slice(0, 160)}`

// TikTok posts from TikTok Studio only and YouTube takes video only, so no
// single post reaches every platform at once.
const VERB = String.raw`(schedul|post|publish|send|cross-post|distribut)\w*`
const MANY = String.raw`(all (8|eight)( live)? platforms|\b[78] (other )?(social )?(live |free )?platforms|every platform|all platforms|all your connected platforms)`
const ONCE = String.raw`(at once|simultaneously|in one (click|action|go)|in a single click)`
const ALL_AT_ONCE = [
  new RegExp(`${VERB}[^.\n]{0,60}${MANY}[^.\n]{0,60}${ONCE}`, 'i'),
  new RegExp(`${VERB}[^.\n]{0,60}${ONCE}[^.\n]{0,40}${MANY}`, 'i'),
  new RegExp(`${ONCE}[^.\n]{0,20}${VERB}[^.\n]{0,40}${MANY}`, 'i'),
]

test('nothing says one post reaches every platform at once', () => {
  assert.ok(ALL_AT_ONCE.some(re => re.test('Schedule to 8 platforms simultaneously')))
  assert.ok(ALL_AT_ONCE.some(re => re.test('cross-posting to 8 platforms in one click')))
  assert.ok(!ALL_AT_ONCE.some(re => re.test('Schedule to 8 platforms from one dashboard (X needs Pro)')))
  assert.deepEqual(readerLines().filter(h => ALL_AT_ONCE.some(re => re.test(h.line))).map(shown), [])
})

test('SOMA is never said to write for TikTok or YouTube', () => {
  const claim = /\bSOMA\b[^\n]{0,220}\b(TikTok (hooks|ideas|content|captions|posts|scripts)|YouTube (ideas|content|descriptions|posts|scripts)|and (TikTok|YouTube)\b|(TikTok|YouTube), )/i
  const negated = /takes video|not write|isn.t listed|isn&apos;t listed|dropped|left out|does not write/i
  assert.deepEqual(readerLines().filter(h => claim.test(h.line) && !negated.test(h.line)).map(shown), [])
})

test('a free account is never said to have no cap on accounts', () => {
  assert.deepEqual(readerLines().filter(h => /No hard cap \(free tier\)/i.test(h.line)).map(shown), [])
})

test('RSS import is never said to post or schedule by itself', () => {
  const claim = /RSS[^\n]{0,160}\b(automatically (creates?|posts?|schedules?|queues?)|auto-?(post|schedul|share|pull|publish)|scheduled[^\n]{0,60}automatically)/i
  const negated = /does not post on its own|nothing posts on its own|related: \[/i
  assert.ok(claim.test('RSS import turns your blog into scheduled social posts automatically.'))
  assert.deepEqual(readerLines().filter(h => claim.test(h.line) && !negated.test(h.line)).map(shown), [])
})
