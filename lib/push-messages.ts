// What Settings says about browser push, and what it does with the answers.
// Pure text and decisions, so scripts/test-push.mjs can run it on its own.
//
// Until Dec 2, 2026 the hook threw away the answer to /api/notifications/subscribe
// (Settings read "Active" while the account held no device) and the Send test
// button threw away the answer to /api/notifications/test (it never said whether
// anything went out).

import { MAX_PUSH_DEVICES } from './web-push-send'

/** Why saving this browser's subscription failed, from the status the route answered with. */
export function subscribeFailureMessage(status: number): string {
  if (status === 401) return 'You were signed out. Sign in again, then turn push on.'
  if (status === 409) return `Push is already on for ${MAX_PUSH_DEVICES} devices on this account. Turn it off on one of them first.`
  if (status === 400) return 'This browser gave SocialMate a push address it could not use. Try again, or use another browser.'
  return 'SocialMate could not save this browser. Try again in a minute.'
}

/** The JSON /api/notifications/test answers with, plus the HTTP status. */
export type TestAnswer = {
  status: number
  ok?: boolean
  sent?: number
  failed?: number
  removed?: number
  reason?: string
}

export type TestOutcome = {
  ok: boolean
  /** The account holds no device: save this browser's subscription, then ask once more. */
  resave: boolean
  text: string
}

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many)

/** Reads the route's answer into one line for the person, and says whether to save this browser again. */
export function testOutcome(answer: TestAnswer): TestOutcome {
  if (answer.status === 401) {
    return { ok: false, resave: false, text: 'You were signed out. Sign in again, then try the test.' }
  }
  if (answer.ok) {
    const sent = answer.sent ?? 1
    const parts = [`Sent to ${sent} ${plural(sent, 'device', 'devices')}. It should show up in a few seconds.`]
    if (answer.failed) parts.push(`${answer.failed} ${plural(answer.failed, 'device', 'devices')} did not accept it.`)
    if (answer.removed) parts.push(`${answer.removed} expired ${plural(answer.removed, 'device was', 'devices were')} removed.`)
    return { ok: true, resave: false, text: parts.join(' ') }
  }
  if (answer.reason === 'No subscription found') {
    return { ok: false, resave: true, text: 'SocialMate had no device saved for this account.' }
  }
  if (answer.reason === 'Subscription expired') {
    return { ok: false, resave: false, text: 'This browser had dropped its push subscription, so SocialMate removed it. Turn push off, then on again.' }
  }
  return { ok: false, resave: false, text: 'The push service did not accept the message. Try again in a minute; if it keeps failing, turn push off and on.' }
}
