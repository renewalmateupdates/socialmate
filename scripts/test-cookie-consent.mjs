#!/usr/bin/env node
/**
 * Decline on the cookie banner has to do something. Until Dec 23, 2026 the answer
 * was saved and Google Analytics never read it, under a banner that said we only
 * used essential cookies.
 *
 *   node scripts/test-cookie-consent.mjs
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import test, { beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import ts from 'typescript'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = p => readFileSync(join(root, p), 'utf8')

const js = ts.transpileModule(read('lib/cookie-consent.ts'), { compilerOptions: { module: 'esnext', target: 'es2022' } }).outputText
let n = 0
let consent, saved, marks, wiped, storageWorks
beforeEach(async () => {
  saved = {}; marks = {}; wiped = []; storageWorks = true
  const guard = f => (...a) => { if (!storageWorks) throw new Error('blocked'); return f(...a) }
  globalThis.window = Object.assign(new EventTarget(), { location: { hostname: 'www.socialmate.studio' } })
  globalThis.localStorage = {
    getItem: guard(k => saved[k] ?? null),
    setItem: guard((k, v) => { saved[k] = v }),
    removeItem: guard(k => { delete saved[k] }),
  }
  globalThis.document = {
    documentElement: { toggleAttribute: (k, on) => { marks[k] = on } },
    get cookie() { return '_ga=GA1.1.2; _ga_ABC123=GS1; sb-token=keep; _gather=keep' },
    set cookie(v) { wiped.push(v) },
  }
  consent = await import(`data:text/javascript,${encodeURIComponent(js)}#${n++}`)
})

test('an answer always wins, wherever the person is', () => {
  for (const zone of ['Europe/Berlin', 'America/New_York', '']) {
    assert.equal(consent.analyticsAllowed('declined', zone), false, zone)
    assert.equal(consent.analyticsAllowed('accepted', zone), true, zone)
  }
})

test('with no answer, Europe is asked first and everyone else is not', () => {
  for (const zone of ['Europe/Berlin', 'Europe/London', 'Europe/Zurich', 'Europe/Oslo', 'Atlantic/Reykjavik', 'Atlantic/Canary', 'Atlantic/Azores', 'Atlantic/Madeira', 'Asia/Nicosia', 'Africa/Ceuta']) {
    assert.equal(consent.analyticsAllowed(null, zone), false, zone)
  }
  for (const zone of ['America/New_York', 'America/Sao_Paulo', 'Asia/Kolkata', 'Atlantic/Bermuda', 'Africa/Lagos', '']) {
    assert.equal(consent.analyticsAllowed(null, zone), true, zone)
  }
})

test('an answer is saved, hides the banner, tells the page, and can be taken back', () => {
  let told = 0
  const stop = consent.onConsentChange(() => { told++ })
  consent.setConsent('declined')
  assert.equal(saved.cookie_consent, 'declined')
  assert.equal(marks['data-cookie-consent'], true)
  assert.equal(consent.readConsent(), 'declined')
  consent.setConsent(null)
  assert.equal(consent.readConsent(), null)
  assert.equal(marks['data-cookie-consent'], false)
  assert.equal(told, 2)
  stop(); consent.setConsent('accepted')
  assert.equal(told, 2)
})

test('a browser that blocks storage still keeps the answer for the page', () => {
  storageWorks = false
  consent.setConsent('declined')
  assert.equal(consent.readConsent(), 'declined')
  assert.equal(consent.analyticsAllowedHere(), false)
})

test('off stops Google Analytics and removes only its cookies; on removes nothing', () => {
  consent.switchAnalytics('G-1', false)
  assert.equal(window['ga-disable-G-1'], true)
  const names = Array.from(new Set(wiped.map(c => c.split('=')[0])))
  assert.deepEqual(names, ['_ga', '_ga_ABC123'])
  assert.ok(wiped.some(c => c.includes('domain=.socialmate.studio')), 'Google sets them on the parent domain')
  assert.ok(wiped.every(c => c.includes('max-age=0')))
  wiped.length = 0
  consent.switchAnalytics('G-1', true)
  assert.equal(window['ga-disable-G-1'], false)
  assert.equal(wiped.length, 0)
})

test('Google Analytics and the sign-up source both go through the answer', () => {
  const ga = read('components/GoogleAnalytics.tsx')
  assert.match(ga, /if \(!GA_ID \|\| !allowed\) return null/)
  assert.match(ga, /analyticsAllowedHere, \(\) => false\)/, 'the server never sends the script')
  assert.match(read('lib/attribution-client.ts'), /if \(readConsent\(\) === 'declined'\) return/)
  // One place knows the key. The head script in the layout can't import it.
  for (const file of ['components/CookieBanner.tsx', 'components/GoogleAnalytics.tsx', 'lib/attribution-client.ts']) {
    assert.doesNotMatch(read(file), /'cookie_consent'/, file)
  }
})

test('the banner says what it does, and the privacy page can bring it back', () => {
  const banner = read('components/CookieBanner.tsx')
  assert.match(banner, /Google Analytics/)
  assert.doesNotMatch(banner, /essential cookies|no tracking/i)
  assert.match(read('app/privacy/page.tsx'), /<CookieChoice \/>/)
})
