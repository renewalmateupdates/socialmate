#!/usr/bin/env node
/**
 * How far ahead each plan may schedule (Dec 11, 2026).
 *
 * /pricing sells a 2-week, 1-month and 3-month scheduling window. The code
 * enforced 2, 4 and 12 weeks, so Pro stopped two or three days short of a
 * month and Agency about a week short of 3 months (Compose refused Mar 6 on
 * Dec 11 while saying "up to 3 months ahead"). The window is one table in
 * lib/plan.ts now, in calendar months, and every caller reads it.
 *
 *   node scripts/test-schedule-window.mjs
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'
import { loadTs, repoRoot as root } from './lib/load-ts.mjs'

const read = p => readFileSync(join(root, p), 'utf8').replace(/\r\n/g, '\n')
const plan = loadTs(join(root, 'lib/plan.ts'))
const { PLAN_SCHEDULE_WINDOW: W, scheduleHorizonFrom: horizon, scheduleWindowPhrase: phrase } = plan
const day = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

test('the window is what /pricing sells', () => {
  assert.equal(phrase(W.free), '2 weeks')
  assert.equal(phrase(W.pro), '1 month')
  assert.equal(phrase(W.agency), '3 months')
  const pricing = read('app/pricing/page.tsx')
  for (const label of ['2-week scheduling window', '1-month scheduling window', '3-month scheduling window']) {
    assert.ok(pricing.includes(label), `/pricing no longer says "${label}": change the window and this test together`)
  }
})

test('months are calendar months', () => {
  const from = new Date(2026, 11, 11, 9, 0) // Dec 11, 2026
  assert.equal(day(horizon(W.agency, from)), '2027-03-11')
  assert.equal(day(horizon(W.pro, from)), '2027-01-11')
  assert.equal(day(horizon(W.free, from)), '2026-12-25')
  // Mar 6, the Short Compose refused on Dec 11, is inside Agency's window.
  assert.ok(new Date(2027, 2, 6, 12) <= horizon(W.agency, from))
})

test('a month without the day ends on its last day', () => {
  assert.equal(day(horizon(W.agency, new Date(2026, 10, 30))), '2027-02-28') // Nov 30 + 3 months
  assert.equal(day(horizon(W.pro, new Date(2027, 0, 31))), '2027-02-28')      // Jan 31 + 1 month
  assert.equal(day(horizon(W.pro, new Date(2028, 0, 31))), '2028-02-29')      // leap year
  assert.equal(day(horizon(W.pro, new Date(2026, 11, 31))), '2027-01-31')     // across the year
})

test('horizon never changes the date it was given', () => {
  const from = new Date(2026, 11, 11)
  const before = from.getTime()
  horizon(W.agency, from)
  assert.equal(from.getTime(), before)
})

test('every caller reads the one window, none counts weeks of its own', () => {
  for (const f of ['app/compose/page.tsx', 'app/bulk-scheduler/page.tsx', 'app/api/posts/create/route.ts', 'lib/campaign-run.ts', 'contexts/WorkspaceContext.tsx', 'lib/site-facts.ts', 'lib/llms.ts']) {
    const src = read(f)
    assert.ok(!/scheduleWeeks|PLAN_SCHEDULE_WEEKS/.test(src), `${f} still counts the window in weeks`)
  }
  assert.match(read('app/api/posts/create/route.ts'), /scheduleHorizonFor\(plan, now\)/)
  assert.match(read('lib/campaign-run.ts'), /scheduleHorizonFor\(plan, now\)/)
  assert.match(read('app/compose/page.tsx'), /scheduleHorizonFrom\(planConfig\.scheduleWindow/)
  assert.match(read('app/bulk-scheduler/page.tsx'), /scheduleHorizonFrom\(planConfig\.scheduleWindow/)
})

test('Agency is not told to upgrade past the top plan', () => {
  assert.match(read('app/compose/page.tsx'), /plan === 'agency' \? '' : ' Upgrade to schedule further out\.'/)
})
