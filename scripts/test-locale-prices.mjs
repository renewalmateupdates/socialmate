#!/usr/bin/env node
/**
 * Prices in the translated text (Dec 24, 2026).
 *
 * In August Pro went from $5 to $8 and Agency from $20 to $29. The English text
 * was updated and about a hundred lines in the other eight languages were not, so
 * for four months a visitor reading in Spanish or French was shown one price and
 * charged another. Now a translated line may only name a price its English line
 * names.
 *
 *   node scripts/test-locale-prices.mjs
 */
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'
import { repoRoot } from './lib/load-ts.mjs'

const dir = join(repoRoot, 'messages')
const read = file => JSON.parse(readFileSync(join(dir, file), 'utf8'))

function* lines(node, path = '') {
  for (const [key, value] of Object.entries(node)) {
    const at = path ? `${path}.${key}` : key
    if (value && typeof value === 'object') yield* lines(value, at)
    else if (typeof value === 'string') yield [at, value]
  }
}

// "$5", "5$", "5 $", "US$5", "5 美元", "5달러", "5 ドル", and both ends of "$10-20".
const UNIT = '(?:US)?\\$|美元|달러|ドル'
const NUMBER = '\\d+(?:[.,]\\d+)*'
const MONEY = new RegExp(`(?:US)?\\$\\s?(${NUMBER})(?:\\s?(?:[–-]|à|to|bis|a)\\s?\\$?(${NUMBER}))?|(?:(${NUMBER})\\s?(?:[–-]|à|to|bis|a)\\s?)?(${NUMBER})\\s?(?:${UNIT})`, 'g')

/** The amounts a line names, however its language writes them. */
export function prices(text) {
  const plain = text.replace(/(?<=\d)[ ,.\u00a0\u202f](?=\d{3}(?!\d))/g, '')
  return new Set(Array.from(plain.matchAll(MONEY), m => m.slice(1).filter(Boolean)).flat().map(n => n.replace(',', '.')))
}

export function wrongPrices(english, translated) {
  const known = new Map(lines(english))
  const bad = []
  for (const [key, text] of lines(translated)) {
    const ours = prices(known.get(key) ?? '')
    const extra = Array.from(prices(text)).filter(p => !ours.has(p))
    if (extra.length) bad.push(`${key} says ${extra.join(', ')}, English says ${Array.from(ours).join(', ') || 'no price'}`)
  }
  return bad
}

test('a price is read however a language writes it', () => {
  for (const [text, want] of [
    ['Pro is $8.', ['8']], ['ab 5$.', ['5']], ['5 $/mois', ['5']], ['每月$20管理', ['20']], ['起价 5 美元', ['5']], ['월 18달러', ['18']],
    ['月 18 ドル', ['18']], ['$1,092/year', ['1092']], ['10–20 $/Monat', ['10', '20']], ['$10–20/month', ['10', '20']], ['50 credits', []],
  ]) assert.deepEqual(Array.from(prices(text)), want, text)
})

test('an old price in a translation is caught, and the right one is not', () => {
  const english = { a: { title: 'Everything for $8 a month.' } }
  assert.equal(wrongPrices(english, { a: { title: 'Todo por $5 al mes.' } }).length, 1)
  assert.deepEqual(wrongPrices(english, { a: { title: 'Alles für 8 $ im Monat.' } }), [])
})

for (const file of readdirSync(dir).filter(f => f.endsWith('.json') && f !== 'en.json')) {
  test(`${file} names only the prices the English text names`, () => {
    assert.deepEqual(wrongPrices(read('en.json'), read(file)), [])
  })
}
