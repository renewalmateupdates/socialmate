'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import PlatformIcon from '@/components/landing/PlatformIcon'

/** Instagram posts waiting for the person to post them (lib/reminder.ts). Nothing at all when there are none. */
export default function ReadyToPost() {
  const [posts, setPosts] = useState<{ id: string; content: string }[]>([])
  useEffect(() => {
    let live = true
    fetch('/api/reminders').then(r => (r.ok ? r.json() : null)).then(d => { if (live && Array.isArray(d?.posts)) setPosts(d.posts) }).catch(() => {})
    return () => { live = false }
  }, [])
  if (posts.length === 0) return null
  return (
    <section aria-label="Ready for you to post" className="mb-4 bg-surface border border-amber/40 rounded-2xl px-5 py-3">
      <p className="text-sm font-bold">{posts.length === 1 ? 'An Instagram post is ready for you to post' : `${posts.length} Instagram posts are ready for you to post`}</p>
      <ul>
        {posts.slice(0, 5).map(p => (
          <li key={p.id}>
            <Link href={`/remind/${p.id}`} className="flex items-center gap-2 min-h-[44px] text-sm hover:underline underline-offset-2">
              <PlatformIcon name="instagram" size={15} className="flex-shrink-0" /><span className="truncate">{p.content || 'No caption'}</span>
            </Link>
          </li>
        ))}
      </ul>
      {posts.length > 5 && <p className="text-xs text-gray-500 dark:text-gray-400 pb-1">The rest show here as you post these.</p>}
    </section>
  )
}
