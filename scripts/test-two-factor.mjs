#!/usr/bin/env node
/**
 * Two-factor is enforced where the session is used, not just on /login.
 *
 * Until Dec 4, 2026 only the sign-in form asked for the six-digit code. The
 * password alone made a session, and every app page and API route answered it,
 * so anyone with the password could skip the code by opening /dashboard. These
 * tests hold the rule (lib/mfa.ts), and fail if a server file ever asks
 * Supabase who is calling without it.
 *
 *   node scripts/test-two-factor.mjs
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { dirname, join, relative, sep } from 'node:path'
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
  new Function('module', 'exports', 'require', outputText)(mod, mod.exports, require)
  return mod.exports
}

const mfa = load('lib/mfa.ts')

/** An access token shaped like Supabase's: only the payload matters here. */
function token(claims) {
  const part = obj => Buffer.from(JSON.stringify(obj)).toString('base64url')
  return `${part({ alg: 'HS256' })}.${part(claims)}.signature`
}

const verified = [{ id: 'f1', factor_type: 'totp', status: 'verified' }]
const unfinished = [{ id: 'f2', factor_type: 'totp', status: 'unverified' }]

/** A client whose getUser answers `user` and whose session holds `accessToken`. */
function client(user, accessToken) {
  const calls = []
  return {
    calls,
    auth: {
      getUser: async () => {
        calls.push('getUser')
        return user ? { data: { user }, error: null } : { data: { user: null }, error: new Error('no session') }
      },
      getSession: async () => {
        calls.push('getSession')
        return { data: { session: accessToken ? { access_token: accessToken } : null } }
      },
    },
  }
}

test('two-factor is on only once a factor is verified', () => {
  assert.equal(mfa.hasVerifiedFactor(null), false)
  assert.equal(mfa.hasVerifiedFactor({}), false)
  assert.equal(mfa.hasVerifiedFactor({ factors: [] }), false)
  assert.equal(mfa.hasVerifiedFactor({ factors: unfinished }), false, 'a setup nobody finished locks nobody out')
  assert.equal(mfa.hasVerifiedFactor({ factors: [...unfinished, ...verified] }), true)
})

test('the assurance level is read from the token, and anything unreadable is not level two', () => {
  assert.equal(mfa.tokenAal(token({ aal: 'aal1' })), 'aal1')
  assert.equal(mfa.tokenAal(token({ aal: 'aal2', user_metadata: { name: 'Zoë Brontë 🚀' } })), 'aal2')
  for (const bad of [null, undefined, '', 'nonsense', 'a.b.c', token({}), token({ aal: 2 })]) {
    assert.equal(mfa.tokenAal(bad), null, String(bad))
  }
})

test('the code is needed only for an account with two-factor whose session has not passed it', () => {
  const on = { factors: verified }
  assert.equal(mfa.needsSecondFactor(on, token({ aal: 'aal1' })), true)
  assert.equal(mfa.needsSecondFactor(on, null), true, 'no token to read is not a pass')
  assert.equal(mfa.needsSecondFactor(on, token({ aal: 'aal2' })), false)
  assert.equal(mfa.needsSecondFactor({ factors: [] }, token({ aal: 'aal1' })), false)
  assert.equal(mfa.needsSecondFactor(null, token({ aal: 'aal1' })), false)
})

test('getSignedInUser is plain getUser for everyone without two-factor', async () => {
  for (const user of [null, { id: 'u1' }, { id: 'u1', factors: unfinished }]) {
    const c = client(user, token({ aal: 'aal1' }))
    const { data } = await mfa.getSignedInUser(c)
    assert.equal(data.user, user)
    assert.deepEqual(c.calls, ['getUser'], 'no extra work, no extra request')
  }
})

test('with two-factor on, the account is signed in only after the code', async () => {
  const user = { id: 'u2', factors: verified }

  const before = await mfa.getSignedInUser(client(user, token({ aal: 'aal1' })))
  assert.equal(before.data.user, null)
  assert.equal(before.error.code, mfa.SECOND_FACTOR_CODE)
  assert.equal(before.error.status, 401)

  const after = await mfa.getSignedInUser(client(user, token({ aal: 'aal2' })))
  assert.equal(after.data.user, user)
  assert.equal(after.error, null)
})

test('a route that takes the token from its Authorization header is judged by that token', async () => {
  const user = { id: 'u3', factors: verified }
  const c = client(user, null)
  assert.equal((await mfa.getSignedInUser(c, token({ aal: 'aal2' }))).data.user, user)
  assert.equal((await mfa.getSignedInUser(c, token({ aal: 'aal1' }))).data.user, null)
  assert.ok(!c.calls.includes('getSession'), 'the header token is the one getUser checked')
})

// ── Wiring ──────────────────────────────────────────────────────────────────

function sourceFiles(dir) {
  return readdirSync(join(root, dir)).flatMap(name => {
    const rel = `${dir}/${name}`
    if (statSync(join(root, rel)).isDirectory()) return sourceFiles(rel)
    return /\.(ts|tsx)$/.test(name) ? [rel] : []
  })
}

/** Files that may call getUser() themselves, each with its reason. */
const ALLOWED = {
  'lib/mfa.ts': 'the one place the rule is applied',
  'lib/activation.ts': 'browser code',
  'app/start/route.ts': 'only picks where to send the person; proxy.ts guards that page',
}

/** Real calls to `something.auth.getUser(...)`, so a comment about one doesn't count. */
function bareCalls(rel, src = read(rel)) {
  const sf = ts.createSourceFile(rel, src, ts.ScriptTarget.Latest, true, rel.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  let found = 0
  const visit = node => {
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === 'getUser') {
      const target = node.expression.expression
      if (ts.isPropertyAccessExpression(target) && target.name.text === 'auth') found++
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return found
}

const isClientFile = src => /^\s*['"]use client['"]/.test(src)

test('no server file asks Supabase who is calling without the two-factor rule', () => {
  const bare = []
  for (const rel of [...sourceFiles('app'), ...sourceFiles('lib')]) {
    if (ALLOWED[rel]) continue
    const src = read(rel)
    if (!isClientFile(src) && bareCalls(rel, src)) bare.push(rel)
  }
  assert.deepEqual(bare, [], "use getSignedInUser() from '@/lib/mfa' (lib/mfa.ts says why)")
})

test('the scan sees a bare call, and not a comment or the safe one', () => {
  assert.equal(bareCalls('app/api/x/route.ts', 'const { data } = await supabase.auth.getUser()'), 1)
  assert.equal(bareCalls('app/api/x/route.ts', 'return getSupabase().auth.getUser(token)'), 1)
  assert.equal(bareCalls('app/api/x/route.ts', '// supabase.auth.getUser() is a round trip\nawait getSignedInUser(supabase)'), 0)
})

test('every allowed file still exists and still needs its entry', () => {
  for (const rel of Object.keys(ALLOWED)) assert.ok(bareCalls(rel), rel)
})

test('proxy.ts sends an app page back to the code screen, keeping where it was headed', () => {
  const src = read('proxy.ts')
  const check = src.indexOf('needsSecondFactor(user, session?.access_token)')
  assert.ok(check > src.indexOf('if (!user)'), 'after the signed-out redirect')
  assert.ok(check < src.indexOf('setupReturnPath(pathname'), 'before anything else lets them through')
  assert.match(src, /new URL\('\/login', request\.url\)\s*\n\s*codeUrl\.searchParams\.set\('redirect', pathname \+ request\.nextUrl\.search\)/)
  // A refreshed session cookie has to survive the redirect.
  assert.match(src, /supabaseResponse\.cookies\.getAll\(\)\.forEach\(cookie => redirect\.cookies\.set\(cookie\)\)\s*\n\s*return redirect\s*\n\s*\}\s*\n\s*\}/)
})

test('app screens outside the proxy list are covered by the sidebar', () => {
  const src = read('components/Sidebar.tsx')
  assert.match(src, /needsSecondFactor\(data\.user, session\?\.access_token\)/)
  assert.match(src, /window\.location\.replace\(`\/login\?redirect=\$\{encodeURIComponent\(here\)\}`\)/)
})

test('after the code, the app loads afresh; a password reset asks for the code first', () => {
  const login = read('app/login/page.tsx')
  const verify = login.slice(login.indexOf('const handleMfaVerify'), login.indexOf('// ── 2FA challenge screen'))
  assert.match(verify, /fetch\('\/api\/auth\/track-login', \{ method: 'POST', keepalive: true \}\)/)
  assert.match(verify, /window\.location\.assign\(redirectTo\)/)
  assert.match(login, /Lost your authenticator app\?/)
  // Both sign-in paths: client navigation keeps what the providers read while signed out.
  assert.doesNotMatch(login, /router\.push\(redirectTo\)/)

  const reset = read('app/reset-password/page.tsx')
  const submit = reset.slice(reset.indexOf('const handleReset'), reset.indexOf('if (sessionChecking)'))
  const code = submit.indexOf('mfa.challengeAndVerify(')
  assert.ok(code > -1 && code < submit.indexOf('updateUser('), 'the code is checked before the password changes')
})

test('Enter sends the code, on the sign-in screen and in Settings', () => {
  for (const [file, send] of [['app/login/page.tsx', 'handleMfaVerify'], ['app/settings/page.tsx', 'handleVerify2FA']]) {
    const src = readFileSync(join(root, file), 'utf8'), form = src.slice(src.indexOf(`onSubmit={e => { e.preventDefault(); void ${send}() }}`)), inside = form.slice(0, form.indexOf('</form>'))
    assert.ok(inside.length > 200 && inside.length < 4000, `${file}: the code box is not in a form that sends it`)
    assert.match(inside, /inputMode="numeric"/)
    const buttons = inside.match(/<button[^>]*?(?=>|onClick)/g)
    assert.equal(buttons.filter(b => /type="submit"/.test(b)).length, 1, file)
    assert.ok(buttons.every(b => /type="(submit|button)"/.test(b)), `${file}: a button with no type would send the form`)
  }
})
