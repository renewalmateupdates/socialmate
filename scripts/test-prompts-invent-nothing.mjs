#!/usr/bin/env node
/**
 * No prompt asks the model to make a fact up (Dec 25, 2026).
 *
 * The outreach tool told it to "invent a plausible specific detail" about the person being
 * written to, so an email could praise a campaign that never happened, in our customer's name.
 *
 *   node scripts/test-prompts-invent-nothing.mjs
 */
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

const ASKS = /\b(invent|make up|fabricate|plausible|believable)\b/i
const FORBIDS = /\b(never|not|don't|nothing)\b[^.]{0,40}\b(invent|make up|fabricate)\b/i

/** Lines that ask for something made up. Comments are ours, not the model's. */
export const askedToInvent = text => text.split('\n').filter(line => !/^\s*(\/\/|\*|\/\*)/.test(line) && ASKS.test(line) && !FORBIDS.test(line))

test('it tells an order to invent from an order not to', () => {
  assert.equal(askedToInvent('- Opening: something specific (invent a plausible detail if needed)').length, 1)
  assert.equal(askedToInvent('- Use believable numbers.').length, 1)
  assert.equal(askedToInvent('- NEVER invent a fact.\nDo not invent names, events or numbers.\n// they made us invent this').length, 0)
})

test('no prompt asks for an invented fact', () => {
  const found = []
  for (const dir of ['app/api', 'lib']) {
    for (const file of readdirSync(dir, { recursive: true })) {
      if (!file.endsWith('.ts')) continue
      const text = readFileSync(join(dir, file), 'utf8')
      if (/gemini/i.test(text)) found.push(...askedToInvent(text).map(line => `${file}: ${line.trim()}`))
    }
  }
  assert.deepEqual(found, [])
})
