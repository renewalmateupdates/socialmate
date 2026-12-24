#!/usr/bin/env node
/**
 * Stores each of our own videos once.
 *
 *   node scripts/store-own-videos-once.mjs         says what it would do
 *   node scripts/store-own-videos-once.mjs --yes   does it
 *
 * A promo video goes to TikTok and, as a post, to YouTube and others, and each got
 * its own upload: a third of what we stored was a second copy (Dec 24, 2026). This
 * points our posts at one copy and deletes the rest. Run it after scheduling a batch.
 *
 * Only our own accounts (lib/internal-accounts.ts). A copy counts as the same when
 * storage's fingerprint and size are the same. TikTok's rows are never changed.
 */
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { loadTs, repoRoot } from './lib/load-ts.mjs'

const { pathsIn, readMediaUse } = loadTs(join(repoRoot, 'lib/media-in-use.ts'))
const { INTERNAL_EMAILS } = loadTs(join(repoRoot, 'lib/internal-accounts.ts'))
const { listAllAuthUsers } = loadTs(join(repoRoot, 'lib/supabase-paging.ts'))
/** A post this close to its time is left alone: it may be reading its file now. */
const SOON_MS = 30 * 60_000

/**
 * `files`: ours, as { path, owner, size, tag }. `use`: what points at stored files,
 * posts with `scheduled_at`. Returns which posts move to which file, and what can go.
 */
export function planOnce({ files, use, address }, now = Date.now()) {
  const posts = new Map(), tiktoks = new Set(), library = new Set()
  for (const p of use.posts) for (const path of pathsIn(p.media_urls)) (posts.get(path) ?? posts.set(path, []).get(path)).push(p)
  for (const t of use.tiktok) for (const path of [t.video_storage_path, ...pathsIn(t.video_url)]) tiktoks.add(path)
  for (const m of use.library) for (const path of [m.storage_path, ...pathsIn(m.url)]) library.add(path)

  const same = new Map()
  for (const f of files) { const key = `${f.owner} ${f.size} ${f.tag}`; (same.get(key) ?? same.set(key, []).get(key)).push(f.path) }

  const media = new Map(), remove = []
  for (const copies of same.values()) {
    if (copies.length < 2) continue
    const owner = files.find(f => f.path === copies[0]).owner
    // TikTok pulls its file from its own folder, so that copy is the one to keep.
    const keep = copies.find(path => tiktoks.has(path)) ?? copies.find(path => library.has(path)) ?? copies.find(path => posts.has(path)) ?? copies[0]
    for (const path of copies) {
      const users = posts.get(path) ?? []
      const busy = p => p.user_id !== owner || p.status === 'publishing' || (p.status === 'scheduled' && !(Date.parse(p.scheduled_at) - now > SOON_MS))
      if (path === keep || tiktoks.has(path) || library.has(path) || users.some(busy)) continue
      for (const p of users) media.set(p.id, (media.get(p.id) ?? p.media_urls).map(url => (pathsIn(url)[0] === path ? address(keep) : url)))
      remove.push(path)
    }
  }
  return { media, remove }
}

/** Says what it found, and with `yes` does it. Nothing is deleted when any step fails. */
export async function storeOnce(db, { base, yes = false, say = console.log }) {
  const must = ({ data, error }) => { if (error) throw new Error(error.message); return data }
  const bucket = db.storage.from('media')

  const look = async () => {
    const ours = (await listAllAuthUsers(db)).filter(u => INTERNAL_EMAILS.includes((u.email ?? '').toLowerCase())).map(u => u.id)
    const files = []
    for (const owner of ours) for (const folder of [owner, `tiktok/${owner}`]) for (let offset = 0; ; offset += 1000) {
      const page = must(await bucket.list(folder, { limit: 1000, offset }))
      for (const f of page) if (f.id && f.metadata?.eTag && /\.(mp4|mov|m4v|webm)$/i.test(f.name)) files.push({ path: `${folder}/${f.name}`, owner, size: f.metadata.size, tag: f.metadata.eTag })
      if (page.length < 1000) break
    }
    const use = await readMediaUse(db)
    // The time each post is due, which the clean-up doesn't need and this does.
    const waiting = use.posts.filter(p => p.status === 'scheduled').map(p => p.id), due = new Map()
    for (let i = 0; i < waiting.length; i += 100) for (const p of must(await db.from('posts').select('id, scheduled_at').in('id', waiting.slice(i, i + 100)))) due.set(p.id, p.scheduled_at)
    return { files, use: { ...use, posts: use.posts.map(p => ({ ...p, scheduled_at: due.get(p.id) ?? null })) } }
  }
  const address = path => `${base}/storage/v1/object/public/media/${path.split('/').map(encodeURIComponent).join('/')}`

  const before = await look(), { media, remove } = planOnce({ ...before, address })
  const size = new Map(before.files.map(f => [f.path, f.size])), mb = remove.reduce((n, path) => n + size.get(path), 0) / 1048576
  say(`${before.files.length} videos of ours are stored. ${remove.length} are second copies, ${mb.toFixed(0)} MB, and ${media.size} posts would use the first copy instead.`)
  if (!yes) return say('Nothing was changed. Add --yes to do it.')

  for (const [id, media_urls] of media) must(await db.from('posts').update({ media_urls }).eq('id', id).select('id'))
  // Looked at again, so nothing goes that a post still points at, or that has no twin left.
  const after = await look(), stored = new Set(after.files.map(f => f.path)), used = new Set(after.use.posts.flatMap(p => pathsIn(p.media_urls)))
  const lost = after.use.posts.filter(p => media.has(p.id) && pathsIn(p.media_urls).some(path => !stored.has(path)))
  if (lost.length) throw new Error(`${lost.length} posts point at a file that isn't there. Nothing was deleted.`)
  const go = remove.filter(path => !used.has(path))
  if (go.length) must(await bucket.remove(go))
  say(`Done: ${media.size} posts changed, ${go.length} second copies deleted.`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { createClient } = await import('@supabase/supabase-js')
  try { process.loadEnvFile(join(repoRoot, '.env.local')) } catch {}
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL
  await storeOnce(createClient(base, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }), { base, yes: process.argv.includes('--yes') })
    .catch(err => { console.error(`Stopped: ${err.message}`); process.exitCode = 1 })
}
