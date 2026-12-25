#!/usr/bin/env node
/**
 * What the sales pages promise is what the code does.
 *
 * On Dec 24, 2026 /pricing sold 90-day and 6-month analytics (every plan got
 * 30), PDF reports (there was only a CSV) and AI image generation at 25 credits
 * (there was none), and showed Post Score as free and the Content Calendar as
 * Pro, the wrong way round. No check compared the lists with the code.
 *
 *   node scripts/test-plan-promises.mjs
 */
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { loadTs } from './lib/load-ts.mjs'

const read = p => readFileSync(p, 'utf8')
const { AI_TOOLS, FEATURES, PLANS, PLATFORMS } = loadTs('lib/site-facts.ts')
const { imagesLeftOutMessage, MAX_POST_FILES, PLATFORM_IMAGE_LIMITS } = loadTs('lib/post-length.ts')
const plan = loadTs('lib/plan.ts')

// The name each page uses, and the tool it means. The two TikTok rows are the
// caption and hashtag tools, opened from Video Studio.
const TOOL = {
  'Caption Generator': 'Caption', 'TikTok AI Caption': 'Caption', 'Hashtag Generator': 'Hashtags', 'TikTok AI Hashtags': 'Hashtags',
  'Post Rewrite / Improver': 'Rewrite', 'Post Rewrite': 'Rewrite', 'Post Rewriter': 'Rewrite',
  'Viral Hook Generator': 'Hook', 'Viral Hook': 'Hook', 'Thread Generator': 'Thread', 'Content Repurposer': 'Repurpose',
  'Post Score': 'Post Score', 'SM-Pulse': 'SM-Pulse', 'SM-Radar': 'SM-Radar', 'Content Gap Detector': 'Content Gaps', 'Content Gap': 'Content Gaps',
  'AI Content Calendar': 'Content Calendar', 'Content Calendar AI': 'Content Calendar', 'Bio Writer': 'Bio Writer',
  'Profile Optimizer': 'Profile Optimizer', 'TikTok Script Generator': 'TikTok Script',
}

/** Every "name, credits, Pro or not" row on a page. */
function rows(file) {
  const src = read(file)
  const out = []
  for (const m of src.matchAll(/\{\s*(?:icon: \w+,\s*)?(?:feature|name|label): '([^']+)',([\s\S]{0,700}?)\}/g)) {
    const credits = m[2].match(/(?:cost|credits): '(\d+)(?: ?(?:cr|credits)\b[^']*)?'/)
    // A credit pack is named and counted in credits too, but it has a price.
    if (credits && !/price/.test(m[2])) out.push({ name: m[1], credits: Number(credits[1]), pro: m[2].match(/proOnly:\s*(true|false)/)?.[1] })
  }
  return out
}

for (const [file, atLeast] of [['app/pricing/page.tsx', 12], ['app/features/page.tsx', 20], ['components/pages/Landing.tsx', 12], ['app/ai-features/page.tsx', 13]]) {
  test(`${file}: each AI tool has its real price and plan`, () => {
    const found = rows(file)
    assert.ok(found.length >= atLeast, `read only ${found.length} rows; the page's shape changed, so fix rows() here`)
    for (const r of found) {
      const tool = AI_TOOLS.find(t => t.name === TOOL[r.name])
      assert.ok(tool, `${r.name} is sold for ${r.credits} credits and is not a tool in AI_TOOLS (lib/site-facts.ts)`)
      assert.equal(r.credits, tool.credits, `${r.name}: the page says ${r.credits} credits, the tool takes ${tool.credits}`)
      if (r.pro !== undefined) assert.equal(r.pro === 'true', tool.minPlan !== 'free', `${r.name}: Pro only on the page and ${tool.minPlan} in the code, or the reverse`)
    }
  })
}

test('AI_TOOLS charges what the routes charge', () => {
  const route = read('app/api/ai/route.ts')
  const cost = key => Number(route.match(new RegExp(`^  ${key}: +(\\d+),`, 'm'))[1])
  const of = name => AI_TOOLS.find(t => t.name === name)
  for (const [name, key] of [['Caption', 'caption'], ['Rewrite', 'rewrite'], ['Hook', 'hook'], ['Thread', 'thread'], ['Post Score', 'score'], ['SM-Pulse', 'pulse'], ['SM-Radar', 'radar'], ['Content Gaps', 'content_gap']]) {
    assert.equal(of(name).credits, cost(key), name)
  }
  const { HASHTAGS_COST, REPURPOSE_COST, CAMPAIGN_REWORD_COST } = loadTs('lib/ai-tool-costs.ts')
  assert.equal(of('Hashtags').credits, HASHTAGS_COST); assert.equal(of('Repurpose').credits, REPURPOSE_COST); assert.equal(of('Campaign rewording').credits, CAMPAIGN_REWORD_COST)
  assert.match(route, /PRO_ONLY_TOOLS = new Set\(\['score'\]\)/, 'the server holds Post Score, and only Post Score, to Pro')
})

test('nothing that is not built is sold', () => {
  for (const file of ['app/pricing/page.tsx', 'app/features/page.tsx', 'components/pages/Landing.tsx']) {
    assert.doesNotMatch(read(file), /image generation/i, `${file} sells image generation, which has no route`)
    assert.doesNotMatch(read(file), /consistency score/i, `${file}: no such score exists`)
  }
  const card = read('app/ai-features/page.tsx').match(/label: 'AI Image Generation',[\s\S]{0,500}?available: (true|false)/)
  assert.equal(card?.[1], 'false', 'the AI features page shows it as planned')
  for (const f of FEATURES.filter(f => f.status === 'live' && f.href.startsWith('/') && !f.href.includes('?'))) {
    assert.ok(existsSync(`app${f.href}/page.tsx`) || f.href.startsWith('/for/'), `${f.name} is listed as live and app${f.href} has no page`)
  }
})

test('the plan cards take analytics, storage, X and video numbers from lib/plan.ts', () => {
  const pricing = read('app/pricing/page.tsx')
  for (const name of ['PLAN_ANALYTICS_DAYS', 'PLAN_STORAGE_GB', 'PLAN_X_POSTS', 'PLAN_VIDEO_EDITS']) assert.match(pricing, new RegExp(`\\b${name}\\.(free|pro|agency)`), name)
  assert.doesNotMatch(pricing, /['"`]\d+ GB media|['"`]\d+-day analytics/, 'a typed number drifts; use the constant')
  assert.equal(plan.PLAN_ANALYTICS_DAYS.agency, 180, 'the cards say "6-month"')
  for (const tier of ['free', 'pro', 'agency']) {
    assert.equal(PLANS[tier].analyticsDays, plan.PLAN_ANALYTICS_DAYS[tier]); assert.equal(PLANS[tier].storageGb, plan.PLAN_STORAGE_GB[tier])
  }
  assert.match(read('lib/storage-room.ts'), /PLAN_STORAGE_GB/)
})

test('approvals are listed where they work: Pro and up', () => {
  assert.equal(FEATURES.find(f => f.name === 'Approvals').minPlan, 'pro')
  assert.match(read('app/approvals/page.tsx'), /plan === 'free'/)
})

test('images per post: the site, Compose and the publishers agree', () => {
  const id = { x: 'twitter' }
  for (const p of PLATFORMS.filter(p => p.text)) assert.equal(p.maxImages, PLATFORM_IMAGE_LIMITS[id[p.id] ?? p.id], p.name)
  const most = Math.max(...PLATFORMS.map(p => p.maxImages))
  assert.ok(MAX_POST_FILES >= most, `the site promises ${most} images and Compose stops at ${MAX_POST_FILES}`)
  const compose = read('app/compose/page.tsx')
  assert.match(compose, /MAX_POST_FILES - attachedCount/); assert.match(compose, /\{imagesLeftOut && /); assert.doesNotMatch(compose, /attachedCount >= \d|\/4 attached/)
  assert.equal(imagesLeftOutMessage(4, ['twitter', 'linkedin']), null)
  assert.equal(imagesLeftOutMessage(6, ['twitter', 'linkedin']), 'X takes 4 images, so it gets the first 4.')
  assert.equal(imagesLeftOutMessage(10, ['bluesky', 'linkedin', 'discord']), 'Bluesky takes 4 images, so it gets the first 4. LinkedIn takes 9 images, so it gets the first 9.')
  assert.equal(imagesLeftOutMessage(10, ['tiktok']), null)
  for (const [file, n] of [['bluesky', 4], ['mastodon', 4], ['twitter', 4], ['linkedin', 9], ['telegram', 10]]) assert.match(read(`lib/publish/${file}.ts`), new RegExp(`slice\\(0, ${n}\\)`), file)
})

test('no page says we know when your audience is online', () => {
  for (const file of ['app/features/page.tsx', 'app/ai-features/page.tsx', 'app/for/coaches/page.tsx', 'app/for/small-business/page.tsx', 'app/for/linkedin-creators/page.tsx', 'app/glossary/page.tsx', 'lib/site-facts.ts']) {
    assert.doesNotMatch(read(file), /when your (connected |specific )?audience (is most active|engages most)|audience's engagement history/i, file)
  }
})

test('"Use best time" is the person’s own clock, with no fixed offset', () => {
  const compose = read('app/compose/page.tsx')
  assert.doesNotMatch(compose, /etOffset|UTC-4/)
  assert.match(compose, /tomorrow\.setHours\(usualHour\(primaryPlatform\), 0, 0, 0\)/)
})

test('White Label is off sale: nothing offers it, and nobody can buy it', () => {
  for (const file of ['app/pricing/page.tsx', 'app/features/page.tsx', 'app/for/agencies/page.tsx', 'app/for/agencies/layout.tsx', 'app/enterprise/page.tsx', 'app/enterprise/layout.tsx', 'app/affiliate/page.tsx', 'lib/site-facts.ts', 'lib/llms.ts']) {
    assert.doesNotMatch(read(file).replace(/tool: '[^\n]*/g, '').replace(/comparison_col_wl/g, ''), /white[ -]label/i, file)
  }
  assert.match(read('app/api/stripe/whitelabel/route.ts'), /status: 410/)
  assert.doesNotMatch(read('app/api/stripe/whitelabel/route.ts'), /checkout\.sessions/)
  assert.match(read('app/settings/page.tsx'), /tab !== 'White Label' \|\| whiteLabelActive \|\| whiteLabelStatus === 'pending'/)
})
