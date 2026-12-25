// The AI Video Editor's rules and its check of Gemini's answer (lib/video-edit.ts).
// Run: node scripts/test-video-edit.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import ts from 'typescript'

const require = createRequire(import.meta.url)
const src = fs.readFileSync('lib/video-edit.ts', 'utf8')
const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText
const mod = { exports: {} }
new Function('module', 'exports', 'require', js)(mod, mod.exports, require)
const V = mod.exports

test('prices and sizes', () => {
  assert.equal(V.VIDEO_EDIT_PRICE, '$5')
  assert.equal(V.VIDEO_EDIT_PACK_PRICE, '$1.99')
  assert.equal(V.VIDEO_EDIT_PLAN.editsPerMonth, 40)
  assert.equal(V.VIDEO_EDIT_PACK.edits, 20)
})

const allowance = has => V.editAllowance({ planEdits: 0, planUsed: 0, subscribed: false, monthUsed: 0, packsBought: 0, packUsed: 0, ...has })

test('allowance: the plan first, then the add-on, then top-ups, nothing without any', () => {
  assert.deepEqual(allowance({ planEdits: 10 }), { allowed: true, source: 'plan', planLeft: 10, monthLeft: 0, packLeft: 0 })
  assert.deepEqual(allowance({ planEdits: 10, subscribed: true, packsBought: 1 }), { allowed: true, source: 'plan', planLeft: 10, monthLeft: 40, packLeft: 20 })
  assert.equal(allowance({ planEdits: 10, planUsed: 10, subscribed: true }).source, 'month')
  assert.equal(allowance({ planEdits: 10, planUsed: 10, packsBought: 1 }).source, 'pack')
  assert.equal(allowance({ planEdits: 10, planUsed: 10 }).allowed, false)
  assert.equal(allowance({ planEdits: 10, planUsed: 13 }).planLeft, 0)
  assert.deepEqual(allowance({ subscribed: true }), { allowed: true, source: 'month', planLeft: 0, monthLeft: 40, packLeft: 0 })
  assert.equal(allowance({ subscribed: true, monthUsed: 40, packsBought: 1 }).source, 'pack')
  assert.equal(allowance({ subscribed: true, monthUsed: 40, packsBought: 1, packUsed: 20 }).allowed, false)
  assert.equal(allowance({}).allowed, false)
  assert.equal(allowance({ packsBought: 2, packUsed: 25 }).packLeft, 15)
  assert.equal(allowance({ monthUsed: 99 }).monthLeft, 0)
})

test('the plan month runs from the 1st to the next 1st, UTC, across a year end', () => {
  const dec = V.planEditMonth(new Date('2026-12-31T23:59:59Z'))
  assert.equal(dec.start.toISOString(), '2026-12-01T00:00:00.000Z')
  assert.equal(dec.end.toISOString(), '2027-01-01T00:00:00.000Z')
  assert.equal(V.planEditMonth(new Date('2027-01-01T00:00:00Z')).start.toISOString(), '2027-01-01T00:00:00.000Z')
  // West of UTC, midnight on the 1st is still the 31st. The screen names the 1st.
  assert.equal(V.refillDay(dec.end.toISOString(), true), 'Jan 1')
})

// ── lib/video-edit-server.ts, run for real on a made-up database and Stripe ──

function server({ plan = 'free', sub = null, packs = 0, rows = [] } = {}) {
  let n = 0
  const table = rows.map(r => ({ id: `old${++n}`, user_id: 'u1', event_type: 'video_edit', created_at: new Date().toISOString(), ...r }))
  const db = { rows: table, from: () => {
    const tests = []; let op = 'read', head = false, max = Infinity, made = null
    const q = {
      select: (_, o) => { head = !!o?.head; return q },
      insert: row => { op = 'insert'; made = { id: `new${++n}`, created_at: new Date().toISOString(), ...row }; table.push(made); return q },
      delete: () => { op = 'delete'; return q },
      eq: (k, v) => { tests.push(r => (k === 'metadata->>source' ? r.metadata.source : r[k]) === v); return q },
      gte: (k, v) => { tests.push(r => r[k] >= v); return q },
      order: () => q, limit: m => { max = m; return q },
      single: async () => ({ data: { id: made.id }, error: null }),
      then: (ok, bad) => Promise.resolve().then(() => {
        const hit = table.filter(r => tests.every(t => t(r)))
        if (op === 'delete') { for (const r of hit) table.splice(table.indexOf(r), 1); return { error: null } }
        return head ? { count: hit.length, error: null } : { data: hit.slice(0, max), error: null }
      }).then(ok, bad),
    }
    return q
  } }
  const stubs = {
    '@/lib/stripe': { stripe: {
      subscriptions: { search: async () => ({ data: sub ? [sub] : [] }) },
      paymentIntents: { search: async () => ({ data: Array(packs).fill({ amount_received: 199 }), has_more: false }) },
    } },
    '@/lib/internal-accounts': { isInternalEmail: e => e === 'ours@example.com' },
    '@/lib/plan': { PLAN_VIDEO_EDITS: { free: 0, pro: 10, agency: 10 }, resolveWorkspacePlan: async () => plan },
    '@/lib/video-edit': V,
  }
  const out = { exports: {} }
  new Function('module', 'exports', 'require', ts.transpileModule(fs.readFileSync('lib/video-edit-server.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText)(out, out.exports, k => stubs[k])
  return { db, ...out.exports }
}
const used = (source, count, created_at) => Array.from({ length: count }, () => ({ metadata: { source }, ...(created_at && { created_at }) }))
const ADD_ON = { id: 'sub1', customer: 'cus1', items: { data: [{ current_period_start: Date.now() / 1000 - 86400, current_period_end: Date.now() / 1000 + 86400 }] } }

test('Pro has 10 a month, last month does not count, and Free has none', async () => {
  const pro = server({ plan: 'pro', rows: [...used('plan', 3), ...used('plan', 9, '2020-01-05T00:00:00Z')] })
  const s = await pro.editorStatus(pro.db, 'u1')
  assert.deepEqual([s.allowed, s.source, s.planEdits, s.planLeft, s.subscribed], [true, 'plan', 10, 7, false])
  const agency = server({ plan: 'agency' })
  assert.equal((await agency.editorStatus(agency.db, 'u1')).planLeft, 10)
  const free = server({ rows: used('plan', 2) })
  const f = await free.editorStatus(free.db, 'u1')
  assert.deepEqual([f.allowed, f.planEdits, f.planLeft], [false, 0, 0])
  await assert.rejects(free.reserveVideoEdit(free.db, 'u1'), free.EditLimitError)
  assert.equal(free.db.rows.length, 2, 'a refused edit leaves no row')
})

test('an edit is taken from the plan, then the add-on, then a top-up, and can be given back', async () => {
  const x = server({ plan: 'pro', sub: ADD_ON, packs: 1, rows: used('plan', 9) })
  const last = await x.reserveVideoEdit(x.db, 'u1')
  assert.equal(last.source, 'plan')
  assert.equal((await x.reserveVideoEdit(x.db, 'u1')).source, 'month')
  await last.release()
  assert.equal((await x.reserveVideoEdit(x.db, 'u1')).source, 'plan')
  const y = server({ plan: 'pro', packs: 1, rows: used('plan', 10) })
  assert.equal((await y.reserveVideoEdit(y.db, 'u1')).source, 'pack')
})

test('two requests at once cannot both take the last included edit', async () => {
  const x = server({ plan: 'pro', rows: used('plan', 9) })
  const both = await Promise.allSettled([x.reserveVideoEdit(x.db, 'u1'), x.reserveVideoEdit(x.db, 'u1')])
  assert.deepEqual(both.map(r => r.status).sort(), ['fulfilled', 'rejected'])
  assert.equal(x.db.rows.length, 10)
})

test('every page that sells the included edits reads the same number', () => {
  const plan = fs.readFileSync('lib/plan.ts', 'utf8')
  const [, pro, agency] = /PLAN_VIDEO_EDITS[^{]*\{\s*free:\s+0,\s*pro:\s+(\d+),\s*agency:\s+(\d+)/.exec(plan)
  assert.equal(pro, agency, 'Agency is sold as everything in Pro')
  for (const f of ['app/faq/page.tsx', 'app/settings/page.tsx', 'app/onboarding/OnboardingClient.tsx', 'lib/changelog.ts', 'messages/en.json']) {
    const said = [...fs.readFileSync(f, 'utf8').matchAll(/(\d+) AI video edits/g)].map(m => m[1])
    assert.ok(said.length > 0, `${f} names them`)
    assert.deepEqual([...new Set(said)], [pro], f)
  }
  assert.match(fs.readFileSync('app/pricing/page.tsx', 'utf8'), /\$\{PLAN_VIDEO_EDITS\.pro\} AI video edits \/ month/)
})

test('pricing shows the plans, the AI edits and the questions before the extras, and lost nothing', () => {
  const page = fs.readFileSync('app/pricing/page.tsx', 'utf8')
  const at = ['PLAN CARDS', 'AI VIDEO EDITS', 'FAQ */', 'EXTRAS.', 'AI CREDIT COSTS', 'CREDIT PACKS */', 'X BOOSTER PACKS', 'TIKTOK PACK', 'WHITE LABEL ADD-ON', 'STUDIO STAX'].map(m => page.indexOf(`{/* ${m}`))
  assert.ok(at.every(i => i > 0), at.join())
  assert.deepEqual(at, [...at].sort((a, b) => a - b))
  assert.match(page, /href="#extras"/)
  assert.match(page, /id="extras"/)
})

test('cuts are clamped, merged and turned into what is kept', () => {
  const p = V.parseEditPlan({ cuts: [
    { start: 0, end: 2, reason: 'silent intro' },
    { start: 1.5, end: 3 },
    { start: 55, end: 70 },
    { start: 10, end: 10.1 },
    { start: 'x', end: 5 },
  ] }, 60)
  assert.deepEqual(p.cuts.map(c => [c.start, c.end]), [[0, 3], [55, 60]])
  assert.deepEqual(p.keep, [{ start: 3, end: 55 }])
  assert.equal(V.keptDuration(p.keep), 52)
})

test('a plan that cuts everything keeps the whole video', () => {
  const p = V.parseEditPlan({ cuts: [{ start: 0, end: 30 }] }, 30)
  assert.deepEqual(p.keep, [{ start: 0, end: 30 }])
  assert.deepEqual(p.cuts, [])
})

test('prose, fences and junk never throw', () => {
  assert.deepEqual(V.parseEditPlan('Sure! Here you go', 10).keep, [{ start: 0, end: 10 }])
  const fenced = V.parseEditPlan('```json\n{"cuts":[{"start":0,"end":1}],"hook":"Hi"}\n```', 10)
  assert.equal(fenced.hook, 'Hi')
  assert.deepEqual(fenced.keep, [{ start: 1, end: 10 }])
  for (const junk of [null, 42, [], { cuts: 'no' }, { captions: [null, { text: 5 }] }]) V.parseEditPlan(junk, 10)
})

test('captions are trimmed, timed inside the video and sorted', () => {
  const p = V.parseEditPlan({ captions: [
    { start: 5, end: 6, text: '  second  ' },
    { start: 1, end: 2, text: 'first' },
    { start: 8, end: 20, text: 'past the end' },
    { start: 3, end: 4, text: '' },
  ] }, 10)
  assert.deepEqual(p.captions.map(c => c.text), ['first', 'second', 'past the end'])
  assert.equal(p.captions[2].end, 10)
  assert.equal(V.captionAt(p.captions, 5.5), 'second')
  assert.equal(V.captionAt(p.captions, 4.5), '')
})

test('finished time maps back to the source across cuts', () => {
  const keep = [{ start: 2, end: 5 }, { start: 10, end: 12 }]
  assert.equal(V.sourceTimeAt(keep, 0), 2)
  assert.equal(V.sourceTimeAt(keep, 3.5), 10.5)
  assert.equal(V.sourceTimeAt(keep, 5), null)
})

test('fuzz: keep is always inside the video, ordered and non-overlapping', () => {
  let seed = 7
  const rand = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648
  for (let i = 0; i < 2000; i++) {
    const duration = 1 + rand() * 180
    const cuts = Array.from({ length: Math.floor(rand() * 8) }, () => ({ start: rand() * 220 - 20, end: rand() * 220 - 20 }))
    const { keep } = V.parseEditPlan({ cuts }, duration)
    assert.ok(keep.length > 0)
    let at = 0
    for (const k of keep) {
      assert.ok(k.start >= at - 1e-9 && k.end <= duration + 1e-9 && k.end - k.start >= V.MIN_PIECE_S - 1e-9)
      at = k.end
    }
  }
})

test('the analysis route checks the allowance before calling Gemini and gives a failed edit back', () => {
  const route = fs.readFileSync('app/api/video-edit/analyze/route.ts', 'utf8')
  const reserve = route.indexOf('reserveVideoEdit(')
  assert.ok(reserve > 0 && reserve < route.indexOf('giveToGemini(apiKey'), 'allowance after the Gemini upload')
  assert.match(route, /release\(\)/)
  assert.match(route, /parseEditPlan\(/)
})
