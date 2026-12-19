import type { SupabaseClient } from '@supabase/supabase-js'
import { listAllAuthUsers } from '@/lib/supabase-paging'
import { isInternalEmail } from '@/lib/internal-accounts'
import { AI_TOOLS, LIVE_PLATFORM_NAMES, FREE_PLATFORM_NAMES } from '@/lib/site-facts'
import BUILT_PRS from '@/lib/built-prs.json'

// The numbers on /milestones and in the PR 1000 launch posts. One place, so a
// post and the page can never disagree.
//
// Rules (CLAUDE.md, "never quote a number that counts our own accounts"):
// - People are outside accounts only (lib/internal-accounts.ts).
// - Posts are counted twice on purpose and labeled: everything SocialMate has
//   published, and what outside accounts published. The page says which is which.
// - No revenue, no MRR, no paying-customer counts.

export const LAUNCH_DATE = '2026-03-26'

export interface BuiltPr { n: number; t: string; d: string }
/** Every merged pull request, newest first (scripts/gen-built.mjs writes it). */
export const BUILT: BuiltPr[] = BUILT_PRS as BuiltPr[]
/** Merged, not opened: some numbers were closed unmerged and issues share the count. */
export const PRS_SHIPPED = BUILT.length

export interface MilestoneStats {
  outsideAccounts: number
  outsidePublishers: number
  outsidePostsPublished: number
  allPostsPublished: number
  outsideConnectedAccounts: number
  livePlatforms: number
  freePlatforms: number
  aiTools: number
  daysSinceLaunch: number
  prsShipped: number
  asOf: string
}

export function daysSince(dateIso: string, now = new Date()): number {
  return Math.max(0, Math.floor((now.getTime() - new Date(`${dateIso}T00:00:00Z`).getTime()) / 86_400_000))
}

/** Facts that need no database. */
export function staticFacts(now = new Date()) {
  return {
    livePlatforms: LIVE_PLATFORM_NAMES.length,
    freePlatforms: FREE_PLATFORM_NAMES.length,
    aiTools: AI_TOOLS.length,
    daysSinceLaunch: daysSince(LAUNCH_DATE, now),
    prsShipped: PRS_SHIPPED,
  }
}

async function countRows(label: string, q: PromiseLike<{ count: number | null; error: { message: string } | null }>): Promise<number> {
  const { count, error } = await q
  if (error) throw new Error(`[milestones] ${label}: ${error.message}`)
  return count ?? 0
}

/** Reads production. Throws on any failed read, so a broken read never shows as a zero. */
export async function fetchMilestoneStats(db: SupabaseClient, now = new Date()): Promise<MilestoneStats> {
  const users = await listAllAuthUsers(db)
  const internal = users.filter(u => isInternalEmail(u.email)).map(u => u.id)
  const outsideAccounts = users.length - internal.length
  const notInternal = `(${internal.length ? internal.join(',') : '00000000-0000-0000-0000-000000000000'})`

  const [allPostsPublished, outsidePostsPublished, outsideConnectedAccounts, publishers] = await Promise.all([
    countRows('all posts', db.from('posts').select('id', { count: 'exact', head: true }).eq('status', 'published')),
    countRows('outside posts', db.from('posts').select('id', { count: 'exact', head: true })
      .eq('status', 'published').not('user_id', 'in', notInternal)),
    countRows('outside accounts', db.from('connected_accounts').select('id', { count: 'exact', head: true })
      .not('user_id', 'in', notInternal)),
    // Distinct publishers: the funnel's own record of a published post.
    (async () => {
      const ids = new Set<string>()
      for (let from = 0; ; from += 1000) {
        const { data, error } = await db.from('usage_events').select('user_id')
          .eq('event_type', 'funnel_post_published').not('user_id', 'in', notInternal)
          .range(from, from + 999)
        if (error) throw new Error(`[milestones] publishers: ${error.message}`)
        for (const r of data || []) if (r.user_id) ids.add(r.user_id as string)
        if (!data || data.length < 1000) break
      }
      return ids.size
    })(),
  ])

  return {
    outsideAccounts,
    outsidePublishers: publishers,
    outsidePostsPublished,
    allPostsPublished,
    outsideConnectedAccounts,
    ...staticFacts(now),
    asOf: now.toISOString(),
  }
}

export interface Milestone { date: string; title: string; detail: string }

// Dated from CLAUDE.md and the history log. Public facts only: nothing gated,
// unannounced or about money.
export const TIMELINE: Milestone[] = [
  { date: '2026-03-26', title: 'Soft launch', detail: 'SocialMate goes live at socialmate.studio, built solo and bootstrapped.' },
  { date: '2026-04-01', title: 'Product Hunt launch', detail: 'The official launch day.' },
  { date: '2026-05-17', title: 'TikTok approves the production API', detail: 'Video posting to TikTok opens.' },
  { date: '2026-05-21', title: 'LinkedIn goes live', detail: 'Schedule posts to your LinkedIn profile.' },
  { date: '2026-08-12', title: 'A bigger free plan', detail: 'The free plan goes to 250 posts a month.' },
  { date: '2026-10-23', title: 'TikTok approves public posting', detail: 'Videos post publicly with the privacy the creator picks.' },
  { date: '2026-12-04', title: 'YouTube opens to everyone', detail: 'Google verifies SocialMate; uploads and Shorts on every plan, Free included.' },
  { date: '2026-12-15', title: 'One video, TikTok and YouTube Shorts', detail: 'Video Studio posts the same upload to both.' },
  { date: '2026-12-18', title: 'Schedule from Claude and ChatGPT', detail: 'A remote MCP server lets AI assistants schedule posts for you.' },
  { date: '2026-12-19', title: 'Pull request #1000', detail: 'The thousandth pull request, and the biggest one yet. Every change since March is public on GitHub.' },
]
