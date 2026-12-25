#!/usr/bin/env node
/**
 * What /api/stripe/checkout sells. It runs the real route against a pretend Stripe:
 * every price a button sends opens a checkout, and nothing else does, whatever the
 * request asks for. White Label came off sale on Dec 24, 2026.
 *   node scripts/test-checkout-prices.mjs
 */
import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'
import { loadTs, loadWith, repoRoot } from './lib/load-ts.mjs'
import { fakeDb } from './lib/fake-db.mjs'

const read = p => readFileSync(join(repoRoot, p), 'utf8').replace(/\r\n/g, '\n')
const ids = text => Array.from(new Set(text.match(/price_1[A-Za-z0-9]{10,}/g) ?? []))
const { SUBSCRIPTIONS_ON_SALE, STRIPE_PLAN_PRICE_IDS } = loadTs(join(repoRoot, 'lib/site-facts.ts'))
const WHITE_LABEL = ['price_1TFMHt7OMwDowUuU56Fzw4fE', 'price_1TFMIG7OMwDowUuUcjNNGB0Q']

/** Asks the real route to sell `body`, and says what Stripe was asked for. */
async function buy(body, { plan = 'free' } = {}) {
  const asked = []
  const db = fakeDb({ user_settings: [{ user_id: 'u', plan }], workspaces: [], coupons: [], coupon_redemptions: [] })
  const route = loadWith('app/api/stripe/checkout/route.ts', {
    'next/server': { NextResponse: { json: (b, init) => new Response(JSON.stringify(b), init) } },
    'next/headers': { cookies: async () => ({ getAll: () => [], get: () => undefined }) },
    '@supabase/ssr': { createServerClient: () => ({}) },
    '@supabase/supabase-js': { createClient: () => db },
    '@/lib/mfa': { getSignedInUser: async () => ({ data: { user: { id: 'u', email: 'u@example.com' } } }) },
    '@/lib/supabase-admin': { getSupabaseAdmin: () => db },
    '@/lib/stripe': { stripe: {
      customers: { list: async () => ({ data: [] }) },
      checkout: { sessions: { list: async () => ({ data: [] }), create: async p => { asked.push(p); return { url: 'https://pay.test' } } } },
    } },
    '@/lib/partner-commission': { recordCodeReferral: async () => {} },
  })
  const res = await route.POST({ json: async () => body })
  return { status: res.status, body: await res.json(), asked }
}

test('White Label cannot be bought, by either route', async () => {
  for (const priceId of WHITE_LABEL) {
    const r = await buy({ priceId })
    assert.deepEqual([r.status, r.asked.length], [400, 0], priceId)
    assert.equal(r.body.url, undefined)
  }
  const old = await loadWith('app/api/stripe/whitelabel/route.ts', {
    'next/server': { NextResponse: { json: (b, init) => new Response(JSON.stringify(b), init) } },
  }).POST()
  assert.equal(old.status, 410)
})

test('no price outside the list can be bought: retired plans, packs, nonsense', async () => {
  const known = ids(read('app/api/stripe/webhook/route.ts') + read('lib/stripe-catalog.ts'))
  const refused = known.filter(id => !SUBSCRIPTIONS_ON_SALE.includes(id))
  assert.ok(refused.length > 20 && WHITE_LABEL.every(id => refused.includes(id)))
  for (const priceId of [...refused, 'price_other', '', null, undefined, 8, [SUBSCRIPTIONS_ON_SALE[0]], { id: SUBSCRIPTIONS_ON_SALE[0] }]) {
    const r = await buy({ priceId })
    assert.deepEqual([r.status, r.asked.length], [400, 0], String(priceId))
  }
})

test('every subscription button still opens the checkout for its own price', async () => {
  const screens = execSync("git grep -l \"fetch('/api/stripe/checkout'\" -- app components", { cwd: repoRoot, encoding: 'utf8' }).trim().split('\n')
  assert.ok(screens.length >= 6, screens.join())
  // Settings lists the credit packs too: they go to /api/stripe/credits, which has its own list.
  const packs = ids(read('app/api/stripe/credits/route.ts'))
  const sent = new Set(screens.flatMap(f => ids(read(f))).filter(id => !packs.includes(id)))
  assert.deepEqual([...sent].sort(), [...SUBSCRIPTIONS_ON_SALE].sort(), 'what the buttons send is what is on sale')
  for (const priceId of sent) {
    const { status, body, asked } = await buy({ priceId })
    assert.equal(status, 200, priceId)
    assert.equal(body.url, 'https://pay.test')
    assert.deepEqual(asked[0].line_items, [{ price: priceId, quantity: 1 }])
    assert.equal(asked[0].mode, 'subscription')
  }
})

test('the one-month pass sells Pro monthly, whatever price the request names', async () => {
  const { asked } = await buy({ pass: true, priceId: WHITE_LABEL[1] })
  assert.deepEqual(asked[0].line_items, [{ price: STRIPE_PLAN_PRICE_IDS.proMonthly, quantity: 1 }])
})

test('no other route takes its price from the request', () => {
  const routes = execSync('git grep -l "checkout.sessions.create" -- app lib', { cwd: repoRoot, encoding: 'utf8' }).trim().split('\n')
  for (const file of routes) {
    for (const id of WHITE_LABEL) assert.ok(!read(file).includes(id), `${file} names White Label`)
  }
  // The packs route is the only other one that is handed a price id, and it keeps its own list.
  const handed = routes.filter(f => /\b(priceId|price_id)\b[^\n]*(req\.json|body)|(req\.json|body)[^\n]*\b(priceId|price_id)\b/.test(read(f)))
  assert.deepEqual(handed.sort(), ['app/api/stripe/checkout/route.ts', 'app/api/stripe/credits/route.ts'])
  assert.match(read('app/api/stripe/credits/route.ts'), /\.(has|includes)\(priceId\)/)
})

test('no language still offers White Label', () => {
  // Read only by the settings tab of someone who has it, and by a table of what other tools sell.
  const kept = m => { delete m.app_settings.white_label_tab; delete m.app_settings_tabs.white_label; delete m.for_agencies.comparison_col_wl; return JSON.stringify(m) }
  for (const lang of ['en', 'es', 'de', 'fr', 'ja', 'ko', 'pt', 'ru', 'zh']) {
    assert.doesNotMatch(kept(JSON.parse(read(`messages/${lang}.json`))), /white.?label|"wl_|marca blanca|marca própria|marque blanche|белая метка|白标|ホワイトラベル|화이트 ?(라벨|레이블)/i, lang)
  }
})

test('an existing White Label subscription is still understood', () => {
  const webhook = read('app/api/stripe/webhook/route.ts'), catalog = read('lib/stripe-catalog.ts')
  for (const id of WHITE_LABEL) assert.ok(webhook.includes(id) && catalog.includes(id), id)
})
