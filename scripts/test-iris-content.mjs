#!/usr/bin/env node
/**
 * What the Sunday newsletter may say, and who may get our news emails
 * (Dec 5, 2026).
 *
 * Gemini had been writing "what shipped" and "what's next" from a list of
 * feature names in its prompt, so editions told people things that had not
 * happened, one that was meant to stay quiet among them. The 14-day "come back"
 * email announced the same one, and neither it nor the newsletter skipped
 * people who had replied "unsubscribe".
 *
 *   node scripts/test-iris-content.mjs
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'
import { loadTs, repoRoot as root } from './lib/load-ts.mjs'

const read = p => readFileSync(join(root, p), 'utf8').replace(/\r\n/g, '\n')
const iris = loadTs(join(root, 'lib/iris-dispatch.ts'))
const { buildIrisEmailHtml } = loadTs(join(root, 'lib/iris-email.ts'))
const { CHANGELOG } = loadTs(join(root, 'lib/changelog.ts'))
const { isoDateFromDisplay } = loadTs(join(root, 'lib/blog/dates.ts'))
const {
  changesSince, firstSentence, shippedText, numbersText, wordsFrom, irisAudience, irisPrompt, NEXT_TEXT,
} = iris

// The Sunday run: Dec 6, 2026 at 23:45 UTC.
const RUN = new Date('2026-12-06T23:45:00Z')
const entry = (date, ...changes) => ({ date, version: 'v', changes: changes.map(([type, text]) => ({ type, text })) })

test('what shipped is the last seven days of the changelog, new things first', () => {
  const entries = [
    entry('December 7, 2026', ['New', 'Tomorrow.']),
    entry('December 6, 2026', ['Fixed', 'Today. More detail.']),
    entry('December 4, 2026', ['New', 'A new thing. With detail.'], ['Improved', 'Better.']),
    entry('November 30, 2026', ['Fixed', 'Six days ago.']),
    entry('November 29, 2026', ['New', 'Last week’s run covered this.']),
    entry('October 2–13, 2026', ['New', 'A range has no single day.']),
  ]
  assert.deepEqual(changesSince(RUN, 7, entries).map(c => c.title),
    ['A new thing.', 'Better.', 'Today.', 'Six days ago.'])
})

test('a first sentence ends at a full stop before a capital', () => {
  assert.equal(firstSentence('YouTube is open to everyone. Google approved it.'), 'YouTube is open to everyone.')
  assert.equal(firstSentence('STUDENT25 needs your school email (.edu). Before, it did nothing.'), 'STUDENT25 needs your school email (.edu).')
  assert.equal(firstSentence('Only one sentence here'), 'Only one sentence here')
})

test('a long week lists five and counts the rest', () => {
  const changes = Array.from({ length: 8 }, (_, i) => ({ date: '2026-12-04', type: 'Fixed', title: `Fix ${i}.` }))
  const lines = shippedText(changes).split('\n')
  assert.equal(lines.length, 6)
  assert.equal(lines[5], '• And 3 more on the changelog.')
  assert.equal(shippedText([]), '')
})

test('numbers are only what is above zero', () => {
  assert.equal(numbersText({ newAccounts: 0, published: 0 }), '')
  assert.match(numbersText({ newAccounts: 1, published: 0 }), /• 1 new account$/)
  assert.match(numbersText({ newAccounts: 3, published: 12 }), /• 3 new accounts\n• 12 posts published$/)
})

test('the model’s words are used only when they claim nothing of their own', () => {
  const changes = [{ date: '2026-12-04', type: 'New', title: 'YouTube is open to everyone.' }]
  const good = wordsFrom(JSON.stringify({
    subject: 'A bigger week', intro: 'It has been busy. Here is the rundown.',
    creator_tip: 'Post when your people are awake.', closing: 'Talk soon,\nJoshua',
  }), changes)
  assert.equal(good.subject, 'A bigger week')
  assert.equal(good.fellBack, false)

  const bad = wordsFrom('```json\n' + JSON.stringify({
    subject: 'Instagram is live!', intro: 'Pro is only $5 now.',
    creator_tip: 'See https://example.com', closing: 'The Creator Hub tip jar is coming.',
  }) + '\n```', changes)
  assert.equal(bad.subject, 'YouTube is open to everyone')
  assert.match(bad.intro, /^It's Joshua\./)
  assert.equal(bad.tip, '')
  assert.equal(bad.closing, 'Until next time,\nJoshua')
  assert.equal(bad.fellBack, true)

  const silent = wordsFrom(null, [])
  assert.equal(silent.subject, 'What is new at SocialMate')
  assert.equal(silent.fellBack, true)
})

test('the prompt gives the model only this week’s facts', () => {
  const prompt = irisPrompt([{ date: '2026-12-04', type: 'New', title: 'YouTube is open to everyone.' }], '', ['Old subject'])
  assert.match(prompt, /- YouTube is open to everyone\./)
  assert.match(prompt, /State no fact about SocialMate that is not in the lines above/)
  assert.match(prompt, /- Old subject/)
  for (const stale of [/monetization/i, /chrome extension/i, /loyalty/i, /SOMA/]) assert.doesNotMatch(prompt, stale)
})

test('what comes next names only what is waiting on Meta', () => {
  assert.match(NEXT_TEXT, /^Instagram, Facebook and Threads open once Meta approves SocialMate\./)
})

test('the newsletter goes only to confirmed people who ticked the box and never said no', () => {
  const yes = { newsletter_opted_in: true }
  const users = [
    { id: 'a', email: 'a@example.com', email_confirmed_at: '2026-01-01', user_metadata: yes },
    { id: 'b', email: 'b@example.com', email_confirmed_at: null, user_metadata: yes },
    { id: 'c', email: 'c@example.com', email_confirmed_at: '2026-01-01', user_metadata: yes },
    { id: 'd', email: 'd@example.com', email_confirmed_at: '2026-01-01', user_metadata: {} },
    { id: 'e', email: null, email_confirmed_at: '2026-01-01', user_metadata: yes },
    { id: 'f', email: 'f@example.com', email_confirmed_at: '2026-01-01', user_metadata: { newsletter_opted_in: false } },
  ]
  assert.deepEqual(irisAudience(users, new Set(['c'])), ['a@example.com'], 'd was never asked, f said no on the form')
})

test('an empty box is left out, and nobody is told they opted in', () => {
  const base = { edition: 1, subject: 's', intro: 'i', closing: 'c' }
  const empty = buildIrisEmailHtml({ ...base, whatShipped: '', realNumbers: '', whatsNext: '', creatorTip: '' })
  for (const label of ['WHAT SHIPPED', 'REAL NUMBERS', "WHAT'S NEXT", 'CREATOR TIP']) assert.ok(!empty.includes(label), label)
  assert.ok(!/opted in/i.test(empty))
  const full = buildIrisEmailHtml({ ...base, whatShipped: '• x', realNumbers: 'n', whatsNext: 'w', creatorTip: 't', changelogUrl: 'https://socialmate.studio/changelog' })
  for (const label of ['WHAT SHIPPED', 'REAL NUMBERS', "WHAT'S NEXT", 'CREATOR TIP', 'Everything that changed']) assert.ok(full.includes(label), label)
})

test('recent changelog entries have dates the newsletter can read', () => {
  for (const e of CHANGELOG.slice(0, 10)) assert.ok(isoDateFromDisplay(e.date), `${e.date} (${e.version})`)
})

test('both automated senders leave out everyone who said no', () => {
  const inngest = read('lib/inngest.ts')
  const comeback = inngest.slice(inngest.indexOf('export const comebackEmails'), inngest.indexOf('export const irisAutoDispatch'))
  const newsletter = inngest.slice(inngest.indexOf('export const irisAutoDispatch'), inngest.indexOf('export const adminHealthAlert'))
  assert.match(comeback, /emailOptOutIds\(db\)/)
  assert.match(comeback, /!optOut\.has\(u\.id\)/)
  assert.match(newsletter, /irisRecipients\(db\)/)
  assert.match(newsletter, /changesSince\(now\)/)
  const optouts = read('lib/email-optouts.ts')
  const recipients = optouts.slice(optouts.indexOf('export async function irisRecipients'))
  assert.match(recipients, /emailOptOutIds\(db\)/)
  assert.match(recipients, /irisAudience\(/)
  assert.match(optouts, /UNSUBSCRIBED_EVENT/)
})

test('no email or draft announces what is meant to stay quiet', () => {
  for (const file of ['lib/inngest.ts', 'app/api/admin/iris/generate/route.ts']) {
    assert.doesNotMatch(read(file), /monetization hub|tip jar|fan subscriptions|75% of merch|AI agents that post for you/i, file)
  }
})
