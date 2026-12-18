'use client'
import { track } from '@/lib/analytics'

/**
 * /oauth/consent: where Supabase's OAuth 2.1 server sends someone whose AI
 * assistant (Claude, ChatGPT) asked to connect to SocialMate's MCP server
 * (app/api/mcp). Supabase adds ?authorization_id=. The person must be signed
 * in (and past two-factor, or the token would be refused by getSignedInUser);
 * then they approve or deny, and Supabase sends them back to the assistant.
 */
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { getSignedInUser, SECOND_FACTOR_CODE } from '@/lib/mfa'

type Details = { authorizationId: string; clientName: string; clientUri: string | null; email: string; scope: string }
type State =
  | { kind: 'loading' }
  | { kind: 'ask'; details: Details }
  | { kind: 'working' }
  | { kind: 'error'; message: string }

const TOOLS = [
  'See which social accounts you have connected',
  'Schedule text posts to those accounts, within your plan',
  'See, cancel and delete your scheduled posts',
]

export default function OAuthConsentPage() {
  const [state, setState] = useState<State>({ kind: 'loading' })

  useEffect(() => {
    // Read from window.location, not useSearchParams: the page then renders on
    // the server with its real heading (CLAUDE.md, Nov 20 rules).
    const id = new URLSearchParams(window.location.search).get('authorization_id')
    if (!id) { setState({ kind: 'error', message: 'This link is missing its authorization id. Start connecting again from your AI assistant.' }); return }
    let cancelled = false
    ;(async () => {
      const { data: { user }, error: authError } = await getSignedInUser(supabase.auth as never)
      if (!user) {
        const back = `/oauth/consent?authorization_id=${encodeURIComponent(id)}`
        const extra = authError?.code === SECOND_FACTOR_CODE ? '&mfa=1' : ''
        window.location.assign(`/login?redirect=${encodeURIComponent(back)}${extra}`)
        return
      }
      const { data, error } = await supabase.auth.oauth.getAuthorizationDetails(id)
      if (cancelled) return
      if (error || !data) {
        console.warn('[oauth/consent] details failed:', error?.message)
        setState({ kind: 'error', message: 'This request has expired or is not valid. Start connecting again from your AI assistant.' })
        return
      }
      if ('redirect_url' in data && data.redirect_url) { window.location.assign(data.redirect_url); return }
      const d = data as { authorization_id: string; client: { name: string; uri?: string }; user: { email: string }; scope: string }
      track('mcp_consent_viewed', { client: d.client?.name || 'unknown' })
      setState({
        kind: 'ask',
        details: {
          authorizationId: d.authorization_id,
          clientName: d.client?.name || 'An app',
          clientUri: d.client?.uri || null,
          email: d.user?.email ?? user.email ?? '',
          scope: d.scope ?? '',
        },
      })
    })()
    return () => { cancelled = true }
  }, [])

  async function decide(approve: boolean) {
    if (state.kind !== 'ask') return
    const id = state.details.authorizationId
    const client = state.details.clientName
    setState({ kind: 'working' })
    const { data, error } = approve
      ? await supabase.auth.oauth.approveAuthorization(id, { skipBrowserRedirect: true })
      : await supabase.auth.oauth.denyAuthorization(id, { skipBrowserRedirect: true })
    if (error || !data?.redirect_url) {
      console.warn('[oauth/consent] decision failed:', error?.message)
      setState({ kind: 'error', message: 'That did not go through. Start connecting again from your AI assistant.' })
      return
    }
    // Recorded after Supabase accepted the decision, not on the press.
    track(approve ? 'mcp_connected' : 'mcp_denied', { client })
    window.location.assign(data.redirect_url)
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-950 px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-6 shadow-sm">
        <h1 className="text-xl font-bold text-gray-900 dark:text-white">Connect an app to SocialMate</h1>
        {state.kind === 'loading' && <p className="mt-3 text-sm text-gray-500 dark:text-gray-400">Checking the request…</p>}
        {state.kind === 'working' && <p className="mt-3 text-sm text-gray-500 dark:text-gray-400">One moment…</p>}
        {state.kind === 'error' && <p className="mt-3 text-sm text-red-600 dark:text-red-400" role="alert">{state.message}</p>}
        {state.kind === 'ask' && (
          <>
            <p className="mt-3 text-sm text-gray-700 dark:text-gray-300">
              <strong>{state.details.clientName}</strong>
              {state.details.clientUri ? <> ({state.details.clientUri})</> : null} wants to use your SocialMate account
              {state.details.email ? <> ({state.details.email})</> : null}. It will be able to:
            </p>
            <ul className="mt-3 space-y-1 text-sm text-gray-700 dark:text-gray-300 list-disc pl-5">
              {TOOLS.map(t => <li key={t}>{t}</li>)}
            </ul>
            <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
              It can&apos;t see your passwords, spend AI credits or post outside your plan&apos;s limits. You can disconnect it any time from the app itself.
            </p>
            <div className="mt-5 flex gap-3">
              <button type="button" onClick={() => decide(true)}
                className="min-h-[44px] flex-1 rounded-xl bg-amber-500 px-4 text-sm font-semibold text-black hover:bg-amber-400">
                Allow
              </button>
              <button type="button" onClick={() => decide(false)}
                className="min-h-[44px] flex-1 rounded-xl border border-gray-300 dark:border-gray-700 px-4 text-sm font-semibold text-gray-800 dark:text-gray-200">
                Deny
              </button>
            </div>
          </>
        )}
      </div>
    </main>
  )
}
