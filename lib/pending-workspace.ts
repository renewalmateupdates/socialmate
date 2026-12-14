// Which workspace a new connection belongs in.
//
// Every connect goes through a sign-in on another site, so the callback can't
// see which workspace the person was in when they pressed Connect. The accounts
// page leaves a short cookie (`pending_workspace_id`) before it sends them off,
// and the callback reads it here. Until Dec 13, 2026 only the Mastodon and
// Discord callbacks read it: an X account connected from a client workspace
// was saved to the personal one, and the client workspace still read
// "Not connected" after every try.
//
// The cookie is set by the browser, so it is only a hint: the workspace must be
// a client workspace the signed-in person owns, or the account goes to their
// personal workspace (`null`), as before.

export const PENDING_WORKSPACE_COOKIE = 'pending_workspace_id'

type CookieReader = { get(name: string): { value: string } | undefined }
type CookieWriter = { delete(name: string): unknown }

type WorkspaceLookup = {
  from(table: 'workspaces'): {
    select(columns: string): {
      eq(column: string, value: string): {
        eq(column: string, value: string): {
          maybeSingle(): PromiseLike<{ data: { id: string; is_personal: boolean | null } | null; error: { message: string } | null }>
        }
      }
    }
  }
}

/** The client workspace this connect should land in, or null for personal. */
export async function pendingWorkspaceFor(
  cookieStore: CookieReader,
  supabase: unknown,
  userId: string,
): Promise<string | null> {
  const raw = cookieStore.get(PENDING_WORKSPACE_COOKIE)?.value?.trim()
  if (!raw) return null
  const { data, error } = await (supabase as WorkspaceLookup)
    .from('workspaces')
    .select('id, is_personal')
    .eq('id', raw)
    .eq('owner_id', userId)
    .maybeSingle()
  if (error) {
    console.warn('[pending-workspace] lookup failed:', error.message)
    return null
  }
  if (!data || data.is_personal) return null
  return data.id
}

export function clearPendingWorkspace(cookieStore: CookieWriter): void {
  cookieStore.delete(PENDING_WORKSPACE_COOKIE)
}

/** Browser side: remember the workspace before leaving for a sign-in. */
export function rememberConnectWorkspace(workspace: { id: string; is_personal?: boolean | null } | null | undefined): void {
  if (typeof document === 'undefined') return
  document.cookie = workspace && !workspace.is_personal
    ? `${PENDING_WORKSPACE_COOKIE}=${workspace.id}; path=/; max-age=600; samesite=lax`
    : `${PENDING_WORKSPACE_COOKIE}=; path=/; max-age=0`
}
