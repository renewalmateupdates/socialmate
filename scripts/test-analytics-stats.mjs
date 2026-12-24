#!/usr/bin/env node
/**
 * The numbers on /analytics (lib/analytics-stats.ts), and how far back each
 * plan looks. Until Dec 24, 2026 every plan got 30 days while /pricing sold 90
 * on Pro and 6 months on Agency, days were cut at UTC midnight, and the
 * "when you post" chart was multiplied out of two totals instead of counted.
 */
import assert from 'node:assert/strict'
import { loadTs } from './lib/load-ts.mjs'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const s = loadTs('lib/analytics-stats.ts')
const { PLAN_ANALYTICS_DAYS } = loadTs('lib/plan.ts')
const NOW = new Date('2026-12-24T15:00:00Z')
const post = (id, published_at, more = {}) => ({ id, content: `post ${id}`, platforms: ['bluesky'], status: 'published', scheduled_at: null, created_at: published_at, published_at, platform_post_ids: { bluesky: 'at://x' }, platform_errors: null, ...more })
const run = (posts, range = 30, tz = 'UTC') => s.analyticsStats(posts, { now: NOW, tz, range })

test('each plan looks back as far as it is sold, and no further', () => {
  assert.deepEqual(PLAN_ANALYTICS_DAYS, { free: 30, pro: 90, agency: 180 })
  assert.equal(s.allowedRange(180, PLAN_ANALYTICS_DAYS.free), 30)
  assert.equal(s.allowedRange(180, PLAN_ANALYTICS_DAYS.pro), 90)
  assert.equal(s.allowedRange(180, PLAN_ANALYTICS_DAYS.agency), 180)
  assert.equal(s.allowedRange(7, 180), 7)
  for (const odd of [0, -5, NaN, 1]) assert.equal(s.allowedRange(odd, 30), 7)
  const route = readFileSync('app/api/analytics/stats/route.ts', 'utf8')
  assert.match(route, /allowedRange\(.*historyDays\)/); assert.match(route, /selectAll/)
})

test('a day is the reader’s own, not UTC’s', () => {
  const late = post('1', '2026-12-24T02:00:00Z') // 9 PM on the 23rd in New York
  const ny = run([late], 7, 'America/New_York')
  assert.equal(ny.days.find(d => d.count).date, '2026-12-23')
  assert.equal(ny.grid[3][21], 1, 'Wednesday, 9 PM')
  assert.equal(run([late], 7, 'UTC').days.find(d => d.count).date, '2026-12-24')
  assert.equal(s.safeZone('Not/AZone'), 'UTC'); assert.equal(s.safeZone(null), 'UTC')
})

test('every day of a range is there once, across a clock change', () => {
  const days = s.lastDays('2026-11-05', 30)
  assert.equal(days.length, 30); assert.equal(new Set(days).size, 30)
  assert.equal(days[0], '2026-10-07'); assert.equal(days[29], '2026-11-05')
})

test('only what is in the range counts, and partial posts went out', () => {
  const r = run([post('1', '2026-12-20T10:00:00Z'), post('2', '2026-10-01T10:00:00Z'), post('3', '2026-12-21T10:00:00Z', { status: 'partial', platforms: ['bluesky', 'linkedin'], platform_errors: { linkedin: 'expired' } }), post('4', '2026-12-21T10:00:00Z', { status: 'failed', platform_post_ids: null }), post('5', '2026-12-21T10:00:00Z', { status: 'scheduled' })])
  assert.equal(r.total, 2); assert.equal(r.failed, 1)
  assert.equal(r.days.reduce((n, d) => n + d.count, 0), 2)
  assert.equal(r.grid.flat().reduce((a, b) => a + b, 0), 2, 'the grid is counted, not guessed')
  assert.deepEqual(r.by_platform, [{ platform: 'bluesky', count: 2 }], 'a platform that refused it is not counted')
})

test('this month is held against the same days of last month', () => {
  const r = run([post('1', '2026-12-03T10:00:00Z'), post('2', '2026-11-10T10:00:00Z'), post('3', '2026-11-24T10:00:00Z'), post('4', '2026-11-28T10:00:00Z')])
  assert.equal(r.this_month, 1); assert.equal(r.same_days_last_month, 2)
  const jan = s.analyticsStats([post('1', '2026-12-31T10:00:00Z')], { now: new Date('2027-01-31T12:00:00Z'), tz: 'UTC', range: 30 })
  assert.equal(jan.same_days_last_month, 1, 'December to January')
})

test('engagement adds up both platforms and falls back to the saved snapshot', () => {
  const both = post('1', '2026-12-20T10:00:00Z', { platforms: ['bluesky', 'mastodon'], platform_post_ids: { bluesky: 'a', mastodon: 'b' }, bluesky_stats: { likes: 4, reposts: 1, replies: 0, fetched_at: '2026-12-21T00:00:00Z' }, mastodon_stats: { favourites_count: 2, reblogs_count: 1, replies_count: 3, fetched_at: '2026-12-22T00:00:00Z' } })
  const kept = post('2', '2026-12-23T10:00:00Z', { analytics: { bluesky: { likes: 1 }, fetched_at_1h: '2026-12-23T11:00:00Z' } })
  const none = post('3', '2026-12-24T10:00:00Z', { platforms: ['linkedin'], platform_post_ids: { linkedin: 'u' } })
  const r = run([none, kept, both])
  assert.deepEqual(r.engagement, { likes: 7, reposts: 2, replies: 3, posts: 2, checked_at: '2026-12-23T11:00:00Z' })
  assert.deepEqual(r.posts.map(p => p.id), ['1', '2', '3'], 'best first, then newest')
  assert.equal(r.posts[2].engagement, null, 'not measured is not zero')
})

test('the chart: a bar a day to 30 days, full weeks beyond, nothing lost', () => {
  for (const n of [7, 30, 90, 180]) {
    const days = s.lastDays('2026-12-24', n).map((date, i) => ({ date, count: i % 3 }))
    const bars = s.chartBars(days)
    assert.equal(bars.reduce((a, b) => a + b.count, 0), days.reduce((a, d) => a + d.count, 0))
    assert.equal(bars[bars.length - 1].to, '2026-12-24'); assert.equal(bars[0].from, days[0].date)
    assert.equal(bars.length, n <= 30 ? n : Math.ceil(n / 7))
  }
})

test('the scale tops out above the tallest bar and halves to a whole post', () => {
  for (let n = 0; n <= 1200; n++) { const top = s.niceTop(n); assert.ok(top >= n && top % 2 === 0 && top <= Math.max(4, n * 2), `${n} -> ${top}`) }
})

test('one like is "1 like"', () => {
  const { engagementLine } = loadTs('lib/client-report.ts')
  assert.equal(engagementLine({ likes: 1, reposts: 0, replies: 1 }), '1 like, 0 reposts, 1 reply'); assert.equal(engagementLine({ likes: 1200, reposts: 1, replies: 2 }), '1,200 likes, 1 repost, 2 replies')
})

test('no posts at all is zeros, not a crash', () => {
  const r = run([])
  assert.equal(r.total, 0); assert.equal(r.days.length, 30); assert.deepEqual(r.posts, []); assert.equal(r.engagement.checked_at, null)
})

test('the PDF report is Agency, on the server as well as the button', () => {
  assert.match(readFileSync('app/api/reports/monthly/route.ts', 'utf8'), /asPage && \(await resolveWorkspacePlan\(.*\)\) !== 'agency'/)
  assert.match(readFileSync('components/ClientReportButton.tsx', 'utf8'), /plan === 'agency'\s*\?\s*<Link href=\{`\/analytics\/report/)
})
