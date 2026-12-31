#!/usr/bin/env node
/**
 * TikTok slots (Dec 11, 2026): a TikTok's caption and time saved before its
 * video, so a first session that never finds a video still plans something.
 *
 * A slot is a tiktok_posts row with status 'draft', a time and no video. What
 * this holds:
 *   - the save rules (caption, time ahead, plan window, open-slot cap);
 *   - a slot can never reach TikTok: the scheduled sender reads only
 *     'scheduled', and the slot's own write paths only match a row that is
 *     still a slot;
 *   - a slot takes no monthly or pack video (only the video's own post does);
 *   - the reminder speaks only for a slot still waiting at the same time, and
 *     emails only someone who has not said no to email;
 *   - the funnel events are in FUNNEL_EVENTS and the jobs are registered.
 *
 *   node scripts/test-tiktok-slots.mjs
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'
import { loadTs, repoRoot as root } from './lib/load-ts.mjs'

const read = p => readFileSync(join(root, p), 'utf8').replace(/\r\n/g, '\n')
const slots = loadTs(join(root, 'lib/tiktok-slots.ts'))

const HOUR = 3_600_000
const now = Date.parse('2026-12-11T12:00:00Z')
const horizon = now + 14 * 24 * HOUR
const ok = { caption: 'My first TikTok #fyp', scheduledAt: new Date(now + 24 * HOUR).toISOString(), now, horizon, openSlots: 0 }

test('a caption, a time ahead inside the window, and room: saved', () => {
  assert.equal(slots.slotProblem(ok), null)
})

test('each save rule refuses with its own reason', () => {
  assert.equal(slots.slotProblem({ ...ok, caption: '   ' }), 'caption_empty')
  assert.equal(slots.slotProblem({ ...ok, caption: 'x'.repeat(2201) }), 'caption_too_long')
  assert.equal(slots.slotProblem({ ...ok, caption: 'x'.repeat(2200) }), null)
  assert.equal(slots.slotProblem({ ...ok, scheduledAt: '' }), 'time_missing')
  assert.equal(slots.slotProblem({ ...ok, scheduledAt: 'not a date' }), 'time_missing')
  assert.equal(slots.slotProblem({ ...ok, scheduledAt: new Date(now + 10 * 60_000).toISOString() }), 'time_too_soon')
  assert.equal(slots.slotProblem({ ...ok, scheduledAt: new Date(horizon + 60_000).toISOString() }), 'time_past_window')
  assert.equal(slots.slotProblem({ ...ok, openSlots: slots.SLOT_MAX_OPEN }), 'too_many')
  for (const p of ['caption_empty', 'caption_too_long', 'time_missing', 'time_too_soon', 'time_past_window', 'too_many']) {
    assert.ok(slots.slotProblemMessage(p, '2 weeks').length > 10, p)
  }
  assert.match(slots.slotProblemMessage('time_past_window', '2 weeks'), /2 weeks/)
})

test('slot state and reminder time', () => {
  assert.equal(slots.slotState(new Date(now + 24 * HOUR).toISOString(), now), 'waiting')
  assert.equal(slots.slotState(new Date(now + 2 * HOUR).toISOString(), now), 'soon')
  assert.equal(slots.slotState(new Date(now - 1).toISOString(), now), 'missed')
  const at = new Date(now + 24 * HOUR).toISOString()
  assert.equal(slots.slotReminderAt(at, now), now + 24 * HOUR - slots.SLOT_REMINDER_LEAD_MS)
  // Saved inside the reminder window: remind at once.
  assert.equal(slots.slotReminderAt(new Date(now + HOUR).toISOString(), now), now)
})

test('only a row that is still a slot, at the time it was queued for, gets a reminder', () => {
  const at = new Date(now + 24 * HOUR).toISOString()
  const slot = { status: 'draft', scheduled_at: at, video_url: null, video_storage_path: null }
  assert.equal(slots.isOpenSlot(slot), true)
  assert.equal(slots.reminderStillDue(slot, at), true)
  assert.equal(slots.reminderStillDue(null, at), false, 'deleted')
  assert.equal(slots.reminderStillDue({ ...slot, status: 'scheduled', video_url: 'https://x/v.mp4' }, at), false, 'video added')
  assert.equal(slots.reminderStillDue({ ...slot, video_storage_path: 'a/b.mp4' }, at), false)
  assert.equal(slots.reminderStillDue({ ...slot, scheduled_at: new Date(now + 48 * HOUR).toISOString() }, at), false, 'moved')
  assert.equal(slots.isOpenSlot({ ...slot, scheduled_at: null }), false, 'a draft with no time is not a slot')
})

test('reminder and missed text quote the caption, cut long ones, and say nothing went to TikTok', () => {
  const at = new Date(now + 24 * HOUR).toISOString()
  const soon = slots.slotReminderText('Day one of my channel', at, false)
  assert.match(soon.title, /Add the video/)
  assert.match(soon.message, /Day one of my channel/)
  const missed = slots.slotReminderText('x'.repeat(200), at, true)
  assert.match(missed.message, /nothing went to TikTok/)
  assert.ok(missed.message.includes('...'))
  assert.ok(!missed.message.includes('x'.repeat(81)))
  assert.doesNotThrow(() => slots.slotReminderText(null, at, false))
})

test('the scheduled sender reads only status scheduled, so a slot (draft) is never sent', () => {
  const inngest = read('lib/inngest.ts')
  const start = inngest.indexOf("'fetch-due-tiktok-posts'")
  assert.ok(start > 0)
  const block = inngest.slice(start, start + 600)
  assert.match(block, /\.eq\('status', 'scheduled'\)/)
  assert.doesNotMatch(block, /'draft'/)
})

test('the slot routes save a draft with no video and delete only a row that is still a slot', () => {
  const save = read('app/api/tiktok/slots/route.ts')
  assert.match(save, /status:\s+'draft'/)
  assert.doesNotMatch(save, /video_url\s*:/, 'a slot is saved with no video')
  assert.doesNotMatch(save, /tiktok_videos_this_month|takePackVideo/, 'saving a slot takes nothing')
  assert.match(save, /recordFunnel\(db, user\.id, 'tiktok_slot_saved'/)
  assert.match(save, /getSignedInUser/)
  const del = read('app/api/tiktok/slots/[id]/route.ts')
  assert.match(del, /\.eq\('status', 'draft'\)\s*\n\s*\.is\('video_url', null\)/)
  assert.match(del, /\.eq\('user_id', user\.id\)/)
})

test('adding the video fills the slot row only while it is still a slot, after the usual checks', () => {
  const post = read('app/api/tiktok/post/route.ts')
  const check = post.indexOf('isOpenSlot(slot)')
  const allowance = post.indexOf('tiktokAllowance(')
  assert.ok(check > 0 && check < allowance, 'the slot is checked before any count or pack video is touched')
  assert.match(post, /\.update\(\{ \.\.\.postRow, error_message: null \}\)\s*\n\s*\.eq\('id', slotId\)\s*\n\s*\.eq\('user_id', user\.id\)\s*\n\s*\.eq\('status', 'draft'\)\s*\n\s*\.is\('video_url', null\)/)
  assert.match(post, /'tiktok_slot_video_added'/)
  // The month and pack are taken by the same code a new post goes through.
  assert.equal((post.match(/tiktokAllowance\(/g) || []).length, 1)
})

test('the reminder job emails only people who have not said no, and never touches TikTok or counts', () => {
  const job = read('lib/inngest-tiktok-slots.ts')
  assert.match(job, /hasOptedOut\(db, slot\.user_id\)/)
  const optOut = job.indexOf('hasOptedOut(db, slot.user_id)')
  const send = job.indexOf('sendMail({')
  assert.ok(optOut > 0 && optOut < send, 'opt-outs are read before the send')
  assert.match(job, /logIfRejected\(/)
  assert.doesNotMatch(job, /open\.tiktokapis\.com|tiktok_videos_this_month|givePackVideoBack|takePackVideo/)
  // Missed is marked once, and only on a row that is still a slot.
  assert.match(job, /\.eq\('status', 'draft'\)\s*\n\s*\.is\('video_url', null\)\s*\n\s*\.is\('error_message', null\)/)
  const route = read('app/api/inngest/route.ts')
  assert.match(route, /remindTiktokSlot,/)
  assert.match(route, /sweepMissedTiktokSlots,/)
})

test('the funnel events are allowed', () => {
  const analytics = read('lib/analytics.ts')
  assert.match(analytics, /'tiktok_slot_saved'/)
  assert.match(analytics, /'tiktok_slot_video_added'/)
})

test('Studio offers the planner on the empty stage and sends the slot id with the video', () => {
  const studio = read('app/tiktok/studio/TikTokStudioClient.tsx')
  assert.match(studio, /noVideo\('plan'\); setPlannerOpen\(true\)[\s\S]{0,400}Just an idea[\s\S]{0,200}add the video later/)
  assert.match(studio, /slot_id:\s+activeSlot\?\.id \?\? null/)
  assert.match(studio, /<SlotList /)
  const ui = read('app/tiktok/studio/TikTokSlots.tsx')
  assert.match(ui, /Add your video/)
  assert.match(ui, /new Date\(at\)\.toISOString\(\)/, 'the local time is sent as a real instant')
})
