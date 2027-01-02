import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createServerClient } from '@supabase/ssr'
import { getSignedInUser } from '@/lib/mfa'
import { postMediaUrls } from '@/lib/publish/post-inputs'
import { readySince, reminderPath } from '@/lib/reminder'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { canManagePost } from '@/lib/team-workspaces'
import RemindClient from './RemindClient'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Post this on Instagram', robots: { index: false } }

/** One Instagram post, ready to be posted by hand (lib/reminder.ts). Opened from a phone notification. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const jar = await cookies()
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { cookies: { getAll: () => jar.getAll() } })
  const { data: { user } } = await getSignedInUser(supabase)
  if (!user) redirect(`/login?redirect=${encodeURIComponent(reminderPath(id))}`)

  const db = getSupabaseAdmin()
  const known = /^[0-9a-f-]{36}$/.test(id)
  const { data: post, error } = known
    ? await db.from('posts').select('id, user_id, workspace_id, content, platforms, media_urls, status, metadata').eq('id', id).maybeSingle()
    : { data: null, error: null }
  if (error) throw new Error(`reminder not read: ${error.message}`)

  if (!post || !(await canManagePost(db, user, post)) || !readySince(post)) {
    return (
      <main className="min-h-dvh bg-theme flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-surface border border-theme rounded-2xl p-8 text-center">
          <h1 className="text-xl font-extrabold mb-2">Nothing to post here</h1>
          <p className="text-sm text-gray-600 dark:text-gray-300 mb-6">This one was already posted, moved or deleted.</p>
          <Link href="/queue" className="inline-flex items-center min-h-11 px-5 bg-black text-white dark:bg-white dark:text-black text-sm font-bold rounded-xl">Open the Queue</Link>
        </div>
      </main>
    )
  }
  return <RemindClient id={post.id} caption={post.content ?? ''} media={postMediaUrls(post.media_urls)} />
}
