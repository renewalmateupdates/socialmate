#!/usr/bin/env node
/**
 * Our own videos in storage: what could go, and doing it once someone has read the list.
 *
 *   node scripts/own-videos.mjs                    looks, and writes two plans to SocialMate-backups/videos
 *   node scripts/own-videos.mjs --smaller FFMPEG   makes smaller copies there, and a third plan that uses them
 *   node scripts/own-videos.mjs --do PLAN          does what that plan says, and nothing else
 *   node scripts/own-videos.mjs --undo PLAN        puts back what it took away
 *   node scripts/own-videos.mjs --tidy             the first plan, made and done at once, for the daily run
 *                                                  (scripts/schedule-tidy.ps1). Its plan is kept for --undo
 *
 * Supabase's free plan holds 1 GB of files, on average over a month, and most of what
 * was stored was our own promo videos (Dec 24, 2026). The first plan is the ones that
 * went out over three days ago. The second is a video stored more than once: our posts
 * point at one copy instead, and the others go. No file is in both, so either can be
 * done without the other.
 *
 * The third deletes nothing: what is left keeps its address and gets a smaller file, whose
 * picture ffmpeg scored as the same (VMAF 93 of 100 or better) against the original. Its
 * sound is untouched. Do it after the other two, because they know a file by its MD5.
 *
 * Only our own accounts (lib/internal-accounts.ts), never a customer's file, and never
 * one that something can still ask for (lib/media-in-use.ts). Nothing goes unless its
 * original is on this computer: the same size and MD5 as storage has, and for a posted
 * video, whose last copy this is, the same SHA-256 as storage gives back right before.
 * Anything that has changed since the plan was made is left alone.
 *
 * The second plan is only safe once the site itself asks lib/media-in-use.ts before it
 * clears TikTok's copies, because those are the ones it keeps.
 */
import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import os, { homedir } from 'node:os'
import { dirname, extname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { promisify } from 'node:util'
import { loadTs, repoRoot } from './lib/load-ts.mjs'

const { filesStillNeeded, pathsIn, postIsOver, readMediaUse } = loadTs(join(repoRoot, 'lib/media-in-use.ts'))
const { INTERNAL_EMAILS } = loadTs(join(repoRoot, 'lib/internal-accounts.ts'))
const { ownsMediaPath } = loadTs(join(repoRoot, 'lib/media-paths.ts'))
const { listAllAuthUsers } = loadTs(join(repoRoot, 'lib/supabase-paging.ts'))
/** A post this close to its time is left alone: it may be reading its file now. */
const SOON_MS = 30 * 60_000
const VIDEO = /\.(mp4|mov|m4v|webm)$/i
/** Below this a video isn't worth touching, and a copy has to be a quarter smaller to be used. */
const WORTH_BYTES = 2_000_000, SMALLER_BY = 0.75, SAME_PICTURE = 93

const must = ({ data, error }) => { if (error) throw new Error(error.message); return data }
const hash = (how, bytes) => createHash(how).update(bytes).digest('hex')
const mb = files => `${(files.reduce((n, f) => n + f.size, 0) / 1048576).toFixed(0)} MB`
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

/** Our accounts, our stored videos with storage's own MD5 of each, and everything that points at a stored file. */
export async function look(db) {
  const ours = new Set((await listAllAuthUsers(db)).filter(u => INTERNAL_EMAILS.includes((u.email ?? '').toLowerCase())).map(u => u.id))
  const files = []
  for (const owner of ours) for (const folder of [owner, `tiktok/${owner}`]) for (let offset = 0; ; offset += 1000) {
    const page = must(await db.storage.from('media').list(folder, { limit: 1000, offset }))
    for (const f of page) if (f.id && f.metadata?.eTag && VIDEO.test(f.name)) files.push({ path: `${folder}/${f.name}`, owner, size: f.metadata.size, md5: f.metadata.eTag.replace(/"/g, ''), type: f.metadata.mimetype })
    if (page.length < 1000) break
  }
  const use = await readMediaUse(db)
  // When and where each post still goes, which lib/media-in-use.ts doesn't need and this does.
  const waiting = use.posts.filter(p => p.status !== 'published').map(p => p.id), more = new Map()
  for (let i = 0; i < waiting.length; i += 100) for (const { id, ...rest } of must(await db.from('posts').select('id, scheduled_at, platforms').in('id', waiting.slice(i, i + 100)))) more.set(id, rest)
  return { ours, files, use: { ...use, posts: use.posts.map(p => ({ ...p, ...more.get(p.id) })) } }
}

/** Ours that are out for good: every post with it went out over three days ago, and nothing can ask for it again. */
export function postedAndDone({ ours, files, use }, now = Date.now()) {
  const needed = filesStillNeeded(use, now), done = new Set()
  for (const post of use.posts) {
    if (!ours.has(post.user_id) || !postIsOver(post, now)) continue
    for (const path of pathsIn(post.media_urls)) if (!needed.has(path) && ownsMediaPath(post.user_id, path)) done.add(path)
  }
  return files.filter(f => done.has(f.path))
}

/** Where each file's original is on this computer: the same size, then the same MD5. */
export function originals(files, folders) {
  const sizes = new Set(files.map(f => f.size)), found = new Map(), hashes = new Map()
  const walk = folder => {
    let list
    try { list = readdirSync(folder, { withFileTypes: true }) } catch { return }
    for (const entry of list) {
      const path = join(folder, entry.name)
      if (entry.isDirectory()) { if (!/^(node_modules|\.git|\.next|AppData)$/.test(entry.name)) walk(path) } else if (VIDEO.test(entry.name)) {
        const { size } = statSync(path)
        if (!sizes.has(size)) continue
        const bytes = readFileSync(path)
        hashes.set(`${size} ${hash('md5', bytes)}`, { original: path, sha256: hash('sha256', bytes) })
      }
    }
  }
  folders.forEach(walk)
  for (const f of files) { const here = hashes.get(`${f.size} ${f.md5}`); if (here) found.set(f.path, here) }
  return found
}

/**
 * TikTok's copies are named .webm whatever they hold (app/api/tiktok/upload-url). YouTube is
 * told the real type; another platform might go by the name, so its post keeps its own copy.
 */
const nameMatters = (post, path, keep) => post.status !== 'published' && extname(path).toLowerCase() !== extname(keep).toLowerCase() && !same(post.platforms, ['youtube'])

/** Which posts move to which copy, and which copies can go. `keepFor` says what each of those is a copy of. */
export function planOnce({ files, use, address }, now = Date.now()) {
  const posts = new Map(), tiktoks = new Set(), library = new Set()
  for (const p of use.posts) for (const path of pathsIn(p.media_urls)) (posts.get(path) ?? posts.set(path, []).get(path)).push(p)
  for (const t of use.tiktok) for (const path of [t.video_storage_path, ...pathsIn(t.video_url)]) tiktoks.add(path)
  for (const m of use.library) for (const path of [m.storage_path, ...pathsIn(m.url)]) library.add(path)

  const alike = new Map()
  for (const f of files) { const key = `${f.owner} ${f.size} ${f.md5}`; (alike.get(key) ?? alike.set(key, []).get(key)).push(f) }

  const media = new Map(), keepFor = new Map()
  for (const copies of alike.values()) {
    if (copies.length < 2) continue
    const [{ owner }] = copies, paths = copies.map(f => f.path)
    // TikTok pulls its file from its own folder, so that copy is the one to keep.
    const keep = paths.find(path => tiktoks.has(path)) ?? paths.find(path => library.has(path)) ?? paths.find(path => posts.has(path)) ?? paths[0]
    for (const path of paths) {
      const users = posts.get(path) ?? []
      const busy = p => p.user_id !== owner || p.status === 'publishing' || (p.status === 'scheduled' && !(Date.parse(p.scheduled_at) - now > SOON_MS))
      if (path === keep || tiktoks.has(path) || library.has(path) || users.some(p => busy(p) || nameMatters(p, path, keep))) continue
      for (const p of users) media.set(p.id, (media.get(p.id) ?? p.media_urls).map(url => (pathsIn(url)[0] === path ? address(keep) : url)))
      keepFor.set(path, keep)
    }
  }
  return { media, keepFor }
}

/** Both plans, from one look. Nothing is changed. */
export async function makePlans(db, { address, folders, say = console.log }) {
  const seen = await look(db), made = new Date().toISOString()
  const done = postedAndDone(seen), here = originals(seen.files, folders)
  const posted = { made, what: 'posted', files: done.filter(f => here.has(f.path)).map(({ path, size, md5 }) => ({ path, size, md5, ...here.get(path) })) }
  const { media, keepFor } = planOnce({ ...seen, files: seen.files.filter(f => here.has(f.path) && !done.includes(f)), address }), byId = new Map(seen.use.posts.map(p => [p.id, p])), byPath = new Map(seen.files.map(f => [f.path, f]))
  const twice = {
    made, what: 'twice',
    files: Array.from(keepFor, ([path, keep]) => ({ path, size: byPath.get(path).size, md5: byPath.get(path).md5, keep, ...here.get(path) })),
    posts: Array.from(media, ([id, after]) => ({ id, status: byId.get(id).status, due: byId.get(id).scheduled_at ?? byId.get(id).published_at, before: byId.get(id).media_urls, after })),
  }
  say(`${seen.files.length} videos of ours are stored, ${mb(seen.files)}, from ${seen.ours.size} accounts. ${here.size} have their original on this computer.`)
  say(`Posted: ${posted.files.length} went out over three days ago and could go, ${mb(posted.files)}.`)
  const without = done.filter(f => !here.has(f.path))
  if (without.length) say(`        ${without.length} more stay, because their original isn't here:\n          ${without.map(f => f.path).join('\n          ')}`)
  say(`Twice:  ${twice.files.length} are second copies, ${mb(twice.files)}, and ${twice.posts.length} posts would use the first copy instead.`)
  return { posted, twice }
}

/** Runs ffmpeg out of the way of whatever else this computer is doing. */
const run = promisify(execFile)
export const withFfmpeg = ffmpeg => async (original, out) => {
  const score = async () => {
    const { stderr } = await run(ffmpeg, ['-hide_banner', '-threads', '4', '-i', out, '-i', original, '-lavfi', '[0:v][1:v]libvmaf=n_threads=4:n_subsample=12', '-f', 'null', '-'], { maxBuffer: 1 << 26, windowsHide: true })
    return Number(/VMAF score: ([\d.]+)/.exec(stderr)?.[1])
  }
  for (const crf of ['26', '23']) {
    await run(ffmpeg, ['-y', '-v', 'error', '-i', original, '-map', '0:v:0', '-map', '0:a?', '-c:v', 'libx264', '-preset', 'medium', '-crf', crf, '-pix_fmt', 'yuv420p', '-threads', '4', '-c:a', 'copy', '-movflags', '+faststart', '-f', 'mp4', out], { windowsHide: true })
    const same = await score()
    if (same >= SAME_PICTURE) return same
  }
  return 0
}

/** The third plan. `shrink(original, out)` writes a smaller copy and answers with how alike it is, out of 100. */
export async function planSmaller(db, { address, folders, into, shrink, atOnce = 2, say = console.log }) {
  const seen = await look(db), here = originals(seen.files, folders), done = new Set(postedAndDone(seen).map(f => f.path))
  const { keepFor } = planOnce({ ...seen, files: seen.files.filter(f => here.has(f.path) && !done.has(f.path)), address })
  // One that was made smaller before has its copy in `into` as its original. Never a copy of a copy.
  const left = seen.files.filter(f => here.has(f.path) && !done.has(f.path) && !keepFor.has(f.path) && f.size >= WORTH_BYTES && dirname(here.get(f.path).original) !== into)
  mkdirSync(into, { recursive: true })
  const copies = new Map(), waiting = Array.from(new Set(left.map(f => f.md5))), many = waiting.length
  await Promise.all(Array.from({ length: atOnce }, async () => {
    for (let md5; (md5 = waiting.shift());) {
      const { path } = left.find(f => f.md5 === md5), { original } = here.get(path), file = join(into, `${md5}.mp4`)
      const score = await shrink(original, file).catch(err => { say(`Not made smaller, ${err.message.split('\n')[0]}: ${original}`); return 0 })
      const bytes = score >= SAME_PICTURE && existsSync(file) ? readFileSync(file) : null
      if (bytes && bytes.length <= statSync(original).size * SMALLER_BY) copies.set(md5, { file, size: bytes.length, md5: hash('md5', bytes), sha256: hash('sha256', bytes), score })
      else rmSync(file, { force: true })
      if (waiting.length % 20 === 0) say(`${many - waiting.length} of ${many} tried`)
    }
  }))
  const files = left.filter(f => copies.has(f.md5)).map(({ path, size, md5, type }) => ({ path, size, md5, type, ...here.get(path), small: copies.get(md5) }))
  say(`Smaller: ${files.length} of the ${left.length} left could be ${mb(files.map(f => f.small))} instead of ${mb(files)}.`)
  return { made: new Date().toISOString(), what: 'smaller', files }
}

/** The original is still where the plan found it, and still the same. */
const originalIsHere = f => existsSync(f.original) && hash('sha256', readFileSync(f.original)) === f.sha256

async function doPosted(db, plan, say) {
  const media = db.storage.from('media')
  const ready = async () => { const now = new Map(postedAndDone(await look(db)).map(f => [f.path, f.md5])); return f => now.get(f.path) === f.md5 }
  const fine = await ready(), checked = []
  const waiting = plan.files.filter(f => fine(f) || say(`Left alone, it isn't as it was when the plan was made: ${f.path}`))
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let f; (f = waiting.shift());) {
      const there = hash('sha256', Buffer.from(await must(await media.download(f.path)).arrayBuffer()))
      if (originalIsHere(f) && there === f.sha256) checked.push(f)
      else say(`Left alone, it is not the same as its original: ${f.path}`)
    }
  }))
  // Asked once more: that took a while, and a new post may use one of them now.
  const go = checked.filter(await ready())
  if (go.length) must(await media.remove(go.map(f => f.path)))
  say(`Done: ${go.length} videos deleted, ${mb(go)}. Each was the same as its original, byte for byte.`)
}

async function doTwice(db, plan, address, say) {
  const media = db.storage.from('media'), seen = await look(db), here = new Set(plan.files.filter(originalIsHere).flatMap(f => [f.path, f.keep]))
  const now = planOnce({ ...seen, files: seen.files.filter(f => here.has(f.path)), address })
  const moving = plan.posts.filter(p => same(now.media.get(p.id), p.after) || say(`Left alone, it isn't as it was when the plan was made: post ${p.id}`))
  for (const p of moving) must(await db.from('posts').update({ media_urls: p.after }).eq('id', p.id).select('id'))
  // Looked at again, so nothing goes that a post still points at, or that has no twin left.
  const after = await look(db), stored = new Map(after.files.map(f => [f.path, f.md5])), used = new Set(after.use.posts.flatMap(p => pathsIn(p.media_urls)))
  const changed = new Set(moving.map(p => p.id))
  const lost = after.use.posts.filter(p => changed.has(p.id) && pathsIn(p.media_urls).some(path => VIDEO.test(path) && !stored.has(path)))
  if (lost.length) throw new Error(`${lost.length} posts point at a file that isn't there. Nothing was deleted.`)
  const go = plan.files.filter(f => now.keepFor.get(f.path) === f.keep && !used.has(f.path) && stored.get(f.path) === f.md5 && stored.get(f.keep) === f.md5)
  if (go.length) must(await media.remove(go.map(f => f.path)))
  say(`Done: ${moving.length} posts changed, ${go.length} second copies deleted, ${mb(go)}.`)
}

/** Files that a post or a TikTok is about to send, or is sending now. */
function goingOut({ use }, now = Date.now()) {
  const soon = row => ['publishing', 'processing'].includes(row.status) || (row.status === 'scheduled' && !(Date.parse(row.scheduled_at) - now > SOON_MS))
  return new Set([...use.posts.filter(soon).flatMap(p => pathsIn(p.media_urls)), ...use.tiktok.filter(soon).flatMap(t => [t.video_storage_path, ...pathsIn(t.video_url)])])
}

/** Puts `bytes(f)` at each file's own address, then asks storage what it holds there. */
async function replace(db, files, bytes, say) {
  const media = db.storage.from('media'), waiting = [...files], changed = []
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let f; (f = waiting.shift());) {
      const { error } = await media.update(f.path, bytes(f), { contentType: f.type, upsert: true })
      if (error) say(`Not changed, ${error.message}: ${f.path}`)
      else changed.push(f)
    }
  }))
  const now = new Map((await look(db)).files.map(f => [f.path, f.md5])), arrived = f => now.get(f.path) === hash('md5', bytes(f))
  return { changed: changed.filter(arrived), wrong: changed.filter(f => !arrived(f)) }
}
const smallOne = f => readFileSync(f.small.file), firstOne = f => readFileSync(f.original)

async function doSmaller(db, plan, say) {
  const seen = await look(db), stored = new Map(seen.files.map(f => [f.path, f.md5])), busy = goingOut(seen)
  const copyIsHere = f => existsSync(f.small.file) && hash('sha256', readFileSync(f.small.file)) === f.small.sha256
  const go = plan.files.filter(f => (stored.get(f.path) === f.md5 && !busy.has(f.path) && originalIsHere(f) && copyIsHere(f)) || say(`Left alone, it isn't as it was when the plan was made, or it goes out now: ${f.path}`))
  const { changed, wrong } = await replace(db, go, smallOne, say)
  say(`Done: ${changed.length} videos are ${mb(changed.map(f => f.small))} instead of ${mb(changed)}, at the same addresses. Nothing was deleted.`)
  if (!wrong.length) return
  const back = await replace(db, wrong, firstOne, say)
  throw new Error(`storage held something else than it was given for ${wrong.length} more. ${back.changed.length} of those have their original again${back.wrong.length ? `, and these do not: ${back.wrong.map(f => f.path).join(', ')}` : ''}.`)
}

/** Puts the files back where they were, and then the posts that still are as the plan left them. */
export async function undo(db, plan, { say = console.log } = {}) {
  const media = db.storage.from('media'), seen = await look(db), { files, use } = seen, stored = new Set(files.map(f => f.path))
  if (plan.what === 'smaller') {
    const md5 = new Map(files.map(f => [f.path, f.md5])), busy = goingOut(seen)
    const { changed, wrong } = await replace(db, plan.files.filter(f => md5.get(f.path) === f.small.md5 && !busy.has(f.path) && originalIsHere(f)), firstOne, say)
    say(`Put back: ${changed.length} originals.`)
    if (wrong.length) throw new Error(`storage holds something else than it was given: ${wrong.map(f => f.path).join(', ')}`)
    return
  }
  const gone = plan.files.filter(f => !stored.has(f.path))
  for (const f of gone) must(await (f.keep ? media.copy(f.keep, f.path) : media.upload(f.path, readFileSync(f.original), { contentType: /\.webm$/i.test(f.path) ? 'video/webm' : /\.mov$/i.test(f.path) ? 'video/quicktime' : 'video/mp4' })))
  const now = new Map(use.posts.map(p => [p.id, p.media_urls])), back = (plan.posts ?? []).filter(p => same(now.get(p.id), p.after))
  for (const p of back) must(await db.from('posts').update({ media_urls: p.before }).eq('id', p.id).select('id'))
  say(`Put back: ${gone.length} videos and ${back.length} posts.`)
}

/**
 * The daily run: ours that went out over three days ago, and nothing else. `keep` saves the plan
 * before anything goes, so a run that can't be undone doesn't start.
 */
export async function tidy(db, { address, folders, keep, say = console.log }) {
  const { posted } = await makePlans(db, { address, folders, say: () => {} })
  if (!posted.files.length) return say('Nothing to remove today.')
  say(`Plan: ${keep(posted)}`)
  await doPosted(db, posted, say)
}

export const carryOut = (db, plan, { address, say = console.log }) => (plan.what === 'posted' ? doPosted(db, plan, say) : plan.what === 'smaller' ? doSmaller(db, plan, say) : doTwice(db, plan, address, say))

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { createClient } = await import('@supabase/supabase-js')
  try { process.loadEnvFile(join(repoRoot, '.env.local')) } catch {}
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL, [command, file] = process.argv.slice(2)
  const db = createClient(base, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
  const address = path => `${base}/storage/v1/object/public/media/${path.split('/').map(encodeURIComponent).join('/')}`
  const folder = join(homedir(), 'SocialMate-backups', 'videos'), smaller = join(folder, 'smaller')
  // A smaller copy that is in use is that file's original from then on.
  const folders = [...['Videos', 'Downloads', 'Desktop', 'Documents', 'Pictures', 'OneDrive'].map(f => join(homedir(), f)), smaller]
  const save = plan => {
    const path = join(folder, `${plan.what}-${plan.made.slice(0, 16).replace(/[T:]/g, '-')}.json`)
    writeFileSync(path, JSON.stringify(plan, null, 1))
    return path
  }
  const lines = [], note = line => { lines.push(line); console.log(line) }
  try {
    if (command === '--tidy') {
      mkdirSync(folder, { recursive: true })
      os.setPriority(os.constants.priority.PRIORITY_BELOW_NORMAL)
      await tidy(db, { address, folders, keep: save, say: note })
    } else if (!command || (command === '--smaller' && file)) {
      mkdirSync(folder, { recursive: true })
      if (command) os.setPriority(os.constants.priority.PRIORITY_BELOW_NORMAL)
      const plans = command ? { smaller: await planSmaller(db, { address, folders, into: smaller, shrink: withFfmpeg(file) }) } : await makePlans(db, { address, folders })
      for (const plan of Object.values(plans)) console.log(`Plan: ${save(plan)}`)
      console.log('Nothing was changed. Read a plan, then give it to --do.')
    } else if (['--do', '--undo'].includes(command) && file) {
      const plan = JSON.parse(readFileSync(file, 'utf8'))
      await (command === '--do' ? carryOut(db, plan, { address }) : undo(db, plan))
    } else throw new Error('See the top of this file for what it can do.')
  } catch (err) { lines.push(`Stopped: ${err.message}`); console.error(lines.at(-1)); process.exitCode = 1 }
  if (command === '--tidy') writeFileSync(join(folder, 'last-tidy.txt'), `${new Date().toLocaleString('en-US')}\n${lines.join('\n')}\n`)
}
