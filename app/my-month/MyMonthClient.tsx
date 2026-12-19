'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import Sidebar from '@/components/Sidebar'
import { supabase } from '@/lib/supabase'
import { track } from '@/lib/analytics'
import { currentMonth, monthBounds, monthName, monthStats, shareText, type MonthPost, type MonthStats } from '@/lib/my-month'

function lastMonth(): string {
  const d = new Date(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - 1)
  return currentMonth(d)
}

export default function MyMonthClient() {
  const [month, setMonth] = useState(currentMonth())
  const [stats, setStats] = useState<MonthStats | null>(null)
  const [signedOut, setSignedOut] = useState(false)

  useEffect(() => {
    let live = true
    ;(async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { if (live) setSignedOut(true); return }
      const { start, end } = monthBounds(month)
      const { data, error } = await supabase.from('posts').select('platforms,published_at')
        .eq('user_id', user.id).eq('status', 'published').gte('published_at', start).lt('published_at', end).limit(1000)
      if (error) console.warn('[my-month] posts read failed', error.message)
      if (live) setStats(monthStats(month, (data ?? []) as MonthPost[]))
    })()
    return () => { live = false }
  }, [month])

  const src = `/api/my-month/card?m=${month}`
  const text = stats ? shareText(stats) : ''
  const share = (where: string, href: string) => { track('month_card_shared', { where, month }); window.open(href, '_blank', 'noopener') }

  if (signedOut) return (
    <main className="min-h-screen flex items-center justify-center p-6 text-center">
      <p className="text-sm">Sign in to see your month. <Link className="underline" href="/login?redirect=/my-month">Sign in</Link></p>
    </main>
  )

  return (
    <div className="min-h-screen">
    <Sidebar />
    <main className="md:ml-56 p-4 sm:p-6 pb-24">
    <div className="max-w-3xl">
      <h1 className="font-display text-3xl font-semibold tracking-tight mb-2">My month on SocialMate</h1>
      <p className="text-sm text-app-muted mb-6">Your own published posts, as a card you can share.</p>
      <div className="flex gap-2 mb-5">
        {[currentMonth(), lastMonth()].map(m => (
          <button key={m} onClick={() => setMonth(m)}
            className={`min-h-[44px] px-4 rounded-xl text-sm font-semibold border ${m === month ? 'bg-black text-white dark:bg-white dark:text-black border-transparent' : 'border-theme'}`}>
            {monthName(m)}
          </button>
        ))}
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img key={src} src={src} alt={`Card: ${text}`} width={1200} height={630} className="w-full h-auto rounded-2xl border border-theme bg-black aspect-[1200/630]" />
      {stats && (
        <div className="flex flex-wrap gap-2 mt-5">
          <a href={src} download={`socialmate-${month}.png`} onClick={() => track('month_card_shared', { where: 'download', month })}
            className="min-h-[44px] inline-flex items-center px-5 rounded-xl bg-amber text-black text-sm font-semibold">Download image</a>
          <button onClick={() => share('x', `https://x.com/intent/post?text=${encodeURIComponent(text)}`)} className="min-h-[44px] px-5 rounded-xl border border-theme text-sm font-semibold">Share on X</button>
          <button onClick={() => share('bluesky', `https://bsky.app/intent/compose?text=${encodeURIComponent(text)}`)} className="min-h-[44px] px-5 rounded-xl border border-theme text-sm font-semibold">Share on Bluesky</button>
          <Link href={`/compose?content=${encodeURIComponent(text)}`} onClick={() => track('month_card_shared', { where: 'compose', month })}
            className="min-h-[44px] inline-flex items-center px-5 rounded-xl border border-theme text-sm font-semibold">Post it with SocialMate</Link>
        </div>
      )}
      {stats?.posts === 0 && <p className="text-sm text-app-muted mt-4">Nothing published this month yet. <Link href="/compose" className="underline">Write your first post</Link>.</p>}
    </div>
    </main>
    </div>
  )
}
