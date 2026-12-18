#!/usr/bin/env node
/**
 * YouTube's rules and SocialMate's upload limits (Dec 4, 2026), held in place.
 *
 * Google gives the whole app 100 uploads a day, so each account gets its own
 * share (lib/youtube-limits.ts). Before opening YouTube to everyone, the app
 * also gained what YouTube's rules ask of an uploading app: a title the person
 * sets, a made-for-kids answer, the certification line before upload, and the
 * YouTube Terms in ours. Refusals happen before anything is saved or sent.
 *
 *   node scripts/test-youtube-limits.mjs
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'
import { loadTs, repoRoot as root } from './lib/load-ts.mjs'

const read = p => readFileSync(join(root, p), 'utf8').replace(/\r\n/g, '\n')
const limits = loadTs(join(root, 'lib/youtube-limits.ts'))
const yt = loadTs(join(root, 'lib/youtube.ts'))
const inputs = loadTs(join(root, 'lib/publish/post-inputs.ts'))

const { YOUTUBE_UPLOADS_PER_DAY: PER_DAY, YOUTUBE_UPLOADS_PER_MONTH: PER_MONTH } = limits

// ── The limits ───────────────────────────────────────────────────────────────

test('the day and month are YouTube’s: Pacific time, in winter and summer', () => {
  const day = limits.youtubeDayWindow(new Date('2026-12-04T07:59:00Z')) // 11:59 PM Dec 3, Pacific
  assert.equal(day.start.toISOString(), '2026-12-03T08:00:00.000Z')
  assert.equal(day.end.toISOString(), '2026-12-04T08:00:00.000Z')
  const summer = limits.youtubeDayWindow(new Date('2026-07-10T12:00:00Z'))
  assert.equal(summer.start.toISOString(), '2026-07-10T07:00:00.000Z')
  // The spring change-over day is 23 hours long.
  const change = limits.youtubeDayWindow(new Date('2027-03-14T12:00:00Z'))
  assert.equal(change.end - change.start, 23 * 3_600_000)
  const month = limits.youtubeMonthWindow(new Date('2026-12-31T23:00:00Z'))
  assert.equal(month.start.toISOString(), '2026-12-01T08:00:00.000Z')
  assert.equal(month.end.toISOString(), '2027-01-01T08:00:00.000Z')
})

/** usage_events, workspaces and posts, enough of them for the limits. */
function fakeDb({ events = [], workspaces = ['w1'], scheduled = [], failInsert = false, failRead = false } = {}) {
  const state = { events: [...events], deleted: [] }
  let nextId = 0
  function from(table) {
    const q = { filters: [], op: 'select', head: false, row: null, limit: null }
    const matches = row => q.filters.every(([kind, col, val]) => {
      if (kind === 'eq') return row[col] === val
      if (kind === 'gte') return row[col] >= val
      if (kind === 'lt') return row[col] < val
      if (kind === 'in') return val.includes(row[col])
      if (kind === 'contains') return val.every(v => row[col].includes(v))
      throw new Error(kind)
    })
    const run = () => {
      if (table === 'workspaces') return { data: workspaces.map(id => ({ id })), error: null }
      if (table === 'posts') return { count: scheduled.filter(matches).length, error: null }
      assert.equal(table, 'usage_events')
      if (q.op === 'insert') {
        if (failInsert) return { data: null, error: { message: 'down' } }
        const row = { id: `new${++nextId}`, created_at: q.row.created_at ?? '2026-12-04T18:00:00.000Z', ...q.row }
        state.events.push(row)
        return { data: row, error: null }
      }
      if (q.op === 'delete') {
        const gone = state.events.filter(matches)
        state.deleted.push(...gone.map(r => r.id))
        state.events = state.events.filter(r => !gone.includes(r))
        return { error: null }
      }
      if (failRead) return { data: null, count: null, error: { message: 'down' } }
      const found = state.events.filter(matches).sort((a, b) => (a.created_at + a.id < b.created_at + b.id ? -1 : 1))
      if (q.head) return { count: found.length, error: null }
      return { data: found.slice(0, q.limit ?? found.length), error: null }
    }
    const builder = {
      select: (_cols, opts) => { if (opts?.head) q.head = true; return builder },
      insert: row => { q.op = 'insert'; q.row = row; return builder },
      delete: () => { q.op = 'delete'; return builder },
      eq: (c, v) => { q.filters.push(['eq', c, v]); return builder },
      gte: (c, v) => { q.filters.push(['gte', c, v]); return builder },
      lt: (c, v) => { q.filters.push(['lt', c, v]); return builder },
      in: (c, v) => { q.filters.push(['in', c, v]); return builder },
      contains: (c, v) => { q.filters.push(['contains', c, v]); return builder },
      order: () => builder,
      limit: n => { q.limit = n; return builder },
      single: async () => run(),
      then: (resolve, reject) => Promise.resolve(run()).then(resolve, reject),
    }
    return builder
  }
  return { from, state }
}

const upload = (n, at = '2026-12-04T12:00:00.000Z', user = 'owner') =>
  Array.from({ length: n }, (_, i) => ({ id: `old${at}${i}`, user_id: user, event_type: 'youtube_upload', created_at: at }))

test('an account gets its uploads for the day, then is refused, and the slot is handed back', async () => {
  const db = fakeDb({ events: upload(PER_DAY - 1) })
  const slot = await limits.reserveYouTubeUpload(db, 'owner')
  assert.equal(db.state.events.length, PER_DAY)
  await assert.rejects(limits.reserveYouTubeUpload(db, 'owner'), /YouTube uploads for this day \(SocialMate's limit/)
  assert.equal(db.state.events.length, PER_DAY, 'the refused upload is not counted')
  await slot.release()
  assert.equal(db.state.events.length, PER_DAY - 1, 'a failed upload gives its place back')
})

test('the month is limited too, and another account’s uploads don’t count', async () => {
  const earlier = upload(PER_MONTH, '2026-12-01T12:00:00.000Z')
  await assert.rejects(limits.reserveYouTubeUpload(fakeDb({ events: earlier }), 'owner'), /uploads for this month/)
  const others = upload(PER_MONTH, '2026-12-04T12:00:00.000Z', 'someone-else')
  await limits.reserveYouTubeUpload(fakeDb({ events: others }), 'owner')
  const lastMonth = upload(PER_MONTH, '2026-11-30T12:00:00.000Z')
  await limits.reserveYouTubeUpload(fakeDb({ events: lastMonth }), 'owner')
})

test('a database failure never blocks an upload', async () => {
  const noInsert = await limits.reserveYouTubeUpload(fakeDb({ events: upload(PER_DAY), failInsert: true }), 'owner')
  await noInsert.release()
  await limits.reserveYouTubeUpload(fakeDb({ failRead: true }), 'owner')
})

test('planning counts what was sent and what is already scheduled for that day', async () => {
  const at = new Date('2026-12-10T18:00:00Z')
  const queued = n => Array.from({ length: n }, () => ({ workspace_id: 'w1', status: 'scheduled', platforms: ['bluesky', 'youtube'], scheduled_at: '2026-12-10T20:00:00.000Z' }))
  assert.equal(await limits.youtubePlanProblem(fakeDb({ scheduled: queued(PER_DAY - 1) }), 'owner', at), null)
  assert.match(await limits.youtubePlanProblem(fakeDb({ scheduled: queued(PER_DAY) }), 'owner', at), /sent or scheduled for that day[\s\S]*our limit, not YouTube's/)
  // Scheduled in someone else's workspace, or not to YouTube: not counted.
  const others = queued(PER_DAY).map((p, i) => ({ ...p, ...(i === 0 ? { workspace_id: 'w9' } : { platforms: ['bluesky'] }) }))
  assert.equal(await limits.youtubePlanProblem(fakeDb({ scheduled: others }), 'owner', at), null)
  // A time that isn't one is left to the route's own check.
  assert.equal(await limits.youtubePlanProblem(fakeDb({ events: upload(PER_MONTH) }), 'owner', new Date('nonsense')), null)
})

// ── What a YouTube post needs ────────────────────────────────────────────────

test('a title YouTube would refuse is refused here, and no title is fine', () => {
  assert.equal(yt.youtubeTitleProblem(['bluesky'], 'a<b'), null)
  assert.equal(yt.youtubeTitleProblem(['youtube'], undefined), null)
  assert.equal(yt.youtubeTitleProblem(['youtube'], 'x'.repeat(100)), null)
  assert.match(yt.youtubeTitleProblem(['youtube'], 'x'.repeat(101)), /100 characters/)
  assert.match(yt.youtubeTitleProblem(['youtube'], 'Me <3 you'), /< or >/)
})

test('a description too long for YouTube is refused, never cut quietly', () => {
  assert.equal(yt.youtubeDescriptionProblem(['youtube'], 'é'.repeat(2500)), null)
  assert.match(yt.youtubeDescriptionProblem(['youtube'], 'é'.repeat(2501)), /5,000 bytes/)
  assert.equal(yt.youtubeDescriptionProblem(['bluesky'], 'é'.repeat(9000)), null)
})

test('the title and made-for-kids answer are saved, reread, kept and removed', () => {
  const base = { youtube_privacy: 'public' }
  const saved = yt.youtubeDetailsInto(base, { youtubeTitle: '  My title ', youtubeMadeForKids: false })
  assert.deepEqual(saved, { youtube_privacy: 'public', youtube_title: 'My title', youtube_made_for_kids: false })
  assert.deepEqual(yt.youtubeDetailsOf(saved), { title: 'My title', madeForKids: false })
  assert.deepEqual(yt.youtubeDetailsInto(saved, {}), saved, 'a client that sends neither keeps both')
  assert.deepEqual(yt.youtubeDetailsInto(saved, { youtubeTitle: '', youtubeMadeForKids: null }), base)
  assert.equal(yt.youtubeDetailsInto(undefined, { youtubeTitle: 'x' }), undefined, 'no YouTube, no metadata')
})

test('the saved choices reach the upload', async () => {
  const meta = { youtube_privacy: 'unlisted', youtube_title: 'T', youtube_made_for_kids: true }
  assert.deepEqual(await inputs.publishOptionsFor({}, { platforms: ['youtube'], metadata: meta }),
    { youtubePrivacy: 'unlisted', youtubeDetails: { title: 'T', madeForKids: true } })
  const src = read('lib/publish/youtube.ts')
  assert.match(src, /title:\s+youtubeTitle\(details\.title \|\| content\)/)
  assert.match(src, /details\.madeForKids !== undefined && \{ selfDeclaredMadeForKids: details\.madeForKids \}/)
})

test('the publisher takes a slot before the upload and hands it back on failure', () => {
  const src = read('lib/publish/youtube.ts')
  const reserve = src.indexOf('reserveYouTubeUpload(getSupabaseAdmin(), userId)')
  assert.ok(reserve > 0 && reserve < src.indexOf('await upload(videoUrl, token)'))
  assert.match(src, /catch \(err\) \{\s*await slot\.release\(\)\s*throw err/)
})

// ── Refused before anything is saved or sent ─────────────────────────────────

test('the create route checks a YouTube post before it saves or sends it', () => {
  const src = read('app/api/posts/create/route.ts')
  const firstInsert = src.indexOf(".from('posts')\n        .insert(")
  assert.ok(firstInsert > 0, 'found the scheduled insert')
  for (const check of ['youtubeTitleProblem(', 'youtubeDescriptionProblem(', 'YOUTUBE_NEEDS_VIDEO', 'YOUTUBE_NO_REPEAT', 'YOUTUBE_NO_AB', 'youtubePlanProblem(']) {
    const at = src.indexOf(check, src.indexOf('export async function POST'))
    assert.ok(at > 0 && at < firstInsert, `${check} comes before the insert`)
  }
  assert.match(src, /youtubePlanProblem\(\s*getSupabaseAdmin\(\), access\.ownerId,/, 'counted against the account owner')
  assert.match(src, /\.\.\.\(mediaUrls\?\.length > 0 && \{ media_urls: mediaUrls \}\)/, 'Post now keeps the video for Retry')
})

test('recycled copies never go to YouTube', () => {
  const src = read('lib/inngest.ts')
  const job = src.slice(src.indexOf('export const evergreenRecycler'), src.indexOf('export const evergreenRecycler') + 6000)
  assert.match(job, /filter\(name => name !== 'youtube'\)/)
  assert.match(job, /\n\s+platforms,\n/)
})

// ── What the person is shown ─────────────────────────────────────────────────

test('the panel asks for title and audience and shows YouTube’s line before upload', () => {
  const panel = read('components/YouTubeVisibility.tsx')
  assert.match(panel, /id="youtube-title"/)
  assert.match(panel, /maxLength=\{MAX_TITLE\}/)
  assert.match(panel, /aria-labelledby="youtube-audience-label"/)
  assert.match(panel, /app_compose\.youtube_certify/)
  assert.match(panel, /https:\/\/www\.youtube\.com\/t\/terms/)
  assert.match(panel, /YOUTUBE_LIMIT_NOTE/)
  for (const locale of ['de', 'en', 'es', 'fr', 'ja', 'ko', 'pt', 'ru', 'zh']) {
    const strings = JSON.parse(read(`messages/${locale}.json`)).app_compose
    assert.match(strings.youtube_certify, /\{url\}/, `${locale}: the address is shown`)
    assert.ok(strings.youtube_certify_means, locale)
  }
  assert.match(JSON.parse(read('messages/en.json')).app_compose.youtube_certify,
    /^By clicking 'upload,' you certify that the content you are uploading complies with the YouTube Terms of Service \(including the YouTube Community Guidelines\) at \{url\}\. Please be sure not to violate others' copyright or privacy rights\.$/,
    'YouTube’s own wording')
  const compose = read('app/compose/page.tsx')
  const saves = compose.match(/fetch\('\/api\/posts\/(create|draft)'[\s\S]*?\}\),/g) ?? []
  assert.ok(saves.length >= 5)
  for (const call of saves) {
    assert.match(call, /youtubeTitle: youtubeTitleText,/)
    assert.match(call, /youtubeMadeForKids,/)
    if (/ab_variant: 'b'/.test(call)) assert.match(call, /mediaUrls:/, 'the B version keeps the media')
  }
})

test('the terms bind uploads to YouTube’s terms and say whose limits these are', () => {
  const terms = read('app/terms/page.tsx')
  assert.match(terms, /you agree to be bound by the <a href="https:\/\/www\.youtube\.com\/t\/terms"/)
  assert.match(terms, /\{YOUTUBE_UPLOADS_PER_DAY\}[\s\S]*\{YOUTUBE_UPLOADS_PER_MONTH\}/)
  assert.match(limits.YOUTUBE_LIMIT_NOTE, /our limits, not YouTube's/)
})

// Pages that can't import the constants type the numbers. The changelog and the
// roadmap are left out on purpose: they record what was true on their date.
test('every typed "N a day and M a month" matches the real limits', () => {
  for (const [file, least] of [['app/faq/page.tsx', 1], ['lib/audiences.ts', 3]]) {
    const found = Array.from(read(file).matchAll(/(\d+) (?:YouTube )?(?:uploads )?a day and (\d+) a month/g))
    assert.ok(found.length >= least, `${file}: expected the upload limits to be stated`)
    for (const m of found) {
      assert.deepEqual([Number(m[1]), Number(m[2])], [PER_DAY, PER_MONTH], `${file}: "${m[0]}"`)
    }
  }
})

test('our own accounts get the higher YouTube and TikTok limits, customers do not', async () => {
  const { readFileSync } = await import('node:fs')
  const limits = readFileSync('lib/youtube-limits.ts', 'utf8')
  assert.match(limits, /INTERNAL_YOUTUBE_UPLOADS_PER_DAY = 10\b/)
  assert.match(limits, /youtubeSpans\(await ownerIsInternal\(db, ownerId\)\)/)
  assert.doesNotMatch(limits, /\bSPANS\b/)
  for (const route of ['app/api/tiktok/post/route.ts', 'app/api/tiktok/pack/route.ts']) {
    assert.match(readFileSync(route, 'utf8'), /isInternalEmail\(user\.email\) \? INTERNAL_TIKTOK_VIDEOS/, route)
  }
})
