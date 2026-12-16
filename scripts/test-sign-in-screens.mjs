#!/usr/bin/env node
/**
 * Tests for the sign-in screens: what /login, /signup and /invite tell a person
 * who would otherwise be stuck.
 *
 * Dec 4, 2026, from the sign-up pass: /login showed a signed-in visitor an empty
 * form; the "Confirm your email" screen waited forever for someone who already
 * had an account (Supabase sends nothing); a Google account typing a password
 * only ever heard "Wrong email or password"; and inside TikTok's or Instagram's
 * browser the Google button leads to Google's refusal page.
 *
 *   node scripts/test-sign-in-screens.mjs
 */
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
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

const forward = load('lib/login-forward.ts')

function memoryStore() {
  const map = new Map()
  return { getItem: k => map.get(k) ?? null, setItem: (k, v) => map.set(k, String(v)) }
}

test('a signed-in visitor is sent on once, not again right away', () => {
  const store = memoryStore()
  const at = Date.parse('2026-12-04T12:00:00Z')
  assert.equal(forward.claimLoginForward(() => store, at), true)
  // Bounced straight back: show the form instead of looping.
  assert.equal(forward.claimLoginForward(() => store, at + 2_000), false)
  assert.equal(forward.claimLoginForward(() => store, at + forward.LOGIN_FORWARD_LOOP_MS - 1), false)
  // Later visits are sent on again.
  assert.equal(forward.claimLoginForward(() => store, at + forward.LOGIN_FORWARD_LOOP_MS), true)
})

test('without storage nobody is forwarded, because a loop could not be noticed', () => {
  assert.equal(forward.claimLoginForward(() => { throw new Error('SecurityError') }, 1), false)
  const full = { getItem: () => null, setItem: () => { throw new Error('QuotaExceededError') } }
  assert.equal(forward.claimLoginForward(() => full, 1), false)
})

test('/login forwards signed-in visitors, and asks for the 2FA code first', () => {
  const page = read('app/login/page.tsx')
  assert.match(page, /supabase\.auth\.getUser\(\)/)
  assert.match(page, /getAuthenticatorAssuranceLevel\(\)/)
  assert.match(page, /currentLevel !== 'aal2'/)
  // The aal check comes before the forward.
  assert.ok(page.indexOf("currentLevel !== 'aal2'") < page.indexOf('claimLoginForward(() => window.sessionStorage)'))
  assert.match(page, /router\.replace\(redirectTo\)/)
  // A sign-in the visitor starts is theirs to finish.
  assert.equal((page.match(/signingInRef\.current = true/g) ?? []).length, 3, 'every way of signing in (password, Google redirect, Google button) sets the flag')
})

test('a wrong password says how a Google account signs in', () => {
  assert.match(read('app/login/page.tsx'), /Wrong email or password\. If you joined with Google, use Continue with Google above\./)
})

test('the sign-up link on /login keeps where the person was headed', () => {
  const page = read('app/login/page.tsx')
  assert.match(page, /\/signup\?redirect=\$\{encodeURIComponent\(redirectTo\)\}/)
  assert.doesNotMatch(page, /href="\/signup"/)
  assert.doesNotMatch(page, /altHref="\/signup"/)
})

test('"Confirm your email" tells someone who already has an account what to do', () => {
  const page = read('app/signup/page.tsx')
  const done = page.slice(page.indexOf('Confirm your email'), page.indexOf('handleGoogleSignup}'))
  assert.match(done, /Already have an account with this email\?/)
  assert.match(done, /href=\{loginHref\}/)
  // Said to everyone: branching on Supabase's answer would reveal who has an account.
  assert.doesNotMatch(page, /identities/)
})

test('both pages warn in an app browser before the Google button', () => {
  for (const file of ['app/signup/page.tsx', 'app/login/page.tsx']) {
    const page = read(file)
    const note = page.indexOf('<InAppBrowserNote />')
    assert.ok(note > 0, `${file} shows the note`)
    assert.ok(note < page.search(/onClick=\{handleGoogle(Signup|Login)\}/), `${file} shows it above the button`)
  }
  const component = read('components/auth/InAppBrowserNote.tsx')
  assert.match(component, /from '@\/lib\/device-class'/)
  // The server renders nothing, so ordinary browsers never see it flash.
  assert.match(component, /\(\) => null\)/)
})

test('the app-browser names the note prints are the ones the detector returns', () => {
  const { inAppBrowser } = load('lib/device-class.ts')
  const component = read('components/auth/InAppBrowserNote.tsx')
  const agents = {
    tiktok: 'Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 musical_ly_38.1.0',
    instagram: 'Mozilla/5.0 (iPhone) Instagram 365.0.0',
    facebook: 'Mozilla/5.0 (iPhone) [FBAN/FBIOS;FBAV/490.0]',
    linkedin: 'Mozilla/5.0 (iPhone) LinkedInApp',
    snapchat: 'Mozilla/5.0 (iPhone) Snapchat/13.20',
  }
  for (const [app, ua] of Object.entries(agents)) {
    assert.equal(inAppBrowser(ua), app, ua)
    assert.match(component, new RegExp(`\\b${app}: '`), `a name for ${app}`)
  }
  assert.equal(inAppBrowser('Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1'), null)
})

test('an invite to another address offers to switch accounts, signing out first', () => {
  const route = read('app/api/team/accept/route.ts')
  assert.match(route, /code: 'email_mismatch'/)
  const page = read('app/invite/page.tsx')
  assert.match(page, /data\.code === 'email_mismatch'/)
  const switchAccount = page.slice(page.indexOf('const switchAccount'), page.indexOf('useEffect(() => {'))
  assert.ok(switchAccount.indexOf("signOut({ scope: 'local' })") < switchAccount.indexOf('window.location.assign(loginForInvite)'))
})

test('invites are stored in lowercase, as account emails are', () => {
  assert.match(read('app/api/team/invite/route.ts'), /String\(rawEmail \?\? ''\)\.trim\(\)\.toLowerCase\(\)/)
})

// The accept route, run for real with everything around it faked.
function loadAcceptRoute({ user, invite }) {
  const writes = []
  const activity = []
  const query = table => {
    const q = { table, op: 'select' }
    const chain = {
      select: () => chain,
      eq: () => chain,
      update: values => { q.op = 'update'; q.values = values; writes.push(q); return chain },
      insert: values => { q.op = 'insert'; q.values = values; writes.push(q); return chain },
      single: async () => ({ data: table === 'invite_tokens' ? invite : { plan: 'free' }, error: null }),
      maybeSingle: async () => ({ data: { id: 'ws-1' }, error: null }),
      then: resolve => resolve({ data: null, error: null, count: 0 }),
    }
    return chain
  }
  const stubs = {
    'next/server': { NextResponse: { json: (body, init) => ({ status: init?.status ?? 200, body }) } },
    'next/headers': { cookies: async () => ({ getAll: () => [], set: () => {} }) },
    '@supabase/ssr': { createServerClient: () => ({}) },
    '@/lib/mfa': { getSignedInUser: async () => ({ data: { user } }) },
    '@/lib/plan': { normalizePlan: () => 'free', PLAN_SEATS: { free: 2 } },
    '@/lib/supabase-admin': {
      getSupabaseAdmin: () => ({ from: query, auth: { admin: { getUserById: async () => ({ data: {} }) } } }),
    },
    '@/lib/workspace-activity': { logActivity: async entry => { activity.push(entry) } },
    '@/lib/mail': { REPLY_TO: 'x', logIfRejected: async () => {} },
    resend: { Resend: class {} },
  }
  const { outputText } = ts.transpileModule(read('app/api/team/accept/route.ts'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  })
  const mod = { exports: {} }
  new Function('module', 'exports', 'require', outputText)(mod, mod.exports, name => {
    assert.ok(name in stubs, `no stub for ${name}`)
    return stubs[name]
  })
  const post = body => mod.exports.POST({ json: async () => body })
  return { post, writes, activity }
}

const pendingInvite = {
  token: 't', owner_id: 'owner-1', email: 'invited@example.com', role: 'editor',
  used_at: null, expires_at: '2999-01-01T00:00:00Z',
}
const claimed = { token: 't', userId: 'invited-id', email: 'invited@example.com' }

test('accepting an invite needs a session, whatever the request claims', async () => {
  const route = loadAcceptRoute({ user: null, invite: pendingInvite })
  assert.equal((await route.post(claimed)).status, 401)
  assert.equal(route.writes.length, 0)
})

test('someone else cannot accept it by naming the invited address', async () => {
  const route = loadAcceptRoute({ user: { id: 'other-id', email: 'other@example.com' }, invite: pendingInvite })
  const res = await route.post(claimed)
  assert.equal(res.body.code, 'email_mismatch')
  assert.equal(route.writes.length, 0)
})

test('the invited person accepts, recorded under their own id', async () => {
  const route = loadAcceptRoute({ user: { id: 'real-id', email: 'Invited@Example.com' }, invite: pendingInvite })
  assert.equal((await route.post({ token: 't' })).status, 200)
  assert.deepEqual(route.writes.map(w => `${w.op} ${w.table}`), ['update team_members', 'update invite_tokens'])
  assert.equal(route.activity[0].user_id, 'real-id')
  assert.match(read('app/invite/page.tsx'), /res\.status === 401/)
})
