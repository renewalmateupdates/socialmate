// Likes, reposts and replies for posts that went out to Bluesky and Mastodon,
// read from each platform and kept on the post (bluesky_stats, mastodon_stats).
// Bluesky's public API needs no token; Mastodon uses the account's own token.
import type { SupabaseClient } from '@supabase/supabase-js'

export type EngagementPost = {
  id: string
  platform_post_ids: Record<string, unknown> | null
  bluesky_stats?: { likes?: number; reposts?: number; replies?: number; fetched_at?: string } | null
  mastodon_stats?: { favourites_count?: number; reblogs_count?: number; replies_count?: number; fetched_at?: string } | null
}

const FRESH_MS = 6 * 60 * 60 * 1000

function stale(fetchedAt: string | undefined, now: number): boolean {
  return !fetchedAt || now - Date.parse(fetchedAt) > FRESH_MS
}

/** "12345@mastodon.social" or "12345" (then the account's instance). */
export function mastodonTarget(raw: string, fallbackInstance: string | null): { id: string; instance: string } | null {
  const at = raw.indexOf('@')
  if (at > 0) return { id: raw.slice(0, at), instance: raw.slice(at + 1) }
  return fallbackInstance && /^\d+$/.test(raw) ? { id: raw, instance: fallbackInstance } : null
}

async function timed(url: string, init: RequestInit = {}): Promise<Response | null> {
  try { return await fetch(url, { ...init, signal: AbortSignal.timeout(8000) }) } catch { return null }
}

/**
 * Refreshes stale stats in place on `posts` and in the database. Never throws:
 * a platform that does not answer leaves the last numbers as they were.
 * scope: whose Mastodon account to read with (the workspace owner, and the
 * workspace's own account rows when it is a client workspace).
 */
export async function refreshEngagement(
  db: SupabaseClient,
  posts: EngagementPost[],
  scope: { ownerId: string; accountWorkspaceId: string | null },
  deadlineMs = 20_000,
): Promise<{ refreshed: number }> {
  const started = Date.now()
  const now = started
  const fetchedAt = new Date().toISOString()
  let refreshed = 0

  // Bluesky: 25 URIs a request, public endpoint.
  const bsky = posts.filter(p => typeof p.platform_post_ids?.bluesky === 'string'
    && String(p.platform_post_ids.bluesky).startsWith('at://') && stale(p.bluesky_stats?.fetched_at, now))
  for (let i = 0; i < bsky.length && Date.now() - started < deadlineMs; i += 25) {
    const batch = bsky.slice(i, i + 25)
    const qs = batch.map(p => `uris=${encodeURIComponent(String(p.platform_post_ids!.bluesky))}`).join('&')
    const res = await timed(`https://public.api.bsky.app/xrpc/app.bsky.feed.getPosts?${qs}`, { headers: { Accept: 'application/json' } })
    if (!res?.ok) { console.warn('[engagement] bluesky getPosts', res?.status); continue }
    const body = await res.json().catch(() => null) as { posts?: Array<{ uri: string; likeCount?: number; repostCount?: number; replyCount?: number; quoteCount?: number }> } | null
    for (const bp of body?.posts ?? []) {
      const p = batch.find(x => x.platform_post_ids!.bluesky === bp.uri)
      if (!p) continue
      p.bluesky_stats = { likes: bp.likeCount ?? 0, reposts: (bp.repostCount ?? 0) + (bp.quoteCount ?? 0), replies: bp.replyCount ?? 0, fetched_at: fetchedAt }
      const { error } = await db.from('posts').update({ bluesky_stats: p.bluesky_stats }).eq('id', p.id)
      if (error) console.warn('[engagement] save bluesky_stats', error.message)
      else refreshed++
    }
  }

  // Mastodon: one request a post, with the account's token.
  const masto = posts.filter(p => p.platform_post_ids?.mastodon != null && stale(p.mastodon_stats?.fetched_at, now))
  if (masto.length) {
    let q = db.from('connected_accounts').select('platform_user_id, access_token').eq('user_id', scope.ownerId).eq('platform', 'mastodon')
    q = scope.accountWorkspaceId ? q.eq('workspace_id', scope.accountWorkspaceId) : q.is('workspace_id', null)
    const { data: accounts, error } = await q
    if (error) console.warn('[engagement] mastodon accounts', error.message)
    const byInstance = new Map<string, string>()
    for (const a of accounts ?? []) {
      const inst = String(a.platform_user_id ?? '').split('@').slice(1).join('@')
      if (inst && a.access_token) byInstance.set(inst, a.access_token as string)
    }
    const fallback = byInstance.size ? Array.from(byInstance.keys())[0] : null
    for (const p of masto) {
      if (Date.now() - started >= deadlineMs) break
      const t = mastodonTarget(String(p.platform_post_ids!.mastodon), fallback)
      if (!t) continue
      const token = byInstance.get(t.instance)
      const res = await timed(`https://${t.instance}/api/v1/statuses/${encodeURIComponent(t.id)}`, token ? { headers: { Authorization: `Bearer ${token}` } } : {})
      if (!res?.ok) { if (res) console.warn('[engagement] mastodon status', res.status); continue }
      const s = await res.json().catch(() => null) as { favourites_count?: number; reblogs_count?: number; replies_count?: number } | null
      if (!s) continue
      p.mastodon_stats = { favourites_count: s.favourites_count ?? 0, reblogs_count: s.reblogs_count ?? 0, replies_count: s.replies_count ?? 0, fetched_at: fetchedAt }
      const { error: uErr } = await db.from('posts').update({ mastodon_stats: p.mastodon_stats }).eq('id', p.id)
      if (uErr) console.warn('[engagement] save mastodon_stats', uErr.message)
      else refreshed++
    }
  }
  return { refreshed }
}
