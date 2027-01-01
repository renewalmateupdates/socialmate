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
 * Settings also has to say how often it really comes: every two weeks since Jan 1, 2027.
 *
 *   node scripts/test-iris-schedule.mjs
 */
import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'
import { loadTs } from './lib/load-ts.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const src = readFileSync(join(root, 'lib/inngest.ts'), 'utf8')
const start = src.indexOf('export const irisAutoDispatch')

test('the newsletter job is where we expect it', () => {
  assert.notEqual(start, -1)
})

test('it starts just after the UTC day resets, Sunday evening in the US', () => {
  const cron = src.slice(start).match(/\{\s*cron:\s*'([^']+)'\s*\}/)?.[1]
  assert.ok(cron, 'irisAutoDispatch has a cron trigger')
  const [minute, hour, dayOfMonth, month, weekday] = cron.split(' ')
  assert.equal(`${dayOfMonth} ${month} ${weekday}`, '* * 1', 'Monday UTC')
  assert.equal(hour, '0', 'in the first hour of the UTC day')
  assert.ok(Number(minute) <= 15, `minute ${minute} is early in the hour`)
})

test('it skips the week after an edition, and a failed read is not a skip', () => {
  const { irisDue } = loadTs(join(root, 'lib/iris-dispatch.ts'))
  const last = '2026-12-28T00:05:48Z'
  assert.equal(irisDue(last, new Date('2027-01-04T00:05:00Z')), false)
  assert.equal(irisDue(last, new Date('2027-01-11T00:05:00Z')), true)
  assert.equal(irisDue('2027-01-11T02:00:00Z', new Date('2027-01-25T00:05:00Z')), true, 'a late start does not cost an edition')
  assert.equal(irisDue(null, new Date()), true)
  const body = src.slice(start, src.indexOf('export const adminHealthAlert'))
  assert.match(body, /if \(error\) throw new Error\(`last newsletter/)
  assert.ok(body.indexOf('if (!due) return') < body.indexOf("step.run('gather-week-data'"))
})

test('it sends at most IRIS_PER_DAY a day, each part in its own step after a sleep', () => {
  const per = Number(src.match(/export const IRIS_PER_DAY = (\d+)/)?.[1])
  assert.ok(per > 0 && per <= 70, `IRIS_PER_DAY is ${per}: at most 70 leaves room for app mail`)
  const body = src.slice(start, src.indexOf('export const adminHealthAlert'))
  assert.match(body, /step\.sleepUntil\(`iris-wait-\$\{part\}`/)
  assert.match(body, /step\.run\(`iris-send-\$\{part\}`/)
  assert.match(body, /slice\(part \* IRIS_PER_DAY, \(part \+ 1\) \* IRIS_PER_DAY\)/)
})

test('the monthly credits email is not registered', () => {
  const route = readFileSync(join(root, 'app/api/inngest/route.ts'), 'utf8')
  assert.doesNotMatch(route.replace(/\/\/.*$/gm, ''), /monthlyCreditsResetEmail/)
})

test('no language says it comes every week', () => {
  const stale = /\bweekly|once a week|semanal|hebdomadaire|par semaine|wöchentlich|pro Woche|еженедельн|раз в неделю|毎週|週に?1回|매주|주 1회|每周/i
  for (const file of readdirSync(join(root, 'messages')).filter(f => f.endsWith('.json'))) {
    const lines = readFileSync(join(root, 'messages', file), 'utf8').split('\n').filter(l => /"iris_/.test(l))
    assert.ok(lines.length >= 3, `${file} has the newsletter strings`)
    for (const line of lines) assert.doesNotMatch(line, stale, `${file}: ${line.trim()}`)
  }
})
