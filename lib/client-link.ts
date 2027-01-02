import type { SupabaseClient } from '@supabase/supabase-js'

/**
 * A client's own page (/client/<token>): where the client of a client workspace
 * connects their accounts and approves posts, with no SocialMate account.
 *
 * Before Jan 1, 2027 only the workspace's owner could connect an account to it,
 * so an agency had to ask for its clients' passwords.
 *
 * The link is one row in usage_events, held under the workspace owner's id, and
 * the row's own random id is the token. Turning the link off deletes the row,
 * and a new link is a new row, so an old address stops working at once.
 */
export const CLIENT_LINK_EVENT = 'client_link'

export type ClientLink = {
  token: string
  ownerId: string
  workspaceId: string
  clientName: string
  /** What the client knows the agency as. */
  from: string
  /** Posts wait for the client's yes before they go out. */
  approvals: boolean
}

/** What a client can connect from the page. Discord and Telegram need a channel picked inside the app. */
export const CLIENT_PLATFORMS = ['linkedin', 'twitter', 'tiktok', 'youtube', 'bluesky'] as const
export type ClientPlatform = (typeof CLIENT_PLATFORMS)[number]
export const isClientPlatform = (p: unknown): p is ClientPlatform => (CLIENT_PLATFORMS as readonly unknown[]).includes(p)

/** Where each one's sign-in starts. Bluesky has a form on the page instead. */
export const CLIENT_CONNECT_START: Record<Exclude<ClientPlatform, 'bluesky'>, string> = {
  linkedin: '/api/accounts/linkedin/connect',
  twitter:  '/api/accounts/twitter/connect',
  tiktok:   '/api/tiktok/auth',
  youtube:  '/api/accounts/youtube/connect',
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
export const isClientToken = (t: unknown): t is string => typeof t === 'string' && UUID.test(t)
export const clientPagePath = (token: string) => `/client/${token}`

type Row = { id: string; user_id: string; metadata: Record<string, unknown> | null }
type Workspace = { id: string; owner_id: string; is_personal: boolean | null; name: string | null; client_name: string | null }

function toLink(row: Row, ws: Workspace | null): ClientLink | null {
  // The row was written by the owner's id; the workspace has to still be theirs.
  if (!ws || ws.is_personal || ws.owner_id !== row.user_id) return null
  const from = row.metadata?.from
  return {
    token: row.id,
    ownerId: row.user_id,
    workspaceId: ws.id,
    clientName: ws.client_name || ws.name || 'your business',
    from: typeof from === 'string' && from.trim() ? from.trim() : 'Your social media manager',
    approvals: row.metadata?.approvals === true,
  }
}

async function workspaceOf(db: SupabaseClient, id: unknown): Promise<Workspace | null> {
  if (!isClientToken(id)) return null
  const { data, error } = await db.from('workspaces').select('id, owner_id, is_personal, name, client_name').eq('id', id).maybeSingle()
  if (error) throw new Error(`client link: workspace read failed: ${error.message}`)
  return data as Workspace | null
}

/** The link behind a token, or null when it is off, unknown or its workspace is gone. Throws when it can't be read. */
export async function findClientLink(db: SupabaseClient, token: unknown): Promise<ClientLink | null> {
  if (!isClientToken(token)) return null
  const { data, error } = await db
    .from('usage_events').select('id, user_id, metadata').eq('id', token).eq('event_type', CLIENT_LINK_EVENT).maybeSingle()
  if (error) throw new Error(`client link: read failed: ${error.message}`)
  if (!data) return null
  const row = data as Row
  return toLink(row, await workspaceOf(db, row.metadata?.workspace_id))
}

/** The link a workspace has now, or null. Throws when it can't be read. */
export async function clientLinkOf(db: SupabaseClient, ownerId: string, workspaceId: string): Promise<ClientLink | null> {
  const { data, error } = await db
    .from('usage_events').select('id, user_id, metadata')
    .eq('user_id', ownerId).eq('event_type', CLIENT_LINK_EVENT).contains('metadata', { workspace_id: workspaceId })
    .order('created_at', { ascending: false }).limit(1)
  if (error) throw new Error(`client link: read failed: ${error.message}`)
  const row = (data?.[0] ?? null) as Row | null
  return row ? toLink(row, await workspaceOf(db, workspaceId)) : null
}

/**
 * Whether new posts in this workspace wait for the client. Asked by every route
 * that schedules or sends what someone wrote. Throws when it can't be read: a
 * post sent without the yes it was waiting for can't be taken back.
 */
export async function waitsForClient(
  db: SupabaseClient, access: { ownerId: string; workspaceId: string; isPersonal: boolean },
): Promise<boolean> {
  if (access.isPersonal) return false
  return (await clientLinkOf(db, access.ownerId, access.workspaceId))?.approvals === true
}

// ─── A post that waits for the client ───────────────────────────────────────

/** posts.metadata.client_review on a post the client is being shown. */
export const CLIENT_REVIEW = 'waiting'

export const withClientReview = (metadata: unknown): Record<string, unknown> => ({
  ...(metadata && typeof metadata === 'object' && !Array.isArray(metadata) ? metadata as Record<string, unknown> : {}),
  client_review: CLIENT_REVIEW,
})

export const isWithClient = (metadata: unknown): boolean =>
  !!metadata && typeof metadata === 'object' && (metadata as Record<string, unknown>).client_review === CLIENT_REVIEW

type Shown = { content: string | null; media_urls: string[] | null; platforms: string[] | null; scheduled_at: string | null }

/**
 * What the client was looking at, in a few characters. Sent back with the answer,
 * so a yes to one version can't send another that was saved while the page was open.
 */
export function reviewStamp(post: Shown): string {
  const text = JSON.stringify([post.content ?? '', post.media_urls ?? [], post.platforms ?? [], post.scheduled_at ? Date.parse(post.scheduled_at) : null])
  let a = 5381, b = 52711
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i)
    a = Math.imul(a, 33) ^ c
    b = Math.imul(b, 31) + c | 0
  }
  return `${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}${text.length.toString(36)}`
}
