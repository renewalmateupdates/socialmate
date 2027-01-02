'use client'
import Tomo from '@/components/Tomo'
import { useEffect, useState, useCallback, Suspense } from 'react'
import { supabase } from '@/lib/supabase'
import { setScheduledTime } from '@/lib/post-schedule'
import { useRouter, useSearchParams } from 'next/navigation'
import Sidebar from '@/components/Sidebar'
import AppPageSkeleton from '@/components/AppPageSkeleton'
import Link from 'next/link'
import { useWorkspace } from '@/contexts/WorkspaceContext'
import { useI18n } from '@/contexts/I18nContext'
import PlatformIcon, { hasPlatformIcon } from '@/components/landing/PlatformIcon'
import { AlertTriangle, CalendarDays, CheckCircle2, FolderOpen, Globe, Heart, MessageCircle, Repeat, X as CloseIcon, XCircle } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { deletePosts, editPost, loadWorkspacePosts } from '@/lib/workspace-posts'

function PlatformGlyph({ id, size = 14, className = '' }: { id: string; size?: number; className?: string }) {
  if (!hasPlatformIcon(id)) return <Globe size={size} className={className} strokeWidth={1.75} />
  return <PlatformIcon name={id} size={size} className={className} />
}

const EDITABLE_PLATFORMS = [
  { id: 'discord',   name: 'Discord',   limit: 2000  },
  { id: 'bluesky',   name: 'Bluesky',   limit: 300   },
  { id: 'telegram',  name: 'Telegram',  limit: 4096  },
  { id: 'mastodon',  name: 'Mastodon',  limit: 500   },
  { id: 'twitter',   name: 'X',         limit: 280   },
  { id: 'linkedin',  name: 'LinkedIn',  limit: 3000  },
  // YouTube, Pinterest and Reddit used to be offered here. None of them can be
  // posted to, so a post tagged with one could only ever fail on it.
]

function toLocalDatetimeValue(isoString: string | null): string {
  if (!isoString) return ''
  const d = new Date(isoString)
  // Format as YYYY-MM-DDTHH:mm for datetime-local input
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

type EditState = {
  content: string
  platforms: string[]
  scheduled_at: string // local datetime-local value
  saving: boolean
}

function SkeletonBox({ className }: { className?: string }) {
  return <div className={`bg-gray-100 dark:bg-gray-800 rounded-xl animate-pulse ${className}`} />
}

function tagColorDrafts(tag: string): string {
  const COLORS = ['#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#ef4444', '#f97316', '#06b6d4', '#ec4899']
  let hash = 0
  for (let i = 0; i < tag.length; i++) hash = tag.charCodeAt(i) + ((hash << 5) - hash)
  return COLORS[Math.abs(hash) % COLORS.length]
}

const PLATFORM_NAMES: Record<string, string> = {
  discord: 'Discord', bluesky: 'Bluesky', telegram: 'Telegram', mastodon: 'Mastodon',
  linkedin: 'LinkedIn', youtube: 'YouTube', pinterest: 'Pinterest', reddit: 'Reddit',
  instagram_reminder: 'Instagram reminder', instagram: 'Instagram', twitter: 'Twitter/X', tiktok: 'TikTok', facebook: 'Facebook',
  threads: 'Threads', snapchat: 'Snapchat', lemon8: 'Lemon8', bereal: 'BeReal',
}

function timeAgo(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1)  return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24)  return `${hrs}h ago`
  const days = Math.floor(hrs / 24)
  if (days < 7)  return `${days}d ago`
  return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

type FilterType = 'all' | 'draft' | 'scheduled' | 'published' | 'partial'

function DraftsInner() {
  const [posts, setPosts] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)
  const searchParams = useSearchParams()
  const initialFilter = (searchParams.get('filter') as FilterType | null) ?? 'all'
  const [filter, setFilter] = useState<FilterType>(initialFilter)
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null)
  // Inline edit state: maps post.id -> EditState
  const [editMap, setEditMap] = useState<Record<string, EditState>>({})
  const router = useRouter()
  const { activeWorkspace } = useWorkspace()
  const { t } = useI18n()

  const showToast = (message: string, type: 'success' | 'error') => {
    setToast({ message, type })
    setTimeout(() => setToast(null), 3000)
  }

  const loadPosts = async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { router.push('/login'); return }
    // Through the API so an owner sees their team's drafts too; RLS hides
    // other authors' rows from a browser query (lib/workspace-posts.ts).
    try {
      setPosts(await loadWorkspacePosts('drafts', activeWorkspace?.id))
    } catch (err) {
      console.warn('[drafts] load failed:', err)
      showToast('Could not load your posts. Refresh to try again.', 'error')
    }
    setLoading(false)
  }

  // Reload when active workspace changes
  useEffect(() => {
    if (activeWorkspace) {
      setLoading(true)
      loadPosts()
    }
  }, [activeWorkspace?.id])

  useEffect(() => {
    loadPosts()

    // Realtime subscription — auto-update when post status changes
    const channel = supabase
      .channel('posts-status')
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'posts' },
        (payload) => {
          setPosts(prev =>
            prev.map(p => p.id === payload.new.id ? { ...p, ...payload.new } : p)
          )
        }
      )
      .subscribe((status, err) => {
      if (err) console.error('Realtime posts-status error:', err)
    })

    // Auto-refresh every 30s when there are past-due scheduled posts
    const interval = setInterval(async () => {
      const now = new Date().toISOString()
      setPosts(prev => {
        const hasPastDueScheduled = prev.some(
          p => p.status === 'scheduled' && p.scheduled_at && p.scheduled_at <= now
        )
        if (hasPastDueScheduled) loadPosts()
        return prev
      })
    }, 30_000)

    return () => {
      supabase.removeChannel(channel)
      clearInterval(interval)
    }
  }, [router])

  const handleRefresh = () => {
    setLoading(true)
    loadPosts()
  }

  const openEdit = useCallback((post: any) => {
    setEditMap(prev => ({
      ...prev,
      [post.id]: {
        content: post.content || '',
        platforms: Array.from(post.platforms || []),
        scheduled_at: toLocalDatetimeValue(post.scheduled_at),
        saving: false,
      },
    }))
    setConfirmDelete(null)
  }, [])

  const closeEdit = useCallback((id: string) => {
    setEditMap(prev => {
      const next = { ...prev }
      delete next[id]
      return next
    })
  }, [])

  const updateEditField = useCallback((id: string, field: keyof Omit<EditState, 'saving'>, value: any) => {
    setEditMap(prev => {
      if (!prev[id]) return prev
      return { ...prev, [id]: { ...prev[id], [field]: value } }
    })
  }, [])

  const toggleEditPlatform = useCallback((id: string, platformId: string) => {
    setEditMap(prev => {
      if (!prev[id]) return prev
      const current = prev[id].platforms
      const next = current.includes(platformId)
        ? current.filter(p => p !== platformId)
        : [...current, platformId]
      return { ...prev, [id]: { ...prev[id], platforms: next } }
    })
  }, [])

  const saveEdit = useCallback(async (postId: string) => {
    const es = editMap[postId]
    if (!es) return
    const post = posts.find(p => p.id === postId)
    setEditMap(prev => ({ ...prev, [postId]: { ...prev[postId], saving: true } }))

    // Text and platforms only. The time used to be written here too, which did
    // two wrong things: a draft given a time stayed a draft and never went out,
    // and a scheduled post given a new time kept its old wake-up.
    let error: Error | null = null
    try {
      await editPost(postId, es.content, es.platforms)
    } catch (err) {
      error = err as Error
    }

    if (error) {
      console.warn('[drafts] save failed:', error.message)
      showToast(error.message || 'Failed to save changes', 'error')
      setEditMap(prev => ({ ...prev, [postId]: { ...prev[postId], saving: false } }))
      return
    }

    // A scheduled post's new time goes through the API, which also tells the
    // scheduler. Blank means unchanged: clearing it would leave a scheduled
    // post with no time at all.
    let scheduledAt: string | null = post?.scheduled_at ?? null
    let timeFailed = false
    if (post?.status === 'scheduled' && es.scheduled_at) {
      const next = new Date(es.scheduled_at).toISOString()
      if (!post.scheduled_at || next !== new Date(post.scheduled_at).toISOString()) {
        if (await setScheduledTime(postId, next)) scheduledAt = next
        else timeFailed = true
      }
    }

    setPosts(prev => prev.map(p => p.id === postId
      ? { ...p, content: es.content, platforms: es.platforms, scheduled_at: scheduledAt }
      : p
    ))
    if (timeFailed) {
      showToast('Saved the text, but the new time did not save', 'error')
      setEditMap(prev => ({ ...prev, [postId]: { ...prev[postId], saving: false } }))
      return
    }
    showToast('Post updated', 'success')
    closeEdit(postId)
  }, [editMap, posts, closeEdit])

  const [copying, setCopying] = useState<string | null>(null)
  // A team member's draft becomes the viewer's own, which Compose can open and send.
  const copyToMine = async (post: { id: string; content?: string; platforms?: string[]; workspace_id?: string | null; media_urls?: string[] | null }) => {
    setCopying(post.id)
    try {
      const res = await fetch('/api/posts/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: post.content, platforms: post.platforms, workspaceId: post.workspace_id, mediaUrls: post.media_urls ?? undefined }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.postId) throw new Error(data.error || 'Could not copy')
      router.push(`/compose?draft=${data.postId}`)
    } catch (err) {
      showToast((err as Error).message || 'Could not copy', 'error')
      setCopying(null)
    }
  }

  const handleDelete = async (id: string) => {
    setDeleting(id)
    try {
      await deletePosts([id])
    } catch (err) {
      showToast((err as Error).message || 'Failed to delete', 'error'); setDeleting(null); return
    }
    setPosts(prev => prev.filter(d => d.id !== id))
    setConfirmDelete(null)
    showToast('Deleted successfully', 'success')
    setDeleting(null)
  }

  // A "failed" post that has platform_post_ids is actually published — treat as published
  const effectiveStatus = (p: any) =>
    p.status === 'failed' && p.platform_post_ids && Object.keys(p.platform_post_ids).length > 0
      ? 'published'
      : p.status

  const draftCount     = posts.filter(d => effectiveStatus(d) === 'draft').length
  const scheduledCount = posts.filter(d => effectiveStatus(d) === 'scheduled').length
  const publishedCount = posts.filter(d => ['published', 'partial'].includes(effectiveStatus(d))).length
  const failedCount    = posts.filter(d => effectiveStatus(d) === 'failed').length

  const filtered = filter === 'all'       ? posts :
                   filter === 'published' ? posts.filter(d => ['published', 'partial'].includes(effectiveStatus(d))) :
                   filter === 'partial'   ? posts.filter(d => effectiveStatus(d) === 'partial') :
                   posts.filter(d => effectiveStatus(d) === filter)

  const statusConfig: Record<string, { label: string; bg: string; text: string; icon: LucideIcon }> = {
    draft:     { label: t('app_common.status_draft'),      bg: 'bg-gray-100 dark:bg-gray-800',   text: 'text-gray-500 dark:text-gray-400',   icon: FolderOpen },
    scheduled: { label: t('app_common.status_scheduled'),  bg: 'bg-blue-100',   text: 'text-blue-600',   icon: CalendarDays },
    published: { label: t('app_common.status_published'),  bg: 'bg-green-100',  text: 'text-green-700',  icon: CheckCircle2 },
    partial:   { label: t('app_common.status_partial'),    bg: 'bg-yellow-100', text: 'text-yellow-700', icon: AlertTriangle },
    failed:    { label: t('app_common.status_failed'),     bg: 'bg-red-100',    text: 'text-red-600',    icon: XCircle },
  }

  return (
    <div className="min-h-dvh bg-theme flex">
      <Sidebar />
      <div className="md:ml-56 flex-1 min-w-0 p-4 md:p-8">
        <div className="max-w-3xl mx-auto">

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight">
                Posts
                {activeWorkspace && !activeWorkspace.is_personal && (
                  <span className="ml-2 text-sm font-semibold text-purple-500">— {activeWorkspace.client_name || activeWorkspace.name}</span>
                )}
              </h1>
              <p className="text-sm text-gray-400 dark:text-gray-500 mt-0.5">
                {loading ? 'Loading...' : `${draftCount} draft${draftCount !== 1 ? 's' : ''} · ${scheduledCount} scheduled · ${publishedCount} published`}
              </p>
            </div>
            <div className="flex items-center gap-2 self-start sm:self-auto">
              <button
                onClick={handleRefresh}
                disabled={loading}
                className="text-xs font-bold px-4 py-2.5 border border-gray-200 dark:border-gray-600 rounded-xl hover:border-gray-400 transition-all disabled:opacity-40">
                ↻ Refresh
              </button>
              <Link href="/compose"
                className="bg-black text-white text-xs font-bold px-4 py-2.5 rounded-xl hover:opacity-80 transition-all">
                + New Post
              </Link>
            </div>
          </div>

          {/* STATS */}
          {!loading && posts.length > 0 && (
            <div className="grid grid-cols-4 gap-3 mb-6">
              {[
                { label: 'Drafts',    value: draftCount,     icon: FolderOpen, color: 'text-gray-700'  },
                { label: 'Scheduled', value: scheduledCount, icon: CalendarDays, color: 'text-blue-600'  },
                { label: 'Published', value: publishedCount, icon: CheckCircle2, color: 'text-green-600' },
                { label: 'Failed',    value: failedCount,    icon: XCircle, color: 'text-red-500'   },
              ].map(stat => (
                <div key={stat.label} className="bg-surface border border-theme rounded-2xl p-4 text-center">
                  <stat.icon className={`w-5 h-5 mx-auto mb-1 ${stat.color}`} strokeWidth={1.75} />
                  <p className={`text-xl font-extrabold ${stat.color}`}>{stat.value}</p>
                  <p className="text-xs text-gray-400 dark:text-gray-500 font-semibold mt-0.5">{stat.label}</p>
                </div>
              ))}
            </div>
          )}

          {/* FILTER TABS */}
          <div className="flex items-center gap-1 bg-surface border border-theme rounded-2xl p-1 mb-6 w-fit flex-wrap">
            {[
              { id: 'all',       label: `All (${posts.length})`                                                },
              { id: 'draft',     label: `Drafts (${draftCount})`                                               },
              { id: 'scheduled', label: `Scheduled (${scheduledCount})`                                        },
              { id: 'published', label: `Published (${publishedCount})`                                        },
              ...(posts.some(d => effectiveStatus(d) === 'partial')
                ? [{ id: 'partial', label: `Partial (${posts.filter(d => effectiveStatus(d) === 'partial').length})` }]
                : []
              ),
            ].map(tab => (
              <button key={tab.id} onClick={() => setFilter(tab.id as FilterType)}
                className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap ${
                  filter === tab.id
                    ? tab.id === 'partial' ? 'bg-amber-500 text-white' : 'bg-black text-white'
                    : 'text-gray-500 dark:text-gray-400 hover:text-black dark:hover:text-white'
                }`}>
                {tab.label}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1,2,3].map(i => <SkeletonBox key={i} className="h-24" />)}
            </div>
          ) : filtered.length === 0 ? (
            <div className="bg-surface border border-theme rounded-2xl p-12 text-center">
              <Tomo name="thinking" size={104} className="mx-auto mb-3" />
              <p className="text-sm font-bold mb-1">No {filter === 'all' ? '' : filter + ' '}posts yet</p>
              <p className="text-xs text-gray-400 dark:text-gray-500 mb-5">
                {filter === 'scheduled' ? 'Schedule a post and it will appear here.' :
                 filter === 'published' ? 'Posts you publish will appear here.' :
                 'Start writing and save as a draft to come back to it later.'}
              </p>
              <Link href="/compose"
                className="inline-block bg-black text-white text-xs font-bold px-5 py-2.5 rounded-xl hover:opacity-80 transition-all">
                Compose a post →
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {filtered.map(post => {
                const isConfirming   = confirmDelete === post.id
                const isDeleting     = deleting === post.id
                const resolvedStatus = effectiveStatus(post)
                const status         = statusConfig[resolvedStatus] || statusConfig.draft
                const isEditable     = ['draft', 'scheduled'].includes(resolvedStatus) && post.can_manage !== false
                const isPublished    = ['published', 'partial'].includes(resolvedStatus)
                const editState      = editMap[post.id]
                const isEditing      = !!editState

                return (
                  <div key={post.id}
                    className="bg-surface border border-theme rounded-2xl p-4 md:p-5 hover:border-gray-300 dark:hover:border-gray-600 transition-all">

                    {/* ── Normal card view ── */}
                    {!isEditing && (
                      <div className="flex items-start gap-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap mb-2">
                            <span className={`text-xs font-bold px-2 py-0.5 rounded-full inline-flex items-center gap-1 ${status.bg} ${status.text}`}>
                              <status.icon className="w-3 h-3" strokeWidth={2} /> {status.label}
                            </span>
                            {post.scheduled_at && post.status === 'scheduled' && (
                              <span className="text-xs text-gray-400 dark:text-gray-500">
                                {new Date(post.scheduled_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                                {' '}at{' '}
                                {new Date(post.scheduled_at).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                              </span>
                            )}
                            {post.published_at && isPublished && (
                              <span className="text-xs text-gray-400 dark:text-gray-500">
                                {new Date(post.published_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                                {' '}at{' '}
                                {new Date(post.published_at).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                              </span>
                            )}
                            <span className="text-xs text-gray-300 dark:text-gray-600 ml-auto">{timeAgo(post.created_at)}</span>
                          </div>

                          <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed line-clamp-2 mb-3">
                            {post.content || <span className="text-gray-300 dark:text-gray-600 italic">No content</span>}
                          </p>

                          <div className="flex items-center gap-1.5 flex-wrap">
                            {(post.platforms || []).slice(0, 6).map((p: string) => (
                              <span key={p} className="flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400 bg-gray-50 dark:bg-gray-800 px-2 py-0.5 rounded-full">
                                <PlatformGlyph id={p} size={12} />
                                <span className="hidden sm:inline">{PLATFORM_NAMES[p] || p}</span>
                              </span>
                            ))}
                            {(post.platforms || []).length > 6 && (
                              <span className="text-xs text-gray-400 dark:text-gray-500">+{post.platforms.length - 6} more</span>
                            )}
                            {(!post.platforms || post.platforms.length === 0) && (
                              <span className="text-xs text-gray-300 dark:text-gray-600">No platforms selected</span>
                            )}
                          </div>

                          {/* Per-platform breakdown for partial posts */}
                          {resolvedStatus === 'partial' && (post.platforms || []).length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Per-platform publish result">
                              {(post.platforms as string[]).map((p: string) => {
                                const postIds: Record<string, string> = post.platform_post_ids ?? {}
                                const succeeded = !!postIds[p]
                                return (
                                  <span
                                    key={p}
                                    title={succeeded ? `${PLATFORM_NAMES[p] ?? p} published` : `${PLATFORM_NAMES[p] ?? p} failed`}
                                    className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full ${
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
                          )}

                          {/* Engagement metrics for published posts */}
                          {isPublished && post.analytics && (() => {
                            const allPlatforms = ['bluesky', 'mastodon'].filter(p => post.analytics[p])
                            if (allPlatforms.length === 0) return null
                            const totals = allPlatforms.reduce((acc: { likes: number; replies: number; reposts: number }, p: string) => ({
                              likes:   acc.likes   + (post.analytics[p]?.likes   ?? 0),
                              replies: acc.replies + (post.analytics[p]?.replies ?? 0),
                              reposts: acc.reposts + (post.analytics[p]?.reposts ?? 0),
                            }), { likes: 0, replies: 0, reposts: 0 })
                            if (totals.likes === 0 && totals.replies === 0 && totals.reposts === 0) return null
                            return (
                              <div
                                title="Stats fetched 1h and 24h after publish"
                                className="text-xs text-gray-400 dark:text-gray-500 flex gap-3 mt-2">
                                <span className="inline-flex items-center gap-1"><Heart className="w-3 h-3" strokeWidth={2} /> {totals.likes}</span>
                                <span className="inline-flex items-center gap-1"><MessageCircle className="w-3 h-3" strokeWidth={2} /> {totals.replies}</span>
                                <span className="inline-flex items-center gap-1"><Repeat className="w-3 h-3" strokeWidth={2} /> {totals.reposts}</span>
                              </div>
                            )
                          })()}
                        </div>

                        {!isConfirming && (
                          <div className="flex flex-col items-end gap-2 flex-shrink-0">
                            {/* A draft never goes out on its own, and this page
                                cannot send one. Compose can, with every check
                                it carries, so the draft opens there. */}
                            {post.mine === false && (
                              <span title="Written by someone on your team" className="text-[10px] font-bold uppercase tracking-wide px-2 py-1 rounded-lg bg-purple-50 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300">
                                Team
                              </span>
                            )}
                            {resolvedStatus === 'draft' && post.can_manage !== false && (
                              <Link href={`/compose?draft=${post.id}`}
                                className="text-xs font-bold px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-black rounded-xl transition-all whitespace-nowrap">
                                Post or schedule →
                              </Link>
                            )}
                            {/* The owner or an admin opens a teammate's draft in Compose
                                directly. Anyone else can copy it into their own drafts. */}
                            {resolvedStatus === 'draft' && post.can_manage === false && (
                              <button
                                onClick={() => copyToMine(post)}
                                disabled={copying === post.id}
                                className="text-xs font-bold px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-black rounded-xl transition-all whitespace-nowrap disabled:opacity-50">
                                {copying === post.id ? 'Copying…' : 'Copy to my drafts'}
                              </button>
                            )}
                            {isEditable && (
                              <button
                                onClick={() => openEdit(post)}
                                className="text-xs font-bold px-3 py-1.5 bg-black text-white rounded-xl hover:opacity-80 transition-all">
                                {t('app_common.edit')}
                              </button>
                            )}
                            {post.can_manage !== false && (
                              <button onClick={() => setConfirmDelete(post.id)}
                                className="text-xs font-bold px-3 py-1.5 border border-red-200 text-red-400 rounded-xl hover:border-red-400 transition-all">
                                {t('app_common.delete')}
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {/* ── Inline edit form ── */}
                    {isEditing && editState && (
                      <div className="space-y-4">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-bold uppercase tracking-widest text-gray-400 dark:text-gray-500">Editing post</span>
                          <button
                            onClick={() => closeEdit(post.id)}
                            className="text-xs font-bold text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors inline-flex items-center gap-1">
                            <CloseIcon className="w-3 h-3" strokeWidth={2} /> Cancel
                          </button>
                        </div>

                        {/* Content textarea */}
                        <div>
                          <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 mb-1 block">Content</label>
                          <textarea
                            value={editState.content}
                            onChange={e => updateEditField(post.id, 'content', e.target.value)}
                            rows={5}
                            className="w-full text-sm rounded-xl px-3 py-2.5 resize-none outline-none transition-all"
                            style={{
                              background: 'var(--bg)',
                              border: '1px solid var(--border-mid)',
                              color: 'var(--text)',
                            }}
                            placeholder="What do you want to say?"
                          />
                          {/* Per-platform character counters */}
                          {editState.platforms.length > 0 && (
                            <div className="flex flex-wrap gap-2 mt-1.5">
                              {editState.platforms.map(pid => {
                                const platform = EDITABLE_PLATFORMS.find(p => p.id === pid)
                                if (!platform) return null
                                const len  = editState.content.length
                                const over = len > platform.limit
                                return (
                                  <span
                                    key={pid}
                                    className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                                      over
                                        ? 'bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400'
                                        : len > platform.limit * 0.9
                                        ? 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400'
                                        : 'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400'
                                    }`}>
                                    <span className="inline-flex items-center gap-1"><PlatformGlyph id={platform.id} size={11} /> {len}/{platform.limit}</span>
                                  </span>
                                )
                              })}
                            </div>
                          )}
                        </div>

                        {/* Platform selection */}
                        <div>
                          <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 mb-2 block">Platforms</label>
                          <div className="flex flex-wrap gap-2">
                            {EDITABLE_PLATFORMS.map(platform => {
                              const selected = editState.platforms.includes(platform.id)
                              return (
                                <button
                                  key={platform.id}
                                  type="button"
                                  onClick={() => toggleEditPlatform(post.id, platform.id)}
                                  className={`flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 rounded-xl transition-all ${
                                    selected
                                      ? 'bg-black text-white dark:bg-white dark:text-black'
                                      : 'border text-gray-500 dark:text-gray-400 hover:border-gray-400 dark:hover:border-gray-500'
                                  }`}
                                  style={!selected ? { borderColor: 'var(--border-mid)', background: 'var(--bg)' } : {}}>
                                  <PlatformGlyph id={platform.id} size={14} />
                                  <span>{platform.name}</span>
                                </button>
                              )
                            })}
                          </div>
                        </div>

                        {/* The time is only editable on a post that is already
                            scheduled. On a draft this field promised scheduling
                            ("leave blank for draft") and saved a time that
                            nothing ever acted on. */}
                        {resolvedStatus === 'scheduled' ? (
                          <div>
                            <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 mb-1 block">
                              Scheduled time
                            </label>
                            <input
                              type="datetime-local"
                              value={editState.scheduled_at}
                              onChange={e => updateEditField(post.id, 'scheduled_at', e.target.value)}
                              className="text-sm rounded-xl px-3 py-2.5 outline-none transition-all"
                              style={{
                                background: 'var(--bg)',
                                border: '1px solid var(--border-mid)',
                                color: 'var(--text)',
                              }}
                            />
                          </div>
                        ) : (
                          <p className="text-xs text-gray-500 dark:text-gray-400">
                            Drafts don&apos;t go out on their own.{' '}
                            {post.can_manage === false ? (
                              <>To post or schedule this one, save your changes, then use Copy to my drafts.</>
                            ) : (
                              <>
                                To post or schedule this one,{' '}
                                <Link href={`/compose?draft=${post.id}`} className="font-bold underline underline-offset-2">
                                  open it in Compose
                                </Link>.
                              </>
                            )}
                          </p>
                        )}

                        {/* Save / Cancel */}
                        <div className="flex items-center gap-2 pt-1">
                          <button
                            onClick={() => saveEdit(post.id)}
                            disabled={editState.saving}
                            className="text-xs font-bold px-4 py-2 bg-black text-white rounded-xl hover:opacity-80 transition-all disabled:opacity-50 flex items-center gap-1.5">
                            {editState.saving
                              ? <><div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />{t('app_common.saving')}</>
                              : t('app_common.save')}
                          </button>
                          <button
                            onClick={() => closeEdit(post.id)}
                            className="text-xs font-bold px-4 py-2 border border-gray-200 dark:border-gray-600 rounded-xl hover:border-gray-400 transition-all"
                            style={{ color: 'var(--text-muted)' }}>
                            {t('app_common.cancel')}
                          </button>
                        </div>
                      </div>
                    )}

                    {isConfirming && !isEditing && (
                      <div className="mt-3 pt-3 border-t border-gray-100 dark:border-gray-700 flex flex-col sm:flex-row sm:items-center gap-2">
                        <p className="text-xs text-red-600 font-semibold flex-1">
                          Permanently delete this {resolvedStatus === 'scheduled' ? 'scheduled post' : resolvedStatus === 'published' ? 'published post record' : 'draft'}? This cannot be undone.
                        </p>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          <button onClick={() => handleDelete(post.id)} disabled={isDeleting}
                            className="text-xs font-bold px-3 py-1.5 bg-red-500 text-white rounded-xl hover:opacity-80 transition-all disabled:opacity-50 flex items-center gap-1.5">
                            {isDeleting
                              ? <><div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />{t('app_common.deleting')}</>
                              : t('app_common.confirm')}
                          </button>
                          <button onClick={() => setConfirmDelete(null)}
                            className="text-xs font-bold px-3 py-1.5 border border-gray-200 dark:border-gray-600 rounded-xl hover:border-gray-400 transition-all">
                            {t('app_common.cancel')}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}

        </div>
      </div>

      {toast && (
        <div style={{ bottom: 'calc(1.5rem + env(safe-area-inset-bottom, 0px))' }} className={`fixed right-6 z-50 px-5 py-3 rounded-2xl text-sm font-semibold shadow-lg ${
          toast.type === 'success' ? 'bg-black text-white' : 'bg-red-500 text-white'
        }`}>
          {toast.type === 'success' ? '✅' : '❌'} {toast.message}
        </div>
      )}
    </div>
  )
}

export default function Drafts() {
  return (
    // The fallback is what the server sends: the page's shape and title rather
    // than a spinner, so a phone paints something real before the JavaScript runs.
    <Suspense fallback={<AppPageSkeleton title="Posts" />}>
      <DraftsInner />
    </Suspense>
  )
}