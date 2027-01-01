'use client'
import Tomo from '@/components/Tomo'
import { DISCORD_NEEDS_SERVER, DISCORD_CREATE_SERVER_URL } from '@/lib/discord-connect'
import { useEffect, useState, useRef } from 'react'
import { supabase } from '@/lib/supabase'
import { normalizePlan, resolveWorkspacePlan } from '@/lib/plan'
import { CHANNEL_PLATFORMS, connectionRowsFor, draftOnlyReason, type DraftOnlyReason } from '@/lib/connected-platforms'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { setScheduledTime } from '@/lib/post-schedule'
import dynamic from 'next/dynamic'
import { track } from '@/lib/analytics'
import { starterDraft, starterDraftCount, starterSource, isStarterDraft, FIRST_POST_IDEAS } from '@/lib/starter-post'
import { clearToolDraft, readToolDraft, TOOL_LABELS, type ToolId } from '@/lib/tool-draft'
import { markActivated } from '@/lib/activation'
import { connectErrorMessage } from '@/lib/connect-errors'
import {
  SETUP_RETURN_PARAMS, clearSetupReturnCookie, clearStoredSetup, markSetupDone, nextAfterConnect,
  parseSetupSnapshot, readSetupDone, readStoredSetup, setSetupReturnCookie, writeStoredSetup,
} from '@/lib/setup-state'
import { noteConnectLeft, takeConnectLeft } from '@/lib/connect-left'
import { CONNECT_PROMISE } from '@/lib/connect-here'
import ConnectHere, { useConnectHere } from '@/components/ConnectHere'
import { keepPost } from '@/lib/compose-keep'
import { useWorkspace } from '@/contexts/WorkspaceContext'
import { readTelegramDraft } from '@/lib/telegram-setup'
import { PLATFORM_TEXT_LIMITS } from '@/lib/post-length'
import {
  CalendarDays, Check, FileText, Globe, Lightbulb, Link2,
  Mailbox, PartyPopper, PenLine, Smartphone, TrendingUp, Users,
  X as CloseIcon, XCircle, Zap,
} from 'lucide-react'
import PlatformIcon, { hasPlatformIcon } from '@/components/landing/PlatformIcon'

// Connect modals are only needed once someone reaches step 3 and picks a
// modal-type platform — most cold-load sessions never touch them. Loading
// them lazily keeps them off the bundle that has to download and parse
// before this page can paint anything on a first visit, which onboarding
// always is.
const BlueskyConnectModal  = dynamic(() => import('@/components/BlueskyConnectModal'))
const TelegramConnectModal = dynamic(() => import('@/components/TelegramConnectModal'))
const MastodonConnectModal = dynamic(() => import('@/components/MastodonConnectModal'))

function PlatformGlyph({ id, size = 14, className = '' }: { id?: string; size?: number; className?: string }) {
  if (!id || !hasPlatformIcon(id)) return <Globe size={size} className={className} strokeWidth={1.75} />
  return <PlatformIcon name={id} size={size} className={className} />
}

// How a platform is actually connected, which is the thing that decides whether
// someone finishes onboarding:
//
//   oauth  - one button, a consent screen, done. Nothing to prepare.
//   modal  - a short form here, but you need a value from somewhere else first.
//   invite - you must administer a Discord server and invite a bot to it.
//
// Ordered easiest-first, and honest about what each one costs you up front.
// TikTok and LinkedIn were missing from this list entirely, which meant the two
// genuine two-click connects were not offered at all, while Bluesky - which
// requires generating an app password on a different website - was badged
// "Easiest to start". Every one of the three signups on Aug 29 reached the
// connect step and none of them connected anything.
type ConnectKind = 'oauth' | 'modal' | 'invite'

const LIVE_PLATFORMS: {
  id: string; label: string; desc: string
  connect: ConnectKind; needs: string | null; badge: string | null
  // Shown on the picker only. `needs` means something you must have before you can connect;
  // this is something you must know about what you can do once you have.
  caveat?: string
}[] = [
  // LinkedIn first: it is the one two-click platform that takes text posts on the
  // free plan today. TikTok and X connect just as easily but cannot take the text
  // starter post (X: free quota is 0; TikTok: video only, posted from TikTok
  // Studio), and they used to lead this list. 22 of the 36 outside accounts that
  // connected anything connected only TikTok, and none had posted.
  // Someone who first landed on a TikTok page sees TikTok first instead
  // (TWO_CLICK_TIKTOK_FIRST): that is what they came for, and since TikTok
  // approved public posting on Oct 23, 2026 it is a real first post.
  { id: 'linkedin', label: 'LinkedIn',    desc: 'Post to your personal profile',
    connect: 'oauth',  needs: null,                          badge: '2 clicks' },
  { id: 'twitter',  label: 'X / Twitter', desc: '280 characters',
    connect: 'oauth',  needs: null,                          badge: '2 clicks',
    caveat: 'Posting to X needs the Pro plan ($8/month)' },
  { id: 'tiktok',   label: 'TikTok',      desc: 'For video creators',
    connect: 'oauth',  needs: null,                          badge: '2 clicks',
    caveat: 'Videos only. Post and schedule them from Video Studio' },
  { id: 'bluesky',  label: 'Bluesky',     desc: 'Decentralized social — great for builders & creators',
    connect: 'modal',  needs: 'an app password from bsky.app', badge: null },
  { id: 'mastodon', label: 'Mastodon',    desc: 'Federated network — engaged, ad-free community',
    connect: 'modal',  needs: 'your instance address',         badge: null },
  { id: 'telegram', label: 'Telegram',    desc: 'Broadcast to your Telegram channel or group',
    connect: 'modal',  needs: 'a free Telegram bot. The next screen walks you through making one, about two minutes',   badge: null },
  { id: 'discord',  label: 'Discord',     desc: 'Post announcements to your server channels',
    connect: 'invite', needs: 'a server you administer',       badge: null },
]

const TWO_CLICK   = LIVE_PLATFORMS.filter(p => p.connect === 'oauth')
const NEEDS_SETUP = LIVE_PLATFORMS.filter(p => p.connect !== 'oauth')
const TWO_CLICK_TIKTOK_FIRST = [
  ...TWO_CLICK.filter(p => p.id === 'tiktok'),
  ...TWO_CLICK.filter(p => p.id !== 'tiktok'),
]

// Where each OAuth platform's consent flow starts. Same routes /accounts uses.
const OAUTH_ROUTES: Record<string, string> = {
  tiktok:   '/api/tiktok/auth',
  linkedin: '/api/accounts/linkedin/connect',
  twitter:  '/api/accounts/twitter/connect',
}

// What happens when they press Connect, said before they press it.
function connectHint(p: { id: string; label: string; connect: ConnectKind }): string {
  if (p.id === 'discord')  return "Takes you to Discord to add SocialMate to your server. Pick a channel and you're back here."
  if (p.id === 'mastodon') return 'Takes you to your server to say yes, then brings you straight back'
  if (p.connect === 'modal') return 'Opens right here, so you stay on this page'
  return `Takes you to ${p.label} to say yes, then brings you straight back`
}

// Send people straight to the thing they need rather than making them find it.
// "Needs an app password" is only useful if you also say where app passwords
// live, and that page is four levels into Bluesky's settings.
const NEEDS_LINKS: Record<string, { href: string; label: string }> = {
  bluesky:  { href: 'https://bsky.app/settings/app-passwords', label: 'Create one on Bluesky' },
}

const CHAR_LIMITS: Record<string, number> = {
  bluesky: 300, mastodon: 500, discord: 2000, telegram: 4096, twitter: 280,
  tiktok: 2200, linkedin: 3000,
}

const STRIPE_PRO_PRICE_ID    = 'price_1U3jSI7OMwDowUuUm0oMEpiT'
const STRIPE_AGENCY_PRICE_ID = 'price_1U3jSJ7OMwDowUuUjK3igDLr'

const STEPS = [
  { id: 1, label: 'Welcome'  },
  { id: 2, label: 'Platform' },
  { id: 3, label: 'Connect'  },
  { id: 4, label: 'First post' },
  { id: 5, label: "You're in!" },
]

// One post, not five, and it arrives already written. The step used to ask for
// a topic and return a generic template with a one-click Skip; nobody who got
// there saved a post. The drafts live in lib/starter-post.ts.

// Local date and time from the pickers to an instant. Built from parts, which
// avoids the Safari/Firefox disagreement over bare "YYYY-MM-DD HH:MM".
function localTime(date: string, time: string): Date {
  const [y, mo, d] = date.split('-').map(Number)
  const [hh, mm]   = time.split(':').map(Number)
  return new Date(y, (mo ?? 1) - 1, d ?? 1, hh ?? 9, mm ?? 0)
}

// Default the picker to tomorrow at 09:00 local. Far enough away to feel
// deliberate, close enough that they see it happen.
function defaultSchedule(): { date: string; time: string } {
  const d = new Date(Date.now() + 24 * 60 * 60 * 1000)
  const pad = (n: number) => String(n).padStart(2, '0')
  return { date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, time: '09:00' }
}

const VIDEO_TARGETS_KEY = 'sm_video_targets'

export default function OnboardingInner({ initialReferralCode, leadWithTiktok, returning }: {
  initialReferralCode: string | null
  leadWithTiktok: boolean
  /** The address says this person is coming back into setup part-way. */
  returning: boolean
}) {
  const router = useRouter()
  const searchParams = useSearchParams()

  const [user, setUser] = useState<any>(null)
  const [step, setStep] = useState(1)
  // "Where does your next video go?" (Dec 15, 2026). TikTok-first signups were
  // asked to connect TikTok and nothing else, so nothing showed why SocialMate
  // beats posting in TikTok's own app: one upload to TikTok and YouTube Shorts.
  // Kept in this browser, since connecting TikTok leaves the page.
  const [videoYouTube, setVideoYouTube] = useState(true)
  useEffect(() => {
    try { if (localStorage.getItem(VIDEO_TARGETS_KEY) === 'tiktok') setVideoYouTube(false) } catch { /* private mode */ }
  }, [])
  const chooseVideoYouTube = (on: boolean) => {
    setVideoYouTube(on)
    try { localStorage.setItem(VIDEO_TARGETS_KEY, on ? 'tiktok,youtube' : 'tiktok') } catch { /* private mode */ }
  }
  // A spinner instead of step 1 while someone is put back where they were.
  const [restoring, setRestoring] = useState(returning)
  // True until that is settled, so the passing step 1 is not counted as a visit.
  // Declared before the tracking effects so it runs first.
  const resumingRef = useRef(false)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (readStoredSetup() || readSetupDone() || ['connected', 'connect_error', 'upgraded'].some(key => params.has(key))) {
      resumingRef.current = true
      setRestoring(true)
    }
  }, [])
  // Where people fall out of the flow. Fires on every step change, so the
  // shape of the drop-off is visible rather than just the endpoints.
  useEffect(() => { if (!resumingRef.current) track('onboarding_step', { step }) }, [step])
  // Declared in FUNNEL_EVENTS since the funnel shipped but never fired anywhere,
  // so the top of onboarding had no denominator.
  useEffect(() => { if (!resumingRef.current) track('onboarding_started') }, [])

  // PR 1000: the first screen lost 23 of 145 starters (Oct 20 to Dec 19, 2026)
  // when it refused to go on without a name. The name is optional now; an
  // empty one falls back to the start of the email address.
  const goToPlatforms = () => {
    if (!displayName.trim()) setDisplayName(user?.email?.split('@')[0] || 'Friend')
    setStep(2)
  }
  // Each step starts at the top. Phones kept the last step's scroll position,
  // which left the next heading above the screen.
  const shownStep = useRef(1)
  useEffect(() => {
    if (shownStep.current === step) return
    shownStep.current = step
    window.scrollTo(0, 0)
  }, [step])
  // True once the saved place has been read, so defaults never overwrite it.
  const [ready, setReady] = useState(false)
  // Why the last connect did not happen, shown on the connect step.
  const [connectError, setConnectError] = useState<string | null>(null)
  // The browser is on its way to a consent screen; one tap is enough.
  const [leaving, setLeaving] = useState(false)
  // Back from a consent screen with nothing connected: say so, and record it.
  const cameBack = (platform: string) => {
    track('connect_failed', { platform, reason: 'came_back' })
    setConnectError(connectErrorMessage(`${platform}_came_back`))
  }
  useEffect(() => {
    // Coming back with the browser's back button can restore this page as it was.
    const back = (e: PageTransitionEvent) => {
      setLeaving(false)
      const left = e.persisted ? takeConnectLeft() : null
      if (left) cameBack(left)
    }
    window.addEventListener('pageshow', back)
    return () => window.removeEventListener('pageshow', back)
  }, [])
  // TikTok's next step is a video, so setup saves and hands over to Video Studio.
  const [toStudio, setToStudio] = useState(false)
  const goOnFrom = (platform: string) => {
    const next = nextAfterConnect(platform, readToolDraft() !== null)
    if (next === 'studio') setToStudio(true)
    // Step 5 is what saves setup, whichever screen comes after it.
    setStep(next === 'studio' ? 5 : next)
  }
  const [displayName, setDisplayName] = useState('')
  const [irisOptIn, setIrisOptIn] = useState(false)
  // Whether the person pressed the newsletter box here. Without a press, a "no"
  // already on record is never written over.
  const irisTouched = useRef(false)
  const [selectedPlatform, setSelectedPlatform] = useState('')
  const [starterPost, setStarterPost] = useState('')
  const [draftIndex, setDraftIndex] = useState(0)
  // Which kind of post they are thinking of. It only changes the example shown
  // in the empty box; nothing is written for them.
  const [ideaIndex, setIdeaIndex] = useState(0)
  // Pressed Schedule with nothing in the box.
  const [needsWords, setNeedsWords] = useState(false)
  // The last draft the app wrote into the box, so the save can tell whether
  // the person edited it (starter_saved). Never sent anywhere itself.
  const lastGenerated = useRef('')
  // Set when step 4 opened with a post written in a free tool (/tools).
  const [toolDraftFrom, setToolDraftFrom] = useState<ToolId | null>(null)
  // Quick Start and "Skip for now" pass step 4, so a tool's post can still be
  // waiting at the end; the last step's button then opens it in Compose.
  const [toolDraftWaiting, setToolDraftWaiting] = useState(false)
  useEffect(() => {
    if (step === 5) setToolDraftWaiting(readToolDraft() !== null)
  }, [step])
  const [scheduleDate, setScheduleDate] = useState(defaultSchedule().date)
  const [scheduleTime, setScheduleTime] = useState(defaultSchedule().time)
  // What actually happened when we tried to save. Step 5 reads this instead of
  // asserting success, because it used to claim "5 posts scheduled" after an
  // insert that never ran.
  const [sendingFirst, setSendingFirst] = useState(false)
  /** What became of a first post sent from here: gone out, or refused and kept as a failed post that Compose can reopen. */
  const [firstPost, setFirstPost] = useState<{ sent: boolean; postId?: string } | null>(null)
  const [saveResult, setSaveResult] = useState<{ kind: 'sent' | 'scheduled' | 'draft' | 'none' | 'error'; why?: DraftOnlyReason | null; detail?: string; postId?: string } | null>(null)
  // Why step 4's post can only be a draft on the platform picked, once checked.
  const [draftCheck, setDraftCheck] = useState<{ platform: string; why: DraftOnlyReason | null } | null>(null)
  const [saving, setSaving] = useState(false)
  const [hasFinished, setHasFinished] = useState(false)
  const [checkoutLoading, setCheckoutLoading] = useState<string | null>(null)
  const [upgradedPlan, setUpgradedPlan] = useState<'free' | 'pro' | 'agency'>('free')
  const [couponInput, setCouponInput] = useState('')
  const [couponValidating, setCouponValidating] = useState(false)
  const [couponApplied, setCouponApplied] = useState<{ id: string; code: string; discount_type: string; discount_value: number } | null>(null)
  const [couponError, setCouponError] = useState<string | null>(null)
  const [connectionDetected, setConnectionDetected] = useState(false)
  // Which connect form is open inline. The three form-based platforms already
  // have self-contained modal components on /accounts; onboarding mounts the
  // same ones rather than shipping people over there to find them.
  const [inlineModal, setInlineModal] = useState<string | null>(null)
  const [checkingConnection, setCheckingConnection] = useState(false)
  const [pollExpired, setPollExpired] = useState(false)
  const [checkMissed, setCheckMissed] = useState(false)
  const [toast, setToast] = useState<{ message: string; type: 'error' | 'info' } | null>(null)
  const [quickMode, setQuickMode] = useState(false)
  // Read server-side (see page.tsx) and passed down as a prop rather than
  // read here from document.cookie after mount — a post-mount read meant this
  // banner popped in after first paint on every referred visit, which was
  // most of this page's CLS.
  const [referralCode] = useState<string | null>(initialReferralCode)
  const [onboardingGoal, setOnboardingGoal] = useState<string | null>(null)
  // X needs Pro, and Discord and Telegram need a channel to post into. A first
  // post that could not go out used to be "scheduled" anyway and fail at its
  // time (lib/connected-platforms.ts).
  const needsDraftCheck = connectionDetected && (selectedPlatform === 'twitter' || CHANNEL_PLATFORMS.includes(selectedPlatform))
  const checkDraftOnly = async (): Promise<DraftOnlyReason | null> => {
    if (!needsDraftCheck || !user) return null
    const onX = selectedPlatform === 'twitter'
    const plan = !onX || upgradedPlan !== 'free' ? upgradedPlan : await resolveWorkspacePlan(supabase, user.id)
    const rows = onX ? null : await connectionRowsFor(supabase, user.id)
    return draftOnlyReason(selectedPlatform, plan, rows)
  }
  useEffect(() => {
    if (step !== 4 || !needsDraftCheck) return
    let stale = false
    void checkDraftOnly().then(why => { if (!stale) setDraftCheck({ platform: selectedPlatform, why }) })
    return () => { stale = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, user, selectedPlatform, needsDraftCheck])
  // Step 4 asks what they want to say, and the box they answer in is the post,
  // word for word. It used to open with a starter we wrote, and the sentence
  // helper wrapped their line in our wording; in the 30 days to Dec 22, 2026 the
  // people who posted had brought words or a video of their own.
  useEffect(() => {
    if (step === 4 && !starterPost.trim()) {
      // Someone who wrote a post in a free tool and pressed "Schedule this post"
      // gets their own words here, not a starter we wrote.
      const fromTool = readToolDraft()
      if (fromTool) {
        lastGenerated.current = fromTool.text
        setStarterPost(fromTool.text)
        setToolDraftFrom(fromTool.tool)
        track('tool_draft_used', { tool: fromTool.tool, where: 'onboarding' })
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step])
  // The starter post is shown whole, not cut off inside a five-line box.
  const starterRef = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    const el = starterRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  }, [starterPost, step, restoring])
  // Keep the place, so a reload, a dropped tab or a consent screen that comes
  // back as a fresh page does not restart setup (lib/setup-state.ts).
  useEffect(() => {
    if (!ready || !user || step > 4) return
    writeStoredSetup({
      userId: user.id, savedAt: Date.now(), step, name: displayName, goal: onboardingGoal,
      irisOptIn, irisTouched: irisTouched.current, platform: selectedPlatform,
      connected: connectionDetected, quickMode, post: sendingFirst ? '' : starterPost, date: scheduleDate, time: scheduleTime,
    })
  }, [ready, user, step, displayName, onboardingGoal, irisOptIn, selectedPlatform, connectionDetected, quickMode, starterPost, sendingFirst, scheduleDate, scheduleTime])
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const checkConnectionRef = useRef<(() => Promise<boolean>) | null>(null)

  const showToast = (message: string, type: 'error' | 'info' = 'error') => {
    setToast({ message, type })
    setTimeout(() => setToast(null), 4000)
  }

  const initStarted = useRef(false)
  useEffect(() => {
    // Once. The return params are stripped below with replaceState, which Next
    // also reports to useSearchParams, so this must never run a second time.
    if (initStarted.current) return
    initStarted.current = true

    const init = async () => {
      const params = new URLSearchParams(window.location.search)
      const upgraded = params.get('upgraded') === 'true'
      const returnedWith = LIVE_PLATFORMS.find(p => p.id === params.get('connected'))?.id
      const returnedError = params.get('connect_error')
      const leftFor = takeConnectLeft()

      const { data: { user: authUser } } = await supabase.auth.getUser()
      if (!authUser) { router.push('/login?redirect=/onboarding'); return }

      const { data: settings, error: settingsError } = await supabase
        .from('user_settings')
        .select('plan, onboarding_completed, iris_opt_in, display_name')
        .eq('user_id', authUser.id)
        .maybeSingle()
      if (settingsError) console.warn('[onboarding] settings read failed:', settingsError.message)

      const finished = settings?.onboarding_completed === true
      // Setup is already done: Stripe's cancel link, an old email or the back
      // button can still land here, and running it again overwrites choices.
      if (finished && !upgraded) {
        clearStoredSetup()
        clearSetupReturnCookie()
        // Only leave once the dashboard will keep them, or the two loop.
        if (await markActivated(authUser.id)) {
          setRestoring(true)
          router.replace('/dashboard')
          return
        }
      }

      const meta = (authUser.user_metadata ?? {}) as Record<string, unknown>
      const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '')
      const knownName = text(settings?.display_name) || text(meta.full_name) || text(meta.name) || authUser.email?.split('@')[0] || ''
      // Ticked only for someone who said yes on the signup form and hasn't turned it off since.
      const newsletterBefore = meta.newsletter_opted_in === true && settings?.iris_opt_in !== false
      const saved = parseSetupSnapshot(readStoredSetup(), authUser.id, Date.now())

      setUser(authUser)
      setDisplayName(saved?.name || knownName)
      irisTouched.current = saved?.irisTouched ?? false
      setIrisOptIn(saved?.irisTouched ? saved.irisOptIn : newsletterBefore)
      if (settings?.plan && settings.plan !== 'free') {
        // Was `as 'pro' | 'agency'`, which is false for an annual subscriber —
        // the runtime value is 'pro_annual'. Nothing downstream depended on it,
        // but the cast invited the next reader to compare it against 'pro'.
        setUpgradedPlan(normalizePlan(settings.plan))
      }
      if (saved) {
        setOnboardingGoal(saved.goal)
        setSelectedPlatform(saved.platform)
        setConnectionDetected(saved.connected)
        setQuickMode(saved.quickMode)
        if (saved.post) {
          // Only ours if it is one of our starters; their own words stay theirs.
          lastGenerated.current = isStarterDraft(saved.post) ? saved.post : ''
          setStarterPost(saved.post)
          const fromTool = readToolDraft()
          if (fromTool && fromTool.text === saved.post) setToolDraftFrom(fromTool.tool)
        }
        // A saved time that has passed would send the post at once.
        if (saved.date && saved.time && localTime(saved.date, saved.time).getTime() > Date.now()) {
          setScheduleDate(saved.date)
          setScheduleTime(saved.time)
        }
      }

      let resumed = false
      if (upgraded) {
        const stepParam = Number(params.get('step'))
        // Setup saved before checkout opened; saving again would write defaults over it.
        if (finished) setHasFinished(true)
        setUpgradedPlan('pro')
        setStep(stepParam >= 1 && stepParam <= 5 ? stepParam : 5)
        resumed = true
      } else if (returnedWith) {
        // Discord comes by way of /accounts (a channel is picked there), which
        // has already recorded the connect.
        if (returnedWith !== 'discord') track('connect_succeeded', { platform: returnedWith })
        void markActivated(authUser.id)
        setSelectedPlatform(returnedWith)
        setConnectionDetected(true)
        goOnFrom(returnedWith)
        resumed = true
      } else if (returnedError) {
        const [prefix, ...reason] = returnedError.split('_')
        const platform = LIVE_PLATFORMS.find(p => p.id === prefix)?.id || saved?.platform || ''
        track('connect_failed', { platform: platform || 'unknown', reason: reason.join('_') || returnedError })
        setSelectedPlatform(platform)
        setConnectionDetected(false)
        setConnectError(connectErrorMessage(returnedError, {
          until: params.get('until'), limit: params.get('limit'), plan: params.get('plan'),
        }))
        setStep(platform ? 3 : 2)
        resumed = true
      } else if (saved) {
        setStep(saved.step === 3 && !saved.platform ? 2 : saved.step)
        resumed = saved.step > 1
        if (leftFor && saved.step === 3 && saved.platform === leftFor && !saved.connected) cameBack(leftFor)
        // The phone reloaded setup while they were in Telegram.
        if (saved.step === 3 && saved.platform === 'telegram' && !saved.connected && readTelegramDraft(authUser.id, null)) setInlineModal('telegram')
      }

      // Read once. Left in the address, a reload would replay them.
      if (params.has('connected') || returnedError) {
        const url = new URL(window.location.href)
        SETUP_RETURN_PARAMS.forEach(key => url.searchParams.delete(key))
        window.history.replaceState(null, '', url.pathname + url.search)
        clearSetupReturnCookie()
      }

      const heldBack = resumingRef.current
      resumingRef.current = false
      if (heldBack && !resumed) {
        track('onboarding_started')
        track('onboarding_step', { step: 1 })
      }
      setRestoring(false)
      setReady(true)
    }

    init().catch(err => {
      console.error('[onboarding] could not start:', err)
      resumingRef.current = false
      setRestoring(false)
    })
  }, [router])

  // Poll for connected account while on step 3.
  //
  // This used to give up after 90 seconds, which is shorter than the task takes
  // (Bluesky means making an app password on another site first). 38 of 72
  // accounts finished onboarding; 12 ever connected anything. So the window is
  // long, coming back to the tab re-checks at once, and there is a manual check.
  // A consent screen now comes back through proxy.ts instead; this catches a
  // connect made another way (a form here, another tab, the back button).
  useEffect(() => {
    if (step !== 3 || !selectedPlatform) return
    let stopped = false

    const check = async () => {
      if (stopped) return false
      try {
        const res = await fetch('/api/accounts/connected')
        if (!res.ok) return false
        const data = await res.json()
        if ((data.platforms as string[]).includes(selectedPlatform)) {
          stopped = true
          // They have connected. Whatever they do from here — finish step 4,
          // close the tab, wander off to /accounts — they are not getting
          // bounced back into onboarding for it.
          void markActivated(user?.id)
          setConnectionDetected(true)
          setCheckingConnection(false)
          if (pollRef.current) { clearInterval(pollRef.current); pollRef.current = null }
          setTimeout(() => goOnFrom(selectedPlatform), 1500)
          return true
        }
      } catch {}
      return false
    }
    checkConnectionRef.current = check

    pollRef.current = setInterval(check, 3000)
    // Coming back to this tab is the moment they have just finished, so check
    // then rather than waiting up to 3s for the next tick.
    const onFocus = () => { void check() }
    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onFocus)

    const timeout = setTimeout(() => {
      if (pollRef.current) { clearInterval(pollRef.current); pollRef.current = null }
      setPollExpired(true)
    }, 10 * 60 * 1000)

    return () => {
      stopped = true
      clearInterval(pollRef.current!)
      clearTimeout(timeout)
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onFocus)
    }
  }, [step, selectedPlatform])

  async function applyCoupon() {
    if (!couponInput.trim()) return
    setCouponValidating(true); setCouponError(null); setCouponApplied(null)
    try {
      const res = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: couponInput.trim() }),
      })
      const json = await res.json()
      if (json.valid) { setCouponApplied(json.coupon) }
      else { setCouponError(json.error || 'Invalid code') }
    } catch { setCouponError('Could not validate code') }
    finally { setCouponValidating(false) }
  }

  const handlePlanCheckout = async (plan: 'pro' | 'agency') => {
    const priceId = plan === 'pro' ? STRIPE_PRO_PRICE_ID : STRIPE_AGENCY_PRICE_ID
    setCheckoutLoading(plan)
    try {
      const res = await fetch('/api/stripe/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          priceId,
          fromOnboarding: true,
          returnStep: 5,
          ...(couponApplied ? { coupon_code: couponApplied.code } : {}),
        }),
      })
      const data = await res.json()
      if (data.url) window.location.href = data.url
      else showToast(data.error || 'Checkout did not open. Please try again.')
    } catch { showToast('Network error. Please try again.') }
    finally { setCheckoutLoading(null) }
  }

  const handleFinish = async () => {
    if (hasFinished) return
    setHasFinished(true)
    setSaving(true)
    clearStoredSetup()
    clearSetupReturnCookie()
    markSetupDone()
    track('onboarding_completed', {
      platform: selectedPlatform || 'none',
      connected: !!connectionDetected,
    })

    const { data: currentSettings, error: readError } = await supabase
      .from('user_settings')
      .select('onboarding_completed, ai_credits_remaining, earned_credits, iris_opt_in')
      .eq('user_id', user.id)
      .maybeSingle()
    if (readError) console.warn('[onboarding] settings read failed:', readError.message)

    const { error: profileErr } = await supabase.from('profiles').update({
      full_name: displayName,
      display_name: displayName,
      onboarding_completed: true,
    }).eq('id', user.id)
    if (profileErr) console.warn('[onboarding] profile update failed:', profileErr.message)

    const platforms = (selectedPlatform && connectionDetected) ? [selectedPlatform] : []
    // TikTok takes video, and the scheduler has no text path for it, so a text
    // starter post "scheduled" to TikTok would just fail at publish time. Save it
    // as a draft instead; TikTok posting happens in Video Studio.
    const textPlatforms = platforms.filter(p => p !== 'tiktok')
    // `use_case` was in this payload and has never existed on user_settings.
    // Nothing reads it either. `default_platforms` also did not exist until the
    // 20260812 migration — it had been created on `workspaces` by mistake.
    //
    // Either one made Postgres reject the entire upsert, so this write has been
    // failing for every user since it was written: no onboarding_goal (null for
    // all 73 accounts), no display_name, no iris_opt_in, and no +50 completion
    // credits. The error was discarded, so it never surfaced.
    const upsertPayload: Record<string, any> = {
      user_id: user.id,
      display_name: displayName,
      default_platforms: platforms,
      onboarding_completed: true,
      ...(onboardingGoal ? { onboarding_goal: onboardingGoal } : {}),
    }
    // The newsletter box is written only when it was pressed here, or nothing is
    // on record yet. Writing its value every time turned a "no" given on the
    // signup form back into a yes.
    if (irisTouched.current || currentSettings?.iris_opt_in == null) {
      upsertPayload.iris_opt_in = irisOptIn
    }
    if (irisTouched.current) {
      const { error: newsletterError } = await supabase.auth.updateUser({ data: { newsletter_opted_in: irisOptIn } })
      if (newsletterError) console.warn('[onboarding] newsletter choice not kept on the account:', newsletterError.message)
    }

    if (!currentSettings?.onboarding_completed) {
      // Grant the completion bonus into `earned_credits`.
      //
      // This used to add 50 to `ai_credits_remaining` alone. That column is a
      // legacy fallback: the deduction RPC computes the monthly pool as
      // COALESCE(monthly_credits_remaining, ai_credits_remaining, 0), so it
      // only counts for old accounts where monthly_credits_remaining is NULL.
      // Every new signup has it set to 50, which means the bonus we promise on
      // step 1 and again on step 5 landed somewhere that is neither displayed
      // in the sidebar nor spendable by any AI tool.
      //
      // `earned_credits` is the pool built for exactly this — referrals,
      // milestones, bonuses — and it is both counted and spent. The legacy
      // column is still incremented so accounts on the fallback path are not
      // regressed.
      //
      // This was harmless while handleFinish never ran (PR #594). It is live
      // for every new user as of that fix, which is why it is worth catching now.
      upsertPayload.earned_credits = (currentSettings?.earned_credits ?? 0) + 50
      upsertPayload.ai_credits_remaining = (currentSettings?.ai_credits_remaining ?? 50) + 50
    }

    const { error: settingsErr } = await supabase
      .from('user_settings')
      .upsert(upsertPayload, { onConflict: 'user_id' })
    if (settingsErr) {
      // Never silently again. This is the write that grants the completion
      // credits, so a failure here is worth seeing.
      console.error('[onboarding] settings upsert failed:', settingsErr.message)
    }

    // Save the starter post.
    //
    // This block used to be `if (posts.length && platforms.length)` around an
    // insert whose error was discarded — and step 5 announced "5 posts
    // scheduled and on your calendar" regardless. With no platform connected,
    // `platforms` is [] and the insert simply never ran, so the flow's final
    // screen was congratulating people for nothing. Verified against production:
    // a full run through onboarding wrote zero rows.
    //
    // Two changes. A post with nowhere to go is saved as a draft rather than
    // discarded, so the work survives and shows up in /drafts. And whatever
    // happens is recorded in saveResult, which step 5 reports honestly.
    const content = starterPost.trim()
    if (content && firstPost) {
      // Already sent, or refused and kept: a second row would be a second copy.
      const { sent, postId } = firstPost
      if (toolDraftFrom) clearToolDraft()
      track('starter_saved', {
        source: starterSource(content, lastGenerated.current, Boolean(toolDraftFrom)),
        from_tool: Boolean(toolDraftFrom),
        edited: content !== lastGenerated.current.trim(),
        kind: sent ? 'sent' : 'draft',
        ...(sent ? {} : { blocked: 'refused' }),
        where: 'onboarding',
      })
      setSaveResult({ kind: sent ? 'sent' : 'draft', postId })
    } else if (!content) {
      setSaveResult({ kind: 'none' })
    } else {
      const when = localTime(scheduleDate, scheduleTime)
      const valid = !Number.isNaN(when.getTime())

      // Scheduled only where it can go out; otherwise a draft that keeps its
      // platform, so scheduling it later from Drafts is one step.
      const why = textPlatforms.length > 0 ? await checkDraftOnly() : null
      const schedule = textPlatforms.length > 0 && !why
      // A scheduled post with no time is one nothing can ever pick up, so an
      // unreadable picker value falls back to ten minutes from now.
      const sendAt = valid ? when.toISOString() : new Date(Date.now() + 10 * 60_000).toISOString()
      const { data: saved, error: postErr } = await supabase.from('posts').insert({
        user_id: user.id,
        content,
        platforms: textPlatforms,
        status: schedule ? 'scheduled' : 'draft',
        // A draft has no destination, so a scheduled_at on it would only invite
        // the scheduler to sweep it up and stamp it failed.
        scheduled_at: schedule ? sendAt : null,
      }).select('id').maybeSingle()

      // A row inserted from the browser has no wake-up queued, so this first
      // post used to wait for the backstop sweep: hours late (lib/post-schedule.ts).
      if (!postErr && schedule && saved?.id) await setScheduledTime(saved.id, sendAt)

      if (postErr) {
        console.error('[onboarding] starter post insert failed:', postErr.message)
        setSaveResult({ kind: 'error', detail: postErr.message })
      } else {
        if (toolDraftFrom) clearToolDraft()
        track('starter_saved', {
          source: starterSource(content, lastGenerated.current, Boolean(toolDraftFrom)),
          from_tool: Boolean(toolDraftFrom),
          edited: content !== lastGenerated.current.trim(),
          kind: schedule ? 'scheduled' : 'draft',
          ...(why ? { blocked: why } : {}),
          where: 'onboarding',
        })
        setSaveResult({
          kind: schedule ? 'scheduled' : 'draft',
          why,
          detail: schedule && valid
            ? when.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
            : undefined,
          postId: saved?.id,
        })
      }
    }

    setSaving(false)
  }

  // Run the save when they reach the last step, not when they press a
  // particular button on it.
  //
  // handleFinish is the only thing that writes anything at all: the profile
  // name, the user_settings upsert carrying onboarding_completed / goal /
  // IRIS opt-in, the +50 completion credits, the starter post, and the
  // onboarding_completed funnel event. It was wired exclusively to the
  // secondary "Go to Dashboard" button. The primary CTA above it is a plain
  // <Link>, so anyone who pressed the big obvious purple button navigated away
  // having saved nothing.
  //
  // Measured in production: onboarding_completed is true for 5 accounts out of
  // 103, and onboarding_goal — captured on step 1, written only here — is set
  // on 2. Ninety-eight people finished onboarding and none of it was kept.
  //
  // hasFinished makes this idempotent, so re-rendering step 5 cannot double
  // write, and the redirect is gone because the buttons now do the navigating.
  useEffect(() => {
    if (step !== 5 || !user || hasFinished) return
    handleFinish().catch(err => {
      // Every screen after this waits for the save to settle.
      console.error('[onboarding] save failed:', err)
      setSaving(false)
      setSaveResult(prev => prev ?? { kind: 'none' })
    })
    // handleFinish is stable enough for this guard; hasFinished is the latch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, user, hasFinished])

  // The first post goes out now unless they pick a time. It used to be scheduled for
  // later, so people left without seeing it work, and one that was refused told them
  // the next morning. Of the 12 who connected Telegram in the month to Jan 1, 2027
  // and never posted, at least five had tried.
  const [pickTime, setPickTime] = useState(false)
  const [firstPostError, setFirstPostError] = useState<string | null>(null)
  const sendFirstPost = async () => {
    if (sendingFirst) return
    setSendingFirst(true)
    setFirstPostError(null)
    try {
      // keepalive: a phone that drops this page mid-way still sends it, once.
      const res = await fetch('/api/posts/create', {
        method: 'POST',
        keepalive: true,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: starterPost.trim(), platforms: [selectedPlatform], draftId: firstPost?.postId }),
      })
      const data = await res.json().catch(() => ({}))
      if (res.ok && data.success) {
        setFirstPost({ sent: true, postId: data.postId })
        setStep(5)
        return
      }
      if (data.postId) setFirstPost({ sent: false, postId: data.postId })
      const why = data.results?.find((r: { success: boolean; error?: string }) => !r.success)?.error || data.error
      setFirstPostError(why || `${platformData?.label} did not take it. Try again, or pick a time.`)
      track('post_failed', { reason: 'refused', where: 'onboarding', platform: selectedPlatform })
    } catch {
      // It may have gone out. Never invite a second copy.
      setFirstPostError('We lost the connection while sending. Check your account before trying again: the post may be there already.')
      track('post_failed', { reason: 'network', where: 'onboarding', platform: selectedPlatform })
    } finally {
      setSendingFirst(false)
    }
  }

  /** They chose a time after a refusal: the refused copy goes, and the scheduled one is saved in its place. */
  const dropRefused = async () => {
    const id = firstPost?.postId
    const { error } = id ? await supabase.from('posts').delete().eq('id', id).eq('status', 'failed') : { error: null }
    if (error) {
      console.warn('[onboarding] refused post not removed:', error.message)
      setFirstPostError('Could not save that. Try again in a moment.')
      return false
    }
    setFirstPost(null)
    return true
  }

  // Skipped connecting. Of the 11 who did in the two weeks to Jan 1, 2027 none
  // posted, and this screen told them they were all set. Asked of the database,
  // because someone who came back to setup may have connected earlier.
  const [foundNone, setFoundNone] = useState<boolean | null>(null)
  const nothingConnected = !connectionDetected && foundNone !== false
  useEffect(() => {
    if (step !== 5 || !user || connectionDetected) return
    let stale = false
    void connectionRowsFor(supabase, user.id).then(rows => { if (!stale && rows) setFoundNone(rows.length === 0) })
    return () => { stale = true }
  }, [step, user, connectionDetected])

  // The draft opens in Compose once the account is there (components/ConnectHere.tsx).
  const { activeWorkspace } = useWorkspace()
  const draftPostId = saveResult?.kind === 'draft' ? saveResult.postId : undefined
  const holdDraft = () => {
    if (user && draftPostId) keepPost({ userId: user.id, workspaceId: activeWorkspace?.id || null }, { text: '', draftId: draftPostId })
  }
  const connectLast = useConnectHere({
    workspace: activeWorkspace,
    userId: user?.id ?? null,
    where: 'setup_end',
    beforeLeaving: async () => { holdDraft(); return true },
    holdWords: holdDraft,
    onConnected: platform => {
      void markActivated(user?.id)
      // The draft is named in the address: this opens Compose without a page load,
      // where what the tab holds can be read twice and lost the second time.
      router.push(`/compose?${draftPostId ? `draft=${draftPostId}&` : ''}connected=${platform}&from_setup=1`)
    },
  })

  // Leaves only once the save has settled, and by replace, so Back from Video
  // Studio doesn't land in setup again.
  useEffect(() => {
    if (toStudio && saveResult) router.replace('/tiktok/studio?from=onboarding&connected=1')
  }, [toStudio, saveResult, router])

  const progress = ((step - 1) / (STEPS.length - 1)) * 100
  const platformData = LIVE_PLATFORMS.find(p => p.id === selectedPlatform)

  // Start the connect for whatever they picked, from here.
  //
  // The form platforms open inline. The rest leave for a consent screen, in this
  // tab: a new one left people on the wrong copy of setup (lib/setup-state.ts).
  // The place is already saved, and the cookie brings the connect back here.
  const startConnect = () => {
    if (!platformData || leaving) return
    track('connect_clicked', { platform: platformData.id })
    setConnectError(null)

    if (platformData.connect === 'modal') { setInlineModal(platformData.id); return }

    const href = platformData.connect === 'invite'
      ? '/api/accounts/discord/bot-connect'
      : OAUTH_ROUTES[platformData.id]
    if (!href) return
    setSetupReturnCookie(platformData.id)
    noteConnectLeft(platformData.id)
    setLeaving(true)
    window.location.assign(href)
  }

  // A form modal reporting success is a connection we know about immediately,
  // so skip waiting for the next poll tick.
  const onInlineConnected = (platform: string) => {
    track('connect_succeeded', { platform })
    void markActivated(user?.id)
    setInlineModal(null)
    setConnectionDetected(true)
    setTimeout(() => goOnFrom(platform), 1200)
  }
  const charLimit = CHAR_LIMITS[selectedPlatform] ?? 300
  // Past this the platform refuses the post. Setup saves its first post without
  // going through /api/posts/create, which checks it for every other post.
  const hardLimit = PLATFORM_TEXT_LIMITS[selectedPlatform] ?? Infinity
  const tooLong = starterPost.trim().length > hardLimit
  const isUpgraded = upgradedPlan !== 'free' || searchParams.get('upgraded') === 'true'
  // Starter posts are only scheduled when a platform is actually connected —
  // otherwise they have no destination and would just fail. Drives honest copy below.
  // Read from what the save actually returned, not from what we intended to do.
  // The old version derived this from component state and step 5 announced
  // success on the strength of it, while the insert it was describing had been
  // skipped entirely.
  const didSchedule = saveResult?.kind === 'scheduled'
  const didDraft    = saveResult?.kind === 'draft'
  const didSend     = saveResult?.kind === 'sent'
  // Their draft is waiting on a channel: the last button goes to add one.
  const needsChannel = didDraft && saveResult?.why === 'channel'
  // Connected only TikTok: the last step goes to Video Studio, not Compose.
  const tiktokFirst = connectionDetected && selectedPlatform === 'tiktok'

  return (
    <div className="min-h-dvh bg-theme flex flex-col">

      {/* Header */}
      <div className="bg-surface border-b border-theme px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <img src="/logo.png" alt="SocialMate" className="w-7 h-7 rounded-lg" />
          <span className="font-bold text-base tracking-tight">SocialMate Studio</span>
        </div>
        <div className="flex items-center gap-4">
          {!restoring && !toStudio && <span className="text-xs text-gray-400 dark:text-gray-500 font-semibold">Step {step} of {STEPS.length}</span>}
          {!toStudio && <button
            onClick={async () => {
              // On the welcome step, Skip goes to connecting, not to an empty
              // dashboard: 16 of the 41 signups in the 30 days to Dec 17 who
              // never connected anything pressed Skip here, on step 1.
              if (step === 1) {
                track('onboarding_skipped', { step, to: 'connect' })
                setQuickMode(true)
                if (!displayName.trim()) setDisplayName(user?.email?.split('@')[0] || 'Friend')
                setStep(2)
                return
              }
              track('onboarding_skipped', { step })
              setReady(false)
              clearStoredSetup()
              clearSetupReturnCookie()
              await markActivated(user?.id)
              router.push('/dashboard')
            }}
            className="text-xs text-gray-400 dark:text-gray-500 hover:text-black dark:hover:text-white transition-colors font-semibold">
            {step === 1 ? 'Skip to connecting →' : 'Skip setup →'}
          </button>}
        </div>
      </div>

      {/* Progress bar */}
      <div className="w-full bg-gray-100 dark:bg-gray-800 h-1">
        <div className="bg-gradient-to-r from-amber-400 to-amber-500 h-1 transition-all duration-500 ease-out" style={{ width: `${progress}%` }} />
      </div>

      {toStudio ? (
        <div role="status" className="flex-1 flex flex-col items-center justify-center gap-4 px-6 py-16 text-center">
          <Tomo name="phone-recording" size={96} />
          <p className="text-lg font-bold">TikTok is connected</p>
          <p className="text-sm text-gray-500 dark:text-gray-400">Opening Video Studio so you can post your first video…</p>
        </div>
      ) : restoring ? (
        <div className="flex-1 flex items-center justify-center py-16">
          <div role="status" aria-label="Loading your setup"
            className="w-8 h-8 border-2 border-black/20 border-t-black dark:border-white/20 dark:border-t-white rounded-full animate-spin" />
        </div>
      ) : (<>
      {/* Step pills */}
      <div className="flex items-center justify-center gap-1 py-4 overflow-x-auto px-4">
        {STEPS.map((s, i) => (
          <div key={s.id} className="flex items-center gap-1 flex-shrink-0">
            <div className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-semibold transition-all ${
              step === s.id ? 'bg-black text-white dark:bg-white dark:text-black' :
              step > s.id  ? 'bg-gray-200 dark:bg-gray-700 text-gray-500 dark:text-gray-400' :
                             'text-gray-300 dark:text-gray-600'
            }`}>
              <span>{step > s.id ? '✓' : s.id}</span>
              <span className="hidden md:inline">{s.label}</span>
            </div>
            {i < STEPS.length - 1 && (
              <div className={`w-4 h-px ${step > s.id ? 'bg-gray-300 dark:bg-gray-600' : 'bg-gray-100 dark:bg-gray-800'}`} />
            )}
          </div>
        ))}
      </div>

      <div className="flex-1 flex items-start justify-center px-4 pb-12 pt-2">
        <div className="w-full max-w-2xl">

          {/* ── STEP 1 — WELCOME ── */}
          {step === 1 && (
            <div className="bg-surface border border-theme rounded-3xl p-5 sm:p-8 md:p-10 shadow-2xl shadow-black/[0.03] dark:shadow-black/30 animate-step-in">
              {referralCode && (
                <div className="bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800 rounded-2xl px-4 py-3 mb-6 flex items-center gap-3">
                  <PartyPopper size={20} strokeWidth={1.75} className="text-emerald-600" />
                  <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400">You were invited by a friend — you'll both earn bonus credits when you upgrade.</p>
                </div>
              )}

              <div className="text-center mb-7">
                <Tomo name="happy" size={96} className="mx-auto mb-3" />
                <h1 className="font-display text-3xl font-semibold tracking-tight mb-2">Welcome to SocialMate</h1>
                <p className="text-gray-400 dark:text-gray-500 text-sm">Set up in under 2 minutes. Both questions are optional.</p>
              </div>

              <div className="mb-5">
                <label className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wide block mb-2">What should we call you?</label>
                <input
                  type="text"
                  value={displayName}
                  onChange={e => setDisplayName(e.target.value)}
                  placeholder="Your name or brand..."
                  onKeyDown={e => e.key === 'Enter' && goToPlatforms()}
                  className="w-full px-4 py-3 text-lg font-semibold text-center border border-gray-200 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100 rounded-2xl focus:outline-none focus:border-black dark:focus:border-white transition-all"
                  autoFocus
                />
              </div>

              {/* Goal selection */}
              <div className="mb-5">
                <label className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wide block mb-2">What's your main goal?</label>
                <div className="grid grid-cols-1 gap-2">
                  {[
                    { id: 'schedule',  icon: CalendarDays, label: 'Schedule & publish content', desc: 'Plan posts across platforms in advance' },
                    { id: 'grow',      icon: TrendingUp,   label: 'Grow my audience',           desc: 'Build reach with consistent posting + AI tools' },
                    { id: 'clients',   icon: Users,        label: 'Manage client accounts',     desc: 'Handle multiple brands from one workspace' },
                  ].map(g => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setOnboardingGoal(g.id)}
                      className={`flex items-center gap-3 px-4 py-3 rounded-2xl border-2 text-left transition-all ${
                        onboardingGoal === g.id
                          ? 'border-black dark:border-white bg-gray-50 dark:bg-gray-800'
                          : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
                      }`}>
                      <g.icon className="w-5 h-5 flex-shrink-0" strokeWidth={1.75} />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-gray-800 dark:text-gray-100 leading-tight">{g.label}</p>
                        <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">{g.desc}</p>
                      </div>
                      {onboardingGoal === g.id && <Check size={16} strokeWidth={2.5} className="ml-auto text-black dark:text-white flex-shrink-0" />}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-blue-50 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-900 rounded-2xl p-4 mb-4">
                <div className="flex items-start gap-3">
                  <Zap size={20} strokeWidth={1.75} className="text-blue-600" />
                  <div>
                    <p className="text-xs font-extrabold text-blue-800 dark:text-blue-300 mb-1">Complete setup → earn 50 bonus AI credits</p>
                    <p className="text-xs text-blue-600 dark:text-blue-400">Refer a friend after and you both earn 25 more.</p>
                  </div>
                </div>
              </div>

              {/* Compact IRIS opt-in */}
              <button
                type="button"
                aria-pressed={irisOptIn}
                onClick={() => { irisTouched.current = true; setIrisOptIn(v => !v) }}
                className="w-full flex items-center gap-3 px-4 py-3 mb-5 rounded-2xl border border-gray-200 dark:border-gray-700 text-left hover:border-gray-300 dark:hover:border-gray-600 transition-all">
                <div className={`w-4 h-4 flex-shrink-0 rounded border-2 flex items-center justify-center transition-all ${irisOptIn ? 'bg-amber-500 border-amber-500' : 'border-gray-300 dark:border-gray-600'}`}>
                  {irisOptIn && <Check size={10} strokeWidth={3} className="text-white" />}
                </div>
                <p className="text-xs text-gray-600 dark:text-gray-400">
                  <span className="font-bold text-gray-800 dark:text-gray-200 inline-flex items-center gap-1"><Mailbox size={12} strokeWidth={2} /> IRIS Dispatch</span>: our build-in-public newsletter, every two weeks. No spam.
                </p>
              </button>

              <button
                onClick={goToPlatforms}
                className="w-full py-3.5 bg-black text-white dark:bg-white dark:text-black text-sm font-bold rounded-2xl hover:opacity-80 active:scale-[0.98] transition-all duration-150">
                Let's go →
              </button>

              <button
                onClick={() => {
                  setQuickMode(true)
                  if (!displayName.trim()) setDisplayName(user?.email?.split('@')[0] || 'Friend')
                  setStep(2)
                }}
                className="w-full mt-3 py-2.5 text-xs text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 transition-colors font-semibold">
                Quick Start — skip the tour, just connect my account →
              </button>
            </div>
          )}

          {/* ── STEP 2 — PICK PLATFORM ── */}
          {step === 2 && (
            <div className="bg-surface border border-theme rounded-3xl p-5 sm:p-8 md:p-10 shadow-2xl shadow-black/[0.03] dark:shadow-black/30 animate-step-in">
              <div className="text-center mb-8">
                <Smartphone className="w-12 h-12 mx-auto mb-4" strokeWidth={1.5} />
                <h2 className="font-display text-2xl font-semibold tracking-tight mb-2">Which platform do you mainly post on?</h2>
                <p className="text-gray-400 dark:text-gray-500 text-sm">Pick one to start — you can connect more later from Settings.</p>
              </div>

              {/* TikTok-first signups see the multi-platform case before any
                  connect button: the same video to TikTok and YouTube Shorts. */}
              {leadWithTiktok && (
                <div className="mb-6 rounded-2xl border-2 border-black dark:border-white p-4 sm:p-5">
                  <p className="text-sm font-extrabold">Where does your next video go?</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 mb-3">Upload it once in SocialMate and it posts to every one you tick.</p>
                  <div className="space-y-2">
                    <div className="flex items-center gap-3 min-h-[44px] px-3 rounded-xl bg-gray-50 dark:bg-gray-800/60">
                      <input type="checkbox" checked readOnly disabled className="h-4 w-4" aria-label="TikTok" />
                      <PlatformGlyph id="tiktok" size={18} />
                      <span className="text-sm font-bold flex-1">TikTok</span>
                    </div>
                    <label className="flex items-center gap-3 min-h-[44px] px-3 rounded-xl bg-gray-50 dark:bg-gray-800/60 cursor-pointer">
                      <input type="checkbox" checked={videoYouTube} onChange={e => chooseVideoYouTube(e.target.checked)} className="h-4 w-4" />
                      <PlatformGlyph id="youtube" size={18} />
                      <span className="text-sm font-bold flex-1">YouTube Shorts</span>
                      <span className="text-[10px] font-extrabold px-1.5 py-0.5 bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-400 rounded-full">Free</span>
                    </label>
                    <div className="flex items-center gap-3 min-h-[44px] px-3 rounded-xl opacity-50">
                      <input type="checkbox" disabled className="h-4 w-4" aria-label="Instagram Reels, not available yet" />
                      <PlatformGlyph id="instagram" size={18} />
                      <span className="text-sm font-bold flex-1">Instagram Reels</span>
                      <span className="text-[11px] text-gray-500 dark:text-gray-400">After Meta&apos;s review</span>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      track('onboarding_video_targets', { targets: videoYouTube ? 'tiktok,youtube' : 'tiktok' })
                      setSelectedPlatform('tiktok')
                      setConnectError(null); setCheckMissed(false); setPollExpired(false)
                      setStep(3)
                    }}
                    className="mt-4 w-full min-h-[48px] bg-black dark:bg-white text-white dark:text-black text-sm font-extrabold rounded-2xl hover:opacity-90 transition-all">
                    {videoYouTube ? 'Connect TikTok first, YouTube next →' : 'Connect TikTok →'}
                  </button>
                  <p className="text-[11px] text-gray-400 dark:text-gray-500 text-center mt-3">Or start somewhere else:</p>
                </div>
              )}

              {/* Two groups, because "which platform" and "how much work is
                  this about to be" are the same question at this step, and
                  hiding the second half is what loses people one screen later. */}
              {([
                { title: 'Connects in two clicks', items: leadWithTiktok ? TWO_CLICK_TIKTOK_FIRST : TWO_CLICK },
                { title: 'Needs one thing first',  items: NEEDS_SETUP },
              ]).map(group => (
                <div key={group.title} className="mb-6">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-gray-400 dark:text-gray-500 mb-2 px-1">
                    {group.title}
                  </p>
                  <div className="space-y-3">
                    {group.items.map(p => (
                      <button
                        key={p.id}
                        onClick={() => {
                          setSelectedPlatform(p.id)
                          setConnectError(null); setCheckMissed(false); setPollExpired(false)
                          setStep(3)
                        }}
                        className="w-full flex items-center gap-4 p-4 rounded-2xl border-2 border-gray-100 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-500 text-left transition-all group">
                        <PlatformGlyph id={p.id} size={22} className="flex-shrink-0" />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-sm font-bold">{p.label}</p>
                            {p.badge && (
                              <span className="text-[10px] font-extrabold px-1.5 py-0.5 bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-400 rounded-full leading-none flex-shrink-0 inline-flex items-center gap-1"><Zap size={9} strokeWidth={2.5} />{p.badge}</span>
                            )}
                          </div>
                          <p className="text-xs text-gray-400 dark:text-gray-500">{p.desc}</p>
                          {p.needs && (
                            <p className="text-xs text-amber-600 dark:text-amber-500 mt-0.5">Needs {p.needs}</p>
                          )}
                          {p.caveat && (
                            <p className="text-xs text-amber-600 dark:text-amber-500 mt-0.5">{p.caveat}</p>
                          )}
                        </div>
                        <span className="text-gray-300 dark:text-gray-600 group-hover:text-black dark:group-hover:text-white transition-colors text-sm font-bold flex-shrink-0">→</span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}

              <button onClick={() => setStep(1)}
                className="w-full py-2.5 border border-gray-200 dark:border-gray-700 text-sm font-semibold rounded-2xl hover:border-gray-400 transition-all text-gray-500 dark:text-gray-400">
                ← Back
              </button>
            </div>
          )}

          {/* ── STEP 3 — CONNECT ── */}
          {step === 3 && (
            <div className="bg-surface border border-theme rounded-3xl p-5 sm:p-8 md:p-10 shadow-2xl shadow-black/[0.03] dark:shadow-black/30 animate-step-in">
              <div className="text-center mb-8">
                <div className="mb-4 flex justify-center">{selectedPlatform ? <PlatformGlyph id={selectedPlatform} size={44} /> : <Link2 size={44} strokeWidth={1.5} />}</div>
                <h2 className="font-display text-2xl font-semibold tracking-tight mb-2">
                  Connect your {platformData?.label} account
                </h2>
                {connectionDetected ? (
                  <p className="text-green-600 dark:text-green-400 font-bold text-sm inline-flex items-center gap-1"><Check size={14} strokeWidth={2.5} /> Account connected — moving you along…</p>
                ) : (
                  <p className="text-gray-400 dark:text-gray-500 text-sm">
                    {platformData?.connect === 'modal' ? 'Connect it right here.' : "You'll come right back here after."}
                  </p>
                )}
              </div>

              {connectionDetected ? (
                <div className="flex justify-center py-4">
                  <div className="w-6 h-6 border-2 border-black/20 border-t-black dark:border-white/20 dark:border-t-white rounded-full animate-spin" />
                </div>
              ) : (
                <>
                  {connectError && (
                    <div role="alert" className="mb-4 p-4 rounded-2xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900">
                      <p className="text-xs font-bold text-red-700 dark:text-red-300">{connectError}</p>
                      <p className="text-xs text-red-600 dark:text-red-400 mt-1">Try again, pick another platform, or skip for now.</p>
                    </div>
                  )}
                  {/* What this platform needs, said before they click, with a
                      direct link to go get it. Previously this step sent people
                      to /accounts in a new tab with no indication of which of
                      the seven platforms they had just chosen, and no mention
                      that Bluesky wants a credential from another website. */}
                  {/* On Free nothing can go out to X, and three people in two weeks
                      connected it here, saved a draft and never came back. */}
                  {selectedPlatform === 'twitter' && !isUpgraded && (
                    <div className="mb-4 p-4 rounded-2xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/50">
                      <p className="text-xs font-bold text-amber-800 dark:text-amber-300">Posting to X needs Pro or an X Booster pack</p>
                      <p className="text-xs text-amber-700 dark:text-amber-400 mt-1">You can connect it now and post later. To send something today for free, start with another platform.</p>
                      <button type="button" onClick={() => setStep(2)} className="min-h-[44px] text-xs font-bold text-amber-800 dark:text-amber-300 underline underline-offset-2">Pick a free platform</button>
                    </div>
                  )}
                  {platformData?.needs && (
                    <div className="mb-4 p-4 rounded-2xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/50">
                      <p className="text-xs font-bold text-amber-800 dark:text-amber-300 mb-1">
                        First you need {platformData.needs}
                      </p>
                      {NEEDS_LINKS[selectedPlatform] && (
                        <a
                          href={NEEDS_LINKS[selectedPlatform].href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-semibold text-amber-700 dark:text-amber-400 underline underline-offset-2">
                          {NEEDS_LINKS[selectedPlatform].label} →
                        </a>
                      )}
                    </div>
                  )}

                  <button
                    onClick={startConnect}
                    disabled={leaving}
                    className="flex items-center justify-center gap-2 w-full py-4 mb-3 bg-black text-white dark:bg-white dark:text-black text-sm font-bold rounded-2xl hover:opacity-80 active:scale-[0.98] transition-all duration-150 disabled:opacity-60">
                    {leaving
                      ? `Opening ${platformData?.label}…`
                      : <><PlatformGlyph id={selectedPlatform} size={15} /> Connect {platformData?.label}</>}
                  </button>
                  <p className="text-xs text-center text-gray-400 dark:text-gray-500 mb-4">
                    {platformData && connectHint(platformData)}
                  </p>
                  {CONNECT_PROMISE[selectedPlatform] && (
                    <p className="-mt-2 mb-4 text-center text-xs leading-relaxed text-gray-500 dark:text-gray-400">{CONNECT_PROMISE[selectedPlatform]}</p>
                  )}
                  {selectedPlatform === 'discord' && (
                    <p className="text-xs text-center text-gray-500 dark:text-gray-400 -mt-2 mb-4 leading-relaxed">
                      {DISCORD_NEEDS_SERVER}{' '}
                      <a href={DISCORD_CREATE_SERVER_URL} target="_blank" rel="noopener noreferrer"
                        className="font-semibold underline">No server yet? Make one free</a>
                    </p>
                  )}

                  {/* The escape hatch for when polling and the focus check both
                      miss. Without it, someone who has genuinely connected has
                      no way to tell us so, and Skip is their only live control. */}
                  <button
                    onClick={async () => {
                      setCheckingConnection(true)
                      setCheckMissed(false)
                      const found = await checkConnectionRef.current?.()
                      setCheckingConnection(false)
                      if (!found) setCheckMissed(true)
                    }}
                    disabled={checkingConnection}
                    className="w-full py-3 mb-2 border border-gray-300 dark:border-gray-600 text-sm font-bold rounded-2xl hover:border-gray-500 transition-all disabled:opacity-60">
                    {checkingConnection ? 'Checking…' : "I've connected — check now"}
                  </button>

                  {checkMissed && (
                    <p className="text-xs text-center text-amber-600 dark:text-amber-500 mb-3">
                      Still not seeing it. Tap Connect to try again.
                    </p>
                  )}
                  {pollExpired && !checkMissed && (
                    <p className="text-xs text-center text-gray-400 dark:text-gray-500 mb-3">
                      Taking a while? Hit check above once you&apos;re done — we&apos;ll pick it up.
                    </p>
                  )}

                  <div className="flex gap-3 mt-4">
                    <button onClick={() => setStep(2)}
                      className="px-6 py-3 border border-gray-200 dark:border-gray-700 text-sm font-semibold rounded-2xl hover:border-gray-400 transition-all">
                      ← Back
                    </button>
                    {/* Was flex-1, which made Skip the widest control on the
                        screen at the exact step we need people not to skip. */}
                    <button onClick={() => setStep(quickMode ? 5 : 4)}
                      className="px-6 py-3 text-sm font-semibold text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 transition-all">
                      Skip for now →
                    </button>
                  </div>
                  <p className="text-xs text-center text-gray-400 dark:text-gray-500 mt-3">
                    You can connect accounts anytime from Settings → Accounts
                  </p>
                </>
              )}
            </div>
          )}

          {/* ── STEP 4 — FIRST POST ── */}
          {step === 4 && (() => {
            // TikTok takes video and the scheduler has no text path for it, so a text
            // starter post can only be saved as a draft for a TikTok-only user.
            const tiktokOnly = connectionDetected && selectedPlatform === 'tiktok'
            // undefined while X's plan or the channel is still being looked up.
            const draftOnly = !needsDraftCheck ? null
              : draftCheck?.platform === selectedPlatform ? draftCheck.why : undefined
            const canScheduleText = connectionDetected && !tiktokOnly && draftOnly === null
            // Theirs once they type: a starter button would write over it.
            const ownWords = starterPost.trim() !== '' && !isStarterDraft(starterPost)
            // Someone who connected only TikTok used to be handed a text post
            // here that could only become a draft, then sent to Compose to open
            // it, where nothing they had connected could take it. Most people
            // who connect anything connect only TikTok (65 of 99, Nov 20, 2026),
            // and their first post is a video, so say that and go to the Studio.
            if (tiktokOnly) return (
            <div className="bg-surface border border-theme rounded-3xl p-5 sm:p-8 md:p-10 shadow-2xl shadow-black/[0.03] dark:shadow-black/30 animate-step-in">
              <div className="text-center mb-6">
                <Tomo name="phone-recording" size={96} className="mx-auto mb-3" />
                <h2 className="font-display text-2xl font-semibold tracking-tight mb-2">Your first TikTok is a video</h2>
                <p className="text-gray-400 dark:text-gray-500 text-sm">
                  In Video Studio you pick a video from your phone or computer, trim it, choose who can
                  see it, and post it now or schedule it.
                </p>
              </div>
              <button onClick={() => { setStarterPost(''); setStep(5) }}
                className="w-full py-3.5 bg-black text-white dark:bg-white dark:text-black text-sm font-bold rounded-2xl hover:opacity-80 active:scale-[0.98] transition-all duration-150">
                Next →
              </button>
            </div>
            )
            return (
            <div className="bg-surface border border-theme rounded-3xl p-5 sm:p-8 md:p-10 shadow-2xl shadow-black/[0.03] dark:shadow-black/30 animate-step-in">
              <div className="text-center mb-6">
                <Tomo name="laptop-excited" size={96} className="mx-auto mb-3" />
                <h2 className="font-display text-2xl font-semibold tracking-tight mb-2">{toolDraftFrom ? 'Your first post is ready' : 'What do you want to say?'}</h2>
                <p className="text-gray-400 dark:text-gray-500 text-sm">
                  {toolDraftFrom
                    ? `This is the post you wrote in our free ${TOOL_LABELS[toolDraftFrom]}. Change anything you like${canScheduleText ? ', then send it' : ''}.`
                    : `One line is enough. ${canScheduleText ? 'It goes out' : "It's saved"} exactly as you type it.`}
                </p>
              </div>

              <div className="border border-gray-200 dark:border-gray-700 rounded-2xl p-4 mb-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-gray-400 dark:text-gray-500">Your first post</span>
                  <span className={`text-xs font-semibold ${starterPost.length > charLimit ? 'text-red-500' : 'text-gray-400 dark:text-gray-500'}`}>
                    {starterPost.length} / {charLimit}
                  </span>
                </div>
                <textarea
                  ref={starterRef}
                  value={starterPost}
                  onChange={e => {
                    if (!e.target.value.trim()) lastGenerated.current = ''
                    setStarterPost(e.target.value)
                    setNeedsWords(false)
                  }}
                  rows={3}
                  aria-label="Your first post"
                  aria-invalid={needsWords}
                  placeholder={FIRST_POST_IDEAS[ideaIndex].example}
                  className="w-full text-base sm:text-sm placeholder-gray-400 dark:placeholder-gray-500 text-gray-800 dark:text-gray-200 bg-transparent resize-none outline-none leading-relaxed"
                />
              </div>

              {/* Under the box, so it doesn't jump when typing hides these. */}
              {!starterPost.trim() && (
                <div className="grid grid-cols-3 gap-2 mb-5" role="group" aria-label="Ideas for your first post">
                  {FIRST_POST_IDEAS.map((idea, i) => (
                    <button key={idea.label} type="button" aria-pressed={i === ideaIndex}
                      onClick={() => { setIdeaIndex(i); starterRef.current?.focus() }}
                      className={`px-1 min-h-[44px] rounded-xl border text-xs font-semibold transition-colors ${i === ideaIndex
                        ? 'bg-black text-white border-black dark:bg-white dark:text-black dark:border-white'
                        : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:border-gray-400'}`}>
                      {idea.label}
                    </button>
                  ))}
                </div>
              )}

              {needsWords && (
                <p role="alert" className="text-xs font-semibold text-red-600 dark:text-red-400 mb-4">
                  Type a line first, or press &quot;Write one for me&quot;.
                </p>
              )}

              {canScheduleText && tooLong && (
                <p role="alert" className="text-xs font-semibold text-red-600 dark:text-red-400 mb-4">
                  {platformData?.label} takes up to {hardLimit.toLocaleString('en-US')} characters. Shorten your post to schedule it.
                </p>
              )}

              {canScheduleText && firstPostError && (
                <div role="alert" className="mb-4 rounded-2xl border border-red-200 bg-red-50 p-4 dark:border-red-900 dark:bg-red-950/30">
                  <p className="text-xs font-bold text-red-700 dark:text-red-300">{firstPostError}</p>
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">Your words are still here.</p>
                </div>
              )}

              {canScheduleText && !pickTime ? (
                <p className="mb-5 text-center text-xs text-gray-500 dark:text-gray-400">
                  Goes to {platformData?.label} as soon as you press Post it now.{' '}
                  <button type="button" onClick={() => setPickTime(true)} className="min-h-[44px] font-bold underline underline-offset-2">Pick a time instead</button>
                </p>
              ) : canScheduleText ? (
                <div className="mb-5">
                  <label className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wide block mb-2">
                    When should it go out?
                  </label>
                  {/* Stacked on narrow phones: side by side, the time box ran off the screen. */}
                  <div className="grid grid-cols-1 min-[420px]:grid-cols-[minmax(0,1fr)_9rem] gap-3">
                    <input
                      type="date"
                      value={scheduleDate}
                      onChange={e => setScheduleDate(e.target.value)}
                      className="w-full min-w-0 px-4 py-3 text-sm border border-gray-200 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100 dark:[color-scheme:dark] rounded-2xl focus:outline-none focus:border-black dark:focus:border-white transition-all"
                    />
                    <input
                      type="time"
                      value={scheduleTime}
                      onChange={e => setScheduleTime(e.target.value)}
                      className="w-full min-w-0 px-4 py-3 text-sm border border-gray-200 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100 dark:[color-scheme:dark] rounded-2xl focus:outline-none focus:border-black dark:focus:border-white transition-all"
                    />
                  </div>
                  <p className="text-xs text-gray-400 dark:text-gray-500 mt-1.5">
                    Goes to {platformData?.label} in your local time.{' '}
                    <button type="button" onClick={() => setPickTime(false)} className="min-h-[44px] font-bold underline underline-offset-2">Post it now instead</button>
                  </p>
                </div>
              ) : draftOnly === undefined ? null : (
                <p className="text-xs text-center text-amber-600 dark:text-amber-500 mb-5">
                  {draftOnly === 'x'
                    ? <>Posting to X needs the Pro plan, so we&apos;ll save this as a draft. You can upgrade on the next screen.</>
                    : draftOnly === 'channel'
                    ? <>{platformData?.label} needs a channel to post into, so we&apos;ll save this as a draft. Add one under Accounts, then schedule it from Drafts.</>
                    : <>No account connected yet, so we&apos;ll save this as a draft. Connect a platform and you can schedule it from Drafts in one click.</>}
                </p>
              )}

              <div className="flex flex-col-reverse min-[360px]:flex-row gap-3 mb-3">
                {!ownWords && !toolDraftFrom && (
                  <button
                    onClick={() => {
                      const next = starterPost.trim() ? (draftIndex + 1) % starterDraftCount(onboardingGoal) : draftIndex
                      setDraftIndex(next)
                      lastGenerated.current = starterDraft(onboardingGoal, next)
                      setStarterPost(lastGenerated.current)
                      setNeedsWords(false)
                    }}
                    className="px-4 sm:px-6 py-3 border border-gray-200 dark:border-gray-700 text-sm font-semibold rounded-2xl hover:border-gray-400 transition-all">
                    {starterPost.trim() ? 'Another idea' : 'Write one for me'}
                  </button>
                )}
                {/* Never greyed out for an empty box: a press says what is missing. */}
                <button onClick={async () => {
                    if (!starterPost.trim()) { setNeedsWords(true); starterRef.current?.focus(); starterRef.current?.scrollIntoView({ block: 'center' }); return }
                    if (canScheduleText && !pickTime) { void sendFirstPost(); return }
                    // A refused try is reopened from the last screen unless they schedule it here.
                    if (canScheduleText && firstPost?.postId && !(await dropRefused())) return
                    setStep(5)
                  }}
                  disabled={sendingFirst || (canScheduleText && tooLong)}
                  className="min-[360px]:flex-1 py-3 bg-black text-white dark:bg-white dark:text-black text-sm font-bold rounded-2xl hover:opacity-80 active:scale-[0.98] transition-all duration-150 disabled:opacity-40">
                  {sendingFirst ? 'Posting...' : canScheduleText ? (pickTime ? 'Schedule it →' : 'Post it now') : draftOnly === undefined ? 'Next →' : 'Save as draft →'}
                </button>
              </div>

              <button disabled={sendingFirst} onClick={() => { if (!firstPost) setStarterPost(''); setStep(5) }}
                className="w-full text-xs text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 transition-colors py-2">
                Skip for now
              </button>
            </div>
            )
          })()}

          {/* ── STEP 5 — DONE ── */}
          {step === 5 && (
            <div className="bg-surface border border-theme rounded-3xl p-5 sm:p-8 md:p-10 shadow-2xl shadow-black/[0.03] dark:shadow-black/30 animate-step-in text-center">
              {searchParams.get('upgraded') === 'true' && (
                <div className="bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-800 rounded-2xl px-4 py-3 mb-6 flex items-center gap-3 text-left">
                  <PartyPopper size={20} strokeWidth={1.75} className="text-green-600" />
                  <div>
                    <p className="text-sm font-extrabold text-green-700 dark:text-green-400">Payment confirmed — you're on Pro!</p>
                    <p className="text-xs text-green-600 dark:text-green-500 mt-0.5">500 AI credits and all Pro features are now active.</p>
                  </div>
                </div>
              )}

              <Tomo name={nothingConnected ? 'happy' : 'celebrating'} size={nothingConnected ? 80 : 112} className="mx-auto mb-3" />
              <h2 className="font-display text-3xl font-semibold tracking-tight mb-2">
                {nothingConnected ? `One thing left, ${displayName || 'friend'}` : didSend ? `It's live, ${displayName || 'friend'}!` : `You're all set, ${displayName || 'friend'}!`}
              </h2>
              <p className="text-gray-400 dark:text-gray-500 mb-6 text-sm">
                {nothingConnected
                  ? didDraft
                    ? 'Your first post is saved. Connect an account and it opens, ready to send.'
                    : 'Connect an account so your first post has somewhere to go. It takes about a minute.'
                  : didSend
                  ? `Your first post is on ${platformData?.label ?? 'your account'}. Go and look, then line up the next one.`
                  : didSchedule
                  ? `Your first post is scheduled for ${saveResult?.detail ?? 'the time you picked'}.`
                  : didDraft
                    ? saveResult?.why === 'x'
                      ? 'Your first post is saved in Drafts. Posting to X needs the Pro plan; once you have it, schedule it from there.'
                      : saveResult?.why === 'channel'
                      ? `Your first post is saved in Drafts. Add your ${platformData?.label} channel, then schedule it from there.`
                      : firstPostError
                      ? `${platformData?.label ?? 'The platform'} didn't take your first post yet. Open it to fix what's wrong and send it again.`
                      : 'Your first post is saved in Drafts. Connect a platform and you can schedule it in one click.'
                    : saveResult?.kind === 'error'
                      ? 'Your account is ready, but we could not save that post. Nothing was lost — write it again from Compose.'
                      : 'Your account is ready.'}
              </p>

              {nothingConnected && !saving && (
                <div className="mb-5 text-left">
                  <ConnectHere connect={connectLast.connect} leavingFor={connectLast.leavingFor} withX={isUpgraded} withTikTok first={selectedPlatform} />
                </div>
              )}

              <div className="bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-800 rounded-2xl p-5 mb-5 text-left">
                <div className="flex items-center gap-3">
                  <Zap size={28} strokeWidth={1.75} className="text-green-600" />
                  <div>
                    <p className="text-sm font-extrabold text-green-700 dark:text-green-400">50 bonus AI credits added!</p>
                    <p className="text-xs text-green-600 dark:text-green-500 mt-0.5">Refer a friend and you both earn 25 more credits on top.</p>
                  </div>
                </div>
              </div>

              {/* Both this and Go to Dashboard below are pure navigation. The
                  save runs on arrival at this step, so neither button can be
                  the thing that decides whether the account was written. They
                  are held until it settles, because leaving mid-write is exactly
                  how the starter post used to disappear. This one sits above the
                  upgrade offer: below it, a phone never showed it. */}
              {saving ? (
                <div className="flex items-center justify-center gap-3 w-full py-4 mb-5 bg-violet-600/40 text-white text-sm font-extrabold rounded-2xl">
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Setting up your account…
                </div>
              ) : nothingConnected && !toolDraftWaiting ? null : (
                // The draft itself, in Compose, where it can be sent once a
                // platform is connected. /drafts could only list it.
                <Link href={didSend ? '/compose' : didSchedule ? '/calendar'
                  : needsChannel ? (selectedPlatform === 'telegram' ? '/accounts/destinations' : '/accounts#needs-channel-discord')
                  : didDraft ? (saveResult?.postId ? `/compose?draft=${saveResult.postId}` : '/drafts')
                  : toolDraftWaiting ? '/compose?from=tool'
                  : tiktokFirst ? '/tiktok/studio?from=onboarding' : '/compose'}
                  className="flex items-center justify-center gap-2 w-full py-4 mb-5 bg-violet-600 hover:bg-violet-700 text-white text-sm font-extrabold rounded-2xl transition-all">
                  {didSend
                    ? <><CalendarDays size={14} strokeWidth={2} /> Schedule Your Next Post →</>
                    : didSchedule
                    ? <><CalendarDays size={14} strokeWidth={2} /> View Your Scheduled Post →</>
                    : needsChannel
                    ? <><Link2 size={14} strokeWidth={2} /> Add Your Channel →</>
                    : didDraft
                    ? <><FileText size={14} strokeWidth={2} /> Open Your Draft →</>
                    : toolDraftWaiting
                    ? <><PenLine size={14} strokeWidth={2} /> Schedule Your Post →</>
                    : tiktokFirst
                    ? <><Smartphone size={14} strokeWidth={2} /> Make Your First TikTok →</>
                    : <><PenLine size={14} strokeWidth={2} /> Write Your First Post →</>}
                </Link>
              )}

              {/* The draft can go somewhere today: X is the one platform Free can't post to. */}
              {!saving && didDraft && saveResult?.why === 'x' && (
                <Link href="/accounts" className="flex items-center justify-center gap-2 w-full min-h-[48px] py-3 mb-5 border-2 border-violet-500 text-violet-700 dark:text-violet-300 text-sm font-extrabold rounded-2xl hover:bg-violet-50 dark:hover:bg-violet-950/30 transition-all">
                  <Link2 size={14} strokeWidth={2} /> Connect a free platform and post it today
                </Link>
              )}

              {/* They ticked YouTube Shorts on step 2: connect it now, in a new
                  tab so this page and its button stay. Studio then offers
                  "Also post to YouTube Shorts" on every video. */}
              {!saving && tiktokFirst && videoYouTube && (
                <a href="/api/accounts/youtube/connect" target="_blank" rel="noopener"
                  className="flex flex-col items-center justify-center w-full min-h-[48px] py-3 mb-5 border-2 border-red-500 text-red-600 dark:text-red-400 text-sm font-extrabold rounded-2xl hover:bg-red-50 dark:hover:bg-red-950/30 transition-all">
                  <span className="inline-flex items-center gap-2"><PlatformGlyph id="youtube" size={16} /> Connect YouTube Shorts too</span>
                  <span className="text-[11px] font-semibold text-gray-500 dark:text-gray-400">Then every video you post in Video Studio can go to both</span>
                </a>
              )}

              {/* Upgrade CTA — only if still on free */}
              {!isUpgraded && (
                <div className="border-2 border-amber-400 bg-amber-50 dark:bg-amber-950/20 rounded-2xl p-5 mb-5 text-left">
                  <div className="mb-3">
                    <p className="text-sm font-extrabold text-amber-800 dark:text-amber-300 inline-flex items-center gap-1.5"><Zap size={14} strokeWidth={2} /> Upgrade to Pro — $8/month</p>
                    <p className="text-xs text-amber-700 dark:text-amber-400 mt-0.5">500 AI credits · 10 AI video edits a month · 5 accounts per platform · Posting to X</p>
                  </div>
                  <div className="mb-3">
                    {couponApplied ? (
                      <div className="flex items-center gap-2 text-xs">
                        <span className="text-green-700 dark:text-green-400 font-bold">
                          {couponApplied.code} — {couponApplied.discount_type === 'percent' ? `${couponApplied.discount_value}% off` : `$${couponApplied.discount_value} off`} applied ✓
                        </span>
                        <button onClick={() => { setCouponApplied(null); setCouponInput('') }} className="text-green-600"><CloseIcon size={12} strokeWidth={2} /></button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <input
                          value={couponInput}
                          onChange={e => { setCouponInput(e.target.value.toUpperCase()); setCouponError(null) }}
                          onKeyDown={e => e.key === 'Enter' && applyCoupon()}
                          placeholder="Coupon code?"
                          className="flex-1 min-w-0 text-xs bg-white dark:bg-gray-900 border border-amber-200 dark:border-amber-800 rounded-xl px-3 py-2 focus:outline-none focus:border-amber-400 dark:text-gray-100"
                        />
                        <button onClick={applyCoupon} disabled={couponValidating || !couponInput.trim()}
                          className="px-3 py-2 bg-amber-100 dark:bg-amber-900/40 hover:bg-amber-200 disabled:opacity-50 text-amber-800 dark:text-amber-300 text-xs font-semibold rounded-xl transition-colors">
                          {couponValidating ? '…' : 'Apply'}
                        </button>
                      </div>
                    )}
                    {couponError && <p className="text-xs text-red-500 mt-1">{couponError}</p>}
                  </div>
                  <button
                    onClick={() => handlePlanCheckout('pro')}
                    disabled={checkoutLoading === 'pro'}
                    className="w-full py-2.5 bg-amber-400 hover:bg-amber-500 text-black text-sm font-bold rounded-xl transition-all disabled:opacity-50 flex items-center justify-center gap-2">
                    {checkoutLoading === 'pro'
                      ? <><div className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin" />Processing...</>
                      : 'Upgrade to Pro →'}
                  </button>
                </div>
              )}

              {/* SM-Give */}
              <div className="rounded-2xl p-5 mb-6 text-left bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800">
                <p className="text-sm font-extrabold text-amber-800 dark:text-amber-300 mb-2">Every plan powers something bigger 🧡</p>
                <p className="text-xs text-amber-700 dark:text-amber-400 leading-relaxed mb-3">
                  2% of every subscription goes to SM-Give — funding school supplies, baby essentials, and care packages for people experiencing homelessness. When you upgrade, you're not just getting more features.
                </p>
                <Link href="/give" className="text-xs font-bold text-amber-800 dark:text-amber-300 underline underline-offset-2 hover:text-amber-900 transition-colors">
                  Learn more →
                </Link>
              </div>

              <Link href="/dashboard?welcome=1"
                aria-disabled={saving}
                className={`block text-center w-full py-3.5 bg-black text-white dark:bg-transparent dark:border dark:border-gray-600 text-sm font-bold rounded-2xl transition-all ${
                  saving ? 'opacity-50 pointer-events-none' : 'hover:opacity-80'
                }`}>
                Go to Dashboard →
              </Link>

              <p className="text-xs text-gray-400 dark:text-gray-500 mt-4">
                Everything can be changed anytime in <Link href="/settings" className="underline">Settings</Link>
              </p>
            </div>
          )}

        </div>
      </div>
      </>)}

      {/* Keeps the cookie bar off the buttons until it is answered. */}
      <div aria-hidden="true" className="cookie-room" />

      {toast && (
        <div style={{ bottom: 'calc(1.5rem + env(safe-area-inset-bottom, 0px))' }}
          className={`fixed right-6 z-50 px-5 py-3 rounded-2xl text-sm font-semibold shadow-lg ${
            toast.type === 'info' ? 'bg-gray-800 text-white' : 'bg-red-500 text-white'
          }`}>
          {toast.type === 'info' ? <Lightbulb size={16} strokeWidth={2} className="inline align-text-bottom mr-1" /> : <XCircle size={16} strokeWidth={2} className="inline align-text-bottom mr-1" />} {toast.message}
        </div>
      )}

      {connectLast.forms}

      {/* The same connect forms /accounts uses, mounted here so connecting
          never requires leaving onboarding. Mastodon has no onSuccess because
          it leaves for the person's own server and comes back through
          proxy.ts, like the other consent screens. */}
      {inlineModal === 'bluesky' && (
        <BlueskyConnectModal
          onSuccess={() => onInlineConnected('bluesky')}
          onClose={() => setInlineModal(null)}
        />
      )}
      {inlineModal === 'telegram' && (
        <TelegramConnectModal
          onSuccess={() => onInlineConnected('telegram')}
          userId={user?.id ?? null}
          onClose={() => setInlineModal(null)}
        />
      )}
      {inlineModal === 'mastodon' && (
        <MastodonConnectModal
          onClose={() => setInlineModal(null)}
          onLeaving={() => { setSetupReturnCookie('mastodon'); noteConnectLeft('mastodon'); setLeaving(true) }}
        />
      )}
    </div>
  )
}
