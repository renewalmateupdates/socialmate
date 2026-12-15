import assert from 'node:assert/strict'
import { test } from 'node:test'
const m = await import('../lib/client-report.ts')
test('monthRange', () => {
  assert.deepEqual(m.monthRange('2026-12'), { start: '2026-12-01T00:00:00.000Z', end: '2027-01-01T00:00:00.000Z' })
  assert.equal(m.monthRange('2026-13'), null); assert.equal(m.monthRange('x'), null)
})
const posts = [
  { id: '1', content: '=HYPERLINK("x")', platforms: ['bluesky', 'x'], status: 'partial', scheduled_at: '2026-12-02T10:00:00Z', published_at: '2026-12-02T10:00:05Z', platform_post_ids: { bluesky: 'a' }, platform_errors: { x: 'nope' } },
  { id: '2', content: 'hi "there"', platforms: ['bluesky'], status: 'published', scheduled_at: null, published_at: '2026-12-01T09:00:00Z', platform_post_ids: { bluesky: 'b' }, platform_errors: null },
]
test('summarize counts sent and failed per platform', () => {
  assert.deepEqual(m.summarize(posts).map(r => [r.platform, r.sent, r.failed]), [['bluesky', 2, 0], ['x', 0, 1]])
})
test('csv quotes, defuses formulas, sorts by time', () => {
  const csv = m.reportCsv('Acme', '2026-12', posts)
  assert.ok(csv.includes(`"'=HYPERLINK(""x"")"`))
  assert.ok(csv.indexOf('hi ""there""') < csv.indexOf('HYPERLINK'))
})
test('analytics page shows the button', async () => {
  const fs = await import('node:fs')
  assert.ok(fs.readFileSync('app/analytics/page.tsx', 'utf8').includes('<ClientReportButton />'))
})
test('engagement sums for measured platforms, blank for the rest', () => {
  const p = [
    { ...posts[1], id: '3', bluesky_stats: { likes: 4, reposts: 1, replies: 2, fetched_at: 'x' } },
    { id: '4', content: 'm', platforms: ['mastodon', 'linkedin'], status: 'published', scheduled_at: null, published_at: '2026-12-03T00:00:00Z', platform_post_ids: { mastodon: '1', linkedin: 'u' }, platform_errors: null, mastodon_stats: { favourites_count: 3, reblogs_count: 2, replies_count: 1 } },
  ]
  const s = m.summarize(p)
  assert.deepEqual(s.find(r => r.platform === 'bluesky'), { platform: 'bluesky', sent: 1, failed: 0, measured: true, likes: 4, reposts: 1, replies: 2 })
  assert.equal(s.find(r => r.platform === 'linkedin').measured, false)
  const csv = m.reportCsv('A', '2026-12', p)
  assert.ok(csv.includes('"linkedin","1","0","","",""'))
  assert.ok(csv.includes('"Total","3","0","7","3","3"'))
})
test('mastodon target parsing', async () => {
  const e = await import('../lib/engagement.ts')
  assert.deepEqual(e.mastodonTarget('12@mastodon.social', null), { id: '12', instance: 'mastodon.social' })
  assert.deepEqual(e.mastodonTarget('12', 'fosstodon.org'), { id: '12', instance: 'fosstodon.org' })
  assert.equal(e.mastodonTarget('12', null), null)
})
test('a TikTok Studio copy (published, no ids) counts as sent', () => {
  const s = m.summarize([{ id: '5', content: 'v', platforms: ['tiktok'], status: 'published', scheduled_at: null, published_at: '2026-12-14T13:00:00Z', platform_post_ids: {}, platform_errors: null }])
  assert.deepEqual(s.map(r => [r.platform, r.sent, r.failed]), [['tiktok', 1, 0]])
})
