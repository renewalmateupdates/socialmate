/**
 * The name beside our logo is "SocialMate Studio" (Joshua, Jan 1, 2027), because another company is
 * called SocialMate too. A page that brings its own header is where the short name would come back.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'

const read = f => readFileSync(f, 'utf8')
const files = ['app', 'components'].flatMap(d =>
  readdirSync(d, { recursive: true }).map(f => `${d}/${String(f).replaceAll('\\', '/')}`).filter(f => f.endsWith('.tsx')))

// The logo, then the first text after it.
const short = text => /src="\/logo\.png"[^>]*\/>\s*<(?:span|div)\b[^<>]*>\s*SocialMate\s*</.test(text)

test('the name beside the logo is the full one, everywhere', () => {
  assert.ok(short('<img src="/logo.png" alt="" />\n<span className="x">SocialMate</span>'), 'finds the short name')
  assert.ok(!short('<img src="/logo.png" alt="" />\n<span className="x">SocialMate Studio</span>'))
  const withLogo = files.filter(f => read(f).includes('src="/logo.png"'))
  assert.ok(withLogo.length > 30)
  assert.deepEqual(withLogo.filter(f => short(read(f))), [])
})

test('the installed app says the full name and no platform count that can go stale', () => {
  const m = JSON.parse(read('public/manifest.json'))
  assert.equal(m.name, 'SocialMate Studio')
  assert.doesNotMatch(m.description, /\d/)
})

test('the FAQ and the files AI assistants read say who we are not', () => {
  assert.match(read('lib/site-facts.ts'), /not connected to socialmate\.app/)
  assert.match(read('app/faq/page.tsx'), /BRAND\.notThem/)
  assert.ok(read('lib/llms.ts').split('BRAND.notThem').length >= 4)
})
