'use client'
import { useEffect, useRef, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { markActivated } from '@/lib/activation'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import Sidebar from '@/components/Sidebar'
import { useWorkspace, PLAN_CONFIG } from '@/contexts/WorkspaceContext'
import { useI18n } from '@/contexts/I18nContext'
import BlueskyConnectModal from '@/components/BlueskyConnectModal'
import TelegramConnectModal from '@/components/TelegramConnectModal'
import MastodonConnectModal from '@/components/MastodonConnectModal'
import { track, trackOnce } from '@/lib/analytics'
import { DISCORD_NEEDS_SERVER, DISCORD_CREATE_SERVER_URL } from '@/lib/discord-connect'
import { composeWithStarterHref } from '@/lib/starter-post'
import StarterDraftBuilder from '@/components/StarterDraftBuilder'
import { isLegacyDiscordAccount } from '@/lib/discord-accounts'
import PlatformIcon, { hasPlatformIcon } from '@/components/landing/PlatformIcon'
import { Building2, CheckCircle2, Plug, Rocket, Smartphone, Unlock, Zap } from 'lucide-react'
import { YOUTUBE_DISCONNECT_NOTE } from '@/lib/youtube'
import { connectErrorMessage } from '@/lib/connect-errors'
import { noteConnectLeft, takeConnectLeft } from '@/lib/connect-left'
import { readTelegramDraft } from '@/lib/telegram-setup'
import { clearSetupReturnCookie, readSetupReturnCookie } from '@/lib/setup-state'
import { X_BOOSTER_HREF, X_NEEDS_PRO_OR_BOOSTER, canPostToX } from '@/lib/x-posting'
import { YOUTUBE_UPLOADS_PER_DAY, YOUTUBE_UPLOADS_PER_MONTH } from '@/lib/youtube-limits'
import { rememberConnectWorkspace } from '@/lib/pending-workspace'
import { pairSuggestion } from '@/lib/pair-platform'

// Built and working, waiting on Meta App Review (see lib/meta.ts).
const META_PLATFORMS = ['instagram', 'facebook', 'threads']
const META_CONNECT_OPEN = process.env.NEXT_PUBLIC_META_CONNECT_OPEN === 'true'
// Open to everyone since Dec 4, 2026, once this is set (see lib/youtube.ts).
const YOUTUBE_CONNECT_OPEN = process.env.NEXT_PUBLIC_YOUTUBE_CONNECT_OPEN === 'true'

function PlatformGlyph({ id, size = 20, className = '' }: { id: string; size?: number; className?: string }) {
  if (!hasPlatformIcon(id)) return <Plug size={size} className={className} strokeWidth={1.75} />
  return <PlatformIcon name={id} size={size} className={className} />
}

type Account = {
  id: string
  platform: string
  account_name: string
  profile_image_url: string
  created_at: string
  is_active: boolean
  metadata?: unknown
  /** Only set for platforms whose tokens lapse with no refresh (LinkedIn). */
  expires_at?: string | null
}

type PlatformStatus = 'live' | 'coming_soon' | 'planned'

const PLATFORM_META: Record<string, {
  color: string
  label: string
  status: PlatformStatus
  statusNote?: string
}> = {
  discord:   { color: 'bg-indigo-50 border-indigo-200', label: 'Discord',     status: 'live'        },
  bluesky:   { color: 'bg-sky-50 border-sky-200',       label: 'Bluesky',     status: 'live'        },
  telegram:  { color: 'bg-sky-50 border-sky-200',       label: 'Telegram',    status: 'live'        },
  mastodon:  { color: 'bg-purple-50 border-purple-200', label: 'Mastodon',    status: 'live'        },
  linkedin:  { color: 'bg-blue-50 border-blue-200',     label: 'LinkedIn',    status: 'live' },
  youtube:   { color: 'bg-red-50 border-red-200',       label: 'YouTube',     status: 'coming_soon', statusNote: 'Not open yet' },
  pinterest: { color: 'bg-red-50 border-red-200',       label: 'Pinterest',   status: 'planned',     statusNote: 'Pinterest declined our application' },
  reddit:    { color: 'bg-orange-50 border-orange-200', label: 'Reddit',      status: 'planned',     statusNote: 'Reddit declined our application' },
  instagram: { color: 'bg-pink-50 border-pink-200',     label: 'Instagram',   status: 'coming_soon', statusNote: 'Built, waiting on Meta app review'          },
  facebook:  { color: 'bg-blue-50 border-blue-200',     label: 'Facebook',    status: 'coming_soon', statusNote: 'Pages. Built, waiting on Meta app review'   },
  tiktok:    { color: 'bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700',     label: 'TikTok',      status: 'live'                                                          },
  threads:   { color: 'bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700',     label: 'Threads',     status: 'coming_soon', statusNote: 'Built, waiting on Meta app review'          },
  twitter:   { color: 'bg-sky-50 border-sky-200',       label: 'X / Twitter', status: 'live'                                       },
  snapchat:  { color: 'bg-yellow-50 border-yellow-200', label: 'Snapchat',    status: 'planned',     statusNote: 'Planned integration'              },
  lemon8:    { color: 'bg-yellow-50 border-yellow-200', label: 'Lemon8',      status: 'planned',     statusNote: 'Planned integration'              },
  bereal:    { color: 'bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700',     label: 'BeReal',      status: 'planned',     statusNote: 'Planned integration'              },
}

const ALL_PLATFORMS         = Object.keys(PLATFORM_META)
const LIVE_PLATFORMS        = ALL_PLATFORMS.filter(p => PLATFORM_META[p].status === 'live')
const COMING_SOON_PLATFORMS = ALL_PLATFORMS.filter(p => PLATFORM_META[p].status === 'coming_soon')
const PLANNED_PLATFORMS     = ALL_PLATFORMS.filter(p => PLATFORM_META[p].status === 'planned')
// Connecting these two is only half the job — they also need a channel or chat
// to post into, stored in `post_destinations`. Kept in sync with the list of
// the same name in app/compose/page.tsx.
const DESTINATION_PLATFORMS = ['discord', 'telegram']

function PlatformCard({
  platform, connectable, accountsPerPlatform, accountsByPlatform, connectingPlatform, onConnect,
}: {
  platform: string
  connectable: boolean
  accountsPerPlatform: number
  accountsByPlatform: Record<string, Account[]>
  connectingPlatform: string | null
  onConnect: (platform: string) => void
}) {
  const { t } = useI18n()
  const meta = PLATFORM_META[platform]
  const isConnecting = connectingPlatform === platform
  // A login-only Discord connection cannot post and is not counted: it would
  // otherwise show "Upgrade" to a free user whose one slot it is using.
  const platformCount = (accountsByPlatform[platform] || []).filter(a => !isLegacyDiscordAccount(a)).length
  const atLimit = platformCount >= accountsPerPlatform
  const isConnected = platformCount > 0
  // Which accounts these are, one press away: the count alone left people
  // guessing which handle a card held (Dec 13, 2026).
  const [showAccounts, setShowAccounts] = useState(false)
  const cardAccounts = (accountsByPlatform[platform] || []).filter(a => !isLegacyDiscordAccount(a))

  if (!connectable) {
    return (
      <div className="flex items-center gap-3 p-4 bg-surface border border-theme rounded-2xl opacity-60">
        <div className="w-10 h-10 rounded-xl bg-gray-50 dark:bg-gray-800 flex items-center justify-center flex-shrink-0">
          <PlatformGlyph id={platform} size={20} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-gray-600 dark:text-gray-300">{meta.label}</p>
          <p className="text-xs text-gray-400 truncate">{meta.statusNote}</p>
        </div>
        <span className={`text-xs font-semibold px-2.5 py-1 rounded-full flex-shrink-0 ${
          meta.status === 'coming_soon' ? 'bg-blue-50 text-blue-500' : 'bg-gray-100 dark:bg-gray-800 text-gray-400 dark:text-gray-500'
        }`}>
          {meta.status === 'coming_soon' ? 'Soon' : 'Planned'}
        </span>
      </div>
    )
  }

  return (
    <div className={`flex flex-col gap-2 p-4 bg-surface border rounded-2xl transition-all ${
      atLimit ? 'border-theme opacity-60' : 'border-theme hover:border-gray-300'
    }`}>
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-gray-50 dark:bg-gray-800 flex items-center justify-center flex-shrink-0">
          <PlatformGlyph id={platform} size={20} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-sm font-semibold">{meta.label}</p>
            {isConnected && (
              <span className="text-xs font-semibold px-2 py-0.5 bg-green-100 text-green-700 rounded-full">
                {t('app_accounts.connected')}
              </span>
            )}
          </div>
          {platformCount > 0 ? (
            <button
              type="button"
              onClick={() => setShowAccounts(v => !v)}
              aria-expanded={showAccounts}
              className="text-xs text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 underline-offset-2 hover:underline"
            >
              {platformCount}/{accountsPerPlatform} connected {showAccounts ? '▴' : '▾'}
            </button>
          ) : (
            <p className="text-xs text-gray-400">Not connected</p>
          )}
        </div>
        {atLimit ? (
          <Link href="/pricing"
            className="text-xs font-semibold px-3 py-1.5 bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 rounded-xl hover:bg-gray-200 transition-all flex-shrink-0">
            Upgrade
          </Link>
        ) : (
          <button
            onClick={() => onConnect(platform)}
            disabled={isConnecting}
            className="text-xs font-semibold px-3 py-2.5 min-h-[44px] bg-black text-white rounded-xl hover:opacity-80 transition-all disabled:opacity-50 flex-shrink-0">
            {isConnecting ? t('app_common.loading') : isConnected ? '+ Add' : t('app_accounts.connect')}
          </button>
        )}
      </div>
      {showAccounts && cardAccounts.length > 0 && (
        <ul className="pl-1 space-y-1">
          {cardAccounts.map(a => (
            <li key={a.id} className="text-xs text-gray-600 dark:text-gray-300 flex items-center gap-1.5 min-w-0">
              <span className="w-1.5 h-1.5 rounded-full bg-green-500 flex-shrink-0" />
              <span className="truncate">{a.account_name || 'Unnamed account'}</span>
            </li>
          ))}
        </ul>
      )}
      {platform === 'twitter' && !atLimit && (
        <p className="text-xs text-gray-400 leading-relaxed pl-1">
          Each X account can belong to one SocialMate account. After you disconnect it, only you can reconnect it for 45 days. This protects against abuse.
        </p>
      )}
      {platform === 'tiktok' && !atLimit && (
        <p className="text-xs text-gray-400 leading-relaxed pl-1">
          Videos only. Post and schedule them from Video Studio.
        </p>
      )}
      {platform === 'youtube' && !atLimit && (
        <p className="text-xs text-gray-400 leading-relaxed pl-1">
          Videos only: every post needs an MP4 or MOV. SocialMate sends up to {YOUTUBE_UPLOADS_PER_DAY} a day and {YOUTUBE_UPLOADS_PER_MONTH} a month per account.
        </p>
      )}
      {platform === 'instagram' && !atLimit && (
        <p className="text-xs text-gray-400 leading-relaxed pl-1">
          Business or Creator accounts. Every post needs a JPG photo or a video.
        </p>
      )}
      {platform === 'facebook' && !atLimit && (
        <p className="text-xs text-gray-400 leading-relaxed pl-1">
          Posts to Facebook Pages you manage. Each Page counts as one account.
        </p>
      )}
      {platform === 'threads' && !atLimit && (
        <p className="text-xs text-gray-400 leading-relaxed pl-1">
          Text up to 500 characters, with photos or a video if you like.
        </p>
      )}
    </div>
  )
}

function AccountsInner() {
  const [accounts, setAccounts] = useState<Account[]>([])
  const [loading, setLoading] = useState(true)
  // "Add a second platform" card, hidden once dismissed on this device.
  const [pairDismissed, setPairDismissed] = useState(true)
  useEffect(() => { setPairDismissed(localStorage.getItem('sm_pair_dismissed') === '1') }, [])
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null)
  // The platform they just finished connecting, if they arrived from a callback.
  // Held in state rather than shown as a toast, because the toast cleared itself
  // after three seconds and left the page with no next step at all. Sixteen
  // external accounts connected a platform; none of them ever created a post.
  const [justConnected, setJustConnected] = useState<string | null>(null)
  // A draft already written and waiting for somewhere to go, usually the
  // starter post from onboarding. Ten outside accounts held one with nothing
  // connected (Oct 22); connecting used to offer them a new starter instead.
  const [waitingDraftId, setWaitingDraftId] = useState<string | null>(null)
  // Discord and Telegram need a second step after the account connects: a
  // channel to post into. Measured 2026-09-01: six external accounts had
  // connected Discord and `post_destinations` held three rows in total, so
  // none of them could have posted anywhere. This page never linked to
  // destinations at all, so there was no way to find out.
  const [destinationPlatforms, setDestinationPlatforms] = useState<Set<string>>(new Set())

  // The Discord channel picker. Choosing where posts go used to mean leaving
  // for /accounts/destinations and hand-building a webhook inside Discord —
  // Settings, Integrations, Webhooks, New Webhook, copy, come back, paste. Of
  // the seven external accounts that connected Discord, none ever finished it.
  // With the bot in the server we can just list the channels and let them pick.
  const [dcChannels, setDcChannels] = useState<{ id: string; name: string }[] | null>(null)
  const [dcChannelsError, setDcChannelsError] = useState<string | null>(null)
  const [dcPicked, setDcPicked] = useState('')
  const [dcSaving, setDcSaving] = useState(false)
  const [connectingPlatform, setConnectingPlatform] = useState<string | null>(null)
  const [confirmDisconnect, setConfirmDisconnect] = useState<string | null>(null)
  const [disconnecting, setDisconnecting] = useState<string | null>(null)
  const [showDiscordModal, setShowDiscordModal] = useState(false)
  const [showBlueskyModal, setShowBlueskyModal] = useState(false)
  const [showTelegramModal, setShowTelegramModal] = useState(false)
  const [userId, setUserId] = useState<string | null>(null)
  const [showMastodonModal, setShowMastodonModal] = useState(false)
  const [twitterQuota, setTwitterQuota] = useState<{ used: number; limit: number; plan: string; boosterBalance?: number } | null>(null)
  // Only used to show platforms still waiting on their own review (Meta for
  // Instagram/Facebook/Threads, Google for YouTube) to the admin and to the
  // reviewer test logins. The server makes the same call the connect routes do
  // (lib/review-access.ts), so a shown button always works.
  const [reviewAccess, setReviewAccess] = useState({ meta: false, youtube: false })
  useEffect(() => {
    if (META_CONNECT_OPEN && YOUTUBE_CONNECT_OPEN) return
    fetch('/api/accounts/review-access')
      .then(r => (r.ok ? r.json() : { meta: false, youtube: false }))
      .then(d => setReviewAccess({ meta: d?.meta === true, youtube: d?.youtube === true }))
      .catch(err => {
        console.warn('[accounts] review access check failed:', err)
        setReviewAccess({ meta: false, youtube: false })
      })
  }, [])
  const router = useRouter()
  const { plan, activeWorkspace } = useWorkspace()
  // The scope the account list is read for: a client workspace's id, or null
  // for the personal one. activeWorkspace starts null and resolves a moment
  // later, which used to re-run the load below with the same answer, so every
  // visit read the accounts, the destinations and the X quota twice.
  const scopeId = activeWorkspace && !activeWorkspace.is_personal ? activeWorkspace.id : null
  const { t } = useI18n()

  const planConfig = PLAN_CONFIG[plan as keyof typeof PLAN_CONFIG]
  const accountsPerPlatform = planConfig.accountsPerPlatform

  const showToast = (message: string, type: 'success' | 'error') => {
    setToast({ message, type })
    setTimeout(() => setToast(null), 3000)
  }

  useEffect(() => {
    // TikTok takes video, so a text draft is not its next step.
    if (!justConnected || justConnected === 'tiktok') { setWaitingDraftId(null); return }
    let cancelled = false
    ;(async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      const { data, error } = await supabase
        .from('posts')
        .select('id')
        .eq('user_id', user.id)
        .eq('status', 'draft')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle()
      if (error) { console.warn('[accounts] waiting draft lookup failed:', error.message); return }
      if (!cancelled) setWaitingDraftId(data?.id ?? null)
    })()
    return () => { cancelled = true }
  }, [justConnected])

  const refreshAccounts = async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    let q = supabase
      .from('connected_accounts')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
    if (activeWorkspace && !activeWorkspace.is_personal) {
      q = q.eq('workspace_id', activeWorkspace.id) as typeof q
    } else {
      q = q.is('workspace_id', null) as typeof q
    }
    const { data } = await q
    setAccounts(data || [])
  }

  // Read once, from the address bar, on arrival. Every connect callback lands
  // here with a full page load, so there is nothing to re-read later. This was
  // useSearchParams(), which made Next send this whole page as a bare spinner
  // until all of its JavaScript had run (Nov 20, 2026: the page scored 55 on
  // phones); reading it here lets the page itself come in the first HTML.
  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search)
    const success = searchParams.get('success')
    const error = searchParams.get('error')
    // Pressed Back on the platform's page: no callback ran, so nothing said so
    // (lib/connect-left.ts). Read on every arrival, so a finished connect clears it.
    const cameBack = (platform: string | null) => {
      if (!platform) return
      track('connect_failed', { platform, reason: 'came_back' })
      showToast(`${connectErrorMessage(`${platform}_came_back`)} Press Connect to try again.`, 'error')
    }
    const left = takeConnectLeft()
    if (!success && !error) cameBack(left)
    // The same, when the browser puts this page back as it was.
    const restored = (e: PageTransitionEvent) => { if (e.persisted) cameBack(takeConnectLeft()) }
    window.addEventListener('pageshow', restored)
    const cleanup = () => window.removeEventListener('pageshow', restored)
    // Every OAuth callback redirects back here as `<platform>_connected` or
    // `<platform>_<reason>`, so both outcomes can be recorded in one place
    // instead of editing eight server routes.
    if (success?.endsWith('_connected')) {
      const platform = success.replace(/_connected$/, '')
      track('connect_succeeded', { platform })
      // This is where every OAuth connect actually ends up — in a new tab, on
      // this page. If the account is not marked activated here it never is,
      // because the onboarding tab that would have done it is behind this one
      // and nobody goes back to it.
      const activated = markActivated()
      // TikTok goes on to Video Studio, because uploading a video is the only
      // next step it has. Its "Open Video Studio" card on this page was
      // skipped by half of the people who connected TikTok from Oct 15 to 23.
      // Recorded and activated first, which is why the callback still lands here.
      if (platform === 'tiktok') {
        void activated.finally(() => router.replace('/tiktok/studio?connected=1'))
        return cleanup
      }
      void activated
      setJustConnected(platform)
    } else if (error) {
      const [platform, ...rest] = error.split('_')
      track('connect_failed', { platform, reason: rest.join('_') || error })
    }
    // Strip the outcome params once they have been recorded. Without this a
    // reload of /accounts?success=tiktok_connected fired connect_succeeded again
    // (34 success events from 18 TikTok users), inflating the funnel.
    if (success || error) {
      const cleaned = new URL(window.location.href)
      ;['success', 'error', 'limit', 'plan', 'until'].forEach(k => cleaned.searchParams.delete(k))
      // `searchParams` above was read before this, so the plan-limit toast
      // below still has the values it needs.
      window.history.replaceState(null, '', cleaned.pathname + cleaned.search)
    }
    if (success === 'discord_connected')   showToast('Discord connected successfully!', 'success')
    if (success === 'mastodon_connected')  showToast('Mastodon connected successfully!', 'success')
    if (success === 'pinterest_connected') showToast('Pinterest connected successfully!', 'success')
    if (success === 'tiktok_connected')    showToast('TikTok connected successfully!', 'success')
    if (success === 'linkedin_connected')  showToast('LinkedIn connected successfully!', 'success')
    if (success === 'twitter_connected')   showToast('X (Twitter) connected successfully!', 'success')
    if (success === 'youtube_connected')   showToast('YouTube connected successfully!', 'success')
    if (success === 'instagram_connected') showToast('Instagram connected successfully!', 'success')
    if (success === 'threads_connected')   showToast('Threads connected successfully!', 'success')
    if (success === 'facebook_connected')  showToast('Facebook Page connected successfully!', 'success')
    // Every refusal gets a message, the plan cap included (the callbacks all
    // enforce it server-side and redirect as `<platform>_plan_limit`).
    if (error) {
      showToast(connectErrorMessage(error, {
        until: searchParams.get('until'),
        limit: searchParams.get('limit'),
        plan:  searchParams.get('plan'),
      }), 'error')
    }
    return cleanup
  }, [router])

  // Record the view exactly once per mount.
  //
  // This used to live inside the data effect below, which depends on
  // `activeWorkspace`. That resolves from null to a value on first load, so the
  // effect re-ran and every single visit was recorded as two views (three on a
  // first-ever visit, counting the once-only variant). The distinct-user counts
  // on /admin/funnel were unaffected — they dedupe by user_id — but the raw
  // fire counts, which exist to answer "how often do they come back", were
  // roughly double. A ref rather than an empty dep array, because the router
  // guard below still needs the real deps.
  // Loaded lazily, and only when it can actually be acted on: a connected
  // Discord with no channel chosen yet.
  const needsDiscordChannel =
    accounts.some(a => a.platform === 'discord' && !isLegacyDiscordAccount(a)) && !destinationPlatforms.has('discord')

  useEffect(() => {
    if (!needsDiscordChannel || dcChannels || dcChannelsError) return
    fetch('/api/accounts/discord/channels')
      .then(async r => {
        const j = await r.json().catch(() => ({}))
        if (!r.ok) throw new Error(j.message || j.error || 'Could not load your channels.')
        return j
      })
      .then((j: { channels: { id: string; name: string }[] }) => {
        setDcChannels(j.channels ?? [])
        if ((j.channels ?? []).length === 1) setDcPicked(j.channels[0].id)
      })
      .catch((e: Error) => setDcChannelsError(e.message))
  }, [needsDiscordChannel, dcChannels, dcChannelsError])

  const saveDiscordChannel = async (channelId: string) => {
    const chan = dcChannels?.find(c => c.id === channelId)
    if (!chan) return
    setDcSaving(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { setDcSaving(false); router.push('/login'); return }

    const { error } = await supabase.from('post_destinations').insert({
      user_id: user.id,
      platform: 'discord',
      label: '#' + chan.name,
      // A channel id, not a webhook URL. The publisher tells them apart by
      // shape and keeps posting through existing webhooks unchanged.
      destination_id: chan.id,
      webhook_url: null,
      workspace_id: activeWorkspace && !activeWorkspace.is_personal ? activeWorkspace.id : null,
    })
    setDcSaving(false)

    if (error) {
      console.warn('[accounts] saving discord channel failed', error)
      showToast('Could not save that channel — please try again', 'error')
      return
    }
    setDestinationPlatforms(prev => new Set(prev).add('discord'))
    showToast('Posting to #' + chan.name, 'success')
    // Setup sent them here to connect Discord; picking the channel was the last
    // thing left, so take them back to where they were (lib/setup-state.ts).
    if (readSetupReturnCookie(document.cookie) === 'discord') {
      clearSetupReturnCookie()
      window.location.assign('/onboarding?connected=discord')
    }
  }

  const viewTracked = useRef(false)
  useEffect(() => {
    if (viewTracked.current) return
    viewTracked.current = true
    // Repeatable, plus a once-ever variant: "how many accounts ever reached
    // this screen" and "how often do they come back" are different questions
    // and both matter here.
    track('connect_screen_viewed')
    trackOnce('connect_screen_viewed')
  }, [])

  useEffect(() => {
    let cancelled = false
    const getData = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (cancelled) return
      if (!user) { router.push('/login'); return }
      setUserId(user.id)
      // The phone reloaded this page while they were in Telegram.
      if (readTelegramDraft(user.id, scopeId)) setShowTelegramModal(true)
      let q = supabase
        .from('connected_accounts')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
      q = (scopeId ? q.eq('workspace_id', scopeId) : q.is('workspace_id', null)) as typeof q
      let dq = supabase
        .from('post_destinations')
        .select('platform')
        .eq('user_id', user.id)
      dq = (scopeId ? dq.eq('workspace_id', scopeId) : dq.is('workspace_id', null)) as typeof dq
      // Both at once: neither needs the other's answer.
      const [{ data, error }, { data: destRows, error: destErr }] = await Promise.all([q, dq])
      if (cancelled) return
      if (error) console.warn('[accounts] accounts lookup failed', error)
      if (destErr) console.warn('[accounts] destinations lookup failed', destErr)
      setAccounts(data || [])
      setDestinationPlatforms(new Set((destRows || []).map((d: { platform: string }) => d.platform)))
      setLoading(false)

      // Fetch Twitter quota if Twitter is connected
      const twitterConnected = (data || []).some((a: Account) => a.platform === 'twitter')
      if (twitterConnected) {
        fetch('/api/accounts/twitter/quota')
          .then(r => r.json())
          .then(d => { if (!cancelled && !d.error) setTwitterQuota(d) })
          .catch(() => {})
      }
    }
    getData()
    return () => { cancelled = true }
  }, [router, scopeId])

  // Setup's last step links to #needs-channel-…, which only exists once the
  // list has loaded, so scroll to it then.
  useEffect(() => {
    const hash = window.location.hash
    if (loading || !hash.startsWith('#needs-channel-')) return
    document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'center' })
  }, [loading])

  const handleDisconnect = async (id: string, platform: string) => {
    setDisconnecting(id)

    if (platform === 'twitter') {
      // Use the API route so the jail registry is updated
      const res = await fetch('/api/accounts/twitter/disconnect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accountId: id }),
      })
      if (!res.ok) {
        showToast('Failed to disconnect X account — please try again', 'error')
        setDisconnecting(null)
        return
      }
    } else if (platform === 'youtube') {
      // The route also removes SocialMate's access in the person's Google
      // Account, as YouTube's policies expect of a disconnect. This used to
      // delete the row from here, and the route went unused (Nov 28, 2026).
      const res = await fetch('/api/accounts/youtube/disconnect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accountId: id }),
      })
      if (!res.ok) {
        showToast('Could not disconnect YouTube. Please try again.', 'error')
        setDisconnecting(null)
        return
      }
    } else {
      // The error was discarded, so a failed delete still said "disconnected".
      const { error } = await supabase.from('connected_accounts').delete().eq('id', id)
      if (error) {
        console.warn('[accounts] disconnect failed:', error.message)
        showToast(`Could not disconnect ${PLATFORM_META[platform]?.label || platform}. Please try again.`, 'error')
        setDisconnecting(null)
        return
      }
    }

    setAccounts(prev => prev.filter(a => a.id !== id))
    setConfirmDisconnect(null)
    setDisconnecting(null)
    showToast(`${PLATFORM_META[platform]?.label || platform} disconnected`, 'success')
  }

  const handleConnect = (platform: string) => {
    track('connect_clicked', { platform })
    const platformAccounts = accounts.filter(a => a.platform === platform && !isLegacyDiscordAccount(a))
    if (platformAccounts.length >= accountsPerPlatform) {
      // Hitting the per-platform cap is a real drop reason and looks identical
      // to abandoning unless it is recorded separately.
      track('connect_failed', { platform, reason: 'plan_limit' })
      showToast(`Your ${planConfig.label} plan allows ${accountsPerPlatform} account${accountsPerPlatform !== 1 ? 's' : ''} per platform`, 'error')
      return
    }
    // Every sign-in below comes back to a callback that reads this to save the
    // account in the workspace on screen (lib/pending-workspace.ts).
    rememberConnectWorkspace(activeWorkspace)
    if (platform === 'discord')   { setShowDiscordModal(true);  return }
    if (platform === 'bluesky')   { setShowBlueskyModal(true);  return }
    if (platform === 'telegram')  { setShowTelegramModal(true); return }
    if (platform === 'mastodon')  { setShowMastodonModal(true); return }
    if (platform === 'pinterest') { window.open('/api/accounts/pinterest/connect', '_blank'); return }
    if (platform === 'linkedin')  { window.open('/api/accounts/linkedin/connect', '_blank');  return }
    if (platform === 'youtube')   { window.open('/api/accounts/youtube/connect', '_blank');   return }
    if (platform === 'twitter')   { window.open('/api/accounts/twitter/connect', '_blank');   return }
    if (platform === 'instagram') { window.open('/api/accounts/instagram/connect', '_blank'); return }
    if (platform === 'facebook')  { window.open('/api/accounts/facebook/connect', '_blank');  return }
    if (platform === 'threads')   { window.open('/api/accounts/threads/connect', '_blank');   return }
    if (platform === 'tiktok')   { noteConnectLeft('tiktok'); window.location.href = '/api/tiktok/auth'; return }
    setConnectingPlatform(platform)
    showToast(`Connecting ${PLATFORM_META[platform]?.label || platform} isn't available.`, 'error')
    setTimeout(() => setConnectingPlatform(null), 2000)
  }

  const handleBlueskySuccess = async () => {
    track('connect_succeeded', { platform: 'bluesky' })
    void markActivated()
    setShowBlueskyModal(false)
    showToast('Bluesky connected successfully!', 'success')
    await refreshAccounts()
  }

  const handleTelegramSuccess = async (_username: string, channelSaved: boolean) => {
    track('connect_succeeded', { platform: 'telegram' })
    void markActivated()
    setShowTelegramModal(false)
    // refreshAccounts reads accounts only, so the new channel is noted here.
    if (channelSaved) setDestinationPlatforms(prev => new Set(prev).add('telegram'))
    showToast(channelSaved ? 'Telegram connected. Posts go to your channel.' : 'Telegram bot connected. Add a channel so posts have somewhere to go.', 'success')
    await refreshAccounts()
  }

  const accountsByPlatform = accounts.reduce((acc, account) => {
    if (!acc[account.platform]) acc[account.platform] = []
    acc[account.platform].push(account)
    return acc
  }, {} as Record<string, Account[]>)

  const connectedPlatforms = new Set(accounts.map(a => a.platform))
  const pair = loading || pairDismissed ? null : pairSuggestion(connectedPlatforms)

  // Instagram, Facebook and Threads are built but wait on Meta App Review: until
  // then Meta refuses anyone without a role on the app. So they show as
  // connectable only to the admin (who has that role), Meta's reviewers, anyone
  // who already connected one, or everyone once NEXT_PUBLIC_META_CONNECT_OPEN is
  // set after approval.
  const metaVisible = META_CONNECT_OPEN || reviewAccess.meta || accounts.some(a => META_PLATFORMS.includes(a.platform))
  // YouTube works the same way, with NEXT_PUBLIC_YOUTUBE_CONNECT_OPEN.
  const youtubeVisible = YOUTUBE_CONNECT_OPEN || reviewAccess.youtube || accounts.some(a => a.platform === 'youtube')
  const reviewOpen = [
    ...(metaVisible ? META_PLATFORMS : []),
    ...(youtubeVisible ? ['youtube'] : []),
  ]
  const livePlatforms = [...LIVE_PLATFORMS, ...reviewOpen]
  const comingSoonPlatforms = COMING_SOON_PLATFORMS.filter(p => !reviewOpen.includes(p))

  return (
    <div className="min-h-dvh bg-theme flex">
      <Sidebar />
      {/* On phones this column gets room for the fixed menu button from the
          `.md\:ml-56.p-4` rule in app/globals.css. */}
      <div className="md:ml-56 flex-1 min-w-0 p-4 md:p-8">
        <div className="max-w-5xl mx-auto">

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight">{t('app_accounts.title')}</h1>
              <p className="text-sm text-gray-400 mt-0.5">Connect and manage your social media accounts</p>
              <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                {activeWorkspace && !activeWorkspace.is_personal
                  ? `Showing accounts for workspace: ${activeWorkspace.name}. Switch to Personal workspace to manage personal accounts.`
                  : 'Showing your personal workspace accounts. Switch to a client workspace to manage that workspace\'s accounts.'}
              </p>
            </div>
            <div className="text-xs font-semibold text-gray-500 dark:text-gray-400 bg-surface border border-theme rounded-xl px-4 py-2.5 self-start sm:self-auto">
              {loading ? '…' : accounts.length} connected · {accountsPerPlatform} per platform on {planConfig.label}
            </div>
          </div>

          {pair && (
            <div className="mb-6 rounded-2xl px-5 py-4 border border-theme bg-surface flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold">Add {pair.label} too</p>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{pair.why} Free on every plan.</p>
              </div>
              <div className="flex gap-2 shrink-0">
                <button
                  onClick={() => { track('pair_suggestion_clicked', { platform: pair.platform }); handleConnect(pair.platform) }}
                  className="min-h-[44px] px-4 rounded-xl bg-black dark:bg-white text-white dark:text-black text-sm font-bold hover:opacity-80"
                >
                  Connect {pair.label}
                </button>
                <button
                  onClick={() => { localStorage.setItem('sm_pair_dismissed', '1'); setPairDismissed(true) }}
                  className="min-h-[44px] px-3 rounded-xl text-sm font-semibold text-gray-500 hover:text-gray-800 dark:hover:text-gray-200"
                >
                  Not now
                </button>
              </div>
            </div>
          )}

          {/* LinkedIn tokens last 60 days and cannot be refreshed, so the
              connection quietly dies on a fixed date. Say so while there is
              still time, and after it has happened. */}
          {accounts
            .filter(a => a.platform === 'linkedin' && a.expires_at &&
              new Date(a.expires_at).getTime() < Date.now() + 7 * 86_400_000)
            .map(a => {
              const msLeft = new Date(a.expires_at as string).getTime() - Date.now()
              const daysLeft = Math.ceil(msLeft / 86_400_000)
              const who = a.account_name ? ` (${a.account_name})` : ''
              return (
                <div key={a.id} className="mb-6 rounded-2xl px-5 py-4 border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-900/20 flex flex-col sm:flex-row sm:items-center gap-4">
                  <div className="flex-1">
                    <p className="text-sm font-bold text-amber-900 dark:text-amber-200">
                      {msLeft <= 0
                        ? `Your LinkedIn connection${who} has expired`
                        : `Your LinkedIn connection${who} expires ${daysLeft <= 1 ? 'tomorrow' : `in ${daysLeft} days`}`}
                    </p>
                    <p className="text-xs text-amber-800 dark:text-amber-300 mt-0.5">
                      LinkedIn only keeps a connection for 60 days. Reconnect now and scheduled posts keep going out.
                    </p>
                  </div>
                  <button
                    onClick={() => { rememberConnectWorkspace(activeWorkspace); window.open('/api/accounts/linkedin/connect', '_blank') }}
                    className="shrink-0 min-h-[44px] text-xs font-bold bg-amber-500 hover:bg-amber-400 text-black px-4 py-2.5 rounded-xl transition-all"
                  >
                    Reconnect LinkedIn
                  </button>
                </div>
              )
            })}

          {/* The step after connecting. This is the cliff: every external account
              that connected a platform stopped here, because the only
              acknowledgement was a toast that removed itself after three
              seconds. TikTok goes to its Studio because it takes video; every
              other live platform composes normally. */}
          {justConnected && (
            <div className="mb-6 rounded-2xl px-5 py-4 border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-900/20 flex flex-col sm:flex-row sm:items-center gap-4">
              {(() => {
                const needsChannel =
                  DESTINATION_PLATFORMS.includes(justConnected) &&
                  !destinationPlatforms.has(justConnected)
                // X is connectable on every plan, but posting takes Pro or a
                // booster pack, because X bills us per post. Without either,
                // Compose offers an upgrade link instead of X, so a free account
                // whose only connection is X cannot publish at all. Two external
                // accounts were sitting in exactly that state.
                const xNeedsPro = justConnected === 'twitter' && !canPostToX(plan, twitterQuota?.boosterBalance)
                const next =
                  xNeedsPro ? { href: '/pricing', cta: 'See Pro →',
                    sub: 'X charges per tweet, so posting to X needs Pro or an X Booster pack. Connecting a free platform like Bluesky, Mastodon or Discord gets you posting right now at no cost.' }
                  : justConnected === 'tiktok' ? { href: '/tiktok/studio', cta: 'Open Video Studio →',
                    sub: 'TikTok takes video — upload your first one in Video Studio.' }
                  : needsChannel ? {
                      // Discord picks its channel inline on the card below now.
                      // Telegram still needs a username typed in, so it keeps
                      // the trip to the destinations page.
                      href: justConnected === 'discord' ? '#needs-channel-discord' : '/accounts/destinations',
                      cta: justConnected === 'discord' ? 'Pick your channel ↓' : 'Choose a channel →',
                      sub: `Now pick the ${PLATFORM_META[justConnected]?.label || justConnected} channel to post into. Until you do, posts have nowhere to go.` }
                  : waitingDraftId ? { href: `/compose?draft=${waitingDraftId}`, cta: 'Open your draft →',
                    sub: `Your saved draft is ready. Open it, check it, and send it to ${PLATFORM_META[justConnected]?.label || justConnected}.` }
                  : { href: composeWithStarterHref(), cta: 'Open your first post →',
                    sub: 'We put a starter draft in the composer for you. Edit it, or replace it, and send it out.' }
                // Only where the next step is "write a post": the other branches
                // send people somewhere that is not the composer, and someone
                // with a draft waiting already has their post.
                const showBuilder = !xNeedsPro && justConnected !== 'tiktok' && !needsChannel && !waitingDraftId
                return (
                  <>
                    <div className="flex-1">
                      <p className="text-sm font-extrabold text-emerald-800 dark:text-emerald-300">
                        {PLATFORM_META[justConnected]?.label || justConnected} is connected.
                      </p>
                      <p className="text-xs text-emerald-700 dark:text-emerald-400 mt-1">{next.sub}</p>
                      {showBuilder && (
                        <StarterDraftBuilder
                          where="accounts"
                          tone="card"
                          buttonLabel="Write it →"
                          onBuild={({ draft }) => router.push(`/compose?content=${encodeURIComponent(draft)}`)}
                        />
                      )}
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <Link
                        href={next.href}
                        className="inline-flex items-center px-4 py-2.5 min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors"
                      >
                        {next.cta}
                      </Link>
                      <button
                        onClick={() => setJustConnected(null)}
                        aria-label="Dismiss"
                        className="px-3 py-2.5 min-h-[44px] rounded-xl text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 transition-colors"
                      >
                        Later
                      </button>
                    </div>
                  </>
                )
              })()}
            </div>
          )}

          <div className={`mb-6 rounded-2xl px-5 py-4 border flex flex-col sm:flex-row sm:items-center gap-3 ${
            plan === 'free'   ? 'bg-theme border-theme-md'   :
            plan === 'pro'    ? 'bg-blue-50 border-blue-100'   :
            'bg-purple-50 border-purple-100'
          }`}>
            <div className="flex-1">
              <p className={`text-xs font-bold flex items-center gap-1.5 ${
                plan === 'agency' ? 'text-purple-700' :
                plan === 'pro'    ? 'text-blue-700'   : 'text-gray-700 dark:text-gray-300'
              }`}>
                {plan === 'free'   && <><Unlock className="w-3.5 h-3.5 flex-shrink-0" strokeWidth={2} /> Free plan — 1 account per platform across all live integrations</>}
                {plan === 'pro'    && <><Zap className="w-3.5 h-3.5 flex-shrink-0" strokeWidth={2} /> Pro plan — up to 5 accounts per platform</>}
                {plan === 'agency' && <><Building2 className="w-3.5 h-3.5 flex-shrink-0" strokeWidth={2} /> Agency plan — up to 10 accounts per platform, client workspaces included</>}
              </p>
              <p className="text-xs text-gray-400 mt-0.5">
                {plan === 'free'   ? 'Upgrade to Pro for up to 5 accounts per platform.' :
                 plan === 'pro'    ? 'Upgrade to Agency for 10 accounts per platform and client workspaces.' :
                 "You're on the highest tier — full access across all platforms as they go live."}
              </p>
            </div>
            {plan !== 'agency' && (
              <Link href="/settings?tab=Plan"
                className="bg-black text-white text-xs font-bold px-4 py-2 rounded-xl hover:opacity-80 transition-all self-start sm:self-auto flex-shrink-0">
                Upgrade →
              </Link>
            )}
          </div>

          {/* No "connect your first account" banner here any more. It showed
              while the accounts were still loading (the list starts empty) and
              then vanished for everyone who had one, moving the whole page up by
              its height: most of this page's 0.37 layout shift, measured live on
              Nov 20, 2026. The connect cards below say the same thing and sit
              higher now. */}

          {/* STAT CARDS — always the real cards, so nothing changes size when
              the numbers arrive. Not on phones, where they stacked three deep
              and pushed every Connect button off the first screen; the line
              under the title already says how many are connected and the cap. */}
          <div className="hidden sm:grid grid-cols-3 gap-4 mb-8">
            {[
              { label: 'Connected',            value: loading ? '…' : accounts.length,                                               icon: CheckCircle2, color: 'text-green-600' },
              { label: 'Platforms Used',        value: loading ? '…' : `${connectedPlatforms.size} / ${livePlatforms.length} live`, icon: Smartphone, color: 'text-gray-700' },
              { label: 'Accounts Per Platform', value: `${accountsPerPlatform} max`,                                                  icon: Unlock, color: 'text-blue-600' },
            ].map(stat => (
              <div key={stat.label} className="bg-surface border border-theme rounded-2xl p-4">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wide">{stat.label}</span>
                  <stat.icon className={`w-4 h-4 ${stat.color}`} strokeWidth={1.75} />
                </div>
                <div className={`text-2xl font-extrabold tracking-tight dark:text-gray-100 ${stat.color}`}>{stat.value}</div>
              </div>
            ))}
          </div>

          {/* LIVE INTEGRATIONS — before the connected list, and never waiting on
              it: the cards are the same for everyone, only their counts fill in.
              On a phone the connect buttons used to start below the first
              screen, under a banner and three stat cards. */}
          <div className="mb-8">
            <div className="flex items-center gap-2 mb-4">
              <h2 className="text-sm font-bold tracking-tight">{t('app_accounts.add_account')}</h2>
              <span className="text-xs font-semibold px-2 py-0.5 bg-green-100 text-green-700 rounded-full">{livePlatforms.length} available now</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {livePlatforms.map(platform => (
                <PlatformCard
                  key={platform}
                  platform={platform}
                  connectable={true}
                  accountsPerPlatform={accountsPerPlatform}
                  accountsByPlatform={accountsByPlatform}
                  connectingPlatform={connectingPlatform}
                  onConnect={handleConnect}
                />
              ))}
            </div>
          </div>

          {/* CONNECTED ACCOUNTS */}
          {!loading && accounts.length > 0 && (
            <div className="mb-8">
              <h2 className="text-sm font-bold tracking-tight mb-4">{t('app_accounts.manage_accounts')}</h2>
              <div className="space-y-3">
                {accounts.map(account => {
                  const meta = PLATFORM_META[account.platform] || { color: 'bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700', label: account.platform }
                  const platformCount = (accountsByPlatform[account.platform] || []).filter(a => !isLegacyDiscordAccount(a)).length
                  const isLegacyDiscord = isLegacyDiscordAccount(account)
                  const isConfirming = confirmDisconnect === account.id
                  const isDisconnecting = disconnecting === account.id
                  return (
                    <div key={account.id} className={`p-4 bg-surface border rounded-2xl ${meta.color} transition-all`}>
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-xl bg-white dark:bg-gray-700 flex items-center justify-center flex-shrink-0 shadow-sm">
                          <PlatformGlyph id={account.platform} size={20} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-sm font-bold">{meta.label}</p>
                            {isLegacyDiscord && !destinationPlatforms.has('discord') ? (
                              <span className="text-xs font-semibold px-2 py-0.5 bg-amber-100 text-amber-700 rounded-full">Can&apos;t post yet</span>
                            ) : (
                              <span className="text-xs font-semibold px-2 py-0.5 bg-green-100 text-green-700 rounded-full">{t('app_accounts.connected')}</span>
                            )}
                            {platformCount > 1 && (
                              <span className="text-xs text-gray-400 dark:text-gray-500">{platformCount}/{accountsPerPlatform} accounts</span>
                            )}
                          </div>
                          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                            @{account.account_name?.replace(/^@/, '')} · Connected {new Date(account.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                          </p>
                        </div>
                        {!isConfirming && (
                          <button onClick={() => setConfirmDisconnect(account.id)}
                            className="text-xs font-semibold px-3 py-1.5 border border-red-200 text-red-400 rounded-xl hover:border-red-400 hover:text-red-600 transition-all flex-shrink-0">
                            {t('app_accounts.disconnect')}
                          </button>
                        )}
                      </div>

                      {/* A connected Discord or Telegram with no destination cannot
                          publish anything, and nothing on this page used to say so.
                          Surfaced on the card itself, not just at connect time, so
                          it is still findable on a later visit. */}
                      {/* An older login-only Discord connection has no server, so
                          it can never post and the channel picker below has nothing
                          to list. Adding the bot upgrades this same row in place
                          (see the bot callback), so it needs no second slot. */}
                      {isLegacyDiscord && !destinationPlatforms.has('discord') && !isConfirming && (
                        <div className="mt-3 pt-3 border-t border-amber-200 dark:border-amber-800/50">
                          <p className="text-xs font-bold text-amber-700 dark:text-amber-400 mb-1">
                            This Discord connection can&apos;t post yet.
                          </p>
                          <p className="text-xs text-amber-700 dark:text-amber-400 mb-2">
                            It was made before SocialMate could add a bot to your server. Add the bot, pick a server you manage, and it upgrades this connection. It won&apos;t use a second slot.
                          </p>
                          <button
                            onClick={() => setShowDiscordModal(true)}
                            className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-2 min-h-[36px] bg-amber-500 hover:bg-amber-400 text-white rounded-xl transition-colors"
                          >
                            Add the SocialMate bot &rarr;
                          </button>
                        </div>
                      )}

                      {DESTINATION_PLATFORMS.includes(account.platform)
                        && !destinationPlatforms.has(account.platform)
                        && !isLegacyDiscord
                        && !isConfirming && (
                        <div id={'needs-channel-' + account.platform} className="mt-3 pt-3 border-t border-amber-200 dark:border-amber-800/50">
                          <p className="text-xs font-bold text-amber-700 dark:text-amber-400 mb-2">
                            No channel picked yet — posts to {meta.label} have nowhere to go.
                          </p>
                          {account.platform === 'discord' ? (
                            dcChannelsError ? (
                              <>
                                <p className="text-xs text-amber-700 dark:text-amber-400 mb-2">{dcChannelsError}</p>
                                <Link
                                  href="/accounts/destinations"
                                  className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-2 min-h-[36px] bg-amber-500 hover:bg-amber-400 text-white rounded-xl transition-colors"
                                >
                                  Add a webhook instead &rarr;
                                </Link>
                              </>
                            ) : dcChannels === null ? (
                              <p className="text-xs text-amber-700 dark:text-amber-400">Loading your channels&hellip;</p>
                            ) : dcChannels.length === 0 ? (
                              <>
                                <p className="text-xs text-amber-700 dark:text-amber-400 mb-2">
                                  No channels we can post to in that server.
                                </p>
                                <Link
                                  href="/accounts/destinations"
                                  className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-2 min-h-[36px] bg-amber-500 hover:bg-amber-400 text-white rounded-xl transition-colors"
                                >
                                  Add a webhook instead &rarr;
                                </Link>
                              </>
                            ) : (
                              <div className="flex flex-col sm:flex-row gap-2">
                                <select
                                  value={dcPicked}
                                  onChange={e => setDcPicked(e.target.value)}
                                  aria-label="Discord channel to post into"
                                  className="flex-1 min-h-[44px] text-xs font-semibold px-3 py-2 rounded-xl bg-surface border border-amber-300 dark:border-amber-800 text-theme"
                                >
                                  <option value="">Pick a channel&hellip;</option>
                                  {dcChannels.map(c => (
                                    <option key={c.id} value={c.id}>#{c.name}</option>
                                  ))}
                                </select>
                                <button
                                  onClick={() => saveDiscordChannel(dcPicked)}
                                  disabled={!dcPicked || dcSaving}
                                  className="inline-flex items-center justify-center gap-1.5 text-xs font-bold px-4 py-2 min-h-[44px] bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-white rounded-xl transition-colors"
                                >
                                  {dcSaving ? 'Saving…' : 'Post here'}
                                </button>
                              </div>
                            )
                          ) : (
                            <Link
                              href="/accounts/destinations"
                              className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-2 min-h-[36px] bg-amber-500 hover:bg-amber-400 text-white rounded-xl transition-colors"
                            >
                              Choose a channel &rarr;
                            </Link>
                          )}
                        </div>
                      )}

                      {account.platform === 'discord' && !isConfirming && (
                        <div className="mt-3 pt-3 border-t border-indigo-100 dark:border-indigo-900/30">
                          <Link
                            href="/discord"
                            className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 bg-indigo-600 text-white rounded-xl hover:opacity-80 transition-all"
                          >
                            🎮 Manage Server →
                          </Link>
                        </div>
                      )}

                      {account.platform === 'twitter' && !canPostToX(plan, twitterQuota?.boosterBalance) && !isConfirming && (
                        <div className="mt-3 pt-3 border-t border-amber-200 dark:border-amber-800/50">
                          <p className="text-xs font-bold text-amber-700 dark:text-amber-400 mb-2">
                            {X_NEEDS_PRO_OR_BOOSTER} X bills per post, so Free has no monthly X posts.
                          </p>
                          <div className="flex flex-wrap gap-2">
                            <Link
                              href={X_BOOSTER_HREF}
                              className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-2 min-h-[36px] bg-amber-500 hover:bg-amber-400 text-white rounded-xl transition-colors"
                            >
                              Get a pack →
                            </Link>
                            <Link
                              href="/pricing"
                              className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-2 min-h-[36px] border border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-400 rounded-xl transition-colors hover:border-amber-500"
                            >
                              See Pro →
                            </Link>
                          </div>
                        </div>
                      )}

                      {/* Free has no monthly X allowance, so this row read "0 / 0" under the
                          upgrade note. As in the sidebar, show only a booster balance. */}
                      {account.platform === 'twitter' && twitterQuota?.limit === 0 && (twitterQuota.boosterBalance ?? 0) > 0 && !isConfirming && (
                        <div className="mt-3 pt-3 border-t border-sky-100 flex items-center justify-between">
                          <span className="text-xs font-semibold text-gray-500 dark:text-gray-400">X Booster posts</span>
                          <span className="text-xs font-bold">{twitterQuota.boosterBalance} left</span>
                        </div>
                      )}

                      {account.platform === 'twitter' && twitterQuota && twitterQuota.limit > 0 && !isConfirming && (
                        <div className="mt-3 pt-3 border-t border-sky-100">
                          {(() => {
                            const pct = Math.min((twitterQuota.used / twitterQuota.limit) * 100, 100)
                            const barColor = pct >= 80 ? 'bg-red-400' : pct >= 50 ? 'bg-yellow-400' : 'bg-green-400'
                            return (
                              <>
                                <div className="flex items-center justify-between mb-1.5">
                                  <span className="text-xs font-semibold text-gray-500 dark:text-gray-400">X tweets this month</span>
                                  <span className={`text-xs font-bold ${pct >= 80 ? 'text-red-500' : pct >= 50 ? 'text-yellow-600' : 'text-green-600'}`}>
                                    {twitterQuota.used} / {twitterQuota.limit}
                                  </span>
                                </div>
                                <div className="w-full h-1.5 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
                                  <div className={`h-full rounded-full transition-all ${barColor}`} style={{ width: `${pct}%` }} />
                                </div>
                              </>
                            )
                          })()}
                        </div>
                      )}

                      {isConfirming && (
                        <div className="mt-3 pt-3 border-t border-white/60 flex flex-col sm:flex-row items-start sm:items-center gap-2">
                          <p className="text-xs text-red-600 font-semibold flex-1">
                            {/* Owners can always reconnect (lib/platform-jail.ts), so neither
                                "locked for 45 days" nor "cannot be undone" was true. */}
                            {`Disconnect @${account.account_name} from ${meta.label}? You can reconnect it any time.`}
                            {account.platform === 'youtube' && (
                              <span className="block mt-1 font-normal text-gray-600 dark:text-gray-300">{YOUTUBE_DISCONNECT_NOTE}</span>
                            )}
                          </p>
                          <div className="flex items-center gap-2 flex-shrink-0">
                            <button onClick={() => handleDisconnect(account.id, account.platform)}
                              disabled={isDisconnecting}
                              className="text-xs font-bold px-3 py-1.5 bg-red-500 text-white rounded-xl hover:opacity-80 transition-all disabled:opacity-50 flex items-center gap-1.5">
                              {isDisconnecting ? (
                                <><div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />Disconnecting...</>
                              ) : 'Yes, disconnect'}
                            </button>
                            <button onClick={() => setConfirmDisconnect(null)}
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
            </div>
          )}

          {/* COMING SOON */}
          <div className="mb-8">
            <div className="flex items-center gap-2 mb-4">
              <h2 className="text-sm font-bold tracking-tight">Coming Very Soon</h2>
              <span className="text-xs font-semibold px-2 py-0.5 bg-blue-100 text-blue-600 rounded-full">Awaiting approval</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {comingSoonPlatforms.map(platform => (
                <PlatformCard
                  key={platform}
                  platform={platform}
                  connectable={false}
                  accountsPerPlatform={accountsPerPlatform}
                  accountsByPlatform={accountsByPlatform}
                  connectingPlatform={connectingPlatform}
                  onConnect={handleConnect}
                />
              ))}
            </div>
          </div>

          {/* PLANNED */}
          <div className="mb-8">
            <div className="flex items-center gap-2 mb-4">
              <h2 className="text-sm font-bold tracking-tight">Planned</h2>
              <span className="text-xs font-semibold px-2 py-0.5 bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 rounded-full">On the roadmap</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {PLANNED_PLATFORMS.map(platform => (
                <PlatformCard
                  key={platform}
                  platform={platform}
                  connectable={false}
                  accountsPerPlatform={accountsPerPlatform}
                  accountsByPlatform={accountsByPlatform}
                  connectingPlatform={connectingPlatform}
                  onConnect={handleConnect}
                />
              ))}
            </div>
          </div>

          <div className="bg-theme border border-theme rounded-2xl p-5">
            <div className="flex items-start gap-4">
              <Rocket className="w-6 h-6 flex-shrink-0" strokeWidth={1.5} />
              <div>
                <p className="text-sm font-bold mb-1">More platforms are on the way</p>
                <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">
                  {youtubeVisible
                    ? 'Instagram, Facebook and Threads are built and waiting on Meta’s review.'
                    : 'YouTube is not open yet, and Instagram, Facebook and Threads are built and waiting on Meta’s review.'}
                  {' '}Pinterest and Reddit declined our applications, so they are not coming soon.
                </p>
              </div>
            </div>
          </div>

        </div>
      </div>

      {/* DISCORD MODAL */}
      {showDiscordModal && (
        <div className="fixed inset-0 bg-black/50 z-[60] flex items-center justify-center p-4">
          <div className="bg-surface rounded-2xl p-6 max-w-sm w-full shadow-xl">
            <p className="text-lg font-bold mb-2 flex items-center gap-2"><PlatformGlyph id="discord" size={18} /> Connect Discord</p>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-4 leading-relaxed">
              You&apos;ll pick the server to add SocialMate to, then choose a channel here.
              Make sure you&apos;re logged into the right Discord account first.
            </p>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-4 leading-relaxed">
              {DISCORD_NEEDS_SERVER}{' '}
              <a href={DISCORD_CREATE_SERVER_URL} target="_blank" rel="noopener noreferrer"
                className="font-semibold text-indigo-600 dark:text-indigo-400 underline">No server yet? Make one free</a>
            </p>
            <div className="flex gap-3">
              <button onClick={() => setShowDiscordModal(false)}
                className="flex-1 text-sm font-semibold px-4 py-2.5 border border-gray-200 dark:border-gray-600 rounded-xl hover:border-gray-400 transition-all">
                {t('app_common.cancel')}
              </button>
              <button onClick={() => {
                // Save workspace context before OAuth redirect
                if (activeWorkspace && !activeWorkspace.is_personal) {
                  document.cookie = `pending_workspace_id=${activeWorkspace.id}; path=/; max-age=300`
                } else {
                  document.cookie = `pending_workspace_id=; path=/; max-age=0`
                }
                setShowDiscordModal(false)
                // Same tab, like setup since #891: on a phone a new tab often
                // never makes it back from Discord, and the callback lands here.
                window.location.assign('/api/accounts/discord/bot-connect')
              }}
                className="flex-1 text-sm font-semibold px-4 py-2.5 bg-indigo-600 text-white rounded-xl hover:opacity-80 transition-all">
                Continue to Discord →
              </button>
            </div>
          </div>
        </div>
      )}

      {showBlueskyModal && (
        <BlueskyConnectModal
          onSuccess={handleBlueskySuccess}
          onClose={() => setShowBlueskyModal(false)}
          workspaceId={activeWorkspace && !activeWorkspace.is_personal ? activeWorkspace.id : null}
        />
      )}
      {showTelegramModal && (
        <TelegramConnectModal
          onSuccess={handleTelegramSuccess}
          userId={userId}
          onClose={() => setShowTelegramModal(false)}
          workspaceId={activeWorkspace && !activeWorkspace.is_personal ? activeWorkspace.id : null}
        />
      )}
      {showMastodonModal && (
        <MastodonConnectModal
          onClose={() => setShowMastodonModal(false)}
          workspaceId={activeWorkspace && !activeWorkspace.is_personal ? activeWorkspace.id : null}
        />
      )}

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

// No Suspense spinner around the page any more: nothing in it waits on the
// request, so the build renders the whole page (header, plan, connect cards)
// into its HTML, and a phone shows it before any JavaScript has run.
export default function Accounts() {
  return <AccountsInner />
}