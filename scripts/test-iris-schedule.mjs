#!/usr/bin/env node
/**
 * When the Sunday newsletter goes out (Dec 3, 2026).
 *
 * Resend's free plan allows 100 emails per UTC day. The newsletter is far past
 * that, so whatever the app tries to send after it is refused until midnight
 * UTC: sign-up confirmations and password resets included. At 20:00 UTC that
 * was four hours every Sunday, found by a "your post is live" email that never
 * came. The send has to sit in the last minutes of the UTC day, late enough
 * that little waits behind it and early enough to finish before midnight (a
 * send after midnight would spend Monday's allowance instead).
 *
 * Settings also has to say how often it really comes.
 *
 *   node scripts/test-iris-schedule.mjs
 */
import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const src = readFileSync(join(root, 'lib/inngest.ts'), 'utf8')
const start = src.indexOf('export const irisAutoDispatch')

test('the newsletter job is where we expect it', () => {
  assert.notEqual(start, -1)
})

test('it runs on Sunday, just before the email allowance resets', () => {
  const cron = src.slice(start).match(/\{\s*cron:\s*'([^']+)'\s*\}/)?.[1]
  assert.ok(cron, 'irisAutoDispatch has a cron trigger')
  const [minute, hour, dayOfMonth, month, weekday] = cron.split(' ')
  assert.equal(`${dayOfMonth} ${month} ${weekday}`, '* * 0', 'every Sunday')
  assert.equal(hour, '23', 'in the last hour of the UTC day')
  assert.ok(Number(minute) >= 30 && Number(minute) <= 50, `minute ${minute} is between :30 and :50`)
})

test('no language says it comes every two weeks', () => {
  const stale = /bi-?weekly|every two weeks|quincenal|bimensuel|quinzenal|zweiwöchentlich|двухнедельн|2週間ごと|2주마다|双周|每两周/i
  for (const file of readdirSync(join(root, 'messages')).filter(f => f.endsWith('.json'))) {
    const lines = readFileSync(join(root, 'messages', file), 'utf8').split('\n').filter(l => /"iris_/.test(l))
    assert.ok(lines.length >= 3, `${file} has the newsletter strings`)
    for (const line of lines) assert.doesNotMatch(line, stale, `${file}: ${line.trim()}`)
  }
})
