#!/usr/bin/env node
/**
 * Google sign-in through Google Identity Services (Dec 16, 2026): Google's
 * window names SocialMate instead of the Supabase project domain.
 * lib/google-id.ts, components/auth/GoogleIdButton.tsx, app/api/auth/google.
 *
 *   node scripts/test-google-id.mjs
 */
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { createHash } from 'node:crypto'
import test from 'node:test'
import assert from 'node:assert/strict'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(join(root, 'package.json'))
const ts = require('typescript')
const read = p => readFileSync(join(root, p), 'utf8')
function load(rel) {
  const { outputText } = ts.transpileModule(read(rel), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  })
  const mod = { exports: {} }
  new Function('module', 'exports', 'require', 'process', outputText)(mod, mod.exports, require, { env: {} })
  return mod.exports
}
const g = load('lib/google-id.ts')

test('uses the verified SocialMate Web client', () => {
  assert.equal(g.GOOGLE_WEB_CLIENT_ID, '976460126505-c8rvmmtvhe0ejkk5t6ojpihl11c280gn.apps.googleusercontent.com')
})

test('only origins the client allows try GIS', () => {
  assert.ok(g.gisAllowedOrigin('https://socialmate.studio'))
  assert.ok(g.gisAllowedOrigin('http://localhost:3000'))
  assert.ok(!g.gisAllowedOrigin('https://socialmate-git-x.vercel.app'))
  assert.ok(!g.gisAllowedOrigin('https://socialmate.studio.evil.com'))
})

test('Google gets the SHA-256 of the nonce Supabase gets', async () => {
  const raw = g.randomNonce()
  assert.match(raw, /^[0-9a-f]{32}$/)
  assert.notEqual(raw, g.randomNonce())
  assert.equal(await g.sha256Hex(raw), createHash('sha256').update(raw).digest('hex'))
})

test('the route checks its body', () => {
  const jwt = 'a.b.c'
  assert.deepEqual(g.parseGoogleSignInBody({ credential: jwt, nonce: 'ab'.repeat(16), redirect: '/pricing' }),
    { credential: jwt, nonce: 'ab'.repeat(16), redirect: '/pricing' })
  assert.equal(g.parseGoogleSignInBody({ credential: jwt, nonce: 'ab'.repeat(16) }).redirect, null)
  assert.equal(g.parseGoogleSignInBody({ credential: 'nope', nonce: 'ab'.repeat(16) }), null)
  assert.equal(g.parseGoogleSignInBody({ credential: jwt, nonce: 'short' }), null)
  assert.equal(g.parseGoogleSignInBody(null), null)
})

test('the route finishes like /auth/callback', () => {
  const route = read('app/api/auth/google/route.ts')
  assert.match(route, /signInWithIdToken\(/)
  assert.match(route, /nonce: parsed\.nonce/)
  assert.match(route, /finishLinkSignIn\(/)
  assert.match(route, /later: after/)
})

test('both pages use the button, keep the redirect fallback, and sign-up waits for Terms', () => {
  for (const p of ['app/login/page.tsx', 'app/signup/page.tsx']) {
    const s = read(p)
    assert.match(s, /<GoogleIdButton/)
    assert.match(s, /signInWithOAuth\(/, `${p} keeps the redirect sign-in as the fallback`)
  }
  const signup = read('app/signup/page.tsx')
  assert.match(signup, /enabled=\{tosAccepted\}/)
  assert.match(signup, /setNewsletterNoCookie\(!newsletterOptIn\)[^\n]*\}\}/)
  const btn = read('components/auth/GoogleIdButton.tsx')
  assert.match(btn, /isAndroidApp\(/, 'the Android app keeps its own path')
})
