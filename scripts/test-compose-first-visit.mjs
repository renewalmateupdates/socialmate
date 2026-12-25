#!/usr/bin/env node
/**
 * Compose on a first visit (Dec 24, 2026). Three things kept people from sending:
 * the box to write in sat 960 px down a phone under a dimmed tour, leaving to
 * connect an account lost what was written, and "Save as image" joined the bottom
 * bar after typing and left "Post now" 30 px wide on every phone.
 *
 *   node scripts/test-compose-first-visit.mjs
 */
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'
import { loadTs } from './lib/load-ts.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = p => readFileSync(join(root, p), 'utf8').replace(/\r\n/g, '\n')
const { makeKept, parseKept, KEPT_TTL_MS, KEPT_MAX_CHARS } = loadTs('lib/compose-keep.ts')

const NOW = 1_800_000_000_000
const sam = { userId: 'sam', workspaceId: 'ws-1' }
const store = (owner, post, now = NOW) => JSON.stringify(makeKept(owner, post, now))

test('unsaved words come back to the person who wrote them, with their files', () => {
  const kept = parseKept(store(sam, { text: 'Opening at 7 tomorrow', media: ['https://x.co/a.jpg', 'blob:http://x/1'] }), sam, NOW + 1000)
  assert.equal(kept.text, 'Opening at 7 tomorrow')
  assert.deepEqual(kept.media, ['https://x.co/a.jpg'], 'a file still on the device has no address to come back to')
  assert.equal(kept.draftId, null)
})

test('nobody else sees them: another account, or another workspace', () => {
  const raw = store(sam, { text: 'For client A' })
  assert.equal(parseKept(raw, { userId: 'kim', workspaceId: 'ws-1' }, NOW), null)
  assert.equal(parseKept(raw, { userId: 'sam', workspaceId: 'ws-2' }, NOW), null)
  assert.equal(parseKept(raw, { userId: 'sam', workspaceId: null }, NOW), null)
  assert.equal(parseKept(raw, { userId: '', workspaceId: 'ws-1' }, NOW), null)
})

test('once saved as a draft only its id is kept, never a second copy', () => {
  const kept = parseKept(store(sam, { text: 'Saved words', media: ['https://x.co/a.jpg'], draftId: 'd1' }), sam, NOW)
  assert.deepEqual([kept.draftId, kept.text, kept.media], ['d1', '', []])
})

test('nothing is kept from an empty box, and old, broken or future values are refused', () => {
  assert.equal(makeKept(sam, { text: '   ' }, NOW), null)
  assert.equal(parseKept(store(sam, { text: 'hi' }), sam, NOW + KEPT_TTL_MS + 1), null)
  assert.equal(parseKept(store(sam, { text: 'hi' }, NOW + 3_600_000), sam, NOW), null)
  for (const raw of [null, '', '{', 'null', '[]', '{"userId":"sam"}', '{"userId":"sam","workspaceId":"ws-1","savedAt":"now","text":"hi"}']) assert.equal(parseKept(raw, sam, NOW), null, String(raw))
  assert.equal(makeKept(sam, { text: 'x'.repeat(KEPT_MAX_CHARS + 9) }, NOW).text.length, KEPT_MAX_CHARS)
})

const page = read('app/compose/page.tsx')
const at = marker => { const i = page.indexOf(marker); assert.ok(i > 0, `"${marker}" is not in Compose`); return i }

test('a post of words alone is never ticked for YouTube by itself, and a video brings the tick back', () => {
  const { tickedFor } = loadTs('lib/youtube.ts'), all = ['bluesky', 'youtube', 'discord']
  assert.deepEqual(tickedFor(all, false, false), ['bluesky', 'discord'])
  assert.deepEqual(tickedFor(all, true, false), all, 'with a video')
  assert.deepEqual(tickedFor(all, false, true), all, 'pressed by hand, so the note under it can say what it needs')
  assert.deepEqual(tickedFor(['bluesky'], true, false), ['bluesky'], 'never added where it was not picked')
  assert.deepEqual(tickedFor(['youtube'], false, false), ['youtube'], 'on its own, so the note can ask for the video')
  assert.ok(at('const selectedPlatforms = useMemo(() => tickedFor(') > 0)
  assert.equal((page.match(/pickedPlatforms/g) ?? []).length, 3, 'everything else in Compose reads what is shown, not what is waiting')
})

test('the box to write in comes before everything that asks for something else', () => {
  const box = at('{/* TEXT AREA / THREAD BUILDER */}')
  for (const later of ['{/* PLATFORM SELECTOR */}', '{/* STARTER TEMPLATES QUICK STRIP', '{showStarter && (', '{/* AI TOOLS: one', '{/* SCHEDULE */}']) assert.ok(box < at(later), later)
})

test('no page dims itself on a first visit', () => {
  assert.ok(!existsSync(join(root, 'components/PageTour.tsx')))
  for (const p of ['app/compose/page.tsx', 'app/calendar/page.tsx']) assert.doesNotMatch(read(p), /PageTour|bg-black\/30 pointer-events-none/, p)
})

test('nothing joins the bottom bar after typing, and its other buttons never shrink the main one', () => {
  const bar = page.slice(at('sticky bottom-0 z-10 bg-theme border-t'), at('{/* DESKTOP PREVIEW */}'))
  assert.doesNotMatch(bar, /PostImageExporter/)
  assert.doesNotMatch(bar, /\{content\.trim\(\)(\.length > 0)? && \(/)
  const flex = [...bar.matchAll(/className="([^"]*)"/g)].map(m => m[1])
  const main = flex.filter(c => /\bflex-1\b/.test(c) && /\bbg-(black|blue|indigo|violet)/.test(c))
  assert.equal(main.length, 5, 'post, connect, submit for approval, thread and A/B')
  for (const c of main) assert.match(c, /\bmin-w-0\b/, c)
  assert.equal((bar.match(/whitespace-nowrap px-4 sm:px-5/g) ?? []).length, 2, 'Save draft stays on one line in both places')
  assert.match(bar, /aria-label="Preview"/, 'Preview is an icon on a phone, so it needs a name')
})

test('Connect saves the post first, and the next step is on the button', () => {
  const go = page.slice(at('const goConnect = async'), at("router.push('/accounts')"))
  assert.match(go, /saveDraft\(true\)/)
  assert.match(go, /keepPost\(/)
  assert.match(page, /connectFirst && content\.trim\(\) \? \(\n\s+<button type="button" onClick=\{goConnect\}/)
})
