// The growth partner page (Dec 14, 2026): config parsing, links, counting.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(join(root, 'package.json'))
const ts = require('typescript')
const { outputText } = ts.transpileModule(readFileSync(join(root, 'lib/growth-partners.ts'), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
})
const mod = { exports: {} }
new Function('module', 'exports', 'require', outputText)(mod, mod.exports, require)
const { parseGrowthPartners, partnerForEmail, trackedLink, summarizeGrowth, growthCampaign, trialIsOpen } = mod.exports

test('parses partners and ignores bad entries', () => {
  const p = parseGrowthPartners(' A@x.com=Ace@2026-12-15 , bad, b@y.com=bo , c@z.com=no spaces, d@w.com=dd@notaday')
  assert.deepEqual(p, [
    { email: 'a@x.com', code: 'ace', since: '2026-12-15' },
    { email: 'b@y.com', code: 'bo', since: null },
    { email: 'd@w.com', code: 'dd', since: null },
  ])
  assert.equal(partnerForEmail(p, 'B@Y.COM')?.code, 'bo')
  assert.equal(partnerForEmail(p, 'z@z.com'), null)
  assert.deepEqual(parseGrowthPartners(undefined), [])
})

test('a tracked link carries the campaign the signup records', () => {
  const u = new URL(trackedLink('https://socialmate.studio', '/for/tiktok-creators', 'ace', 'reddit'))
  assert.equal(u.pathname, '/for/tiktok-creators')
  assert.equal(u.searchParams.get('utm_source'), 'reddit')
  assert.equal(u.searchParams.get('utm_campaign'), growthCampaign('ace'))
})

test('counts connected, first post within a day, and leaves young signups out of the rate', () => {
  const now = Date.parse('2026-12-20T12:00:00Z')
  const s = summarizeGrowth([
    { userId: 'a', createdAt: '2026-12-16T00:00:00Z', source: 'reddit' },
    { userId: 'b', createdAt: '2026-12-16T00:00:00Z', source: 'reddit' },
    { userId: 'c', createdAt: '2026-12-17T00:00:00Z', source: 'bluesky' },
    { userId: 'd', createdAt: '2026-12-20T06:00:00Z', source: null },
  ], new Set(['a', 'b', 'd']), new Map([['a', '2026-12-16T05:00:00Z'], ['b', '2026-12-18T00:00:00Z'], ['d', '2026-12-20T07:00:00Z']]), now)
  assert.equal(s.signups, 4)
  assert.equal(s.connected, 3)
  assert.equal(s.readyFor24h, 3)
  assert.equal(s.firstPost24h, 1)
  assert.equal(s.publishedEver, 3)
  assert.deepEqual(s.bySource.map(r => [r.source, r.signups]), [['reddit', 2], ['bluesky', 1], ['(none)', 1]])
})

test('a trial that is over closes the page for that person and nobody else', () => {
  const [ace, bo] = parseGrowthPartners('a@x.com=ace@2026-12-15,b@y.com=bo')
  assert.equal(trialIsOpen(ace), false)
  assert.equal(trialIsOpen(bo), true)
  assert.equal(trialIsOpen(null), false)
  const src = readFileSync(new URL('../app/api/growth/route.ts', import.meta.url), 'utf8')
  assert.match(src, /const mine = trialIsOpen\(found\) \? found : null/)
  assert.match(src, /admin \? partners : mine/)
})

test('the route never returns who signed up', () => {
  const src = readFileSync(new URL('../app/api/growth/route.ts', import.meta.url), 'utf8')
  assert.match(src, /getSignedInUser/)
  assert.doesNotMatch(src, /userId:\s*s\.userId|users\.map\(u => u\.email/)
  assert.doesNotMatch(readFileSync(new URL('../app/api/growth/route.ts', import.meta.url), 'utf8'), /@gmail\.com/)
})
