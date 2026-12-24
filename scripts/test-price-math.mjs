#!/usr/bin/env node
/**
 * The math on the comparison pages (Dec 24, 2026).
 *
 * "5x cheaper" and "80% less" were worked out from the old $5 and $20 prices. In
 * August Pro went to $8 and Agency to $29, the prices on the pages were updated,
 * and the ratios beside them were not, so 13 pages overstated the saving for four
 * months. Now a ratio has to come out of a price its own page quotes and a price
 * we charge today.
 *
 *   node scripts/test-price-math.mjs
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'
import { loadTs, repoRoot } from './lib/load-ts.mjs'

const { PLAN_PRICES } = loadTs(join(repoRoot, 'lib/plan.ts'))
const OURS = [PLAN_PRICES.pro.monthly, PLAN_PRICES.agency.monthly]
const YEARLY = Object.values(PLAN_PRICES).flatMap(p => [p.monthly * 12, p.annual])

const amount = s => Number(s.replace(/,/g, ''))
const TIMES = /(\d+(?:\.\d+)?)\s?(?:x|×|times)\s+(?:cheaper|less|more expensive|the price|as much)/gi
const PERCENT = /(\d+(?:\.\d+)?)%\s+(?:cheaper|less)\b/gi
const SAVED = /\$([\d,]+(?:\.\d+)?)(?:\/(?:month|mo|year|yr))?\s+(?:saved|less a (?:month|year)|(?:a|per) (?:month|year) saving|saving)/gi

/** Every ratio or saving in the text that no price on it, against ours, gives. */
export function wrongMath(text) {
  const prices = Array.from(text.matchAll(/\$([\d,]+(?:\.\d+)?)/g), m => amount(m[1])).filter(p => p > Math.min(...OURS))
  const some = check => prices.some(p => OURS.some(o => p > o && check(p, o)))
  const wrong = []
  for (const m of text.matchAll(TIMES)) {
    const said = amount(m[1])
    // "over 3 times" may sit below the real ratio, by less than one
    const over = /(?:over|more than|at least)\s+$/i.test(text.slice(0, m.index))
    if (!some((p, o) => (over ? p / o >= said && p / o < said + 1 : Math.abs(p / o - said) <= 0.5))) wrong.push(m[0])
  }
  for (const m of text.matchAll(PERCENT)) {
    const said = amount(m[1])
    const planned = YEARLY.some(y => YEARLY.some(a => a < y && Math.abs((1 - a / y) * 100 - said) <= 1))
    if (!planned && !some((p, o) => Math.abs((1 - o / p) * 100 - said) <= 1)) wrong.push(m[0])
  }
  for (const m of text.matchAll(SAVED)) {
    const said = amount(m[1])
    if (!some((p, o) => Math.abs(p - o - said) <= 1 || Math.abs((p - o) * 12 - said) <= 5)) wrong.push(m[0])
  }
  return wrong
}

test('the check knows old math from new', () => {
  assert.deepEqual(wrongMath('Them: $99/month. Us: $29. 5x cheaper, $79/month saved'), ['5x cheaper', '$79/month saved'])
  assert.deepEqual(wrongMath('Them: $99/month. Over 3 times as much, $70 saved'), [])
  assert.deepEqual(wrongMath('Them: $24.99/month. 80% less. 68% less.'), ['80% less'])
  assert.deepEqual(wrongMath('Paying yearly is about 17% less than paying monthly.'), [])
  assert.deepEqual(wrongMath('Pay 6x less than nobody'), ['6x less'], 'a ratio with no price beside it proves nothing')
})

const files = dir => readdirSync(dir).flatMap(name => {
  const path = join(dir, name)
  return statSync(path).isDirectory() ? files(path) : /\.tsx?$/.test(name) ? [path] : []
})

test('every ratio and saving on the pages that sell us comes from today\'s prices', () => {
  const pages = ['app/vs', 'app/for', 'app/faq', 'app/features', 'app/enterprise', 'app/pricing'].flatMap(d => files(join(repoRoot, d)))
  assert.ok(pages.length > 100, `only ${pages.length} files read`)
  const wrong = []
  for (const path of pages) {
    // A layout's description quotes its page's prices, so they are read together
    const text = readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    for (const claim of wrongMath(text)) wrong.push(`${relative(repoRoot, path)}: ${claim}`)
  }
  assert.deepEqual(wrong, [])
})
