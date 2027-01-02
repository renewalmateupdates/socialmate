import type { Metadata } from 'next'
import Link from 'next/link'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { CLIENT_PLATFORMS, CLIENT_REVIEW, findClientLink, reviewStamp, type ClientPlatform } from '@/lib/client-link'
import { postMediaUrls } from '@/lib/publish/post-inputs'
import { clientConnectErrorMessage } from '@/lib/connect-errors'
import ClientPage, { type ClientAccount, type ClientPost } from './ClientPage'

// The address is the key, so it is never listed, cached or sent on to another site.
export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: { absolute: 'Your posts and accounts' },
  description: 'Connect your accounts and approve your posts.',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
}

/** LinkedIn gives two months and no way to renew, so its client has to come back. */
const RENEW_DAYS = 7

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? null

export default async function Page({ params, searchParams }: {
  params: Promise<{ token: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const [{ token }, query] = await Promise.all([params, searchParams])
  const db = getSupabaseAdmin()
  const link = await findClientLink(db, token)

  if (!link) {
    return (
      <main className="min-h-dvh bg-theme flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-surface border border-theme rounded-2xl p-8 text-center">
          <h1 className="text-xl font-extrabold mb-2">This link is no longer on</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">Ask the person who sent it for a new one. Accounts you connected stay connected.</p>
        </div>
      </main>
    )
  }

  const [accountsRes, postsRes] = await Promise.all([
    db.from('connected_accounts').select('platform, account_name, expires_at')
      .eq('user_id', link.ownerId).eq('workspace_id', link.workspaceId).in('platform', [...CLIENT_PLATFORMS])
      .order('created_at', { ascending: true }),
    link.approvals
      ? db.from('posts').select('id, content, platforms, media_urls, scheduled_at')
        .eq('workspace_id', link.workspaceId).eq('status', 'pending_approval').contains('metadata', { client_review: CLIENT_REVIEW })
        .order('scheduled_at', { ascending: true, nullsFirst: true }).limit(100)
      : null,
  ])
  // Throwing shows the error page. An empty list would read as "nothing to approve".
  if (accountsRes.error) throw new Error(`client page: accounts read failed: ${accountsRes.error.message}`)
  if (postsRes?.error) throw new Error(`client page: posts read failed: ${postsRes.error.message}`)

  const renewBy = new Date().getTime() + RENEW_DAYS * 86_400_000
  const accounts: ClientAccount[] = (accountsRes.data ?? []).map(a => ({
    platform: a.platform as ClientPlatform,
    name: a.account_name || 'Connected',
    renew: a.platform === 'linkedin' && !!a.expires_at && Date.parse(a.expires_at) < renewBy,
  }))
  const posts: ClientPost[] = (postsRes?.data ?? []).map(p => ({
    id: p.id, content: p.content ?? '', platforms: p.platforms ?? [], media: postMediaUrls(p.media_urls),
    scheduledAt: p.scheduled_at, stamp: reviewStamp(p),
  }))

  const error = one(query.error)
  const errorPlatform = error?.split('_')[0]
  // A reload of a sign-in that worked answers "expired". They are connected, so it says nothing.
  const stale = !!error && /_(state_|invalid_state|token_failed)/.test(error) && accounts.some(a => a.platform === errorPlatform && !a.renew)
  return (
    <ClientPage
      token={link.token} from={link.from} clientName={link.clientName} approvals={link.approvals}
      accounts={accounts} posts={posts}
      connected={one(query.success)?.replace(/_connected$/, '') ?? null}
      problem={error && !stale ? clientConnectErrorMessage(error, link.from, { until: one(query.until) }) : null}
      footer={<Link href="/" className="underline underline-offset-2">SocialMate Studio</Link>}
    />
  )
}
