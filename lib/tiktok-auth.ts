import { getSupabaseAdmin } from '@/lib/supabase-admin'

/**
 * A TikTok access token that is definitely still valid.
 *
 * The refresh used to be wrapped in `if (account.expires_at)`, so a row with no
 * expiry recorded never refreshed at all. TikTok access tokens live 24 hours.
 * The admin account connected on 5 May with a NULL expires_at and was still
 * sending that same dead token four months later, which TikTok answered with
 * `access_token_invalid` — an error that reads like a broken integration rather
 * than an expired session, and had nothing anywhere to say which.
 *
 * A missing expiry is not evidence of freshness. It is the absence of evidence,
 * and it is now treated as expired.
 */

export type TikTokAuth =
  | { ok: true; token: string; openId: string }
  | { ok: false; reason: 'not_connected' | 'account_gone' | 'reconnect_required' | 'unreachable'; message: string }

const RECONNECT =
  'Your TikTok connection has expired. Reconnect TikTok on the Accounts page and try again.'

const UNREACHABLE =
  "TikTok didn't answer when we asked to sign in, so nothing was sent. Try again in a few minutes."

/** What a video hears when the account it was for was disconnected and others remain. */
export const TIKTOK_ACCOUNT_GONE =
  "The TikTok account this video was for isn't connected any more. Reconnect it on the Accounts page, or open Video Studio and pick another account."

type TikTokAccountRow = { id: string; access_token: string; refresh_token: string | null; expires_at: string | null; platform_user_id: string; workspace_id: string | null }

/**
 * The TikTok accounts a workspace can post from. A client workspace has its
 * own, and the personal ones (workspace_id null) are used when no workspace is
 * named. This read was `.maybeSingle()` on the user alone, so the day an owner
 * connected a second TikTok (a client workspace, Dec 14, 2026) every TikTok
 * send for them failed. `workspaceId` undefined means "not known": a sole
 * account is used, else the personal ones.
 */
export function tiktokAccountsIn<T extends { workspace_id: string | null }>(rows: T[], workspaceId?: string | null): T[] {
  if (workspaceId !== undefined) return rows.filter(r => (r.workspace_id ?? null) === (workspaceId ?? null))
  return rows.length === 1 ? rows : rows.filter(r => r.workspace_id == null)
}

/**
 * Which of them a video goes from: the one named by `openId` (Video Studio's
 * account picker, kept on the row), else the first connected. One that is named
 * and not there is null, never another account. Pro and Agency sold several
 * accounts per platform while this only ever used one (Dec 24, 2026).
 * scripts/test-tiktok-auth-workspace.mjs covers it.
 */
export function pickTiktokAccount<T extends { workspace_id: string | null; platform_user_id?: string | null }>(
  rows: T[], workspaceId?: string | null, openId?: string | null,
): T | null {
  const mine = tiktokAccountsIn(rows, workspaceId)
  if (openId) return mine.find(r => r.platform_user_id === openId) ?? null
  return mine[0] ?? null
}

/**
 * The account a scheduled video keeps. With one TikTok in the workspace nothing
 * is kept: someone who swaps it for another means their videos to follow. With
 * several it is the one on the screen. `gone`: the one on the screen isn't
 * connected any more, so the video would go to an account they didn't see.
 */
export function tiktokAccountToKeep<T extends { workspace_id: string | null; platform_user_id?: string | null }>(
  rows: T[], workspaceId: string | null, openId?: string | null,
): { openId: string | null; gone: boolean } {
  const account = pickTiktokAccount(rows, workspaceId, openId)
  if (!account) return { openId: null, gone: !!openId }
  return { openId: tiktokAccountsIn(rows, workspaceId).length > 1 ? account.platform_user_id ?? null : null, gone: false }
}

/** tiktokAccountToKeep from the database. A failed read keeps what was asked for. */
export async function keepTiktokAccount(userId: string, workspaceId: string | null, openId?: string | null): Promise<{ openId: string | null; gone: boolean }> {
  const { data: rows, error } = await getSupabaseAdmin()
    .from('connected_accounts')
    .select('platform_user_id, workspace_id')
    .eq('user_id', userId)
    .eq('platform', 'tiktok')
    .order('created_at', { ascending: true })
  if (error) {
    console.warn('[tiktok-auth] account lookup failed:', error.message)
    return { openId: openId ?? null, gone: false }
  }
  return tiktokAccountToKeep(rows ?? [], workspaceId, openId)
}

const TOKEN_URL  = 'https://open.tiktokapis.com/v2/oauth/token/'
const REVOKE_URL = 'https://open.tiktokapis.com/v2/oauth/revoke/'

/**
 * For an answer that doesn't say how long the token lives. TikTok's page says
 * 2 hours since Nov 30, 2026 (ours still came back with 24 on Dec 24), and
 * asking again early costs nothing.
 */
const LIFE_IF_UNSAID_S = 2 * 60 * 60

const wait = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms))
const stillGood = (expiresAt: string | null | undefined) =>
  !!expiresAt && new Date(expiresAt).getTime() - Date.now() >= 5 * 60 * 1000

function ask(url: string, fields: Record<string, string>, timeoutMs: number): Promise<Response> {
  return fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_key:    process.env.TIKTOK_CLIENT_KEY!,
      client_secret: process.env.TIKTOK_CLIENT_SECRET!,
      ...fields,
    }),
    signal: AbortSignal.timeout(timeoutMs),
  })
}

type NewSignIn = { access_token: string; refresh_token: string; expires_at: string }
type Renewal = { signIn: NewSignIn } | { signIn: null; refused: boolean }

/** `refused`: TikTok said no. Otherwise it never answered, which says nothing about the sign-in. */
async function renew(refreshToken: string, tries = 3, timeoutMs = 10_000): Promise<Renewal> {
  for (let i = 0; i < tries; i++) {
    if (i > 0) await wait(1_000 * i)
    try {
      const res = await ask(TOKEN_URL, { grant_type: 'refresh_token', refresh_token: refreshToken }, timeoutMs)
      const data = await res.json().catch(() => null)
      if (data?.access_token) {
        const seconds = typeof data.expires_in === 'number' ? data.expires_in : LIFE_IF_UNSAID_S
        return { signIn: {
          access_token:  data.access_token,
          refresh_token: data.refresh_token ?? refreshToken,
          expires_at:    new Date(Date.now() + seconds * 1000).toISOString(),
        } }
      }
      console.warn('[tiktok-auth] renewal refused:', res.status, data?.error ?? '', String(data?.error_description ?? '').slice(0, 200))
      // A refusal comes with HTTP 200 and an `error`. 429 and 5xx are a bad moment.
      if (res.status !== 429 && res.status < 500) return { signIn: null, refused: true }
    } catch (err) {
      console.warn('[tiktok-auth] renewal got no answer:', err instanceof Error ? err.message : err)
    }
  }
  return { signIn: null, refused: false }
}

/** Ends SocialMate's access to this TikTok (lib/platform-access.ts). TikTok takes a live access token here, so an old one is renewed first. */
export async function revokeTiktokAccess(
  account: { access_token: string | null; refresh_token: string | null; expires_at?: string | null },
): Promise<boolean> {
  let token = account.access_token
  if (!stillGood(account.expires_at) && account.refresh_token) {
    const renewed = await renew(account.refresh_token, 1, 5_000)
    if (!renewed.signIn) return renewed.refused // refused: it had already ended
    token = renewed.signIn.access_token
  }
  if (!token) return false
  const res = await ask(REVOKE_URL, { token }, 5_000)
  const body = await res.text().catch(() => '')
  // Success is an empty body; a refusal names an error, sometimes with HTTP 200.
  if (res.ok && !body.includes('"error"')) return true
  console.warn('[tiktok-auth] revoke answered', res.status, body.slice(0, 200))
  return false
}

export async function getValidAccessToken(userId: string, workspaceId?: string | null, openId?: string | null): Promise<TikTokAuth> {
  const { data: rows, error } = await getSupabaseAdmin()
    .from('connected_accounts')
    .select('id, access_token, refresh_token, expires_at, platform_user_id, workspace_id')
    .eq('user_id', userId)
    .eq('platform', 'tiktok')
    .order('created_at', { ascending: true })
  const account = error ? null : pickTiktokAccount((rows ?? []) as TikTokAccountRow[], workspaceId, openId)

  if (error) {
    console.warn('[tiktok-auth] account lookup failed:', error.message)
    return { ok: false, reason: 'not_connected', message: 'Could not read your TikTok connection.' }
  }
  if (!account) {
    if (openId && tiktokAccountsIn((rows ?? []) as TikTokAccountRow[], workspaceId).length > 0) {
      return { ok: false, reason: 'account_gone', message: TIKTOK_ACCOUNT_GONE }
    }
    return { ok: false, reason: 'not_connected', message: 'No TikTok account connected.' }
  }

  // Renew when the token is near expiry OR when we have no expiry on record.
  // The second case is the one that was missing.
  if (stillGood(account.expires_at)) {
    return { ok: true, token: account.access_token, openId: account.platform_user_id }
  }

  if (!account.refresh_token) {
    return { ok: false, reason: 'reconnect_required', message: RECONNECT }
  }

  const renewed = await renew(account.refresh_token)
  if (!renewed.signIn) {
    // Each renewal replaces the refresh key, so when two sends renew at once
    // TikTok refuses the second. The first one's answer reaches the row a moment
    // later; without this look, a healthy account was told to reconnect.
    for (const ms of [400, 1_600]) {
      await wait(ms)
      const { data: row, error: rowError } = await getSupabaseAdmin()
        .from('connected_accounts')
        .select('access_token, expires_at')
        .eq('id', account.id)
        .maybeSingle()
      if (rowError) console.warn('[tiktok-auth] second look failed:', rowError.message)
      if (row?.access_token && row.access_token !== account.access_token && stillGood(row.expires_at)) {
        return { ok: true, token: row.access_token, openId: account.platform_user_id }
      }
    }
    // Never the old token: a dead one comes back from TikTok as an opaque error.
    return renewed.refused
      ? { ok: false, reason: 'reconnect_required', message: RECONNECT }
      : { ok: false, reason: 'unreachable', message: UNREACHABLE }
  }

  // TikTok dropped the old refresh key when it answered, so losing this save
  // means the person has to reconnect. The token in hand is still good for now.
  for (let i = 0; i < 3; i++) {
    if (i > 0) await wait(300 * i)
    const { error: updateError } = await getSupabaseAdmin()
      .from('connected_accounts')
      .update(renewed.signIn)
      .eq('id', account.id)
    if (!updateError) break
    console[i === 2 ? 'error' : 'warn']('[tiktok-auth] saving the new sign-in failed:', updateError.message)
  }

  return { ok: true, token: renewed.signIn.access_token, openId: account.platform_user_id }
}
