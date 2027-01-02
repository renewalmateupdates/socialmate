'use client'
import { useEffect, useState, useRef } from 'react'
import { supabase } from '@/lib/supabase'
import { useRouter } from 'next/navigation'
import Sidebar from '@/components/Sidebar'
import Link from 'next/link'
import { useWorkspace, PLAN_CONFIG } from '@/contexts/WorkspaceContext'
import { scheduleHorizonFrom, scheduleWindowPhrase } from '@/lib/plan'
import { AlertTriangle, Building2, CalendarDays, CheckCircle2, Globe, Lightbulb, Loader2, Paperclip, Unlock, Video, X as CloseIcon, XCircle, Zap } from 'lucide-react'
import PlatformIcon, { hasPlatformIcon } from '@/components/landing/PlatformIcon'
import { uploadMediaFile } from '@/lib/media-upload'
import ComposeTabs from '@/components/ComposeTabs'
import { bulkCsvTemplate, parseBulkCsv } from '@/lib/bulk-csv'
import { Download, FileUp } from 'lucide-react'

function PlatformGlyph({ id, size = 14, className = '' }: { id: string; size?: number; className?: string }) {
  if (!hasPlatformIcon(id)) return <Globe size={size} className={className} strokeWidth={1.75} />
  return <PlatformIcon name={id} size={size} className={className} />
}

const LIVE_PLATFORMS = [
  { id: 'discord',  label: 'Discord' },
  { id: 'bluesky',  label: 'Bluesky' },
  { id: 'telegram', label: 'Telegram' },
  { id: 'mastodon', label: 'Mastodon' },
  { id: 'twitter',  label: 'X/Twitter' },
  { id: 'linkedin', label: 'LinkedIn' },
]

// TikTok takes video and posts from Video Studio, so it is not a row option
// here. YouTube posts come from Compose, which asks for what an upload needs
// (title, visibility, made for kids); where it isn't open it shows as not open.
// Instagram, Facebook, Threads, Pinterest and Reddit are not coming soon, so
// they are not shown as if they were.
const COMING_SOON_PLATFORMS = process.env.NEXT_PUBLIC_YOUTUBE_CONNECT_OPEN === 'true'
  ? []
  : [{ id: 'youtube', label: 'YouTube' }]

// Per-platform character limits
const PLATFORM_CHAR_LIMITS: Record<string, number> = {
  twitter:  280,
  bluesky:  300,
  mastodon: 500,
  discord:  2000,
  telegram: 4096,
  linkedin: 3000,
}

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

const PLAN_MAX_ROWS: Record<string, number> = {
  free:   10,
  pro:    50,
  agency: 100,
}

interface BulkPost {
  id: string
  content: string
  platforms: string[]
  date: string
  time: string
  status: 'ready' | 'error' | 'saved'
  error?: string
  mediaUrl?: string
  mediaUploading?: boolean
  mediaType?: 'image' | 'video'
}

function makeId() {
  return Math.random().toString(36).slice(2, 9)
}

/** Returns the date string for the Nth upcoming occurrence of dayOfWeek (0=Sun…6=Sat).
 *  offset=0 → the very next occurrence (never today even if today matches). */
function getNthDayOfWeek(dayOfWeek: number, offset: number): string {
  const today = new Date()
  const todayDay = today.getDay()
  let daysUntilFirst = (dayOfWeek - todayDay + 7) % 7
  if (daysUntilFirst === 0) daysUntilFirst = 7 // skip today
  const d = new Date(today)
  d.setDate(today.getDate() + daysUntilFirst + offset * 7)
  return d.toISOString().split('T')[0]
}

function getTodayDate() {
  return new Date().toISOString().split('T')[0]
}

/** Returns the tightest char limit among the selected platforms, or null if none apply. */
function getCharLimit(platforms: string[]): number | null {
  const limits = platforms
    .map(p => PLATFORM_CHAR_LIMITS[p])
    .filter((l): l is number => l !== undefined)
  return limits.length > 0 ? Math.min(...limits) : null
}

/** Name of the most restrictive platform selected. */
function getTightestPlatformName(platforms: string[]): string {
  let min = Infinity
  let name = ''
  for (const p of platforms) {
    const l = PLATFORM_CHAR_LIMITS[p]
    if (l !== undefined && l < min) { min = l; name = p }
  }
  return name
}

export default function BulkScheduler() {
  const [user, setUser] = useState<any>(null)
  // Set when the monthly post quota rejects a row mid-run. Bulk scheduling is
  // the fastest way to reach that wall, so it needs a way forward rather than
  // a row full of red.
  const [quotaWall, setQuotaWall] = useState<{ error: string; upgrade?: string | null; upgradeHref?: string } | null>(null)
  const { plan, activeWorkspace } = useWorkspace()
  const planConfig = PLAN_CONFIG[plan as keyof typeof PLAN_CONFIG]
  const maxRows    = PLAN_MAX_ROWS[plan] ?? 10

  const maxScheduleDate = (() => {
    const d = new Date()
    const d0 = scheduleHorizonFrom(planConfig.scheduleWindow, d)
    d.setTime(d0.getTime())
    return d.toISOString().split('T')[0]
  })()

  const scheduleHorizonLabel = scheduleWindowPhrase(planConfig.scheduleWindow)

  const [posts, setPosts] = useState<BulkPost[]>([
    { id: makeId(), content: '', platforms: ['discord'], date: '', time: '09:00', status: 'ready' },
  ])
  const [defaultPlatforms, setDefaultPlatforms] = useState<string[]>(['discord'])
  const [defaultTime, setDefaultTime]           = useState('09:00')
  const [defaultDayOfWeek, setDefaultDayOfWeek] = useState(1) // 1 = Monday
  const [saving, setSaving]                     = useState(false)
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null)
  const [connectedPlatforms, setConnectedPlatforms] = useState<string[]>([])
  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({})
  const router = useRouter()

  const showToast = (message: string, type: 'success' | 'error') => {
    setToast({ message, type })
    setTimeout(() => setToast(null), 4000)
  }

  useEffect(() => {
    const init = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/login'); return }
      setUser(user)

      // Load connected platforms for Discord warning
      const { data: accounts } = await supabase
        .from('connected_accounts')
        .select('platform')
        .eq('user_id', user.id)
      if (accounts) {
        setConnectedPlatforms(Array.from(new Set(accounts.map((a: any) => a.platform))))
      }
    }
    init()
  }, [router])

  // CSV import (lib/bulk-csv.ts). Rows already written stay; imported rows go
  // after them, up to the plan's row limit. A row with a problem arrives
  // marked in red so it can be fixed in place instead of silently dropped.
  const csvInputRef = useRef<HTMLInputElement | null>(null)
  const handleCsvImport = async (file: File) => {
    if (file.size > 1_000_000) { showToast('That file is over 1 MB. Split it into smaller files.', 'error'); return }
    const result = parseBulkCsv(await file.text(), {
      allowed: Object.keys(PLATFORM_CHAR_LIMITS),
      defaultPlatforms,
      defaultTime,
    })
    if (result.error) { showToast(result.error, 'error'); return }
    if (result.posts.length === 0) { showToast('No posts found in that file.', 'error'); return }

    const kept = posts.filter(p => p.content.trim())
    const room = Math.max(0, maxRows - kept.length)
    const today = getTodayDate()
    const incoming: BulkPost[] = result.posts.slice(0, room).map(p => {
      let problem = p.problem
      if (!problem && p.date && p.date < today) problem = 'date is in the past'
      if (!problem && p.date && p.date > maxScheduleDate) problem = `date is past your plan's ${scheduleHorizonLabel} limit`
      return {
        id: makeId(),
        content: p.content,
        platforms: p.platforms.length ? p.platforms : [...defaultPlatforms],
        date: p.date,
        time: p.time,
        status: problem ? 'error' : 'ready',
        ...(problem ? { error: problem } : {}),
      }
    })
    if (incoming.length === 0) {
      showToast(`No room: your plan holds ${maxRows} rows per session.`, 'error')
      return
    }
    setPosts([...kept, ...incoming])

    const left = result.posts.length - incoming.length
    const notes = [`Imported ${incoming.length} post${incoming.length !== 1 ? 's' : ''}`]
    const flagged = incoming.filter(p => p.status === 'error').length
    if (flagged) notes.push(`${flagged} need a fix (in red)`)
    if (left > 0) notes.push(`${left} left out: your plan holds ${maxRows} rows`)
    if (result.unknownPlatforms.length) notes.push(`not supported here: ${result.unknownPlatforms.join(', ')}`)
    showToast(notes.join('. '), left > 0 || flagged > 0 ? 'error' : 'success')
  }

  const downloadCsvTemplate = () => {
    const url = URL.createObjectURL(new Blob([bulkCsvTemplate()], { type: 'text/csv' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'socialmate-bulk-template.csv'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const addRow = () => {
    if (posts.length >= maxRows) {
      showToast(`Your ${plan} plan supports up to ${maxRows} posts per session. Upgrade for more.`, 'error')
      return
    }
    setPosts(prev => [...prev, {
      id: makeId(),
      content: '',
      platforms: [...defaultPlatforms],
      date: '',
      time: defaultTime,
      status: 'ready',
    }])
  }

  const removeRow = (id: string) => {
    if (posts.length <= 1) return
    setPosts(prev => prev.filter(p => p.id !== id))
  }

  const updatePost = (id: string, field: keyof BulkPost, value: any) => {
    setPosts(prev => prev.map(p => p.id === id ? { ...p, [field]: value, status: 'ready', error: undefined } : p))
  }

  const handleDateChange = (postId: string, val: string) => {
    if (val > maxScheduleDate) {
      setPosts(prev => prev.map(p => p.id === postId
        ? { ...p, status: 'error', error: `${plan} plan can only schedule up to ${scheduleHorizonLabel} ahead` }
        : p
      ))
      return
    }
    updatePost(postId, 'date', val)
  }

  const togglePostPlatform = (postId: string, platformId: string) => {
    setPosts(prev => prev.map(p => {
      if (p.id !== postId) return p
      const platforms = p.platforms.includes(platformId)
        ? p.platforms.filter(pl => pl !== platformId)
        : [...p.platforms, platformId]
      return { ...p, platforms, status: 'ready' }
    }))
  }

  const applyDefaultsToAll = () => {
    setPosts(prev => prev.map(p => ({ ...p, platforms: [...defaultPlatforms], time: defaultTime, status: 'ready', error: undefined })))
    showToast('Defaults applied to all rows', 'success')
  }

  const autoFillDates = () => {
    setPosts(prev => prev.map((p, i) => {
      const date = getNthDayOfWeek(defaultDayOfWeek, i)
      const clampedDate = date > maxScheduleDate ? maxScheduleDate : date
      return { ...p, date: clampedDate, status: 'ready', error: undefined }
    }))
    showToast(`Dates auto-filled — every ${DAY_LABELS[defaultDayOfWeek]}`, 'success')
  }

  // ── Media upload ───────────────────────────────────────────────────────────
  const handleMediaSelect = async (postId: string, file: File) => {
    setPosts(prev => prev.map(p => p.id === postId ? { ...p, mediaUploading: true, status: 'ready' } : p))
    // Straight to storage through a signed URL (lib/media-upload.ts): the old
    // POST through a function refused anything over 4.5 MB.
    const result = await uploadMediaFile(file)
    if (!result.ok) {
      showToast(result.error, 'error')
      setPosts(prev => prev.map(p => p.id === postId ? { ...p, mediaUploading: false } : p))
      return
    }
    setPosts(prev => prev.map(p => p.id === postId
      ? { ...p, mediaUrl: result.url, mediaType: result.type, mediaUploading: false }
      : p
    ))
  }

  const removeMedia = (postId: string) => {
    setPosts(prev => prev.map(p => p.id === postId
      ? { ...p, mediaUrl: undefined, mediaType: undefined }
      : p
    ))
    if (fileInputRefs.current[postId]) fileInputRefs.current[postId]!.value = ''
  }

  // ── Save all ───────────────────────────────────────────────────────────────
  const handleSaveAll = async () => {
    const today = getTodayDate()

    // Discord no-account warning
    const discordPosts = posts.filter(p => p.content.trim() && p.platforms.includes('discord'))
    if (discordPosts.length > 0 && !connectedPlatforms.includes('discord')) {
      showToast('No Discord account connected — go to Accounts to connect one first.', 'error')
      return
    }

    const pastDate = posts.some(p => p.content.trim() && p.date && p.date < today)
    if (pastDate) {
      showToast('Some posts have past dates — please update them before scheduling', 'error')
      setPosts(prev => prev.map(p => ({
        ...p,
        status: p.content.trim() && p.date < today ? 'error' : p.status,
        error:  p.content.trim() && p.date < today ? 'Date is in the past' : p.error,
      })))
      return
    }

    const horizonViolation = posts.some(p => p.content.trim() && p.date > maxScheduleDate)
    if (horizonViolation) {
      showToast(`Some posts exceed your ${scheduleHorizonLabel} scheduling limit`, 'error')
      setPosts(prev => prev.map(p => ({
        ...p,
        status: p.content.trim() && p.date > maxScheduleDate ? 'error' : p.status,
        error:  p.content.trim() && p.date > maxScheduleDate ? `Exceeds ${scheduleHorizonLabel} limit` : p.error,
      })))
      return
    }

    // Character limit check
    const charOverPost = posts.find(p => {
      if (!p.content.trim()) return false
      const limit = getCharLimit(p.platforms)
      return limit !== null && p.content.length > limit
    })
    if (charOverPost) {
      const limit = getCharLimit(charOverPost.platforms)!
      const name  = getTightestPlatformName(charOverPost.platforms)
      showToast(`A post exceeds the ${limit}-char limit for ${name}`, 'error')
      setPosts(prev => prev.map(p => {
        const lim = getCharLimit(p.platforms)
        if (lim !== null && p.content.trim() && p.content.length > lim) {
          const nm = getTightestPlatformName(p.platforms)
          return { ...p, status: 'error', error: `Over ${lim}-char limit for ${nm}` }
        }
        return p
      }))
      return
    }

    const valid = posts.filter(p => p.content.trim() && p.platforms.length > 0 && p.date)
    if (valid.length === 0) { showToast('Add content to at least one post', 'error'); return }

    setSaving(true)
    setQuotaWall(null)
    let saved = 0
    let toClient = false
    let wall: { error: string; upgrade?: string | null; upgradeHref?: string } | null = null
    const updatedPosts = [...posts]

    for (const post of valid) {
      const idx = updatedPosts.findIndex(p => p.id === post.id)

      // Once the monthly quota has rejected one row, every remaining row will be
      // rejected too. Firing 40 more requests to be told the same thing wastes
      // the user's time and our rate limit — mark them and stop.
      if (wall) {
        updatedPosts[idx] = { ...updatedPosts[idx], status: 'error', error: wall.error }
        continue
      }

      const scheduledAt = new Date(`${post.date}T${post.time}:00`).toISOString()
      const res = await fetch('/api/posts/create', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({
          content:     post.content.trim(),
          platforms:   post.platforms,
          scheduledAt,
          workspaceId: activeWorkspace?.is_personal ? null : (activeWorkspace?.id ?? null),
          mediaUrls:   post.mediaUrl ? [post.mediaUrl] : undefined,
        }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        // A plan limit is not a per-row failure, it is a stop condition.
        if (res.status === 403 && err.upgrade) wall = err
        updatedPosts[idx] = { ...updatedPosts[idx], status: 'error', error: err.error || 'Failed to save' }
      } else {
        updatedPosts[idx] = { ...updatedPosts[idx], status: 'saved' }
        saved++
        const done = await res.json().catch(() => ({}))
        if (done.sentToClient) toClient = true
      }
    }

    setPosts(updatedPosts)
    setQuotaWall(wall)
    setSaving(false)

    // Report both halves. Announcing "12 posts scheduled!" in green while 38 rows
    // sit there failed is how a partial run reads as a success.
    const failed = valid.length - saved
    if (saved > 0 && failed === 0) {
      showToast(toClient ? `${saved} post${saved !== 1 ? 's are' : ' is'} waiting for your client's okay` : `${saved} post${saved !== 1 ? 's' : ''} scheduled!`, 'success')
    } else if (saved > 0) {
      showToast(`${saved} ${toClient ? 'waiting for your client' : 'scheduled'}, ${failed} failed`, 'error')
    } else {
      showToast('Nothing was scheduled', 'error')
    }
  }

  const clearSaved = () => {
    setPosts(prev => {
      const remaining = prev.filter(p => p.status !== 'saved')
      return remaining.length === 0
        ? [{ id: makeId(), content: '', platforms: [...defaultPlatforms], date: '', time: defaultTime, status: 'ready' }]
        : remaining
    })
  }

  const today      = getTodayDate()
  const readyCount = posts.filter(p => p.content.trim() && p.status === 'ready').length
  const savedPosts = posts.filter(p => p.status === 'saved').length
  const errorPosts = posts.filter(p => p.status === 'error').length
  const atRowLimit = posts.length >= maxRows

  // Shown until it is dismissed, then never again in this browser.
  const [showSpamNote, setShowSpamNote] = useState(false)
  useEffect(() => {
    try { setShowSpamNote(localStorage.getItem('sm_bulk_note_dismissed') !== '1') } catch { setShowSpamNote(true) }
  }, [])
  const dismissSpamNote = () => {
    setShowSpamNote(false)
    try { localStorage.setItem('sm_bulk_note_dismissed', '1') } catch {}
  }

  return (
    <div className="min-h-dvh bg-theme flex">
      <Sidebar />
      <div className="md:ml-56 flex-1 min-w-0 p-4 md:p-8">
        <div className="max-w-5xl mx-auto">
          <div className="mb-4"><ComposeTabs active="bulk" /></div>

          {/* HEADER */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight">
                Bulk Scheduler
                {activeWorkspace && !activeWorkspace.is_personal && (
                  <span className="ml-2 text-sm font-semibold text-purple-500">— {activeWorkspace.client_name || activeWorkspace.name}</span>
                )}
              </h1>
              <p className="text-sm text-gray-400 dark:text-gray-500 mt-0.5">Write and schedule multiple posts at once</p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <input
                ref={csvInputRef}
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={e => {
                  const f = e.target.files?.[0]
                  if (f) handleCsvImport(f)
                  e.target.value = ''
                }}
              />
              <button
                type="button"
                onClick={() => csvInputRef.current?.click()}
                className="text-xs font-bold px-4 py-2.5 min-h-[40px] bg-black dark:bg-white text-white dark:text-black rounded-xl hover:opacity-80 transition-all inline-flex items-center gap-1.5">
                <FileUp size={13} strokeWidth={2} /> Import CSV
              </button>
              <button
                type="button"
                onClick={downloadCsvTemplate}
                title="A CSV with the columns: content, date, time, platforms"
                className="text-xs font-bold px-4 py-2.5 min-h-[40px] border border-gray-200 dark:border-gray-600 rounded-xl hover:border-gray-400 transition-all inline-flex items-center gap-1.5">
                <Download size={13} strokeWidth={2} /> CSV template
              </button>
              <Link href="/calendar"
                className="text-xs font-bold px-4 py-2.5 min-h-[40px] border border-gray-200 dark:border-gray-600 rounded-xl hover:border-gray-400 transition-all inline-flex items-center gap-1.5">
                <CalendarDays size={13} strokeWidth={2} /> Calendar
              </Link>
            </div>
          </div>

          {showSpamNote && (
            <div className="mb-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl px-4 py-3 flex items-start gap-3">
              <AlertTriangle className="w-4 h-4 text-amber-500 mt-0.5 shrink-0" strokeWidth={2} />
              <p className="flex-1 text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
                <span className="font-bold">Space these out.</span> A lot of posts close together can look like spam, on Mastodon, Bluesky and X most of all. Vary what you say and stay within each platform&apos;s limits. We&apos;re not responsible for account actions taken by third-party platforms.
              </p>
              <button type="button" onClick={dismissSpamNote} aria-label="Dismiss"
                className="w-11 h-11 -my-3 -mr-3 flex items-center justify-center text-amber-500 hover:text-amber-700 dark:hover:text-amber-200 shrink-0">
                <CloseIcon className="w-4 h-4" strokeWidth={2} />
              </button>
            </div>
          )}

          {/* PLAN LIMITS */}
          <div className={`mb-4 rounded-2xl px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 border ${
            plan === 'free'   ? 'bg-gray-50 dark:bg-gray-900 border-gray-200 dark:border-gray-700' :
            plan === 'pro'    ? 'bg-blue-50 border-blue-100' :
            'bg-purple-50 border-purple-100'
          }`}>
            <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 inline-flex items-center gap-1.5">
              {plan === 'free'   && <><Unlock size={13} strokeWidth={2} /> Free · Up to 10 posts per session · 2-week horizon</>}
              {plan === 'pro'    && <><Zap size={13} strokeWidth={2} /> Pro · Up to 50 posts per session · 1-month horizon</>}
              {plan === 'agency' && <><Building2 size={13} strokeWidth={2} /> Agency · Up to 100 posts per session · 3-month horizon</>}
              <span className="ml-2 font-bold text-gray-700 dark:text-gray-300">{posts.length}/{maxRows} rows</span>
            </p>
            {plan !== 'agency' && (
              <Link href="/settings?tab=Plan" className="text-xs font-bold text-black underline hover:opacity-70 self-start sm:self-auto">
                Upgrade →
              </Link>
            )}
          </div>

          {/* DEFAULTS BAR */}
          <div className="bg-surface border border-theme rounded-2xl p-4 mb-4">
            <p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wide mb-3">Default Settings</p>
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              {/* Platform toggles */}
              <div className="flex items-center gap-1.5 flex-wrap flex-1">
                {LIVE_PLATFORMS.map(p => (
                  <button key={p.id}
                    onClick={() => setDefaultPlatforms(prev =>
                      prev.includes(p.id) ? prev.filter(x => x !== p.id) : [...prev, p.id]
                    )}
                    className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                      defaultPlatforms.includes(p.id)
                        ? 'bg-black text-white border-black'
                        : 'border-gray-200 dark:border-gray-600 text-gray-500 dark:text-gray-400 hover:border-gray-400'
                    }`}>
                    <PlatformGlyph id={p.id} size={13} />
                    <span>{p.label}</span>
                  </button>
                ))}
                {COMING_SOON_PLATFORMS.slice(0, 3).map(p => (
                  <div key={p.id}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold border border-dashed border-gray-100 dark:border-gray-700 text-gray-300 dark:text-gray-600 cursor-not-allowed"
                    title={`${p.label}: not open yet`}>
                    <PlatformGlyph id={p.id} size={13} />
                    <span className="hidden sm:inline">{p.label}</span>
                    <span className="text-xs text-gray-200 dark:text-gray-700 ml-0.5">Soon</span>
                  </div>
                ))}
              </div>

              {/* Time + day picker + actions */}
              <div className="flex items-center gap-2 flex-shrink-0 flex-wrap">
                <input type="time" value={defaultTime}
                  onChange={e => setDefaultTime(e.target.value)}
                  style={{ fontSize: '16px' }}
                  className="px-2.5 py-2.5 border border-gray-200 dark:border-gray-600 rounded-xl focus:outline-none bg-white dark:bg-gray-800 dark:text-gray-100 font-semibold" />

                {/* Day-of-week selector for auto-fill */}
                <select
                  value={defaultDayOfWeek}
                  onChange={e => setDefaultDayOfWeek(Number(e.target.value))}
                  style={{ fontSize: '16px' }}
                  className="px-2.5 py-2.5 border border-gray-200 dark:border-gray-600 rounded-xl focus:outline-none bg-white dark:bg-gray-800 dark:text-gray-100 font-semibold"
                  title="Day of week for auto-fill dates">
                  {DAY_LABELS.map((label, i) => (
                    <option key={label} value={i}>{label}</option>
                  ))}
                </select>

                <button onClick={autoFillDates}
                  className="text-xs font-bold px-3 py-1.5 border border-gray-200 dark:border-gray-600 rounded-xl hover:border-gray-400 transition-all whitespace-nowrap"
                  title={`Fill all rows with upcoming ${DAY_LABELS[defaultDayOfWeek]}s`}>
                  <span className="inline-flex items-center gap-1.5"><CalendarDays size={13} strokeWidth={2} /> Auto-fill {DAY_LABELS[defaultDayOfWeek]}s</span>
                </button>
                <button onClick={applyDefaultsToAll}
                  className="text-xs font-bold px-3 py-1.5 bg-black text-white rounded-xl hover:opacity-80 transition-all whitespace-nowrap">
                  Apply to All
                </button>
              </div>
            </div>
          </div>

          {/* STATUS BAR */}
          {(savedPosts > 0 || errorPosts > 0) && (
            <div className={`rounded-2xl px-5 py-3 mb-4 flex flex-wrap items-center gap-4 text-xs font-semibold ${
              errorPosts > 0 ? 'bg-red-50 border border-red-100 dark:bg-red-950/40 dark:border-red-900/60' : 'bg-green-50 border border-green-100 dark:bg-green-950/40 dark:border-green-900/60'
            }`}>
              {savedPosts > 0 && <span className="text-green-700 dark:text-green-400 inline-flex items-center gap-1.5"><CheckCircle2 size={14} strokeWidth={2} /> {savedPosts} post{savedPosts !== 1 ? 's' : ''} scheduled</span>}
              {errorPosts > 0 && (
                <span className="text-red-600 dark:text-red-400 inline-flex items-center gap-1.5">
                  {/* A CSV row with a bad date arrives as an error before anything
                      has been sent, so "failed" read as a scheduling failure. */}
                  <XCircle size={14} strokeWidth={2} /> {quotaWall
                    ? `${errorPosts} failed`
                    : `${errorPosts} ${errorPosts === 1 ? 'row needs' : 'rows need'} a fix: check the red ${errorPosts === 1 ? 'row' : 'rows'} and try again`}
                </span>
              )}
            </div>
          )}

          {/* Plan limit reached mid-run. "Check content and try again" is the
              wrong advice here — nothing about the content is the problem, and
              retrying cannot work until the quota resets or the plan changes. */}
          {quotaWall && (
            <div className="mb-4 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-3">
              <p className="text-xs font-semibold text-amber-700 dark:text-amber-400 flex-1">
                {quotaWall.error}. {quotaWall.upgrade ?? ''} The remaining rows are still here — nothing was lost.
              </p>
              <Link
                href={quotaWall.upgradeHref || '/pricing'}
                className="self-start sm:self-auto flex-shrink-0 text-xs font-bold px-3 py-1.5 bg-amber-500 text-black rounded-xl hover:opacity-80 transition-all"
              >
                See plans →
              </Link>
            </div>
          )}

          {/* POST ROWS */}
          <div className="space-y-3 mb-4">
            {posts.map((post, index) => {
              const charLimit = getCharLimit(post.platforms)
              const charOver  = charLimit !== null && post.content.length > charLimit
              const charWarn  = charLimit !== null && post.content.length > charLimit * 0.9 && !charOver

              return (
                <div key={post.id}
                  className={`bg-surface border-2 rounded-2xl p-4 transition-all ${
                    post.status === 'saved'  ? 'border-green-200 opacity-70' :
                    post.status === 'error'  ? 'border-red-200' :
                    'border-theme hover:border-gray-300'
                  }`}>

                  {/* ROW CONTROLS */}
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2 mb-3">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-gray-400 dark:text-gray-500 w-5 flex items-center justify-center flex-shrink-0">
                        {post.status === 'saved' ? <CheckCircle2 size={14} className="text-green-600" strokeWidth={2} /> : post.status === 'error' ? <XCircle size={14} className="text-red-500" strokeWidth={2} /> : index + 1}
                      </span>
                      <input type="date" value={post.date}
                        min={today} max={maxScheduleDate}
                        onChange={e => handleDateChange(post.id, e.target.value)}
                        style={{ fontSize: '16px' }}
                        className={`px-2.5 py-2.5 border rounded-xl focus:outline-none font-semibold bg-white dark:bg-gray-800 dark:text-gray-100 ${
                          post.date && (post.date < today || post.date > maxScheduleDate)
                            ? 'border-red-300 text-red-500'
                            : 'border-gray-200 dark:border-gray-600 focus:border-gray-400'
                        }`} />
                      <input type="time" value={post.time}
                        onChange={e => updatePost(post.id, 'time', e.target.value)}
                        style={{ fontSize: '16px' }}
                        className="px-2.5 py-2.5 border border-gray-200 dark:border-gray-600 rounded-xl focus:outline-none bg-white dark:bg-gray-800 dark:text-gray-100 font-semibold" />
                      <button onClick={() => removeRow(post.id)}
                        disabled={posts.length <= 1}
                        className="text-xs text-gray-300 hover:text-red-400 transition-all disabled:opacity-20 flex-shrink-0 ml-auto sm:ml-0">
                        <CloseIcon size={14} strokeWidth={2} />
                      </button>
                    </div>

                    {/* PLATFORM TOGGLES */}
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {LIVE_PLATFORMS.map(p => (
                        <button key={p.id}
                          onClick={() => togglePostPlatform(post.id, p.id)}
                          className={`flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold border transition-all ${
                            post.platforms.includes(p.id)
                              ? 'bg-black text-white border-black'
                              : 'border-gray-200 dark:border-gray-600 text-gray-400 dark:text-gray-500 hover:border-gray-400'
                          }`}
                          title={p.label}>
                          <PlatformGlyph id={p.id} size={13} />
                          <span className="hidden md:inline">{p.label}</span>
                        </button>
                      ))}
                      {COMING_SOON_PLATFORMS.slice(0, 3).map(p => (
                        <span key={p.id}
                          className="opacity-20 cursor-not-allowed"
                          title={`${p.label}: not open yet`}>
                          <PlatformGlyph id={p.id} size={16} />
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* CONTENT */}
                  <textarea
                    value={post.content}
                    onChange={e => updatePost(post.id, 'content', e.target.value)}
                    placeholder={`Post ${index + 1} content... Use [brackets] for fill-in sections`}
                    rows={3}
                    disabled={post.status === 'saved'}
                    className={`w-full px-3 py-2.5 text-sm border rounded-xl focus:outline-none resize-none bg-gray-50 dark:bg-gray-800 dark:text-gray-100 disabled:opacity-60 transition-all ${
                      charOver
                        ? 'border-red-300 focus:border-red-400'
                        : charWarn
                        ? 'border-yellow-300 focus:border-yellow-400'
                        : 'border-gray-100 dark:border-gray-700 focus:border-gray-300'
                    }`}
                  />

                  {/* MEDIA ATTACHMENT */}
                  {post.status !== 'saved' && (
                    <div className="mt-2">
                      {post.mediaUrl ? (
                        <div className="flex items-center gap-2">
                          {post.mediaType === 'image' ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={post.mediaUrl} alt="attached" className="h-12 w-12 object-cover rounded-lg border border-gray-200 dark:border-gray-600" />
                          ) : (
                            <div className="h-12 w-12 rounded-lg border border-gray-200 dark:border-gray-600 flex items-center justify-center bg-gray-50 dark:bg-gray-800">
                              <Video className="w-5 h-5 text-gray-400" strokeWidth={1.5} />
                            </div>
                          )}
                          <span className="text-xs text-gray-400 truncate max-w-[120px]">
                            {post.mediaType === 'video' ? 'Video attached' : 'Image attached'}
                          </span>
                          <button
                            onClick={() => removeMedia(post.id)}
                            className="text-xs text-red-400 hover:text-red-600 font-semibold ml-1">
                            Remove
                          </button>
                        </div>
                      ) : (
                        <>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/gif,image/webp,video/mp4,video/quicktime,video/webm"
                            className="hidden"
                            ref={el => { fileInputRefs.current[post.id] = el }}
                            onChange={e => {
                              const file = e.target.files?.[0]
                              if (file) handleMediaSelect(post.id, file)
                            }}
                          />
                          <button
                            onClick={() => fileInputRefs.current[post.id]?.click()}
                            disabled={post.mediaUploading}
                            className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl border border-dashed border-gray-200 dark:border-gray-600 text-gray-400 dark:text-gray-500 hover:border-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-all disabled:opacity-50">
                            {post.mediaUploading
                              ? <><Loader2 size={13} strokeWidth={2} className="animate-spin" /> Uploading…</>
                              : <><Paperclip size={13} strokeWidth={2} /> Attach media</>}
                          </button>
                        </>
                      )}
                    </div>
                  )}

                  {/* CHAR COUNT + ERROR */}
                  {post.status === 'error' && post.error && (
                    <p className="text-xs text-red-500 mt-1.5 font-semibold inline-flex items-center gap-1.5"><AlertTriangle size={12} strokeWidth={2} /> {post.error}</p>
                  )}
                  <div className="flex items-center justify-between mt-1.5">
                    <p className="text-xs text-gray-400 dark:text-gray-500">
                      {post.platforms.length} platform{post.platforms.length !== 1 ? 's' : ''}
                    </p>
                    <p className={`text-xs font-semibold ${
                      charOver ? 'text-red-500' : charWarn ? 'text-yellow-500' : 'text-gray-400 dark:text-gray-500'
                    }`}>
                      {post.content.length}
                      {charLimit !== null && ` / ${charLimit}`}
                      {charOver && ` — over limit`}
                    </p>
                  </div>
                </div>
              )
            })}
          </div>

          {/* ADD ROW BUTTON */}
          <div className="flex justify-center mb-4">
            <button onClick={addRow} disabled={atRowLimit}
              className="flex items-center gap-2 text-sm font-bold px-6 py-3 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-2xl hover:border-gray-500 dark:hover:border-gray-400 transition-all text-gray-500 dark:text-gray-400 hover:text-black dark:hover:text-white disabled:opacity-40 disabled:cursor-not-allowed group">
              <span className="text-lg leading-none group-hover:scale-110 transition-transform">+</span>
              <span>{atRowLimit ? `Limit reached (${maxRows})` : 'Add another post'}</span>
              {atRowLimit && plan !== 'agency' && (
                <Link href="/settings?tab=Plan" onClick={e => e.stopPropagation()}
                  className="text-xs font-bold underline text-black dark:text-white ml-1">
                  Upgrade →
                </Link>
              )}
            </button>
          </div>

          {/* SAVE */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-end gap-3">
            <p className="text-xs text-gray-400 dark:text-gray-500">{readyCount} post{readyCount !== 1 ? 's' : ''} ready</p>
            {savedPosts > 0 && (
              <button onClick={clearSaved}
                className="text-xs font-bold px-4 py-2.5 border border-gray-200 dark:border-gray-600 rounded-xl hover:border-gray-400 transition-all">
                Clear saved ({savedPosts})
              </button>
            )}
            <button onClick={handleSaveAll}
              disabled={saving || readyCount === 0}
              className="bg-black text-white text-sm font-bold px-8 py-3 rounded-2xl hover:opacity-80 transition-all disabled:opacity-40">
              {saving ? 'Scheduling...' : `Schedule ${readyCount > 0 ? readyCount : ''} Post${readyCount !== 1 ? 's' : ''} →`}
            </button>
          </div>

          {/* TIPS */}
          <div className="mt-8 bg-surface border border-theme rounded-2xl p-5">
            <p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wide mb-3 inline-flex items-center gap-1.5"><Lightbulb size={13} strokeWidth={2} /> Tips</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { Icon: CalendarDays, tip: 'Pick a day of week (Mon–Sun) then click "Auto-fill" to schedule all posts on that recurring day.' },
                { Icon: Zap, tip: 'Set defaults at the top then click "Apply to All" to update every row at once.' },
                { Icon: null, label: '[ ]', tip: 'Use [brackets] in content as fill-in-the-blank placeholders for easy editing.' },
                { Icon: Paperclip, tip: 'Attach an image or video per post — uploaded securely to your media library.' },
              ].map(item => (
                <div key={item.tip} className="flex items-start gap-2">
                  <span className="flex-shrink-0 font-bold text-gray-500 dark:text-gray-400 mt-0.5">
                    {item.Icon ? <item.Icon size={14} strokeWidth={2} /> : item.label}
                  </span>
                  <p className="text-xs text-gray-400 dark:text-gray-500 leading-relaxed">{item.tip}</p>
                </div>
              ))}
            </div>
          </div>

        </div>
      </div>

      {toast && (
        <div
          style={{ bottom: 'max(1.5rem, env(safe-area-inset-bottom))' }}
          className={`fixed right-6 z-50 px-5 py-3 rounded-2xl text-sm font-semibold shadow-lg flex items-center gap-2 ${
            toast.type === 'success' ? 'bg-black text-white' : 'bg-red-500 text-white'
          }`}>
          {toast.type === 'success' ? <CheckCircle2 className="w-4 h-4" strokeWidth={2} /> : <XCircle className="w-4 h-4" strokeWidth={2} />} {toast.message}
        </div>
      )}
    </div>
  )
}
