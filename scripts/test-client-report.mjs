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
  assert.deepEqual(m.summarize(posts), [{ platform: 'bluesky', sent: 2, failed: 0 }, { platform: 'x', sent: 0, failed: 1 }])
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
