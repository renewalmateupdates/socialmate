#!/usr/bin/env node
/**
 * Nobody who said no to our email gets any that isn't about something they did.
 *
 * On Dec 5, 2026 the monthly credits email still went to every account,
 * unconfirmed and opted-out included, and said credits had "just reset" (they
 * refill 30 days after each account's last refill). The "stopped posting"
 * check-ins, the weekly digest, the sign-up tips after day 0 and the admin
 * one-off emails didn't check either.
 *
 *   node scripts/test-email-optouts.mjs
 */
import { readFileSync, readdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(join(root, 'package.json'))
const ts = require('typescript')
const read = (rel) => readFileSync(join(root, rel), 'utf8').replace(/\r\n/g, '\n')

// The real lib/email-optouts.ts, with the page-through reads and the auth list
// faked so no database is needed.
const people = [
  { id: 'a', email: 'Yes@Example.com', email_confirmed_at: '2026-01-01' },
  { id: 'b', email: 'off@example.com', email_confirmed_at: '2026-01-01' },
  { id: 'c', email: 'replied@example.com', email_confirmed_at: '2026-01-01' },
]
const choices = { b: false, a: true }
const unsubscribed = ['c']
let failReads = false

function fakeDb() {
  return {
    from(table) {
      const filters = {}
      const q = {
        select: () => q,
        eq: (col, val) => { filters[col] = val; return q },
        limit: () => q,
        maybeSingle: async () => failReads
          ? { data: null, error: { message: 'down' } }
          : { data: filters.user_id in choices ? { iris_opt_in: choices[filters.user_id] } : null, error: null },
        then: (resolve) => resolve(failReads
          ? { data: null, error: { message: 'down' } }
          : { data: table === 'usage_events' && unsubscribed.includes(filters.user_id) ? [{ id: 1 }] : [], error: null }),
      }
      return q
    },
  }
}

function loadOptOuts() {
  const { outputText } = ts.transpileModule(read('lib/email-optouts.ts'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 },
  })
  const mod = { exports: {} }
  const localRequire = (id) => {
    if (id === '@/lib/admin-metrics') return { listAllAuthUsers: async () => people, selectAll: async () => [], oldestFirst: (q) => q }
    if (id === '@/lib/email-events') return { UNSUBSCRIBED_EVENT: 'email_unsubscribed' }
    if (id === '@/lib/iris-dispatch') return { irisAudience: () => [] }
    return require(id)
  }
  new Function('module', 'exports', 'require', outputText)(mod, mod.exports, localRequire)
  return mod.exports
}

const { hasOptedOut, dripRecipient } = loadOptOuts()

test('an unticked newsletter or an unsubscribe reply is a no', async () => {
  failReads = false
  assert.equal(await hasOptedOut(fakeDb(), 'a'), false)
  assert.equal(await hasOptedOut(fakeDb(), 'b'), true)
  assert.equal(await hasOptedOut(fakeDb(), 'c'), true)
})

test('a sign-up tip goes only to an account that still exists and never said no', async () => {
  failReads = false
  assert.equal(await dripRecipient(fakeDb(), 'yes@example.com'), 'a', 'matched without regard to case')
  assert.equal(await dripRecipient(fakeDb(), 'off@example.com'), null)
  assert.equal(await dripRecipient(fakeDb(), 'replied@example.com'), null)
  assert.equal(await dripRecipient(fakeDb(), 'deleted@example.com'), null)
})

test('a failed read stops the send instead of guessing', async () => {
  failReads = true
  await assert.rejects(hasOptedOut(fakeDb(), 'a'), /down/)
  await assert.rejects(dripRecipient(fakeDb(), 'yes@example.com'), /down/)
  failReads = false
})

// ─── Every sender that isn't about something the person did ──────────────────

const inngest = read('lib/inngest.ts')
const fn = (name) => {
  const start = inngest.indexOf(`export const ${name}`)
  assert.notEqual(start, -1, `${name} is gone`)
  const next = inngest.indexOf('\nexport const ', start + 1)
  return inngest.slice(start, next < 0 ? undefined : next)
}

test('the digest, the check-ins, the monthly email and the newsletter ask first', () => {
  assert.match(fn('weeklyDigest'), /emailOptOutIds\(supabase\)/)
  assert.match(fn('weeklyDigest'), /!optOut\.has\(id\)/)
  assert.match(fn('comebackEmails'), /emailOptOutIds\(db\)/)
  assert.match(fn('monthlyCreditsResetEmail'), /emailOptOutIds\(db\)/)
  assert.match(fn('irisAutoDispatch'), /irisRecipients\(db\)/)
  const stopped = read('lib/inngest-lifecycle.ts')
  assert.match(stopped, /emailOptOutIds\(db\)/)
  assert.match(stopped, /if \(optOut\.has\(u\.id\)\) continue/)
})

test('every sign-up tip after the welcome asks first', () => {
  const drip = fn('onboardingSequence')
  const step = (name, next) => drip.slice(drip.indexOf(`step.run('${name}'`), drip.indexOf(next, drip.indexOf(`step.run('${name}'`)))
  const day1 = step('send-day1-nudge', 'step.sleep')
  assert.match(day1, /await hasOptedOut\(db, profile\.id\)/)
  assert.ok(day1.indexOf('hasOptedOut') < day1.indexOf("from('notifications')"), 'read before anything is written')
  assert.ok(day1.indexOf('if (saidNo) return') < day1.indexOf('emails.send'))
  for (const name of ['send-day3-email', 'send-day7-email']) {
    const body = step(name, name === 'send-day3-email' ? 'step.sleep' : 'console.log')
    assert.match(body, /await dripRecipient\(getSupabaseAdmin\(\), email\)/, name)
    assert.ok(body.indexOf('if (!userId) return') > 0 && body.indexOf('if (!userId) return') < body.indexOf('emails.send'), name)
  }
})

test('every admin one-off and newsletter route asks first', () => {
  const routes = []
  const walk = (dir) => {
    for (const e of readdirSync(join(root, dir), { withFileTypes: true })) {
      const rel = `${dir}/${e.name}`
      if (e.isDirectory()) walk(rel)
      else if (e.name === 'route.ts') routes.push(rel)
    }
  }
  walk('app/api')
  // A route that sends to a list: a bulk send, a Resend batch, or a loop over
  // every account.
  const bulk = routes.filter(rel => /runBulkSend\(|resend\.batch\.send\(|for \(const u of users/.test(read(rel)))
  assert.ok(bulk.length >= 7, `found only ${bulk.join(', ')}`)
  for (const rel of bulk) {
    const src = read(rel)
    // The update email keeps its own copy of the same two reads (#810).
    assert.match(src, /emailOptOutIds\(|irisRecipients\(|UNSUBSCRIBED_EVENT[\s\S]*iris_opt_in/, `${rel} sends to a list without asking who said no`)
  }
})

// ─── The monthly credits email says what happens ─────────────────────────────

test('the monthly email never says credits just reset, and types no number', () => {
  const body = fn('monthlyCreditsResetEmail')
  assert.doesNotMatch(body, /just reset|credits are ready|credits available for/i)
  assert.match(body, /PLAN_AI_CREDITS\[plan\]/)
  assert.match(body, /every 30 days/)
  assert.doesNotMatch(body, /\$8\b|500 credits|1,000 posts/)
})

test('it only reaches confirmed outside accounts', () => {
  const body = fn('monthlyCreditsResetEmail')
  assert.match(body, /email_confirmed_at/)
  assert.match(body, /!isInternalEmail\(u\.email\)/)
})

test('it goes just before the day\'s email allowance resets', () => {
  const cron = fn('monthlyCreditsResetEmail').match(/\{\s*cron:\s*'([^']+)'\s*\}/)?.[1]
  const [minute, hour, day] = cron.split(' ')
  assert.equal(day, '1')
  assert.equal(hour, '23')
  assert.ok(Number(minute) >= 30 && Number(minute) <= 50)
})

// ─── Settings says what the switches do ──────────────────────────────────────

test('Settings keeps no switch that claims more than it does', () => {
  const settings = read('app/settings/page.tsx')
  assert.doesNotMatch(settings, /Email me when I have fewer than 10 credits/, 'that one is an in-app note')
  assert.doesNotMatch(settings, /Every Monday: posts published, credits used/, 'the digest is Sundays and has no credits')
  assert.match(settings, /Turning the newsletter off stops this too/)
  assert.match(inngest, /notification_prefs\?\.credits_low === false/, 'the in-app note can be turned off')
})

test('a switch that fails to save is not shown as saved', () => {
  const settings = read('app/settings/page.tsx')
  assert.match(settings, /setIrisOptIn\(!newVal\)/)
  assert.match(settings, /setNotifications\(notifications\)\n\s+setNotifSaving\(null\)\n\s+setToggleError\(key\)/)
})
