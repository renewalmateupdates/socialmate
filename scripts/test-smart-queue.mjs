#!/usr/bin/env node
/**
 * Tests for Smart Queue (lib/smart-queue.ts), the usual hours it shares with
 * Compose, and the clock windows it shares with Do Not Disturb.
 *
 *   node scripts/test-smart-queue.mjs
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'
import { loadTs, repoRoot } from './lib/load-ts.mjs'

const { fillSlots, whyNotYet, groupReasons, draftsIn } = loadTs(join(repoRoot, 'lib/smart-queue.ts'))
const { USUAL_HOURS, usualHour } = loadTs(join(repoRoot, 'lib/usual-hours.ts'))
const { minutesOf, inWindow, localMinute, inQuietHours } = loadTs(join(repoRoot, 'lib/clock-window.ts'))
const { PLATFORM_TEXT_LIMITS } = loadTs(join(repoRoot, 'lib/post-length.ts'))
const source = file => readFileSync(join(repoRoot, file), 'utf8')

const NY = 'America/New_York'
const THURSDAY = new Date('2026-12-24T18:00:00Z') // 1 PM in New York
const times = (over = {}) => ({ now: THURSDAY, timeZone: NY, days: 14, start: '09:00', end: '21:00', ...over })
const clock = (at, timeZone) => new Intl.DateTimeFormat('en-GB', { timeZone, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(at)

test("the hours are the person's own, in any time zone and across a clock change", () => {
  for (const timeZone of [NY, 'Europe/Berlin', 'Asia/Kolkata', 'Australia/Sydney', 'UTC']) {
    const { slots } = fillSlots([{ id: 'a', platforms: ['bluesky'] }], [], times({ timeZone }))
    assert.match(clock(slots[0].at, timeZone), /09:00$/, timeZone)
  }
  // US clocks go forward on Sunday, March 14, 2027: Friday and Monday are both 9 AM.
  const { slots } = fillSlots([{ id: 'a', platforms: ['bluesky'] }, { id: 'b', platforms: ['bluesky'] }], [],
    times({ now: new Date('2027-03-11T18:00:00Z'), days: 4 }))
  assert.deepEqual(slots.map(s => s.at.toISOString()), ['2027-03-12T14:00:00.000Z', '2027-03-15T13:00:00.000Z'])
})

test('drafts spread one a day before any day gets a second', () => {
  const drafts = Array.from({ length: 10 }, (_, i) => ({ id: String(i), platforms: ['bluesky'] }))
  const { slots, noRoom } = fillSlots(drafts, [], times())
  assert.equal(noRoom.length, 0)
  const days = slots.map(s => s.at.toISOString().slice(0, 10))
  assert.equal(new Set(days).size, 10, 'ten weekdays in two weeks, one post each')
  assert.equal(days[0], '2026-12-25', 'starting tomorrow')
  for (const s of slots) assert.doesNotMatch(clock(s.at, NY), /^(Sat|Sun)/)
})

test('a time that is already taken is left alone, and the emptiest day fills first', () => {
  const taken = [
    { platforms: ['bluesky'], scheduled_at: '2026-12-25T14:00:00Z' }, // Friday 9 AM in New York
    { platforms: ['linkedin'], scheduled_at: '2026-12-28T14:30:00Z' }, // Monday 9:30
  ]
  const { slots } = fillSlots([{ id: 'a', platforms: ['bluesky'] }], taken, times({ days: 5 }))
  assert.equal(slots[0].at.toISOString(), '2026-12-29T14:00:00.000Z', 'Tuesday is empty')
  // With only Friday to use, the next good hour is taken and not the same one.
  const friday = fillSlots([{ id: 'a', platforms: ['bluesky'] }], taken, times({ days: 1 }))
  assert.equal(clock(friday.slots[0].at, NY), 'Fri 10:00')
  // Another platform's post in that hour doesn't block it.
  const other = fillSlots([{ id: 'a', platforms: ['mastodon'] }], [{ platforms: ['bluesky'], scheduled_at: '2026-12-25T15:00:00Z' }], times({ days: 1 }))
  assert.equal(clock(other.slots[0].at, NY), 'Fri 10:00')
})

test("times stay inside the person's posting window", () => {
  const one = (platform, start, end) => clock(fillSlots([{ id: 'a', platforms: [platform] }], [], times({ start, end })).slots[0].at, NY).slice(-5)
  assert.equal(one('telegram', '09:00', '21:00'), '09:00', '8 AM is before the window opens')
  assert.equal(one('bluesky', '18:30', '22:00'), '19:00', 'none of the usual hours fits: the first whole hour of the window')
  assert.equal(one('discord', '20:00', '02:00'), '20:00', 'a window past midnight')
  assert.equal(one('bluesky', '22:10', '22:40'), '22:10', 'no whole hour in the window: its start')
  assert.equal(one('bluesky', null, null), '09:00', 'nothing saved means 9 to 9')
  assert.equal(one('bluesky', 'nonsense', '99:99'), '09:00')
})

test('a post for a feed and a chat channel follows the feed', () => {
  const { slots } = fillSlots([{ id: 'a', platforms: ['discord', 'mastodon'] }], [], times())
  assert.match(clock(slots[0].at, NY), /10:00$/)
})

test('what does not fit stays a draft: nothing is ever put on top of another post', () => {
  const drafts = Array.from({ length: 5 }, (_, i) => ({ id: String(i), platforms: ['bluesky'] }))
  const { slots, noRoom } = fillSlots(drafts, [], times({ days: 1 }))
  assert.equal(slots.length, 2, '9 and 10 AM; 8 is outside the window')
  assert.deepEqual(noRoom, ['2', '3', '4'])

  // Seeded, so a failure can be repeated.
  let seed = 20261224
  const rand = n => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n }
  const names = [...Object.keys(USUAL_HOURS), 'threads']
  const zones = [NY, 'Europe/London', 'Asia/Kolkata', 'Pacific/Auckland', 'America/St_Johns']
  for (let round = 0; round < 150; round++) {
    const timeZone = zones[rand(zones.length)]
    const pick = () => Array.from(new Set(Array.from({ length: 1 + rand(3) }, () => names[rand(names.length)])))
    const taken = Array.from({ length: rand(20) }, () => ({ platforms: pick(), scheduled_at: new Date(THURSDAY.getTime() + rand(14 * 24 * 60) * 60_000).toISOString() }))
    const drafts = Array.from({ length: rand(60) }, (_, i) => ({ id: String(i), platforms: pick() }))
    const start = `${String(rand(24)).padStart(2, '0')}:${String(rand(60)).padStart(2, '0')}`
    const end   = `${String(rand(24)).padStart(2, '0')}:${String(rand(60)).padStart(2, '0')}`
    const { slots, noRoom } = fillSlots(drafts, taken, times({ timeZone, start, end }))
    assert.equal(slots.length + noRoom.length, drafts.length, 'every draft is answered for')
    const hour = at => { const d = new Date(at); return `${new Intl.DateTimeFormat('en-CA', { timeZone }).format(d)} ${Math.floor(localMinute(d, timeZone) / 60)}` }
    const seen = new Set(taken.flatMap(t => t.platforms.map(p => `${p} ${hour(t.scheduled_at)}`)))
    for (const s of slots) {
      assert.ok(s.at > THURSDAY, 'in the future')
      assert.ok(inWindow(localMinute(s.at, timeZone), minutesOf(start, 0), minutesOf(end, 0)), `${clock(s.at, timeZone)} in ${start}-${end}`)
      for (const p of drafts[Number(s.id)].platforms) {
        const k = `${p} ${hour(s.at)}`
        assert.ok(!seen.has(k), `round ${round}: ${k} used twice`)
        seen.add(k)
      }
    }
  }
})

const ROWS = [
  { platform: 'bluesky', workspace_id: null }, { platform: 'mastodon', workspace_id: null },
  { platform: 'discord', workspace_id: null }, { platform: 'youtube', workspace_id: null },
]
const checks = (over = {}) => ({
  connected: new Set(['bluesky', 'mastodon', 'youtube']), rows: ROWS, accountWorkspaceId: null,
  accounts: [{ id: 'b1', platform: 'bluesky', platform_user_id: 'did:1' }, { id: 'b2', platform: 'bluesky', platform_user_id: 'did:2' }], ...over,
})
const draft = (over = {}) => ({ id: 'd', content: 'Hello', platforms: ['bluesky'], media_urls: null, metadata: null, ...over })

test('a draft that could only fail is not scheduled, and says why', () => {
  assert.equal(whyNotYet(draft(), checks()), null)
  assert.equal(whyNotYet(draft({ content: '  \n ' }), checks()), 'nothing written')
  assert.equal(whyNotYet(draft({ content: null }), checks()), 'nothing written')
  assert.equal(whyNotYet(draft({ platforms: [] }), checks()), 'no platform picked')
  assert.equal(whyNotYet(draft({ platforms: null }), checks()), 'no platform picked')
  assert.equal(whyNotYet(draft({ platforms: ['tiktok', 'bluesky'] }), checks()), 'TikTok videos go out from Video Studio')
  assert.equal(whyNotYet(draft({ platforms: ['bluesky', 'twitter', 'linkedin'] }), checks()), 'no X and LinkedIn account connected')
  assert.equal(whyNotYet(draft({ platforms: ['discord'] }), checks()), 'no Discord channel picked')
  assert.equal(whyNotYet(draft({ platforms: ['mastodon'], content: 'x'.repeat(PLATFORM_TEXT_LIMITS.mastodon + 1) }), checks()), 'too long for Mastodon')
  assert.equal(whyNotYet(draft({ platforms: ['mastodon'], content: 'x'.repeat(PLATFORM_TEXT_LIMITS.mastodon) }), checks()), null)
  assert.equal(whyNotYet(draft({ platforms: ['youtube'] }), checks()), 'no video for YouTube')
  assert.equal(whyNotYet(draft({ platforms: ['youtube'], media_urls: ['https://x.test/a.mp4'] }), checks()), null)
  assert.equal(whyNotYet(draft({ platforms: ['youtube'], media_urls: ['https://x.test/a.mp4'], metadata: { youtube_title: 'x'.repeat(101) } }), checks()), "a title YouTube won't take")
  // The account picked for it was disconnected while another stays.
  assert.equal(whyNotYet(draft({ metadata: { accounts: { bluesky: { id: 'gone', who: 'did:9' } } } }), checks()), "the Bluesky account it was for isn't connected")
  assert.equal(whyNotYet(draft({ metadata: { accounts: { bluesky: { id: 'b2', who: 'did:2' } } } }), checks()), null)
})

test('a failed read holds nothing back: the publisher still checks', () => {
  assert.equal(whyNotYet(draft({ platforms: ['twitter'] }), checks({ connected: null, rows: [], accounts: null })), null)
})

test('the reasons are counted, most common first', () => {
  assert.deepEqual(groupReasons(['a', 'b', 'b']), [{ why: 'b', count: 2 }, { why: 'a', count: 1 }])
  assert.deepEqual(groupReasons([]), [])
})

test('Do Not Disturb holds notifications inside its hours, in the right zone', () => {
  const at = iso => new Date(iso)
  const on = { dnd_enabled: true, dnd_start: '22:00', dnd_end: '08:00', timezone: NY }
  assert.equal(inQuietHours(at('2026-12-25T04:00:00Z'), on), true, '11 PM')
  assert.equal(inQuietHours(at('2026-12-25T12:59:00Z'), on), true, '7:59 AM')
  assert.equal(inQuietHours(at('2026-12-25T13:00:00Z'), on), false, '8 AM is over')
  assert.equal(inQuietHours(at('2026-12-25T18:00:00Z'), on), false, '1 PM')
  assert.equal(inQuietHours(at('2026-12-25T18:00:00Z'), { ...on, dnd_start: '12:00', dnd_end: '14:00' }), true)
  assert.equal(inQuietHours(at('2026-12-25T04:00:00Z'), { ...on, dnd_enabled: false }), false)
  assert.equal(inQuietHours(at('2026-12-25T04:00:00Z'), { ...on, timezone: 'Not/AZone' }), false, 'sent rather than lost')
  assert.equal(inQuietHours(at('2026-12-25T04:00:00Z'), null), false)
})

test('the hours are read for the person the push is for, and a failed read sends it', async () => {
  const { isQuietFor } = loadTs(join(repoRoot, 'lib/quiet-hours.ts'))
  const db = answer => ({ from: table => ({ select: () => ({ eq: (column, id) => ({ maybeSingle: async () => {
    assert.deepEqual([table, column, id], ['user_settings', 'user_id', 'u1'])
    return answer
  } }) }) }) })
  const night = new Date('2026-12-25T04:00:00Z')
  assert.equal(await isQuietFor(db({ data: { dnd_enabled: true, dnd_start: '22:00', dnd_end: '08:00', timezone: NY }, error: null }), 'u1', night), true)
  assert.equal(await isQuietFor(db({ data: null, error: null }), 'u1', night), false)
  const warn = console.warn; console.warn = () => {}
  assert.equal(await isQuietFor(db({ data: null, error: { message: 'down' } }), 'u1', night), false)
  console.warn = warn
})

test('one list of hours, one set of drafts, and a save that cannot take a post twice', () => {
  assert.equal(usualHour('bluesky'), 9)
  assert.equal(usualHour('discord'), 17)
  assert.match(source('app/compose/page.tsx'), /setHours\(usualHour\(primaryPlatform\), 0, 0, 0\)/)
  assert.doesNotMatch(source('app/compose/page.tsx'), /const USUAL_HOUR\b/)

  const route = source('app/api/posts/auto-schedule/route.ts')
  assert.match(route, /\.eq\('status', 'draft'\)\s*\.select\('id'\)/, 'a post that stopped being a draft is left alone')
  assert.match(route, /\.eq\('user_id', user\.id\)\s*\.eq\('status', 'draft'\)\s*\.or\(draftsIn\(access\)\)/, "the caller's own drafts here")
  assert.match(route, /await inngest\.send\(/, 'the wake-ups are queued before the answer goes out')
  assert.match(route, /resolveWorkspacePlan\(/)
  assert.doesNotMatch(route, /ET_OFFSET|\.select\('plan'\)/)

  assert.match(source('app/api/workspaces/posts/route.ts'), /\.eq\('user_id', user\.id\)\s*\.eq\('status', 'draft'\)\s*\.or\(scope\.drafts\)/)
  assert.equal(draftsIn({ workspaceId: 'w', isPersonal: true }), 'workspace_id.eq.w,workspace_id.is.null')
  assert.equal(draftsIn({ workspaceId: 'w', isPersonal: false }), 'workspace_id.eq.w')

  const queue = source('app/queue/page.tsx')
  assert.match(queue, /timeZone: Intl\.DateTimeFormat\(\)\.resolvedOptions\(\)\.timeZone/)
  assert.doesNotMatch(queue, /optimal times|peak engagement/)
  assert.match(source('app/api/notifications/send/route.ts'), /if \(await isQuietFor\(getSupabaseAdmin\(\), user_id, new Date\(\)\)\)/)
})

test('the Evergreen button shows what the route answered', () => {
  // The column is `evergreen`. The Queue read `is_evergreen`, which no row has, so
  // from April to December 2026 the button looked off whatever you pressed.
  const queue = source('app/queue/page.tsx')
  assert.doesNotMatch(queue, /is_evergreen/)
  assert.match(source('app/api/posts/[id]/evergreen/route.ts'), /\.select\('id, evergreen'\)/)
  assert.match(queue, /updated\.evergreen \? 'Marked as evergreen'/)
})
