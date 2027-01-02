import crypto from 'crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { getSignedInUser } from '@/lib/mfa'
import { pendingWorkspaceFor } from '@/lib/pending-workspace'
import { clientPagePath, findClientLink, isClientToken, type ClientLink } from '@/lib/client-link'
import { platformDisplayName } from '@/lib/connected-platforms'

/**
 * Who a connect is for.
 *
 * Normally the person signed in here. From a client's page (lib/client-link.ts)
 * nobody is, and the account belongs to the agency's client workspace. Only a
 * press on that page starts one: it is a JSON request, which no other site can
 * send, and it leaves an httpOnly cookie for ten minutes. The state we send the
 * platform then says "client", and the callback needs both, so a cookie left
 * behind can never carry someone's own connect into an agency's workspace.
 */
export const CLIENT_CONNECT_COOKIE = 'client_connect'
const CLIENT_STATE = 'client-'

type CookieReader = { get(name: string): { value: string } | undefined }

/** The one-time state for a sign-in, marked when a client's page started it. */
export function newOAuthState(request: Request): string {
  const forClient = new URL(request.url).searchParams.get('client') === '1'
  return (forClient ? CLIENT_STATE : '') + crypto.randomBytes(16).toString('hex')
}

/** The client page's token when this sign-in began there, else null. */
export function clientTokenOf(cookies: CookieReader, state: string | null | undefined): string | null {
  if (!state?.startsWith(CLIENT_STATE)) return null
  const token = cookies.get(CLIENT_CONNECT_COOKIE)?.value
  return isClientToken(token) ? token : null
}

/** The page a callback answers on: the client's own, or Accounts. */
export function connectHome(cookies: CookieReader, state: string | null | undefined): string {
  if (!state?.startsWith(CLIENT_STATE)) return '/accounts'
  const token = clientTokenOf(cookies, state)
  return token ? clientPagePath(token) : '/client/expired'
}

export type Connector = { userId: string; workspaceId: string | null; client: ClientLink | null }

/** Whose account this will be, and in which workspace. null: nobody is signed in, or the client's link is off. */
export async function connectorFor(
  cookies: CookieReader, supabase: SupabaseClient, state: string | null | undefined,
): Promise<Connector | null> {
  if (state?.startsWith(CLIENT_STATE)) return connectorOfClient(clientTokenOf(cookies, state))
  const { data: { user } } = await getSignedInUser(supabase)
  if (!user) return null
  // A connect started in a client workspace belongs to it (lib/pending-workspace.ts).
  return { userId: user.id, workspaceId: await pendingWorkspaceFor(cookies, supabase, user.id), client: null }
}

export async function connectorOfClient(token: unknown): Promise<Connector | null> {
  try {
    const link = await findClientLink(getSupabaseAdmin(), token)
    return link ? { userId: link.ownerId, workspaceId: link.workspaceId, client: link } : null
  } catch (err) {
    console.error('[client-connect]', err instanceof Error ? err.message : err)
    return null
  }
}

/**
 * An account the agency already had in another of its workspaces keeps its place
 * there, so the client's page would go on saying "not connected".
 */
export function heldElsewhere(who: Connector, existing: { workspace_id?: string | null } | null): boolean {
  return !!who.client && !!existing && (existing.workspace_id ?? null) !== who.workspaceId
}

/** Tells the agency. Never holds up the client. */
export async function tellOwnerConnected(who: Connector, platform: string, account: string): Promise<void> {
  if (!who.client) return
  const { error } = await getSupabaseAdmin().from('notifications').insert({
    user_id: who.userId,
    type:    'client_connected',
    title:   `${who.client.clientName} connected ${platformDisplayName(platform)}`,
    message: `${account} is ready to post from ${who.client.clientName}'s workspace.`,
    data:    { href: '/accounts', workspace_id: who.workspaceId },
    is_read: false,
  })
  if (error) console.warn('[client-connect] could not tell the owner:', error.message)
}
