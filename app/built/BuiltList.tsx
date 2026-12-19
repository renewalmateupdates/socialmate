'use client'

import { useMemo, useState } from 'react'
import type { BuiltPr } from '@/lib/milestones'

const REPO = 'https://github.com/renewalmateupdates/socialmate/pull/'

function monthLabel(ym: string) {
  return new Date(`${ym}-15T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })
}

// Every month is in the server HTML (search engines and slow phones see the
// whole list); the search box only filters what is already there.
export default function BuiltList({ prs }: { prs: BuiltPr[] }) {
  const [q, setQ] = useState('')

  const months = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const hit = needle
      ? prs.filter(p => p.t.toLowerCase().includes(needle) || String(p.n) === needle.replace('#', ''))
      : prs
    const groups = new Map<string, BuiltPr[]>()
    for (const p of hit) {
      const k = p.d.slice(0, 7)
      const list = groups.get(k)
      if (list) list.push(p)
      else groups.set(k, [p])
    }
    return Array.from(groups.entries())
  }, [prs, q])

  const shown = months.reduce((n, [, l]) => n + l.length, 0)

  return (
    <div>
      <label className="block mb-8">
        <span className="sr-only">Search pull requests</span>
        <input
          type="search"
          value={q}
          onChange={e => setQ(e.target.value)}
          placeholder="Search by word or #number (try TikTok, YouTube, Discord)"
          className="w-full min-h-[44px] px-4 rounded-xl border border-gray-300 dark:border-white/15 bg-white dark:bg-white/[0.04] text-sm text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:border-amber-500"
        />
        {q && <span className="block text-xs text-gray-500 mt-2">{shown} of {prs.length} match</span>}
      </label>

      {months.length === 0 && <p className="text-sm text-gray-500">Nothing matches that.</p>}

      {months.map(([ym, list], i) => (
        <details key={ym} open={i < 2 || !!q} className="group mb-3 rounded-2xl border border-gray-200 dark:border-white/10 bg-white dark:bg-white/[0.02]">
          <summary className="cursor-pointer list-none flex items-center justify-between gap-3 px-4 sm:px-5 min-h-[52px]">
            <span className="font-semibold text-gray-900 dark:text-white">{monthLabel(ym)}</span>
            <span className="font-mono text-xs text-gray-500 tabular-nums">{list.length} merged <span className="inline-block transition-transform group-open:rotate-90">›</span></span>
          </summary>
          <ul className="px-4 sm:px-5 pb-4 space-y-1.5">
            {list.map(p => (
              <li key={p.n} className="flex gap-3 text-sm leading-snug min-w-0">
                <a href={`${REPO}${p.n}`} target="_blank" rel="noopener noreferrer"
                  className="font-mono text-xs text-amber-600 dark:text-amber-400 hover:underline shrink-0 w-12 pt-0.5 tabular-nums">#{p.n}</a>
                <span className="text-gray-700 dark:text-gray-300 min-w-0 break-words">{p.t}</span>
              </li>
            ))}
          </ul>
        </details>
      ))}
    </div>
  )
}
