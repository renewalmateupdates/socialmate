#!/usr/bin/env node
/**
 * Tests that /signup sends a real first screen, and that no page hands the server an
 * empty Suspense fallback.
 *
 * /signup reads useSearchParams(), which opts it out of static prerendering, so
 * whatever its Suspense fallback is IS the HTML the server sends. It was an empty
 * dark div: no heading, no text, a blank screen until the whole JS bundle hydrated.
 * A logged-out crawl of the sitemap (scripts/crawl-site.mjs, Dec 2, 2026) found it:
 * /signup had no <h1> and about 30 characters of text, the one page of the 904 where
 * /login already ships a skeleton for the same reason.
 *
 *   node scripts/test-signup-first-paint.mjs
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join, relative } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = p => readFileSync(join(root, p), 'utf8')
const walk = dir => readdirSync(dir).flatMap(f => {
  const p = join(dir, f)
  return statSync(p).isDirectory() ? walk(p) : [p]
})

test('the signup page falls back to a skeleton that carries its real heading', () => {
  const page = read('app/signup/page.tsx')
  const skeleton = read('app/signup/SignupSkeleton.tsx')

  assert.match(page, /import SignupSkeleton from '\.\/SignupSkeleton'/)
  assert.match(page, /<Suspense fallback=\{<SignupSkeleton \/>\}>/)

  // The words a visitor reads before the JavaScript runs are the ones the form shows after it.
  // (The page has a second AuthShell, "Confirm your email", for after the form is sent.)
  const headline = /headline="([^"]+)"\s+sub=\{fromTool/.exec(page)?.[1]
  assert.ok(headline, 'the form passes AuthShell a headline')
  assert.ok(skeleton.includes(`>${headline}</h1>`), `the skeleton's <h1> says "${headline}"`)
  assert.ok(page.includes(": 'Free plan, no card, about a minute.'}"), 'the form still ends on this default sub line')
  assert.ok(skeleton.includes('Free plan, no card, about a minute.'), 'the skeleton opens with the same default sub line')
})

test('the route-transition skeleton is the same one', () => {
  assert.match(read('app/signup/loading.tsx'), /<SignupSkeleton \/>/)
})

test('the skeleton is laid out like AuthShell, so hydration does not jump', () => {
  const shell = read('components/instrument/AuthShell.tsx')
  const skeleton = read('app/signup/SignupSkeleton.tsx')
  const shellRoot = /<div className="(dark grid min-h-dvh[^"]+)">/.exec(shell)?.[1]
  const shellHeading = /<h1 className="([^"]+)">\{headline\}<\/h1>/.exec(shell)?.[1]
  assert.ok(shellRoot && shellHeading, 'AuthShell still has the markup this test reads')
  assert.ok(skeleton.includes(`className="${shellRoot}"`), 'same outer grid')
  assert.ok(skeleton.includes(`<h1 className="${shellHeading}">`), 'same heading style')
  assert.match(skeleton, /<Link href="\/login"[^>]*>\s*Sign in\s*<\/Link>/, 'the header shows the same "Sign in" link as the form')
})

test('no page hands the server an empty Suspense fallback', () => {
  const empty = /<Suspense\s+fallback=\{(null|<div[^>]*\/>|<>\s*<\/>)\}/
  const offenders = walk(join(root, 'app'))
    .filter(f => /[\\/]page\.tsx$/.test(f))
    .filter(f => empty.test(readFileSync(f, 'utf8')))
    .map(f => relative(root, f).replace(/\\/g, '/'))
  assert.deepEqual(offenders, [], 'a fallback with no text is what the server sends for a page that reads useSearchParams')
})

// The cookie bar was client-only, so on a slow phone it popped in about 2.5 s
// after the first paint, as the largest thing on /signup and /login, over the
// sign-up button (measured Dec 3, 2026).
test('the cookie bar comes with the page, hidden for anyone who answered', () => {
  const widgets = read('components/LazyClientComponents.tsx')
  assert.match(widgets, /import CookieBanner from '@\/components\/CookieBanner'/)
  assert.doesNotMatch(widgets, /dynamic\(\(\) => import\('@\/components\/CookieBanner'\)/)
  const banner = read('components/CookieBanner.tsx')
  assert.match(banner, /useSyncExternalStore\(onConsentChange, .*, \(\) => false\)/, 'the server render shows it')
  assert.match(banner, /<div data-nosnippet className="cookie-banner /)
  assert.match(read('app/layout.tsx'), /localStorage\.getItem\('cookie_consent'\)\)\{h\.setAttribute\('data-cookie-consent'/)
  assert.match(read('app/globals.css'), /html\[data-cookie-consent\] \.cookie-banner,\s*html\[data-cookie-consent\] \.cookie-room \{ display: none; \}/)
})

test('the screens with buttons at the bottom leave the bar room', () => {
  for (const file of [
    'components/instrument/AuthShell.tsx',
    'app/signup/SignupSkeleton.tsx',
    'app/login/LoginSkeleton.tsx',
    'app/onboarding/OnboardingClient.tsx',
  ]) {
    assert.match(read(file), /<div aria-hidden="true" className="cookie-room" \/>/, file)
  }
})
