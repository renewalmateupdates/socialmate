// Where a Link in Bio click came from: lib/bio-source.ts.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const { bioClickSource, countBySource, DIRECT } = await import('../lib/bio-source.ts')
const t = (n, f) => { f(); console.log('ok', n) }
t('app browsers by user agent', () => {
  assert.equal(bioClickSource('Mozilla/5.0 (iPhone) musical_ly_32.1', null), 'TikTok')
  assert.equal(bioClickSource('Mozilla/5.0 Instagram 300.0', 'https://l.instagram.com/'), 'Instagram')
  assert.equal(bioClickSource('Mozilla/5.0 [FBAN/FBIOS]', null), 'Facebook')
  assert.equal(bioClickSource('Mozilla/5.0 LinkedInApp', null), 'LinkedIn')
  assert.equal(bioClickSource('Mozilla/5.0 Barcelona 289.0', null), 'Threads')
})
t('referrer hosts', () => {
  assert.equal(bioClickSource('Chrome', 'https://t.co/abc'), 'X')
  assert.equal(bioClickSource('Chrome', 'https://bsky.app/profile/x'), 'Bluesky')
  assert.equal(bioClickSource('Chrome', 'https://www.youtube.com/'), 'YouTube')
  assert.equal(bioClickSource('Chrome', 'https://mastodon.social/@x'), 'Mastodon')
  assert.equal(bioClickSource('Chrome', 'https://www.google.com/'), 'Google')
  assert.equal(bioClickSource('Chrome', 'https://example.org/post'), 'example.org')
})
t('nothing known is direct', () => {
  assert.equal(bioClickSource('Chrome', null), DIRECT)
  assert.equal(bioClickSource('Chrome', 'not a url'), DIRECT)
  assert.equal(bioClickSource('Chrome', 'https://socialmate.studio/l/me'), DIRECT)
})
t('old rows (full URLs) count as direct; biggest first', () => {
  const r = countBySource([{ referrer: 'TikTok' }, { referrer: 'https://socialmate.studio/l/x' }, { referrer: 'TikTok' }, { referrer: null }, { referrer: 'X' }])
  assert.deepEqual(r, [{ source: 'TikTok', clicks: 2 }, { source: DIRECT, clicks: 2 }, { source: 'X', clicks: 1 }])
})
t('the button sends its page referrer, the route reads it', () => {
  assert.match(readFileSync('app/l/[slug]/BioLinkButton.tsx', 'utf8'), /document\.referrer/)
  const route = readFileSync('app/api/bio/click/route.ts', 'utf8')
  assert.match(route, /bioClickSource\(/)
  assert.doesNotMatch(route, /headers\.get\('referer'\)/)
})
