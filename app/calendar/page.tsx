'use client'
import { useState, useCallback, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import Sidebar from '@/components/Sidebar'
import { useWorkspace } from '@/contexts/WorkspaceContext'
import { useI18n } from '@/contexts/I18nContext'
import PageTour from '@/components/PageTour'
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  useDraggable,
  useDroppable,
} from '@dnd-kit/core'
import UnsplashCredit from '@/components/UnsplashCredit'
import PlatformIcon, { hasPlatformIcon } from '@/components/landing/PlatformIcon'
import { CalendarDays, ChevronDown, Clock, Globe, Sparkles, X as CloseIcon } from 'lucide-react'
import { loadWorkspacePosts } from '@/lib/workspace-posts'
import VideoPeek from '@/components/VideoPeek'
import ScheduleTabs from '@/components/ScheduleTabs'

/** A TikTok Studio row (tiktok_posts). Published ones are copied into `posts`
 * (lib/tiktok-post-sync.ts) and show from there, so only unsynced rows are used. */
interface TiktokItem {
  id: string
  post_caption: string | null
  scheduled_at: string | null
  created_at: string | null
  video_url: string | null
  status: string
  error_message?: string | null
  synced_post_id?: string | null
}

function tiktokDate(tp: TiktokItem): string {
  return (tp.scheduled_at || tp.created_at) as string
}

function isVideoFile(url: string | null): url is string {
  return !!url && /\.(mp4|mov|m4v|webm)$/i.test(url.split('?')[0])
}

function addDays(d: Date, n: number): Date {
  const x = new Date(d)
  x.setDate(x.getDate() + n)
  return x
}

function startOfWeek(d: Date): Date {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  return addDays(x, -x.getDay())
}

const VIEW_STORAGE_KEY = 'sm_calendar_view'

function PlatformGlyph({ id, size = 14, className = '' }: { id: string; size?: number; className?: string }) {
  if (!hasPlatformIcon(id)) return <Globe size={size} className={className} strokeWidth={1.75} />
  return <PlatformIcon name={id} size={size} className={className} />
}

interface Post {
  id: string
  content: string
  platforms: string[]
  scheduled_at: string | null
  status: 'scheduled' | 'published' | 'draft' | 'failed' | 'partial' | 'pending_approval'
  created_at: string
  platform_post_ids?: Record<string, string> | null
  platform_errors?: Record<string, string> | null
  tags?: string[] | null
  media_urls?: string[] | null
  metadata?: Record<string, unknown> | null
}

// A post the publisher deferred after a transient platform failure: still
// 'scheduled', but carrying the errors from the attempt that did not land.
// Without this it looks identical to a post that has simply not fired yet,
// which is how ten silently-dropped X posts went unnoticed for five days.
function retryAttempt(post: Post): number {
  if (post.status !== 'scheduled') return 0
  if (!post.platform_errors || Object.keys(post.platform_errors).length === 0) return 0
  return Number(post.metadata?.publish_attempts ?? 0)
}


const STATUS_DOT: Record<string, string> = {
  scheduled:        'bg-blue-400',
  published:        'bg-green-400',
  draft:            'bg-gray-300 dark:bg-gray-500',
  failed:           'bg-red-400',
  partial:          'bg-amber-400',
  pending_approval: 'bg-purple-400',
}

const STATUS_BADGE: Record<string, string> = {
  scheduled:        'bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300',
  published:        'bg-green-50 text-green-700 dark:bg-green-900/30 dark:text-green-300',
  draft:            'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400',
  failed:           'bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-300',
  partial:          'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300',
  pending_approval: 'bg-purple-50 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300',
}

const PLATFORM_NAMES: Record<string, string> = {
  discord: 'Discord', bluesky: 'Bluesky', telegram: 'Telegram', mastodon: 'Mastodon',
  linkedin: 'LinkedIn', youtube: 'YouTube', pinterest: 'Pinterest', reddit: 'Reddit',
  instagram: 'Instagram', twitter: 'X', tiktok: 'TikTok', facebook: 'Facebook',
  threads: 'Threads', snapchat: 'Snapchat', lemon8: 'Lemon8', bereal: 'BeReal',
}

/** Render a per-platform success/fail breakdown for failed/partial posts */
function PlatformBreakdown({ post }: { post: Post }) {
  if (post.status !== 'partial' && post.status !== 'failed') return null
  const postIds   = post.platform_post_ids ?? {}
  const postErrs  = post.platform_errors   ?? {}
  return (
    <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Per-platform publish result">
      {(post.platforms ?? []).map(p => {
        const succeeded = !!postIds[p]
        const errMsg    = postErrs[p]
        const tooltip   = succeeded
          ? `${PLATFORM_NAMES[p] ?? p} published`
          : errMsg
            ? `${PLATFORM_NAMES[p] ?? p} failed: ${errMsg}`
            : `${PLATFORM_NAMES[p] ?? p} failed`
        return (
          <span
            key={p}
            title={tooltip}
            className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full cursor-help ${
              succeeded
                ? 'bg-green-50 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                : 'bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-400'
            }`}>
            <PlatformGlyph id={p} size={11} />
            <span className="hidden sm:inline">{PLATFORM_NAMES[p] ?? p}</span>
            <span>{succeeded ? '✓' : '✗'}</span>
          </span>
        )
      })}
    </div>
  )
}

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function getPostDateKey(post: Post): string {
  const raw = post.scheduled_at || post.created_at
  return toDateKey(new Date(raw))
}

function formatTime(isoString: string | null): string {
  if (!isoString) return ''
  return new Date(isoString).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

function buildCalendarDays(year: number, month: number): Date[] {
  const firstDay = new Date(year, month, 1)
  const lastDay  = new Date(year, month + 1, 0)
  const startPad = firstDay.getDay()
  const days: Date[] = []
  for (let i = startPad - 1; i >= 0; i--) {
    days.push(new Date(year, month, -i))
  }
  for (let d = 1; d <= lastDay.getDate(); d++) {
    days.push(new Date(year, month, d))
  }
  while (days.length < 42) {
    days.push(new Date(year, month + 1, days.length - startPad - lastDay.getDate() + 1))
  }
  return days
}

function SkeletonBox({ className }: { className?: string }) {
  return <div className={`animate-pulse bg-gray-200 dark:bg-gray-700 rounded-lg ${className ?? ''}`} />
}

function tagColorCalendar(tag: string): string {
  const COLORS = ['#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#ef4444', '#f97316', '#06b6d4', '#ec4899']
  let hash = 0
  for (let i = 0; i < tag.length; i++) hash = tag.charCodeAt(i) + ((hash << 5) - hash)
  return COLORS[Math.abs(hash) % COLORS.length]
}

/** Draggable mini post pill in calendar grid cell */
function DraggablePostPill({
  post,
  children,
}: {
  post: Post
  children: React.ReactNode
}) {
  const canDrag = post.status === 'scheduled' || post.status === 'draft'
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: post.id,
    disabled: !canDrag,
    data: { post },
  })
  return (
    <div
      ref={setNodeRef}
      className={`flex items-center gap-1 min-w-0 group/pill ${canDrag ? 'cursor-grab active:cursor-grabbing' : ''} ${isDragging ? 'opacity-40' : ''}`}
      {...(canDrag ? { ...attributes, ...listeners } : {})}
    >
      {canDrag && (
        <span className="opacity-0 group-hover/pill:opacity-60 transition-opacity flex-shrink-0 text-gray-400 dark:text-gray-500 touch-none select-none text-[8px] leading-none" aria-hidden>
          ⋮⋮
        </span>
      )}
      {children}
    </div>
  )
}

/** Each calendar cell — integrates useDroppable so the whole cell is a drop target */
function CalendarDayCell({
  day,
  i,
  currentMonth,
  todayKey,
  selectedDay,
  onSelectDay,
  dayPosts,
  tiktokCount,
}: {
  day: Date
  i: number
  currentMonth: number
  todayKey: string
  selectedDay: string | null
  onSelectDay: (key: string) => void
  dayPosts: Post[]
  /** TikTok Studio posts for this day. Shown as a static badge, not a
   * draggable pill — see the tiktokScheduled note where it's fetched. */
  tiktokCount: number
}) {
  const key         = toDateKey(day)
  const isCurrentMo = day.getMonth() === currentMonth
  const isToday     = key === todayKey
  const isSelected  = key === selectedDay
  const visible     = dayPosts.slice(0, 3)
  const overflow    = dayPosts.length - visible.length
  const { setNodeRef, isOver } = useDroppable({ id: key })

  return (
    <div
      ref={setNodeRef}
      className={[
        'relative text-left p-1.5 sm:p-2 border-b border-r border-theme transition-all min-h-[70px] sm:min-h-[85px]',
        i % 7 === 6 ? 'border-r-0' : '',
        isCurrentMo ? '' : 'opacity-40',
        isSelected ? 'bg-blue-50 dark:bg-blue-900/20' : '',
        isOver ? 'bg-indigo-50 dark:bg-indigo-950/30 ring-2 ring-inset ring-indigo-400' : 'hover:bg-gray-50 dark:hover:bg-gray-800/40 cursor-pointer',
      ].join(' ')}
      onClick={() => onSelectDay(key)}
      role="button"
      tabIndex={0}
      onKeyDown={e => e.key === 'Enter' && onSelectDay(key)}
    >
      <div className="flex items-center justify-between mb-1">
        <span className={[
          'text-xs font-bold w-6 h-6 flex items-center justify-center rounded-full',
          isToday
            ? 'bg-orange-500 text-white'
            : isCurrentMo
              ? 'text-gray-800 dark:text-gray-100'
              : 'text-gray-400 dark:text-gray-600',
        ].join(' ')}>
          {day.getDate()}
        </span>
        {isSelected && <ChevronDown className="w-2.5 h-2.5 text-blue-500" strokeWidth={3} />}
      </div>

      {/* Desktop: text pills */}
      <div className="space-y-0.5 hidden sm:block">
        {visible.map(post => (
          <DraggablePostPill key={post.id} post={post}>
            <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${STATUS_DOT[post.status] ?? STATUS_DOT.draft}`} />
            <span className="text-[10px] text-gray-500 dark:text-gray-400 truncate leading-tight inline-flex items-center gap-0.5">
              {/* Every platform, not just the first. A SOMA post carries
                  ['telegram','twitter','bluesky'], so showing platforms[0] made
                  an entire month of multi-platform posts look like Telegram
                  only -- and disagree with the day panel below, which has
                  always mapped the full array. */}
              {(post.platforms ?? []).map(p => <PlatformGlyph key={p} id={p} size={9} className="flex-shrink-0" />)}
              <span className="truncate">{(post.platforms ?? []).length > 0 ? ' ' : ''}
              {post.content.slice(0, 16)}{post.content.length > 16 ? '…' : ''}</span>
            </span>
          </DraggablePostPill>
        ))}
        {overflow > 0 && (
          <span className="text-[10px] text-gray-400 dark:text-gray-500 font-semibold pl-2.5">+{overflow} more</span>
        )}
        {tiktokCount > 0 && (
          <span className="flex items-center gap-1 pl-0.5 text-[10px] text-gray-500 dark:text-gray-400 font-semibold">
            <PlatformGlyph id="tiktok" size={9} className="flex-shrink-0" />
            {tiktokCount} TikTok
          </span>
        )}
      </div>

      {/* Mobile: dot indicators */}
      {(dayPosts.length > 0 || tiktokCount > 0) && (
        <div className="flex items-center gap-0.5 flex-wrap mt-0.5 sm:hidden">
          {dayPosts.slice(0, 5).map(post => (
            <span key={post.id} className={`w-1.5 h-1.5 rounded-full ${STATUS_DOT[post.status] ?? STATUS_DOT.draft}`} />
          ))}
          {dayPosts.length > 5 && <span className="text-[9px] text-gray-400 font-bold leading-none">+</span>}
          {tiktokCount > 0 && <PlatformGlyph id="tiktok" size={9} className="flex-shrink-0" />}
        </div>
      )}
    </div>
  )
}

/** One day in the week view: every post with its time, nothing cut off. */
function WeekDayColumn({
  day,
  todayKey,
  selectedDay,
  onSelectDay,
  dayPosts,
  dayTiktok,
}: {
  day: Date
  todayKey: string
  selectedDay: string | null
  onSelectDay: (key: string) => void
  dayPosts: Post[]
  dayTiktok: TiktokItem[]
}) {
  const key        = toDateKey(day)
  const isToday    = key === todayKey
  const isSelected = key === selectedDay
  const { setNodeRef, isOver } = useDroppable({ id: key })

  return (
    <div
      ref={setNodeRef}
      onClick={() => onSelectDay(key)}
      role="button"
      tabIndex={0}
      onKeyDown={e => e.key === 'Enter' && onSelectDay(key)}
      className={[
        'border-r border-theme last:border-r-0 min-h-[240px] p-1.5 sm:p-2 transition-all cursor-pointer',
        isSelected ? 'bg-blue-50 dark:bg-blue-900/20' : '',
        isOver ? 'bg-indigo-50 dark:bg-indigo-950/30 ring-2 ring-inset ring-indigo-400' : 'hover:bg-gray-50 dark:hover:bg-gray-800/40',
      ].join(' ')}
    >
      <div className="text-center mb-2">
        <div className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wide">{DAY_LABELS[day.getDay()]}</div>
        <div className={`mx-auto mt-0.5 text-sm font-bold w-7 h-7 flex items-center justify-center rounded-full ${isToday ? 'bg-orange-500 text-white' : 'text-gray-800 dark:text-gray-100'}`}>
          {day.getDate()}
        </div>
      </div>
      <div className="space-y-1">
        {dayPosts.map(post => (
          <DraggablePostPill key={post.id} post={post}>
            <div className={`w-full min-w-0 rounded-md border px-1.5 py-1 ${post.status === 'failed' ? 'border-red-300 dark:border-red-800 bg-red-50/60 dark:bg-red-950/20' : 'border-theme bg-white/60 dark:bg-gray-900/40'}`}>
              <div className="flex items-center gap-1">
                <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${STATUS_DOT[post.status] ?? STATUS_DOT.draft}`} />
                <span className="text-[10px] font-bold text-gray-500 dark:text-gray-400 tabular-nums truncate">
                  {formatTime(post.scheduled_at || post.created_at)}
                </span>
              </div>
              <div className="flex items-center gap-0.5 mt-0.5 flex-wrap">
                {(post.platforms ?? []).map(p => <PlatformGlyph key={p} id={p} size={10} className="flex-shrink-0" />)}
              </div>
              <p className="text-[10px] text-gray-600 dark:text-gray-300 line-clamp-2 leading-tight mt-0.5 break-words">
                {post.content}
              </p>
            </div>
          </DraggablePostPill>
        ))}
        {dayTiktok.map(tp => (
          <div key={tp.id} className={`rounded-md border px-1.5 py-1 ${tp.status === 'failed' ? 'border-red-300 dark:border-red-800 bg-red-50/60 dark:bg-red-950/20' : 'border-theme'}`}>
            <div className="flex items-center gap-1">
              <PlatformGlyph id="tiktok" size={10} className="flex-shrink-0" />
              <span className="text-[10px] font-bold text-gray-500 dark:text-gray-400 tabular-nums truncate">
                {formatTime(tiktokDate(tp))}
              </span>
            </div>
            <p className="text-[10px] text-gray-600 dark:text-gray-300 line-clamp-2 leading-tight mt-0.5 break-words">
              {tp.post_caption || 'TikTok video'}
            </p>
          </div>
        ))}
      </div>
    </div>
  )
}

export default function CalendarPage() {
  const router = useRouter()
  const { activeWorkspace, loading: wsLoading } = useWorkspace()
  const { t } = useI18n()
  const today    = new Date()
  const todayKey = toDateKey(today)

  const [currentYear,  setCurrentYear]  = useState(today.getFullYear())
  const [currentMonth, setCurrentMonth] = useState(today.getMonth())
  const [posts,        setPosts]        = useState<Post[]>([])
  // TikTok Studio posts: a separate table, read-only here (same reason as
  // Queue — drag/reschedule writes straight to `posts` and would silently
  // no-op against a tiktok_posts id). Until this existed, the calendar had
  // no idea these posts existed at all: "No posts this month" showed with a
  // week of TikTok posts actually scheduled, and the "next scheduled posts
  // are in <month>" hint pointed at old test posts in the `posts` table
  // because that was the only table it ever looked at. Found Nov 13, 2026.
  // Nov 13: the day panel lists them too, and failed ones show in red.
  const [tiktokPosts, setTiktokPosts] = useState<TiktokItem[]>([])
  const [loading,      setLoading]      = useState(true)
  // Opens on today, with today's posts listed below the grid.
  const [selectedDay,  setSelectedDay]  = useState<string | null>(todayKey)
  const [view,         setView]         = useState<'month' | 'week'>('month')
  const [weekStart,    setWeekStart]    = useState<Date>(() => startOfWeek(today))
  const [retrying,     setRetrying]     = useState<string | null>(null)
  const [retryToast,   setRetryToast]   = useState<{ message: string; type: 'success' | 'error' } | null>(null)
  const [duplicating,  setDuplicating]  = useState<string | null>(null)
  const [activeDragPost, setActiveDragPost] = useState<Post | null>(null)

  const dragSensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor,   { activationConstraint: { delay: 250, tolerance: 5 } }),
  )

  const handleDragStart = (event: DragStartEvent) => {
    const post = event.active.data.current?.post as Post | undefined
    if (post) setActiveDragPost(post)
  }

  const handleDragEnd = async (event: DragEndEvent) => {
    setActiveDragPost(null)
    const { active, over } = event
    if (!over) return
    const post = active.data.current?.post as Post | undefined
    if (!post || !post.scheduled_at) return
    const targetDateKey = over.id as string
    const currentDateKey = toDateKey(new Date(post.scheduled_at))
    if (targetDateKey === currentDateKey) return

    // Parse target date and keep the same time
    const [y, m, d] = targetDateKey.split('-').map(Number)
    const orig = new Date(post.scheduled_at)
    const newDate = new Date(y, m - 1, d, orig.getHours(), orig.getMinutes(), orig.getSeconds())
    const newScheduledAt = newDate.toISOString()

    // Optimistic update
    setPosts(prev => prev.map(p => p.id === post.id ? { ...p, scheduled_at: newScheduledAt } : p))

    try {
      const { data: { session } } = await supabase.auth.getSession()
      const token = session?.access_token
      const res = await fetch(`/api/posts/${post.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ scheduled_at: newScheduledAt }),
      })
      if (!res.ok) {
        // Roll back
        setPosts(prev => prev.map(p => p.id === post.id ? { ...p, scheduled_at: post.scheduled_at } : p))
        setRetryToast({ message: 'Failed to reschedule post', type: 'error' })
        setTimeout(() => setRetryToast(null), 3000)
      } else {
        setRetryToast({ message: 'Post rescheduled ✓', type: 'success' })
        setTimeout(() => setRetryToast(null), 2500)
      }
    } catch {
      setPosts(prev => prev.map(p => p.id === post.id ? { ...p, scheduled_at: post.scheduled_at } : p))
      setRetryToast({ message: 'Network error — post not moved', type: 'error' })
      setTimeout(() => setRetryToast(null), 3000)
    }
  }

  const handleRetry = async (postId: string) => {
    setRetrying(postId)
    try {
      const res = await fetch(`/api/posts/${postId}/retry`, { method: 'POST' })
      const data = await res.json()
      if (!res.ok) {
        setRetryToast({ message: data.error || 'Retry failed', type: 'error' })
      } else {
        setRetryToast({ message: data.status === 'published' ? 'All platforms published!' : 'Partially retried — check results', type: 'success' })
        // Refresh posts to reflect new status
        const [updated] = await loadWorkspacePosts<Post>('one', activeWorkspace?.id, postId).catch(() => [])
        if (updated) {
          setPosts(prev => prev.map(p => p.id === postId ? updated : p))
        }
      }
    } catch {
      setRetryToast({ message: 'Network error — try again', type: 'error' })
    } finally {
      setRetrying(null)
      setTimeout(() => setRetryToast(null), 4000)
    }
  }

  const handleDuplicate = async (post: Post) => {
    setDuplicating(post.id)
    try {
      const res = await fetch('/api/posts/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: post.content,
          platforms: post.platforms || [],
          tags: post.tags || [],
          status: 'draft',
          mediaUrls: post.media_urls ?? undefined,
        }),
      })
      if (!res.ok) throw new Error('Failed to duplicate')
      setRetryToast({ message: 'Duplicated!', type: 'success' })
      setTimeout(() => setRetryToast(null), 3000)
    } catch {
      setRetryToast({ message: 'Failed to duplicate post', type: 'error' })
      setTimeout(() => setRetryToast(null), 3000)
    } finally {
      setDuplicating(null)
    }
  }

  const fetchPosts = useCallback(async () => {
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { router.push('/login'); return }
    // select('*') avoids silent failures when a column in an explicit list doesn't exist in the DB.
    // No date filter (filtering this query on a date column has silently dropped SOMA posts before).
    // Order DESC so the limit keeps the NEWEST posts: with 1000+ published posts an ascending order
    // filled the 1000 cap with old months and dropped upcoming scheduled posts, which made the
    // current/next month look empty and forced an auto-jump back to the oldest month.
    // Through the API so a team's posts show up for the owner too; RLS hides
    // other authors' rows from a browser query (lib/workspace-posts.ts).
    try {
      setPosts(await loadWorkspacePosts<Post>('calendar', activeWorkspace?.id))
    } catch (err) {
      console.error('[Calendar] fetch error:', err)
      setPosts([])
    }
    setLoading(false)
  }, [activeWorkspace, router])

  // Scheduled, sending and failed TikTok Studio posts. Published ones are
  // already in `posts` (synced_post_id), so they'd show twice if read here.
  const fetchTiktokPosts = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    let q = supabase
      .from('tiktok_posts')
      .select('*')
      .eq('user_id', user.id)
      .in('status', ['scheduled', 'publishing', 'failed'])
      .order('created_at', { ascending: false })
      .limit(300)
    if (activeWorkspace && !activeWorkspace.is_personal) q = q.eq('workspace_id', activeWorkspace.id)
    const { data, error } = await q
    if (error) { console.warn('[Calendar] tiktok_posts fetch failed:', error.message); return }
    setTiktokPosts(((data ?? []) as TiktokItem[]).filter(p => !p.synced_post_id && tiktokDate(p)))
  }, [activeWorkspace])

  useEffect(() => {
    if (!wsLoading) fetchTiktokPosts()
  }, [fetchTiktokPosts, wsLoading])

  // Month or week, remembered in this browser.
  useEffect(() => {
    try {
      if (localStorage.getItem(VIEW_STORAGE_KEY) === 'week') setView('week')
    } catch { /* private mode */ }
  }, [])
  const chooseView = (v: 'month' | 'week') => {
    setView(v)
    try { localStorage.setItem(VIEW_STORAGE_KEY, v) } catch { /* private mode */ }
    // Keep the same stretch of time in view when switching.
    if (v === 'week') {
      const anchor = selectedDay ? new Date(selectedDay + 'T12:00:00') : new Date(currentYear, currentMonth, 1)
      setWeekStart(startOfWeek(anchor))
    } else {
      setCurrentYear(weekStart.getFullYear())
      setCurrentMonth(weekStart.getMonth())
    }
  }

  // Wait for workspace context to resolve before fetching — avoids a double-fetch
  // where the second run (with workspace filter) overwrites correct results.
  useEffect(() => {
    if (!wsLoading) fetchPosts()
  }, [fetchPosts, wsLoading])

  // Every scheduled date across both sources — a TikTok Studio post is a
  // scheduled post same as any other for this purpose, see tiktokScheduled above.
  const scheduledDates = [
    ...posts.filter(p => p.scheduled_at).map(p => new Date(p.scheduled_at!)),
    ...tiktokPosts.map(p => new Date(tiktokDate(p))),
  ]

  // The calendar always opens on today (Joshua, Nov 13 2026). #792 made it
  // jump to the nearest month with posts instead; that jump is gone. When this
  // month is empty, the empty state offers a button to the next busy month.
  const nextBusy = scheduledDates
    .filter(d => d.getTime() > Date.now())
    .sort((a, b) => a.getTime() - b.getTime())[0] ?? null

  const postMap = posts.reduce<Record<string, Post[]>>((acc, post) => {
    const key = getPostDateKey(post)
    if (!acc[key]) acc[key] = []
    acc[key].push(post)
    return acc
  }, {})

  // Within a day, read top-to-bottom in time order.
  //
  // The fetch above is ordered DESC on purpose — the 1000-row limit has to keep
  // the newest posts — but that order carried straight through to the day panel,
  // so a day listed 11pm first and 9am last. Read as a timeline (which is what a
  // list under a date looks like), that inverts the story: a failure late in the
  // evening appears above the successes that came hours before it, and the day
  // reads as "it broke, then recovered" when it was the other way round. That
  // exact misreading is what prompted this fix.
  //
  // Sorting here rather than in the query keeps the DESC limit semantics intact.
  Object.values(postMap).forEach(list =>
    list.sort((a, b) => {
      const ta = new Date(a.scheduled_at || a.created_at).getTime()
      const tb = new Date(b.scheduled_at || b.created_at).getTime()
      return ta - tb
    })
  )

  const monthStart    = new Date(currentYear, currentMonth, 1)
  const monthEnd      = new Date(currentYear, currentMonth + 1, 0, 23, 59, 59)
  const monthHasPosts = posts.some(post => {
    const d = new Date(post.scheduled_at || post.created_at)
    return d >= monthStart && d <= monthEnd
  }) || scheduledDates.some(d => d >= monthStart && d <= monthEnd)

  // Day -> how many TikTok Studio posts, for the read-only badge in
  // CalendarDayCell. Not merged into postMap: those pills are draggable and
  // write straight to `posts`, which would silently no-op on a tiktok_posts id.
  const tiktokByDay = tiktokPosts.reduce<Record<string, TiktokItem[]>>((acc, p) => {
    const key = toDateKey(new Date(tiktokDate(p)))
    if (!acc[key]) acc[key] = []
    acc[key].push(p)
    return acc
  }, {})
  Object.values(tiktokByDay).forEach(list =>
    list.sort((a, b) => new Date(tiktokDate(a)).getTime() - new Date(tiktokDate(b)).getTime())
  )

  const days     = buildCalendarDays(currentYear, currentMonth)
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))

  const prevMonth = () => {
    if (view === 'week') { setWeekStart(w => addDays(w, -7)); return }
    setSelectedDay(null)
    if (currentMonth === 0) { setCurrentYear(y => y - 1); setCurrentMonth(11) }
    else setCurrentMonth(m => m - 1)
  }
  const nextMonth = () => {
    if (view === 'week') { setWeekStart(w => addDays(w, 7)); return }
    setSelectedDay(null)
    if (currentMonth === 11) { setCurrentYear(y => y + 1); setCurrentMonth(0) }
    else setCurrentMonth(m => m + 1)
  }
  const goToToday = () => {
    setCurrentYear(today.getFullYear())
    setCurrentMonth(today.getMonth())
    setWeekStart(startOfWeek(today))
    setSelectedDay(todayKey)
  }
  const goToNextBusy = () => {
    if (!nextBusy) return
    setCurrentYear(nextBusy.getFullYear())
    setCurrentMonth(nextBusy.getMonth())
    setWeekStart(startOfWeek(nextBusy))
    setSelectedDay(toDateKey(nextBusy))
  }

  const weekEnd = addDays(weekStart, 6)
  const navTitle = view === 'week'
    ? `${weekStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} - ${weekEnd.toLocaleDateString('en-US', { month: weekEnd.getMonth() === weekStart.getMonth() ? undefined : 'short', day: 'numeric' })}, ${weekEnd.getFullYear()}`
    : `${MONTH_NAMES[currentMonth]} ${currentYear}`

  const selectedPosts  = selectedDay ? (postMap[selectedDay] ?? []) : []
  const selectedTiktok = selectedDay ? (tiktokByDay[selectedDay] ?? []) : []
  const selectedCount  = selectedPosts.length + selectedTiktok.length

  return (
    <div className="min-h-dvh bg-theme flex">
      <Sidebar />
      <PageTour
        tourId="calendar_v1"
        steps={[
          { target: 'calendar-header', title: 'Your content calendar', body: 'All your scheduled posts at a glance — month by month. Blue = scheduled, green = published, red = failed.' },
          { target: 'calendar-grid',   title: 'Click any post to manage it', body: 'Click a day to see its posts. From there you can edit, reschedule, or retry failed platforms.' },
        ]}
      />
      <div className="md:ml-56 flex-1 min-w-0 p-4 md:p-8">
        <div className="max-w-5xl mx-auto">
          <ScheduleTabs active="calendar" />

          {/* Header */}
          <div id="calendar-header" className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight">
                {t('app_calendar.title')}
                {activeWorkspace && !activeWorkspace.is_personal && (
                  <span className="ml-2 text-sm font-semibold text-purple-500">
                    — {(activeWorkspace as any).client_name || activeWorkspace.name}
                  </span>
                )}
              </h1>
              <p className="text-sm text-gray-400 dark:text-gray-500 mt-0.5">
                Everything you&apos;ve scheduled, published and drafted. Drag a post to move it.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Link href="/compose"
                className="text-xs font-bold px-4 py-2.5 bg-black dark:bg-white text-white dark:text-black rounded-xl hover:opacity-80 transition-all">
                + New Post
              </Link>
            </div>
          </div>

          {/* Month navigator. Wraps: on one line it needs about 430 px, so at
              400 px it made the page 473 px wide and pushed Today off screen
              (an outside tester, Nov 28, 2026). */}
          <div className="bg-surface border border-theme rounded-2xl p-4 mb-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <button onClick={prevMonth}
                  className="w-9 h-9 rounded-xl border border-theme flex items-center justify-center text-sm font-bold hover:bg-gray-100 dark:hover:bg-gray-700 transition-all"
                  aria-label={view === 'week' ? 'Previous week' : 'Previous month'}>
                  ‹
                </button>
                <h2 className="text-base sm:text-lg font-extrabold tracking-tight min-w-[150px] text-center">
                  {navTitle}
                </h2>
                <button onClick={nextMonth}
                  className="w-9 h-9 rounded-xl border border-theme flex items-center justify-center text-sm font-bold hover:bg-gray-100 dark:hover:bg-gray-700 transition-all"
                  aria-label={view === 'week' ? 'Next week' : 'Next month'}>
                  ›
                </button>
              </div>
              <div className="ml-auto flex items-center gap-3 sm:gap-4">
                <div className="flex items-center gap-1 bg-gray-100 dark:bg-gray-800 rounded-xl p-1" role="group" aria-label="Calendar view">
                  {(['month', 'week'] as const).map(v => (
                    <button key={v} onClick={() => chooseView(v)} aria-pressed={view === v}
                      className={`text-xs font-bold px-2.5 py-1 rounded-lg capitalize transition-all ${view === v ? 'bg-white dark:bg-gray-950 text-gray-900 dark:text-white shadow-sm' : 'text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'}`}>
                      {v}
                    </button>
                  ))}
                </div>
                <div className="hidden lg:flex items-center gap-3 text-xs text-gray-400 dark:text-gray-500">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-400 inline-block" />{t('app_calendar.legend_scheduled')}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-green-400 inline-block" />{t('app_calendar.legend_published')}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" />{t('app_common.status_partial')}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-gray-300 dark:bg-gray-500 inline-block" />{t('app_calendar.legend_draft')}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-red-400 inline-block" />{t('app_calendar.legend_failed')}
                  </span>
                </div>
                <button onClick={goToToday}
                  className="text-xs font-bold px-3 py-1.5 border border-gray-200 dark:border-gray-600 rounded-xl hover:border-gray-400 transition-all">
                  {t('app_calendar.today')}
                </button>
              </div>
            </div>
          </div>

          {/* Calendar grid */}
          <DndContext
            sensors={dragSensors}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
          >
          <div id="calendar-grid" className="bg-surface border border-theme rounded-2xl overflow-hidden mb-4">
          <div className="overflow-x-auto"><div className={view === 'week' ? 'min-w-[640px]' : 'min-w-[320px]'}>
            {view === 'month' && (
            <div className="grid grid-cols-7 border-b border-theme">
              {DAY_LABELS.map(day => (
                <div key={day} className="py-2 text-center text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wide">
                  <span className="hidden sm:inline">{day}</span>
                  <span className="sm:hidden">{day.slice(0, 1)}</span>
                </div>
              ))}
            </div>
            )}

            {!loading && view === 'week' ? (
              <div className="grid grid-cols-7">
                {weekDays.map(day => (
                  <WeekDayColumn
                    key={toDateKey(day)}
                    day={day}
                    todayKey={todayKey}
                    selectedDay={selectedDay}
                    onSelectDay={key => setSelectedDay(selectedDay === key ? null : key)}
                    dayPosts={postMap[toDateKey(day)] ?? []}
                    dayTiktok={tiktokByDay[toDateKey(day)] ?? []}
                  />
                ))}
              </div>
            ) : loading ? (
              <div className="grid grid-cols-7">
                {Array.from({ length: 42 }).map((_, i) => (
                  <div key={i} className="border-b border-r border-theme p-2 min-h-[80px]">
                    <SkeletonBox className="w-6 h-4 mb-2" />
                    <SkeletonBox className="w-full h-3 mb-1" />
                    <SkeletonBox className="w-3/4 h-3" />
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-7">
                {days.map((day, i) => (
                  <CalendarDayCell
                    key={i}
                    day={day}
                    i={i}
                    currentMonth={currentMonth}
                    todayKey={todayKey}
                    selectedDay={selectedDay}
                    onSelectDay={key => setSelectedDay(selectedDay === key ? null : key)}
                    dayPosts={postMap[toDateKey(day)] ?? []}
                    tiktokCount={tiktokByDay[toDateKey(day)]?.length ?? 0}
                  />
                ))}
              </div>
            )}
          </div>{/* end min-w */}
          </div>{/* end overflow-x-auto */}
          </div>

          {/* Drag overlay — shows a floating ghost while dragging */}
          <DragOverlay>
            {activeDragPost && (
              <div className="bg-white dark:bg-gray-900 border border-indigo-300 dark:border-indigo-700 rounded-lg px-2 py-1 shadow-lg text-[11px] font-semibold text-gray-700 dark:text-gray-200 max-w-[120px] truncate pointer-events-none inline-flex items-center gap-0.5">
                {(activeDragPost.platforms ?? []).map(p => <PlatformGlyph key={p} id={p} size={10} className="flex-shrink-0" />)}
                <span className="truncate">{(activeDragPost.platforms ?? []).length > 0 ? ' ' : ''}
                {activeDragPost.content.slice(0, 24)}{activeDragPost.content.length > 24 ? '…' : ''}</span>
              </div>
            )}
          </DragOverlay>
          </DndContext>

          {/* Empty state */}
          {!loading && view === 'month' && !monthHasPosts && (() => {
            const busyLabel = nextBusy ? `${MONTH_NAMES[nextBusy.getMonth()]} ${nextBusy.getFullYear()}` : null
            return (
              <div className="bg-surface border border-theme rounded-2xl p-10 text-center mb-4">
                <CalendarDays className="w-10 h-10 mx-auto mb-3 text-gray-300 dark:text-gray-600" strokeWidth={1.5} />
                <p className="font-bold text-gray-700 dark:text-gray-200 mb-1">{t('app_calendar.no_posts')}</p>
                <p className="text-sm text-gray-400 dark:text-gray-500 mb-5">
                  {busyLabel
                    ? `Your next scheduled post is in ${busyLabel}.`
                    : posts.length > 0 || tiktokPosts.length > 0
                      ? 'Nothing is scheduled ahead of today.'
                      : 'Schedule your first post to see it appear here.'}
                </p>
                {busyLabel ? (
                  <button onClick={goToNextBusy}
                    className="inline-block text-sm font-bold px-6 py-3 bg-black dark:bg-white text-white dark:text-black rounded-xl hover:opacity-80 transition-all">
                    Go to {busyLabel} →
                  </button>
                ) : (
                  <Link href="/compose"
                    className="inline-block text-sm font-bold px-6 py-3 bg-black dark:bg-white text-white dark:text-black rounded-xl hover:opacity-80 transition-all">
                    Schedule a post →
                  </Link>
                )}
              </div>
            )
          })()}

          {/* Day detail panel */}
          {selectedDay && (
            <div className="bg-surface border border-theme rounded-2xl p-5 mb-4">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-extrabold text-base">
                    {new Date(selectedDay + 'T12:00:00').toLocaleDateString([], {
                      weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
                    })}
                  </h3>
                  <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">
                    {selectedCount === 0
                      ? 'No posts on this day'
                      : `${selectedCount} post${selectedCount !== 1 ? 's' : ''}`}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Link href={`/compose?date=${selectedDay}`}
                    className="text-xs font-bold px-3 py-1.5 bg-black dark:bg-white text-white dark:text-black rounded-xl hover:opacity-80 transition-all">
                    + Add post
                  </Link>
                  <button
                    onClick={() => setSelectedDay(null)}
                    className="w-8 h-8 flex items-center justify-center rounded-xl border border-theme text-xs text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 transition-all">
                    <CloseIcon className="w-3.5 h-3.5" strokeWidth={2} />
                  </button>
                </div>
              </div>

              {selectedCount === 0 ? (
                <div className="text-center py-8">
                  <Sparkles className="w-7 h-7 mx-auto mb-2 text-gray-300 dark:text-gray-600" strokeWidth={1.5} />
                  <p className="text-sm text-gray-400 dark:text-gray-500">
                    Nothing scheduled — a great day to add content!
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {selectedPosts.map(post => (
                    <div key={post.id}
                      className={`border rounded-xl p-4 transition-all ${post.status === 'failed'
                        ? 'border-red-300 dark:border-red-800 bg-red-50/50 dark:bg-red-950/20'
                        : 'border-theme hover:bg-gray-50 dark:hover:bg-gray-800/40'}`}>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 mb-2 flex-wrap">
                            {(post.platforms ?? []).length > 0
                              ? post.platforms.map(p => (
                                  <span key={p} title={p}>
                                    <PlatformGlyph id={p} size={16} />
                                  </span>
                                ))
                              : <span className="text-xs text-gray-400">No platforms</span>
                            }
                          </div>
                          <p className="text-sm text-gray-700 dark:text-gray-200 leading-relaxed">
                            {post.content.slice(0, 80)}{post.content.length > 80 ? '…' : ''}
                          </p>
                          <UnsplashCredit mediaUrls={post.media_urls} size="md" />
                          {(post.scheduled_at || post.created_at) && (
                            <p className="text-xs text-gray-400 dark:text-gray-500 mt-1.5 inline-flex items-center gap-1">
                              <Clock size={11} strokeWidth={2} /> {formatTime(post.scheduled_at || post.created_at)}
                            </p>
                          )}
                          {(post.status === 'partial' || post.status === 'failed') && (
                            <PlatformBreakdown post={post} />
                          )}
                          {(post.tags || []).length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-2">
                              {(post.tags as string[]).map((tag: string) => (
                                <span key={tag}
                                  className="text-xs font-semibold px-2 py-0.5 rounded-full"
                                  style={{
                                    background: tagColorCalendar(tag) + '22',
                                    color: tagColorCalendar(tag),
                                    border: `1px solid ${tagColorCalendar(tag)}66`,
                                  }}>
                                  {tag}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                        <div className="flex flex-col items-end gap-2 flex-shrink-0">
                          <span className={`text-xs font-bold px-2.5 py-1 rounded-full capitalize ${
                            retryAttempt(post) > 0
                              ? 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300'
                              : STATUS_BADGE[post.status] ?? STATUS_BADGE.draft
                          }`}>
                            {retryAttempt(post) > 0
                              ? `Retrying (${retryAttempt(post)})`
                              : post.status === 'partial' ? 'Partial' : post.status}
                          </span>
                          {(post.status === 'partial' || post.status === 'failed') ? (
                            <button
                              onClick={() => handleRetry(post.id)}
                              disabled={retrying === post.id}
                              className={`text-xs font-semibold transition-colors flex items-center gap-1 disabled:opacity-50 ${
                                post.status === 'failed'
                                  ? 'text-red-500 hover:text-red-700 dark:text-red-400 dark:hover:text-red-200'
                                  : 'text-amber-600 hover:text-amber-800 dark:text-amber-400 dark:hover:text-amber-200'
                              }`}>
                              {retrying === post.id
                                ? <><div className="w-3 h-3 border-2 border-current border-t-transparent rounded-full animate-spin" />Retrying...</>
                                : 'Retry →'}
                            </button>
                          ) : (
                            <Link
                              href={post.status === 'draft' ? `/compose?id=${post.id}` : '/drafts'}
                              className="text-xs font-semibold text-blue-500 hover:text-blue-700 dark:hover:text-blue-300 transition-colors">
                              {post.status === 'draft' ? 'Edit →' : 'View in Queue →'}
                            </Link>
                          )}
                          <button
                            onClick={() => handleDuplicate(post)}
                            disabled={duplicating === post.id}
                            className="text-xs font-semibold text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors flex items-center gap-1 disabled:opacity-50">
                            {duplicating === post.id
                              ? <><div className="w-3 h-3 border-2 border-gray-300 border-t-gray-500 rounded-full animate-spin" />Copying...</>
                              : '⧉ Copy'}
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                  {selectedTiktok.map(tp => (
                    <div key={tp.id}
                      className={`border rounded-xl p-4 transition-all ${tp.status === 'failed'
                        ? 'border-red-300 dark:border-red-800 bg-red-50/50 dark:bg-red-950/20'
                        : 'border-theme'}`}>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 mb-2">
                            <PlatformGlyph id="tiktok" size={16} />
                            <span className="text-[10px] font-bold uppercase tracking-wide text-gray-400">TikTok Studio</span>
                          </div>
                          <p className="text-sm text-gray-700 dark:text-gray-200 leading-relaxed">
                            {(tp.post_caption || 'No caption').slice(0, 80)}{(tp.post_caption || '').length > 80 ? '…' : ''}
                          </p>
                          {isVideoFile(tp.video_url) && <VideoPeek src={tp.video_url} />}
                          <p className="text-xs text-gray-400 dark:text-gray-500 mt-1.5 inline-flex items-center gap-1">
                            <Clock size={11} strokeWidth={2} /> {formatTime(tiktokDate(tp))}
                          </p>
                          {tp.status === 'failed' && tp.error_message && (
                            <p className="text-xs text-red-600 dark:text-red-400 mt-1.5 line-clamp-2">{tp.error_message}</p>
                          )}
                        </div>
                        <div className="flex flex-col items-end gap-2 flex-shrink-0">
                          <span className={`text-xs font-bold px-2.5 py-1 rounded-full capitalize ${STATUS_BADGE[tp.status] ?? STATUS_BADGE.scheduled}`}>
                            {tp.status === 'publishing' ? 'Sending' : tp.status}
                          </span>
                          <Link href={tp.status === 'scheduled' ? '/queue' : '/tiktok/studio'}
                            className="text-xs font-semibold text-blue-500 hover:text-blue-700 dark:hover:text-blue-300 transition-colors">
                            {tp.status === 'scheduled' ? 'View in Queue →' : 'Open Studio →'}
                          </Link>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Legend — mobile shows below calendar, desktop shows inline in header */}
          <div className="flex lg:hidden items-center justify-center gap-4 text-xs text-gray-400 dark:text-gray-500 pb-4 flex-wrap">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-400 inline-block" />{t('app_calendar.legend_scheduled')}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-green-400 inline-block" />{t('app_calendar.legend_published')}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" />{t('app_common.status_partial')}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-gray-300 dark:bg-gray-500 inline-block" />{t('app_calendar.legend_draft')}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-red-400 inline-block" />{t('app_calendar.legend_failed')}
            </span>
          </div>

        </div>
      </div>

      {retryToast && (
        <div style={{ bottom: 'calc(1.5rem + env(safe-area-inset-bottom, 0px))' }} className={`fixed right-6 z-50 text-white text-xs font-bold px-4 py-3 rounded-xl shadow-lg ${
          retryToast.type === 'error' ? 'bg-red-500' : 'bg-black'
        }`}>
          {retryToast.message}
        </div>
      )}
    </div>
  )
}
