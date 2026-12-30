#!/usr/bin/env node
/**
 * Tests for removing our own videos from storage (scripts/own-videos.mjs). Whatever
 * goes, nothing that needs it is left without it, a customer's file is never touched,
 * and what went can be put back.
 *
 *   node scripts/test-own-videos.mjs
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { loadTs } from './lib/load-ts.mjs'
import { fakeDb } from './lib/fake-db.mjs'
import { carryOut, makePlans, originals, planOnce, planSmaller, postedAndDone, tidy, undo } from './own-videos.mjs'

const NOW = Date.now(), ago = days => new Date(NOW - days * 864e5).toISOString(), inHours = h => new Date(NOW + h * 36e5).toISOString()
const address = path => `https://x.supabase.co/storage/v1/object/public/media/${path}`
const proxy = path => `https://socialmate.studio/api/tiktok/video/${path}`

// ── Posted, and nothing can ask for it again ─────────────────────────────────

const out = more => ({ id: `p${Math.random()}`, user_id: 'us', status: 'published', published_at: ago(4), media_urls: [address('us/a.mp4')], evergreen: false, is_recurring: false, is_template: false, created_at: ago(9), ...more })
const sent = more => ({ id: `t${Math.random()}`, user_id: 'us', status: 'published', scheduled_at: ago(4), created_at: ago(9), video_url: null, video_storage_path: 'us/a.mp4', ...more })
const kept = ['us/a.mp4', 'tiktok/us/b c.mov', 'us/1.mp4', 'us/2.mp4', 'tiktok/us/4.mov'].map(path => ({ path, owner: 'us', size: 1, md5: 'A' }))
const done = (posts, tiktok = [], library = []) => postedAndDone({ ours: new Set(['us']), files: kept, use: { posts, tiktok, library } }, NOW).map(f => f.path)

test('one of our videos could go three days after the post went out, and not before', () => {
  assert.deepEqual(done([out()]), ['us/a.mp4'])
  assert.deepEqual(done([out({ published_at: ago(2.9) })]), [])
  assert.deepEqual(done([out({ published_at: null })]), [], 'no date is not long ago')
  assert.deepEqual(done([out({ media_urls: [proxy('tiktok/us/b%20c.mov?x=1'), 'Photo by Ann on Pexels', null, 'https://example.com/z.mp4'] })]), ['tiktok/us/b c.mov'])
})

test('it stays while anything can still ask for it', () => {
  for (const status of ['draft', 'scheduled', 'publishing', 'partial', 'failed', 'pending_approval', null]) assert.deepEqual(done([out(), out({ status })]), [], String(status))
  for (const kind of ['evergreen', 'is_recurring', 'is_template']) assert.deepEqual(done([out(), out({ [kind]: true })]), [], kind)
  for (const status of ['draft', 'scheduled', 'processing', 'failed']) assert.deepEqual(done([out()], [sent({ status })]), [], `TikTok ${status}`)
  assert.deepEqual(done([out()], [sent({ scheduled_at: ago(1) })]), [], 'TikTok sent yesterday')
  assert.deepEqual(done([out()], [sent({ video_storage_path: null, video_url: proxy('us/a.mp4'), status: 'scheduled' })]), [], 'by its address')
  assert.deepEqual(done([out()], [], [{ id: 'm', url: null, storage_path: 'us/a.mp4' }]), [], 'saved in the library')
  assert.deepEqual(done([out()], [sent()]), ['us/a.mp4'], 'both are over')
  assert.deepEqual(done([out(), out({ user_id: 'teammate', status: 'scheduled' })]), [], 'someone else\'s post uses it')
  assert.deepEqual(done([out({ user_id: 'customer' })]), [], 'only a customer\'s post says it is over')
})

test('two thousand made-up accounts: nothing needed is ever picked, and nothing done is missed', () => {
  let seed = 7
  const r = n => (seed = (seed * 48271) % 2147483647) % n, pick = list => list[r(list.length)]
  for (let round = 0; round < 2000; round++) {
    const file = () => pick(['us/1.mp4', 'us/2.mp4', 'us/3.png', 'tiktok/us/4.mov', 'them/5.mp4'])
    const posts = Array.from({ length: 1 + r(6) }, () => out({
      user_id: pick(['us', 'us', 'them']), status: pick(['published', 'published', 'published', 'scheduled', 'partial', 'draft']),
      published_at: pick([ago(1), ago(4), ago(40), null]), media_urls: [address(file()), proxy(file())], evergreen: r(8) === 0, is_recurring: r(9) === 0,
    }))
    const tiktoks = Array.from({ length: r(4) }, () => sent({ status: pick(['published', 'scheduled', 'failed', 'in_drafts']), scheduled_at: pick([ago(-2), ago(1), ago(5)]), video_storage_path: file() }))
    const library = r(6) === 0 ? [{ id: 'm', url: address(file()), storage_path: null }] : []
    const has = (p, f) => p.media_urls.some(u => u.endsWith(`/${f}`))
    // Worked out the long way round, file by file.
    const want = ['us/1.mp4', 'us/2.mp4', 'tiktok/us/4.mov'].filter(f =>
      posts.some(p => p.user_id === 'us' && has(p, f)) &&
      posts.filter(p => has(p, f)).every(p => p.status === 'published' && p.published_at !== null && p.published_at < ago(3) && !p.evergreen && !p.is_recurring) &&
      tiktoks.filter(t => t.video_storage_path === f).every(t => ['published', 'in_drafts'].includes(t.status) && t.scheduled_at < ago(3)) &&
      !library.some(m => m.url.endsWith(`/${f}`)))
    assert.deepEqual(done(posts, tiktoks, library).sort(), want.sort(), `round ${round}`)
  }
})

// ── Stored once ──────────────────────────────────────────────────────────────

const file = (path, md5 = 'A', more) => ({ path, owner: 'us', size: 100, md5, ...more })
const post = (id, media, more) => ({ id, user_id: 'us', status: 'scheduled', scheduled_at: inHours(20), media_urls: media.map(m => (m.includes('/') ? address(m) : m)), ...more })
const tiktok = (path, status = 'scheduled') => ({ id: path, status, video_storage_path: path, video_url: proxy(path) })
const plan = (files, posts, tiktoks = [], library = []) => {
  const { media, keepFor } = planOnce({ files, use: { posts, tiktok: tiktoks, library }, address }, NOW)
  return { media: Object.fromEntries(media), go: Object.fromEntries(keepFor) }
}
const pair = [file('us/a.mp4'), file('tiktok/us/a.mp4')]

test('a post moves to the copy TikTok uses, in its place among its other files', () => {
  assert.deepEqual(plan(pair, [post('p', ['us/one.png', 'us/a.mp4', 'Photo by Ann on Pexels'])], [tiktok('tiktok/us/a.mp4')]), {
    media: { p: [address('us/one.png'), address('tiktok/us/a.mp4'), 'Photo by Ann on Pexels'] }, go: { 'us/a.mp4': 'tiktok/us/a.mp4' },
  })
  // No TikTok: the copy a post already uses stays, and one nothing uses goes.
  assert.deepEqual(plan([file('us/spare.mp4'), file('us/a.mp4')], [post('p', ['us/a.mp4'])]), { media: {}, go: { 'us/spare.mp4': 'us/a.mp4' } })
  assert.deepEqual(plan([file('us/a.mp4'), file('us/b.mp4')], [post('p', ['us/a.mp4']), post('q', ['us/b.mp4'])]), { media: { q: [address('us/a.mp4')] }, go: { 'us/b.mp4': 'us/a.mp4' } })
})

test('what it leaves alone', () => {
  const none = { media: {}, go: {} }, used = [tiktok('tiktok/us/a.mp4')]
  assert.deepEqual(plan([file('us/a.mp4', 'A'), file('tiktok/us/a.mp4', 'B')], [post('p', ['us/a.mp4'])], used), none, 'another video')
  assert.deepEqual(plan([file('us/a.mp4'), file('tiktok/us/a.mp4', 'A', { size: 101 })], [post('p', ['us/a.mp4'])], used), none, 'another size')
  assert.deepEqual(plan([file('us/a.mp4'), file('tiktok/other/a.mp4', 'A', { owner: 'other' })], [post('p', ['us/a.mp4'])]), none, 'another account\'s copy')
  assert.deepEqual(plan([file('tiktok/us/a.mp4'), file('tiktok/us/b.mp4')], [], [tiktok('tiktok/us/a.mp4'), tiktok('tiktok/us/b.mp4')]), none, 'both are TikTok\'s')
  assert.deepEqual(plan(pair, [post('p', ['us/a.mp4'])], used, [{ id: 'm', url: address('us/a.mp4'), storage_path: 'us/a.mp4' }]), none, 'it is in the library')
  for (const [why, more] of Object.entries({ 'due in ten minutes': { scheduled_at: inHours(1 / 6) }, 'late': { scheduled_at: inHours(-1) }, 'no time': { scheduled_at: null }, 'going out now': { status: 'publishing' }, 'a teammate\'s': { user_id: 'mate' } })) {
    assert.deepEqual(plan(pair, [post('p', ['us/a.mp4'], more), post('q', ['us/a.mp4'])], used), none, why)
  }
})

test('a copy with another ending is for YouTube, which goes by the type and not the name', () => {
  const files = [file('us/a.mp4'), file('tiktok/us/a.webm')], used = [tiktok('tiktok/us/a.webm')]
  const goes = more => Object.keys(plan(files, [post('p', ['us/a.mp4'], more)], used).go).length
  assert.equal(goes({ platforms: ['youtube'] }), 1)
  for (const platforms of [['discord'], ['youtube', 'discord'], undefined]) assert.equal(goes({ platforms }), 0, String(platforms))
  assert.equal(goes({ platforms: ['discord'], status: 'published' }), 1, 'it went out, so nothing sends it again')
})

test('five thousand made-up accounts: every post keeps the same video, and it is still stored', () => {
  let seed = 11
  const r = n => (seed = (seed * 48271) % 2147483647) % n, pick = list => list[r(list.length)]
  let moved = 0
  for (let round = 0; round < 5000; round++) {
    const files = Array.from({ length: 2 + r(8) }, (_, i) => file(`${pick(['us', 'tiktok/us'])}/${i}.mp4`, pick(['A', 'B', 'C'])))
    const posts = Array.from({ length: r(7) }, (_, i) => post(`p${i}`, Array.from({ length: 1 + r(3) }, () => pick(files).path), { status: pick(['scheduled', 'scheduled', 'published', 'draft', 'failed', 'publishing']), scheduled_at: pick([inHours(20), inHours(0.1)]), user_id: pick(['us', 'us', 'us', 'mate']) }))
    const tiktoks = files.filter(f => f.path.startsWith('tiktok/') && r(2)).map(f => tiktok(f.path)), library = r(5) ? [] : [{ id: 'm', url: null, storage_path: pick(files).path }]
    const { media, go } = plan(files, posts, tiktoks, library)
    const md5 = new Map(files.map(f => [address(f.path), f.md5])), left = new Set(files.map(f => f.path).filter(p => !go[p]).map(address))
    for (const p of posts) {
      const now = media[p.id] ?? p.media_urls
      assert.deepEqual(now.map(u => md5.get(u)), p.media_urls.map(u => md5.get(u)), `round ${round}: the same videos in the same order`)
      assert.ok(now.every(u => left.has(u)), `round ${round}: still stored`)
      if (media[p.id]) { moved++; assert.ok(p.user_id === 'us' && p.status !== 'publishing') }
    }
    for (const t of tiktoks) assert.ok(left.has(address(t.video_storage_path)), `round ${round}: TikTok's file`)
    for (const m of library) assert.ok(left.has(address(m.storage_path)), `round ${round}: the library's file`)
    assert.deepEqual(planOnce({ files: files.filter(f => left.has(address(f.path))), use: { posts: posts.map(p => ({ ...p, media_urls: media[p.id] ?? p.media_urls })), tiktok: tiktoks, library }, address }, NOW).media.size, 0, `round ${round}: a second run moves nothing`)
  }
  assert.ok(moved > 2000, `${moved} posts moved`)
})

// ── From the plan to storage and back ────────────────────────────────────────

const home = mkdtempSync(join(tmpdir(), 'own-videos-'))
process.on('exit', () => rmSync(home, { recursive: true, force: true }))
mkdirSync(join(home, 'Videos/december'), { recursive: true })
writeFileSync(join(home, 'Videos/december/fox.mp4'), 'the fox video')
writeFileSync(join(home, 'Videos/other.mp4'), 'another vide0') // the same size, not the same video
writeFileSync(join(home, 'Videos/twin.mp4'), 'twin')

/** A pretend storage that keeps what is in each file, and gives its MD5 as the real one does. */
function world({ fail, during = () => {} } = {}) {
  const stored = { 'us/fox.mp4': 'the fox video', 'us/lost.mp4': 'no original!!', 'us/waiting.mp4': 'twin', 'tiktok/us/waiting.mp4': 'twin', 'us/gone1.mp4': 'nowhere here', 'us/gone2.mp4': 'nowhere here', 'us/fox-again.mp4': 'the fox video', 'customer/fox.mp4': 'the fox video', 'customer/w1.mp4': 'twin', 'customer/w2.mp4': 'twin' }
  const row = { published_at: null, evergreen: false, is_recurring: false, is_template: false, created_at: ago(9) }
  const db = fakeDb({
    posts: [
      out({ id: 'fox', media_urls: [address('us/fox.mp4')] }), out({ id: 'fox2', media_urls: [address('us/fox-again.mp4')] }), out({ id: 'lost', media_urls: [address('us/lost.mp4')] }), out({ id: 'theirs', user_id: 'customer', media_urls: [address('customer/fox.mp4')] }),
      { ...post('w', ['us/waiting.mp4']), ...row, scheduled_at: inHours(9) }, { ...post('cw', ['customer/w1.mp4'], { user_id: 'customer' }), ...row, scheduled_at: inHours(9) },
    ],
    tiktok_posts: [{ ...tiktok('tiktok/us/waiting.mp4'), scheduled_at: inHours(9), created_at: ago(9) }], media_items: [],
  }, { fail })
  db.auth.admin.listUsers = async ({ page }) => ({ data: { users: page > 1 ? [] : [{ id: 'us', email: loadTs('lib/internal-accounts.ts').INTERNAL_EMAILS[0].toUpperCase() }, { id: 'customer', email: 'c@example.com' }] }, error: null })
  let looks = 0
  db.storage.from = () => ({
    list: async folder => {
      during(++looks, stored, db)
      if (fail?.list && looks >= fail.list) return { data: null, error: { message: 'storage is down' } }
      return { data: Object.keys(stored).filter(p => p.slice(0, p.lastIndexOf('/')) === folder).map(p => ({ id: p, name: p.split('/').pop(), metadata: { size: stored[p].length, mimetype: 'video/mp4', eTag: `"${createHash('md5').update(stored[p]).digest('hex')}"` } })), error: null }
    },
    download: async path => ({ data: new Blob([stored[path]]), error: null }),
    remove: async paths => { for (const p of paths) delete stored[p]; return { data: paths, error: null } },
    copy: async (from, to) => { stored[to] = stored[from]; return { data: {}, error: null } },
    upload: async (path, bytes) => { stored[path] = String(bytes); return { data: {}, error: null } },
    update: async (path, bytes, { contentType }) => { const bad = fail?.update?.(path, String(bytes)); if (bad) return { data: null, error: { message: bad } }; assert.equal(contentType, 'video/mp4'); stored[path] = String(bytes); return { data: {}, error: null } },
  })
  const said = [], say = line => { said.push(line) }
  return { db, stored, said, media: id => db.tables.posts.find(p => p.id === id).media_urls, plans: () => makePlans(db, { address, folders: [join(home, 'Videos')], say }), run: p => carryOut(db, p, { address, say }), undo: p => undo(db, p, { say }) }
}

test('an original is the same video, not one of the same size', () => {
  const md5 = text => createHash('md5').update(text).digest('hex')
  const found = originals([{ path: 'a', size: 13, md5: md5('the fox video') }, { path: 'b', size: 13, md5: md5('no original!!') }], [join(home, 'Videos'), join(home, 'nowhere')])
  assert.deepEqual([...found], [['a', { original: join(home, 'Videos', 'december', 'fox.mp4'), sha256: createHash('sha256').update('the fox video').digest('hex') }]])
})

test('looking changes nothing, each plan does only its own part, and both can be undone', async () => {
  const w = world(), all = { ...w.stored }, posts = JSON.stringify(w.db.tables.posts)
  const { posted, twice } = await w.plans()
  assert.deepEqual(w.stored, all); assert.equal(JSON.stringify(w.db.tables.posts), posts)
  assert.deepEqual(posted.files.map(f => f.path), ['us/fox.mp4', 'us/fox-again.mp4'])
  assert.match(w.said.join('\n'), /1 more stay, because their original isn't here:\s+us\/lost\.mp4/)
  assert.deepEqual(twice.files.map(f => [f.path, f.keep]), [['us/waiting.mp4', 'tiktok/us/waiting.mp4']], 'and none that is in the first plan')
  assert.deepEqual(twice.posts, [{ id: 'w', status: 'scheduled', due: twice.posts[0].due, before: [address('us/waiting.mp4')], after: [address('tiktok/us/waiting.mp4')] }])

  await w.run(posted)
  assert.deepEqual(Object.keys(w.stored), Object.keys(all).filter(p => !p.startsWith('us/fox')))
  assert.equal(JSON.stringify(w.db.tables.posts), posts, 'the posts stay in the history')
  await w.run(twice)
  assert.deepEqual(Object.keys(w.stored), ['us/lost.mp4', 'tiktok/us/waiting.mp4', 'us/gone1.mp4', 'us/gone2.mp4', 'customer/fox.mp4', 'customer/w1.mp4', 'customer/w2.mp4'], 'and a second copy whose original is not here stays too')
  assert.deepEqual(w.media('w'), [address('tiktok/us/waiting.mp4')]); assert.deepEqual(w.media('cw'), [address('customer/w1.mp4')])

  // A plan done twice finds nothing left to do.
  await w.run(posted); await w.run(twice)
  assert.match(w.said.slice(-3).join('\n'), /Done: 0 posts changed, 0 second copies deleted/)

  await w.undo(posted); await w.undo(twice)
  assert.deepEqual(Object.entries(w.stored).sort(), Object.entries(all).sort())
  assert.deepEqual(w.media('w'), [address('us/waiting.mp4')])
})

test('the daily run removes only what is out for good, keeps its plan first, and can be undone', async () => {
  const w = world(), all = { ...w.stored }, kept = [], go = keep => tidy(w.db, { address, folders: [join(home, 'Videos')], keep, say: line => w.said.push(line) })
  await assert.rejects(go(() => { throw new Error('disk is full') }), /disk is full/)
  assert.deepEqual(w.stored, all, 'no plan kept, nothing removed')
  await go(plan => { kept.push(plan); assert.deepEqual(w.stored, all, 'kept before anything goes'); return 'plan.json' })
  assert.deepEqual(Object.keys(w.stored), Object.keys(all).filter(p => !p.startsWith('us/fox')), 'second copies and customers stay')
  await go(() => assert.fail('nothing left'))
  assert.equal(w.said.at(-1), 'Nothing to remove today.')
  await w.undo(kept[0])
  assert.deepEqual(Object.entries(w.stored).sort(), Object.entries(all).sort())
})

test('what changed since the plan was made is left alone', async () => {
  const reuse = world(), a = await reuse.plans()
  reuse.db.tables.posts.push({ ...out({ id: 'again', status: 'draft', media_urls: [address('us/fox.mp4')] }) })
  await reuse.run(a.posted)
  assert.ok(reuse.stored['us/fox.mp4']); assert.match(reuse.said.join('\n'), /Left alone, it isn't as it was.*us\/fox\.mp4/)

  // A new post takes it while the files are being compared.
  const late = world({ during: (n, _, db) => { if (n === 5) db.tables.posts.push(out({ id: 'late', status: 'scheduled', media_urls: [address('us/fox.mp4')] })) } })
  await late.run((await late.plans()).posted)
  assert.ok(late.stored['us/fox.mp4'])

  const swapped = world(), b = await swapped.plans()
  b.posted.files[0].sha256 = 'not this one'
  await swapped.run(b.posted)
  assert.ok(swapped.stored['us/fox.mp4']); assert.match(swapped.said.join('\n'), /not the same as its original/)

  const moved = world(), d = await moved.plans(), all = Object.keys(moved.stored)
  for (const plan of [d.posted, d.twice]) { for (const f of plan.files) f.original = join(home, 'moved-away.mp4'); await moved.run(plan) }
  assert.deepEqual(Object.keys(moved.stored), all, 'an original that is no longer here')
  assert.deepEqual(moved.media('w'), [address('us/waiting.mp4')])

  const edited = world(), c = await edited.plans()
  edited.db.tables.posts.find(p => p.id === 'w').media_urls = [address('us/waiting.mp4'), address('us/new.png')]
  await edited.run(c.twice)
  assert.ok(edited.stored['us/waiting.mp4'], 'still used, so still there'); assert.equal(edited.media('w').length, 2)
  await edited.undo(c.twice)
  assert.equal(edited.media('w').length, 2, 'undoing never writes over a later change')
})

test('a failure on the way deletes nothing', async () => {
  const fail = {}, w = world({ fail }), { posted, twice } = await w.plans(), all = { ...w.stored }
  fail['update posts'] = true
  await assert.rejects(w.run(twice), /update posts failed/)
  delete fail['update posts']; fail['select tiktok_posts'] = true
  await assert.rejects(w.run(posted), /tiktok_posts/); await assert.rejects(w.run(twice), /tiktok_posts/)
  delete fail['select tiktok_posts']; fail.list = 1
  await assert.rejects(w.run(posted), /storage is down/); await assert.rejects(w.run(twice), /storage is down/)
  assert.deepEqual(w.stored, all)
})

// ── Smaller, at the same address ─────────────────────────────────────────────

const big = letter => letter.repeat(2_000_000), half = letter => letter.repeat(900_000)
for (const letter of 'vwspk') writeFileSync(join(home, 'Videos', `big-${letter}.mp4`), big(letter))

/** The world above with bigger videos in it: a verse, a TikTok, one going out in minutes, one posted, one kept twice. */
function bigWorld({ score = () => 95, by = 0.45, ...opts } = {}) {
  const w = world(opts), into = mkdtempSync(join(home, 'smaller-')), row = { published_at: null, evergreen: false, is_recurring: false, is_template: false, created_at: ago(9) }
  Object.assign(w.stored, { 'us/verse.mp4': big('v'), 'tiktok/us/verse.webm': big('w'), 'us/soon.mp4': big('s'), 'us/over.mp4': big('p'), 'us/kept.mp4': big('k'), 'tiktok/us/kept.mp4': big('k'), 'us/not-here.mp4': big('n'), 'customer/verse.mp4': big('v') })
  const due = (id, path, hours) => ({ ...post(id, [path]), ...row, scheduled_at: inHours(hours) })
  w.db.tables.posts.push(due('verse', 'us/verse.mp4', 9), due('soon', 'us/soon.mp4', 0.2), out({ id: 'over', media_urls: [address('us/over.mp4')] }), due('kept', 'us/kept.mp4', 9), due('not-here', 'us/not-here.mp4', 9), { ...due('theirs2', 'customer/verse.mp4', 9), user_id: 'customer' })
  w.db.tables.tiktok_posts.push({ ...tiktok('tiktok/us/verse.webm'), scheduled_at: inHours(9), created_at: ago(9) }, { ...tiktok('tiktok/us/kept.mp4'), scheduled_at: inHours(9), created_at: ago(9) })
  const shrink = async (original, out) => { const all = readFileSync(original, 'utf8'); writeFileSync(out, all.slice(0, Math.round(all.length * by))); return score(all[0]) }
  return { ...w, into, smaller: () => planSmaller(w.db, { address, folders: [join(home, 'Videos'), into], into, shrink, say: line => w.said.push(line) }) }
}

test('what is left gets a smaller file at its own address, and its original goes back byte for byte', async () => {
  const w = bigWorld(), all = { ...w.stored }, posts = JSON.stringify(w.db.tables), p = await w.smaller()
  assert.deepEqual(w.stored, all, 'making the plan changes nothing')
  assert.deepEqual(p.files.map(f => f.path).sort(), ['tiktok/us/kept.mp4', 'tiktok/us/verse.webm', 'us/soon.mp4', 'us/verse.mp4'], 'no customer\'s, none that is over, no second copy, none without its original, none that is small already')
  await w.run(p)
  assert.deepEqual(Object.keys(w.stored), Object.keys(all), 'nothing is added or deleted')
  for (const [path, was] of Object.entries(all)) assert.equal(w.stored[path] === (['tiktok/us/kept.mp4', 'tiktok/us/verse.webm', 'us/verse.mp4'].includes(path) ? half(was[0]) : was), true, path)
  assert.equal(JSON.stringify(w.db.tables), posts, 'no post changes')
  assert.match(w.said.join('\n'), /goes out now: us\/soon\.mp4/); assert.match(w.said.at(-1), /Done: 3 videos are .* Nothing was deleted/)

  const again = await w.smaller()
  assert.deepEqual(again.files.map(f => f.path).sort(), ['us/kept.mp4', 'us/soon.mp4'], 'never a copy of a copy, and a second copy whose twin is smaller now')
  await w.run(p); assert.match(w.said.at(-1), /Done: 0 videos/)
  // Done in the wrong order, the two are twins again after one more round.
  await w.run(again); assert.equal(w.stored['us/kept.mp4'] === w.stored['tiktok/us/kept.mp4'], true)
  const { twice } = await makePlans(w.db, { address, folders: [join(home, 'Videos'), w.into], say: () => {} })
  assert.deepEqual(twice.files.filter(f => f.path === 'us/kept.mp4').map(f => f.keep), ['tiktok/us/kept.mp4'])
  await w.undo(again); await w.undo(p)
  assert.equal(JSON.stringify(w.stored), JSON.stringify(all)); assert.match(w.said.at(-1), /Put back: 3 originals/)
})

test('a copy that looks worse, or is hardly smaller, is thrown away', async () => {
  const worse = bigWorld({ score: letter => (letter === 'v' ? 92.9 : 93) }), a = await worse.smaller()
  assert.ok(!a.files.some(f => f.path === 'us/verse.mp4')); assert.equal(a.files.length, 3)
  assert.equal(readdirSync(worse.into).length, 3, 'and not left on the disk')
  assert.deepEqual((await bigWorld({ by: 0.76 }).smaller()).files, [])
  const broken = bigWorld({ score: () => { throw new Error('ffmpeg fell over') } })
  assert.deepEqual((await broken.smaller()).files, []); assert.match(broken.said.join('\n'), /Not made smaller, ffmpeg fell over/)
})

test('a smaller copy is only used while everything is as the plan left it', async () => {
  const cases = {
    'the stored file changed': (w, p) => { w.stored[p.path] = big('x') }, 'the original is gone': (w, p) => { p.original = join(home, 'nowhere.mp4') },
    'the copy changed': (w, p) => writeFileSync(p.small.file, 'not it'), 'the copy is gone': (w, p) => rmSync(p.small.file),
    'a TikTok with it is on its way': (w, p) => { w.db.tables.tiktok_posts.push({ ...tiktok(p.path, 'processing'), id: 'now', created_at: ago(1) }) },
    'a post with it is being sent': (w, p) => { w.db.tables.posts.push(out({ id: 'now', status: 'publishing', media_urls: [address(p.path)] })) },
  }
  for (const [why, change] of Object.entries(cases)) {
    const w = bigWorld(), p = await w.smaller(), one = p.files.find(f => f.path === 'us/verse.mp4')
    change(w, one); const before = w.stored['us/verse.mp4']
    await w.run({ ...p, files: [one] })
    assert.equal(w.stored['us/verse.mp4'] === before, true, why); assert.match(w.said.at(-1), /Done: 0 videos/, why)
  }
})

test('when storage refuses a file, or ends up holding something else, the original is what stays', async () => {
  const refused = bigWorld({ fail: { update: path => (path === 'us/verse.mp4' ? 'too many requests' : null) } }), a = await refused.smaller()
  await refused.run(a)
  assert.equal(refused.stored['us/verse.mp4'] === big('v'), true); assert.match(refused.said.join('\n'), /Not changed, too many requests: us\/verse\.mp4/)

  // Storage says yes and keeps half of it, the first time.
  let once = true
  const torn = bigWorld({ during: (n, stored) => { if (once && stored['us/verse.mp4'] === half('v')) { once = false; stored['us/verse.mp4'] = 'v'.repeat(10) } } }), b = await torn.smaller()
  await assert.rejects(torn.run(b), /something else than it was given for 1 more\. 1 of those have their original again/)
  assert.equal(torn.stored['us/verse.mp4'] === big('v'), true); assert.equal(torn.stored['tiktok/us/verse.webm'] === half('w'), true, 'the others are fine')
})

test('once a smaller video has gone out for good, it can still be cleared, by its smaller copy', async () => {
  const w = bigWorld(), p = await w.smaller(); await w.run(p)
  Object.assign(w.db.tables.posts.find(x => x.id === 'verse'), { status: 'published', published_at: ago(4) })
  const { posted } = await makePlans(w.db, { address, folders: [join(home, 'Videos'), w.into], say: () => {} })
  assert.equal(posted.files.find(f => f.path === 'us/verse.mp4').original, p.files.find(f => f.path === 'us/verse.mp4').small.file)
  await w.run(posted); assert.ok(!('us/verse.mp4' in w.stored)); assert.ok(existsSync(join(home, 'Videos/big-v.mp4')))
})
