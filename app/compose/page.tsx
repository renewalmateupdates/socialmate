'use client'
import { useState, useEffect, useMemo, useRef, Suspense } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import Sidebar from '@/components/Sidebar'
import AppPageSkeleton, { AppSkeletonBody } from '@/components/AppPageSkeleton'
import Link from 'next/link'
import { useWorkspace, PLAN_CONFIG } from '@/contexts/WorkspaceContext'
import { scheduleHorizonFrom, scheduleWindowPhrase } from '@/lib/plan'
import UpgradeNudge from '@/components/UpgradeNudge'
import PostImageExporter from '@/components/PostImageExporter'
import { useI18n } from '@/contexts/I18nContext'
import UnsplashCredit from '@/components/UnsplashCredit'
import { track, trackOnce } from '@/lib/analytics'
import StarterDraftBuilder from '@/components/StarterDraftBuilder'
import PlatformIcon, { hasPlatformIcon } from '@/components/landing/PlatformIcon'
import { AlertTriangle, BadgePercent, Ban, BarChart3, Bookmark, BookOpen, Building2, CalendarDays, Check, CheckCircle2, ClipboardList, Clock, Eye, Fish, FlaskConical, Film, Flame, Globe, Hash, Heart, HeartHandshake, HelpCircle, Image as ImageIcon, Lightbulb, ListOrdered, Lock, Mic, MessageCircle, MessagesSquare, Newspaper, Paperclip, PartyPopper, PenLine, Recycle, RefreshCw, Repeat, Repeat2, Reply, Rocket, Scissors, Sparkles, Star, TrendingUp, X as CloseIcon, XCircle, Zap } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { ChevronDown } from 'lucide-react'
import ComposeTabs from '@/components/ComposeTabs'
import { forgetPost, keepPost, keptPost } from '@/lib/compose-keep'
import ConnectHere, { useConnectHere } from '@/components/ConnectHere'
import { connectsHere } from '@/lib/connect-here'
import { connectErrorMessage } from '@/lib/connect-errors'
import { takeConnectLeft } from '@/lib/connect-left'
import { clearComposeReturnCookie } from '@/lib/setup-state'
import { markActivated } from '@/lib/activation'
import { accountPicksOf, matchPicks } from '@/lib/post-accounts'
import { HASHTAGS_COST, REPURPOSE_COST } from '@/lib/ai-tool-costs'
import { loadWorkspacePosts } from '@/lib/workspace-posts'
import { readToolDraft, TOOL_LABELS } from '@/lib/tool-draft'
import { clearToolImage, readToolImage, IMAGE_TOOL_LABELS, type ToolImageMeta } from '@/lib/tool-image'
import { uploadMediaFile } from '@/lib/media-upload'
import { imagesLeftOutMessage, MAX_POST_FILES } from '@/lib/post-length'
import { draftPoll } from '@/lib/compose-poll'
import { useXBoosterBalance } from '@/hooks/useXBoosterBalance'
import { canPostToX, X_BOOSTER_HREF, X_NEEDS_PRO_OR_BOOSTER } from '@/lib/x-posting'
import { listPlatformNames, missingConnections, platformDisplayName } from '@/lib/connected-platforms'
import YouTubeVisibility from '@/components/YouTubeVisibility'
import { DEFAULT_YOUTUBE_PRIVACY, tickedFor, youtubeDetailsOf, youtubePrivacyOf, type YouTubePrivacy } from '@/lib/youtube'
import { postMediaUrls, withoutMediaFile } from '@/lib/publish/post-inputs'
import { usualHour } from '@/lib/usual-hours'
import { isVideoUrl } from '@/lib/publish/video'
import { REMINDER, REMINDER_NAME, REMINDER_NEEDS_MEDIA } from '@/lib/reminder-platform'
import ReminderNote from '@/components/ReminderNote'

function PlatformGlyph({ id, size = 14, className = '' }: { id: string; size?: number; className?: string }) {
  if (!hasPlatformIcon(id)) return <Globe size={size} className={className} strokeWidth={1.75} />
  return <PlatformIcon name={id} size={size} className={className} />
}

const PLATFORMS = [
  { id: 'discord',   name: 'Discord',   limit: 2000,  live: true  },
  { id: 'bluesky',   name: 'Bluesky',   limit: 300,   live: true  },
  { id: 'telegram',  name: 'Telegram',  limit: 4096,  live: true  },
  { id: 'mastodon',  name: 'Mastodon',  limit: 500,   live: true  },
  { id: 'twitter',   name: 'X',         limit: 280,   live: true  },
  { id: 'linkedin',  name: 'LinkedIn',  limit: 3000,  live: true  },
  // Instagram, Facebook Pages and Threads: live for anyone who has connected
  // one, which before Meta App Review means only the admin (REVIEW_GATED).
  { id: 'instagram', name: 'Instagram', limit: 2200,  live: true  },
  // Posts nowhere by itself: the person posts it when we ping them (lib/reminder.ts).
  { id: REMINDER,    name: REMINDER_NAME, limit: 2200, live: true },
  { id: 'facebook',  name: 'Facebook',  limit: 63206, live: true  },
  { id: 'threads',   name: 'Threads',   limit: 500,   live: true  },
  // YouTube: video uploads, gated like Meta until NEXT_PUBLIC_YOUTUBE_CONNECT_OPEN.
  { id: 'youtube',   name: 'YouTube',   limit: 5000,  live: true  },
  { id: 'pinterest', name: 'Pinterest', limit: 500,   live: false },
  { id: 'reddit',    name: 'Reddit',    limit: 40000, live: false },
]

// Platforms that process a video before it appears (lib/publish/video.ts).
// Until Nov 2026 their publishers dropped video and posted the text alone.
const VIDEO_PROCESSED_ON: Record<string, string> = { twitter: 'X', linkedin: 'LinkedIn', bluesky: 'Bluesky', mastodon: 'Mastodon', instagram: 'Instagram', threads: 'Threads' }

// Built, waiting on Meta App Review (Instagram, Facebook, Threads) or Google's
// verification (YouTube). Offered here only once connected, or to everyone after
// NEXT_PUBLIC_META_CONNECT_OPEN / NEXT_PUBLIC_YOUTUBE_CONNECT_OPEN is set; until
// then they stay in the "Soon" row below.
const META_CONNECT_OPEN = process.env.NEXT_PUBLIC_META_CONNECT_OPEN === 'true'
const YOUTUBE_CONNECT_OPEN = process.env.NEXT_PUBLIC_YOUTUBE_CONNECT_OPEN === 'true'
// Platforms waiting on their own review, and whether each is open to everyone yet.
const REVIEW_GATED: Record<string, boolean> = {
  instagram: META_CONNECT_OPEN,
  facebook:  META_CONNECT_OPEN,
  threads:   META_CONNECT_OPEN,
  youtube:   YOUTUBE_CONNECT_OPEN,
}

// TikTok is deliberately NOT in here. Its Production API has been approved
// since 2026-05-17 and it is the single most-connected platform among external
// accounts (7 of 16), but it takes video, so it publishes through
// /tiktok/studio rather than this page. Labelling it "Soon" told seven people
// the thing they had just connected did not work yet. It is rendered below as
// a link to the Studio instead.
//
// Only platforms that are built and waiting on a review. Snapchat, Lemon8 and
// BeReal were listed as "Soon" with nothing planned, and Pinterest and Reddit
// (PLATFORMS, live: false) as "Soon" after both declined our applications; on
// a phone those chips were a screen of things nobody could pick, between the
// top of the page and the box to write in (Nov 20, 2026).
const COMING_SOON_PLATFORMS = [
  { id: 'instagram', name: 'Instagram' },
  { id: 'facebook',  name: 'Facebook' },
  { id: 'threads',   name: 'Threads' },
  { id: 'youtube',   name: 'YouTube' },
]

const DESTINATION_PLATFORMS = ['discord', 'telegram']

// `hint` is shown under each button on every screen size. It used to live only
// in a hover tooltip, so on a phone "Hook" (3 opening lines) and "Caption"
// (the whole post) looked like the same button (reported Nov 12, 2026).
const AI_TOOLS: { id: string; label: string; icon: LucideIcon; credits: number; desc: string; hint: string }[] = [
  { id: 'caption',   label: 'Caption',   icon: PenLine,     credits: 5,  hint: 'Writes the whole post', desc: 'Write the whole post from your topic'    },
  { id: 'rewrite',   label: 'Rewrite',   icon: Repeat2,     credits: 5,  hint: 'Punchier version',      desc: 'Rewrite your post to be punchier'       },
  { id: 'hook',      label: 'Hook',      icon: Fish,        credits: 5,  hint: '3 opening lines',       desc: 'Suggest 3 opening lines to start with'  },
  { id: 'thread',    label: 'Thread',    icon: ListOrdered, credits: 10, hint: 'Idea into a thread',    desc: 'Turn your idea into a full thread'      },
  { id: 'repurpose', label: 'Repurpose', icon: Recycle,     credits: 10, hint: 'Fit this platform',     desc: 'Reshape long content for this platform' },
]

const SCORE_CREDIT_COST = 5

const STARTER_TEMPLATES = [
  {
    id: 'starter-1',
    platforms: ['bluesky', 'discord'],
    content: `🚀 Introducing [product/service name]!\n\n[One sentence describing what it does and who it's for.]\n\nHere's what makes it different:\n✅ [Benefit 1]\n✅ [Benefit 2]\n✅ [Benefit 3]\n\n[Call to action — link in bio / comment below / DM us]`,
  },
  {
    id: 'starter-2',
    platforms: ['bluesky', 'mastodon'],
    content: `💡 [Topic] tip that changed everything for me:\n\n[Tip in one clear sentence.]\n\nHere's how to do it:\n1️⃣ [Step 1]\n2️⃣ [Step 2]\n3️⃣ [Step 3]\n\nSave this for later and share with someone who needs it! 👇`,
  },
  {
    id: 'starter-3',
    platforms: ['bluesky', 'discord'],
    content: `[Relatable observation or bold statement about your niche.] 🤔\n\nI used to think [common misconception], but now I know [what you actually believe].\n\nWhat do you think — am I wrong?\n\nDrop your take below 👇`,
  },
  {
    id: 'starter-4',
    platforms: ['telegram', 'discord'],
    content: `A little behind the scenes of [what you're working on] 👀\n\n[Short honest description of what your day/process looks like.]\n\nThe part nobody tells you about [your field/work]:\n[Honest, unexpected insight]\n\nAnything you want to know more about? Ask me below 👇`,
  },
  {
    id: 'starter-5',
    platforms: ['bluesky', 'mastodon'],
    content: `This week in [your niche] 📰\n\n→ [Thing 1 that happened or that you learned]\n→ [Thing 2]\n→ [Thing 3]\n\nMy take: [One sentence opinion or insight]\n\nFollowing along? Subscribe so you don't miss next week's. 🔔`,
  },
  {
    id: 'starter-6',
    platforms: ['bluesky', 'mastodon'],
    content: `We just hit [milestone]! 🎉\n\nWhen we started, [where you began]. Today, [where you are].\n\nThis wouldn't have happened without [your audience/team/community]. Thank you.\n\nThe next goal: [next milestone]. We're just getting started. 🚀 #milestone #growth`,
  },
  {
    id: 'starter-7',
    platforms: ['bluesky', 'mastodon'],
    content: `Unpopular opinion: [your hot take].\n\nHere's why I actually believe this:\n\n[reason 1].\n[reason 2].\n[reason 3].\n\nChange my mind 👇`,
  },
  {
    id: 'starter-8',
    platforms: ['bluesky', 'discord'],
    content: `Story time 🧵\n\n[Setup the story — what was happening].\n\nThen [the turning point].\n\nWhat I learned: [the lesson].\n\nIf you're going through [similar situation], just know [encouragement].\n\nDrop a ❤️ if this resonated.`,
  },
  {
    id: 'starter-9',
    platforms: ['bluesky', 'mastodon'],
    content: `[Number] things I wish I knew about [topic] before I started:\n\n1. [tip]\n2. [tip]\n3. [tip]\n4. [tip]\n5. [tip]\n\nSave this. Your future self will thank you. 🔖`,
  },
  {
    id: 'starter-10',
    platforms: ['bluesky', 'mastodon'],
    content: `Quick question for my community 👇\n\n[Ask your question here]\n\nA) [Option 1]\nB) [Option 2]\nC) [Option 3]\nD) [Option 4]\n\nReply with your answer! I'll share results tomorrow.`,
  },
  {
    id: 'starter-11',
    platforms: ['bluesky', 'mastodon'],
    content: `Real numbers, no filter:\n\n[Metric 1]: [number]\n[Metric 2]: [number]\n[Metric 3]: [number]\n\n[What this means / what you're working toward].\n\nTransparency matters. 📊`,
  },
  {
    id: 'starter-12',
    platforms: ['discord', 'telegram'],
    content: `What my [day/morning/week] actually looks like:\n\n[Time]: [activity]\n[Time]: [activity]\n[Time]: [activity]\n[Time]: [activity]\n\nNo highlight reel — just the real thing.\n\nWhat does yours look like? 👇`,
  },
  {
    id: 'starter-13',
    platforms: ['bluesky', 'mastodon'],
    content: `I made a mistake so you don't have to.\n\n[What happened].\n\nWhat I thought would happen: [expectation].\nWhat actually happened: [reality].\n\nThe lesson: [takeaway].\n\nAlways [advice]. 💡`,
  },
  {
    id: 'starter-14',
    platforms: ['bluesky', 'discord'],
    content: `Grateful post incoming 🙏\n\nTo everyone who [action your audience took]: thank you.\n\nWhen I [vulnerable moment or struggle], you showed up.\n\nThis community is [what it means to you].\n\nYou're the reason I keep going. ❤️`,
  },
  {
    id: 'starter-15',
    platforms: ['bluesky', 'mastodon'],
    content: `For the next [timeframe], [your offer/product] is [discount/deal].\n\nHere's what you get:\n✅ [benefit 1]\n✅ [benefit 2]\n✅ [benefit 3]\n\nNormal price: [price]. Your price: [discounted price].\n\nLink in bio. Grab it before [deadline]. 🔥`,
  },
]

type PublishResult = {
  platform: string
  success: boolean
  postId?: string
  error?: string
}

type ScoreResult = {
  score: number
  label: string
  strengths: string[]
  improvements: string[]
  verdict: string
}

type Destination = {
  id: string
  platform: string
  label: string
}

type ConnectedAccount = {
  id: string
  platform: string
  account_name: string
  platform_user_id: string
}

// Deterministic color for a tag name — same tag always = same color
function tagColor(tag: string): string {
  const COLORS = ['#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#ef4444', '#f97316', '#06b6d4', '#ec4899']
  let hash = 0
  for (let i = 0; i < tag.length; i++) hash = tag.charCodeAt(i) + ((hash << 5) - hash)
  return COLORS[Math.abs(hash) % COLORS.length]
}

function getLocalDateString() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function ComposeInner() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const { credits, setCredits, applyCredits, plan, activeWorkspace } = useWorkspace()
  const { t } = useI18n()

  // Reaching Compose at all is the step after connecting. Eleven accounts
  // connected a platform and never posted; this is where that shows up.
  useEffect(() => { track('compose_opened'); trackOnce('compose_opened') }, [])

  const [loading, setLoading] = useState(true)
  const [userRole, setUserRole] = useState<'owner' | 'admin' | 'editor' | 'viewer' | 'client' | null>(null)
  // From /api/workspaces/accounts, which knows the workspace's plan. Approval
  // only applies where the owner can open /approvals (a paid feature).
  const [approvalRequired, setApprovalRequired] = useState(false)
  // The client has the last word in this workspace (lib/client-link.ts).
  const [clientApproves, setClientApproves] = useState(false)
  const [canPost, setCanPost] = useState(true)
  // Words this tab was still holding from an earlier visit (lib/compose-keep.ts),
  // and whose they are. templateText is what a template put in the box, which is
  // not something the person wrote.
  const [restored, setRestored] = useState(false)
  /** The platform connected from this page a moment ago. */
  const justConnected = useRef<string | null>(null)
  const [ownUserId, setOwnUserId] = useState<string | null>(null)
  const keepOwner = useRef<{ userId: string; workspaceId: string | null } | null>(null)
  const templateText = useRef('')
  const hadWords = useRef(false)
  // The template strip, folded until someone wants it.
  const [templatesOpen, setTemplatesOpen] = useState(false)
  // Starts empty and is filled from the user's real connections once they load.
  // This used to default to ['discord'] for everybody. Measured 2026-09-01: all
  // sixteen external accounts that had connected a platform still had
  // `default_platforms = []`, so every one of them opened Compose with Discord
  // ticked. Ten had never connected Discord at all, and were shown a warning
  // about a platform they never chose while the one they did connect sat
  // unticked. None of the sixteen ever created a post.
  const [pickedPlatforms, setSelectedPlatforms] = useState<string[]>([])
  const [youtubePressed, setYoutubePressed] = useState(false)

  // Post tags state
  const [postTags, setPostTags] = useState<string[]>([])
  const [tagInput, setTagInput] = useState('')

  // GIF search state
  const [showGifPanel, setShowGifPanel] = useState(false)
  const [gifQuery, setGifQuery] = useState('')
  const [gifResults, setGifResults] = useState<{ id: string; url: string; preview_url: string; title: string }[]>([])
  const [gifSearching, setGifSearching] = useState(false)
  const [gifMissingKey, setGifMissingKey] = useState(false)

  // Poll state
  const [showPollPanel, setShowPollPanel] = useState(false)
  const [pollOptions, setPollOptions] = useState<string[]>(['', ''])
  const [pollDuration, setPollDuration] = useState<'1h' | '6h' | '1d' | '3d' | '7d'>('1d')
  const [content, setContent] = useState('')
  const [scheduleDate, setScheduleDate] = useState('')
  const [scheduleTime, setScheduleTime] = useState('')
  const [aiResult, setAiResult] = useState('')
  const [activeAiTool, setActiveAiTool] = useState<string | null>(null)
  const [aiLoading, setAiLoading] = useState(false)
  const [aiError, setAiError] = useState('')
  // This month's post quota, for the "running low" banner. Null until loaded or
  // if the request fails — compose must never block on it.
  const [postUsage, setPostUsage] = useState<{
    plan: string; used: number; limit: number; remaining: number
  } | null>(null)

  // `action` turns a dead-end error into a way forward. Hitting a plan limit is
  // the moment someone is most likely to upgrade, and the API already sends the
  // upgrade line — before this it was thrown away and the user just saw red.
  const [toast, setToast] = useState<{
    message: string
    type: 'success' | 'error' | 'info'
    action?: { label: string; href: string }
  } | null>(null)
  const [templateBanner, setTemplateBanner] = useState<string | null>(null)
  const [scheduleError, setScheduleError] = useState('')
  // Recurring post state
  const [isRecurring, setIsRecurring] = useState(false)
  const [recurrenceRule, setRecurrenceRule] = useState<'daily' | 'weekly' | 'biweekly' | 'monthly'>('weekly')
  const [recurrenceEndDate, setRecurrenceEndDate] = useState('')
  const [publishing, setPublishing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [currentDraftId, setCurrentDraftId] = useState<string | null>(null)
  const [publishResults, setPublishResults] = useState<PublishResult[] | null>(null)
  const [scoreResult, setScoreResult] = useState<ScoreResult | null>(null)
  const [scoring, setScoring] = useState(false)
  const [scoreError, setScoreError] = useState('')
  const [showPreview, setShowPreview] = useState(false)
  const [showPlatformPreview, setShowPlatformPreview] = useState(false)
  const [bestTimeLabel, setBestTimeLabel] = useState<string | null>(null)

  // Repurpose panel state
  const REPURPOSE_FORMATS = [
    { id: 'thread'        as const, label: 'Thread'    },
    { id: 'email'         as const, label: 'Email'     },
    { id: 'caption'       as const, label: 'Caption'   },
    { id: 'long_form'     as const, label: 'Long-Form' },
    { id: 'short_hook'    as const, label: 'Hook'      },
    { id: 'linkedin_post' as const, label: 'LinkedIn'  },
  ]
  type RepurposeFormat = 'thread' | 'email' | 'caption' | 'long_form' | 'short_hook' | 'linkedin_post'
  const [showRepurposePanel, setShowRepurposePanel] = useState(false)
  const [repurposeFormat, setRepurposeFormat]       = useState<RepurposeFormat>('thread')
  const [repurposeResult, setRepurposeResult]       = useState('')
  const [repurposeLoading, setRepurposeLoading]     = useState(false)
  const [repurposeError, setRepurposeError]         = useState('')
  const [repurposeCopied, setRepurposeCopied]       = useState(false)

  // AI Hashtag suggestions
  const [showHashtagSuggestPanel, setShowHashtagSuggestPanel] = useState(false)
  const [hashtagPanelTab, setHashtagPanelTab]                 = useState<'ai' | 'collections'>('ai')
  const [suggestedHashtags, setSuggestedHashtags]             = useState<string[]>([])
  const [hashtagSuggestLoading, setHashtagSuggestLoading]     = useState(false)
  const [hashtagSuggestError, setHashtagSuggestError]         = useState('')
  const [hashtagsCopied, setHashtagsCopied]                   = useState(false)

  // Hashtag collections
  type HashtagCollection = {
    id: string
    name: string
    hashtags: string[]
    workspace_id: string | null
    created_at: string
    updated_at: string
  }
  const [showHashtagPanel, setShowHashtagPanel] = useState(false)
  const [hashtagCollections, setHashtagCollections] = useState<HashtagCollection[]>([])
  const [hashtagsLoaded, setHashtagsLoaded] = useState(false)
  const [newCollectionName, setNewCollectionName] = useState('')
  const [newCollectionTags, setNewCollectionTags] = useState<string[]>([])
  const [newTagInput, setNewTagInput] = useState('')
  const [hashtagSaving, setHashtagSaving] = useState(false)
  const [hashtagError, setHashtagError] = useState('')
  const [showNewCollectionForm, setShowNewCollectionForm] = useState(false)

  // Media attachments
  type MediaItem = { file: File; preview: string; url?: string; type: 'image' | 'video'; uploading: boolean }
  const [mediaItems, setMediaItems] = useState<MediaItem[]>([])
  // What a reopened post already had attached, as stored (an Unsplash photo is
  // followed by its credit line). It goes out with this post, until removed.
  const [draftMediaUrls, setDraftMediaUrls] = useState<string[] | null>(null)
  // Pre-attached media handed off from elsewhere via ?media=<url> (Creator
  // Studio's "Schedule this video") -- already uploaded, so it skips the
  // mediaItems file-upload pipeline entirely rather than needing a synthetic
  // File object.
  const [externalMediaUrls, setExternalMediaUrls] = useState<string[]>([])
  const hasVideo = mediaItems.some(m => m.type === 'video')
    || [...postMediaUrls(draftMediaUrls), ...externalMediaUrls].some(isVideoUrl)
  const selectedPlatforms = useMemo(() => tickedFor(pickedPlatforms, hasVideo, youtubePressed), [pickedPlatforms, hasVideo, youtubePressed])
  const fileInputRef = useRef<HTMLInputElement>(null)
  // An image made in a free image tool (/tools/quote-card, /tools/image-resizer)
  // and kept in this browser by its "Use in a post" button (lib/tool-image.ts).
  // Attached straight away when that button brought the person here; otherwise
  // (say, after a signup detour through onboarding) Compose asks first.
  const [toolImage, setToolImage] = useState<{ file: File; meta: ToolImageMeta; preview: string } | null>(null)
  const toolImageChecked = useRef(false)

  const [destinations, setDestinations] = useState<Record<string, Destination[]>>({})
  const [selectedDestinations, setSelectedDestinations] = useState<Record<string, string>>({})
  const [connectedPlatforms, setConnectedPlatforms] = useState<Set<string>>(new Set())
  const [connectedAccounts, setConnectedAccounts] = useState<Record<string, ConnectedAccount[]>>({})
  const [selectedAccountIds, setSelectedAccountIds] = useState<Record<string, string>>({})
  // Who can watch a YouTube upload, its title and whether it is made for kids.
  // Every save sends them; the routes keep them only when YouTube is ticked
  // (lib/youtube.ts). An empty title means "the first line of the post".
  const [youtubePrivacy, setYoutubePrivacy] = useState<YouTubePrivacy>(DEFAULT_YOUTUBE_PRIVACY)
  const [youtubeTitleText, setYoutubeTitleText] = useState('')
  const [youtubeMadeForKids, setYoutubeMadeForKids] = useState<boolean | null>(null)
  const resetYoutubeChoices = () => { setYoutubeTitleText(''); setYoutubeMadeForKids(null) }
  const [rateLimitedUntil, setRateLimitedUntil] = useState<number | null>(null)
  const [rateLimitCountdown, setRateLimitCountdown] = useState(0)

  // X / Twitter quota state
  type TwitterQuota = { used: number; limit: number; boosterBalance: number }
  const [twitterQuota, setTwitterQuota] = useState<TwitterQuota | null>(null)
  const boosterBalance = useXBoosterBalance()

  // Brand Voice badge
  const [brandVoiceName, setBrandVoiceName] = useState<string | null>(null)

  // A/B test
  const [abMode, setAbMode] = useState(false)
  const [contentB, setContentB] = useState('')
  const [abDelay, setAbDelay] = useState(2) // hours between A and B
  const [abPublishing, setAbPublishing] = useState(false)

  // Thread builder
  const [threadMode, setThreadMode] = useState(false)
  const [threadParts, setThreadParts] = useState<string[]>([''])
  // Simple shows what a post needs (platforms, text, media, AI, a time).
  // Full adds threads, polls, A/B, tags, hashtag sets, Post Score, repeats
  // and templates. Remembered in this browser (Joshua, Nov 13 2026: "my
  // biggest fear is overwhelming people").
  const [composeMode, setComposeMode] = useState<'simple' | 'full'>('simple')
  const [aiMenuOpen, setAiMenuOpen]   = useState(false)
  useEffect(() => {
    try { if (localStorage.getItem('sm_compose_mode') === 'full') setComposeMode('full') } catch {}
  }, [])
  const chooseComposeMode = (mode: 'simple' | 'full') => {
    setComposeMode(mode)
    try { localStorage.setItem('sm_compose_mode', mode) } catch {}
  }

  // Save as template
  const TEMPLATE_CATEGORIES = ['Promotional', 'Educational', 'Engagement', 'Announcement', 'Personal', 'Question', 'Poll', 'Thread', 'Other']
  const [showSaveTemplate, setShowSaveTemplate] = useState(false)
  const [templateTitle, setTemplateTitle] = useState('')
  const [templateCategory, setTemplateCategory] = useState('Other')
  const [savingTemplate, setSavingTemplate] = useState(false)
  const [templateSaveMsg, setTemplateSaveMsg] = useState<{ text: string; ok: boolean } | null>(null)

  // The one-sentence starter, shown under an empty box to someone who has never
  // made a post. Measured 2026-10-16: since Sep 24, 17 outside users opened
  // Compose and 6 have any post row; all 3 who used this helper (in onboarding
  // or on the Accounts card) saved a post. The bracketed STARTER_TEMPLATES still
  // leave a blank page to fill. Decided once on arrival, never re-shown: typing,
  // building or "Start from scratch" hides it for the rest of the visit.
  const [starterEligible, setStarterEligible] = useState(false)
  const [starterDismissed, setStarterDismissed] = useState(false)

  const planConfig = PLAN_CONFIG[plan as keyof typeof PLAN_CONFIG]
  const maxScheduleDate = (() => {
    const d = new Date()
    const d0 = scheduleHorizonFrom(planConfig.scheduleWindow, d)
    d.setTime(d0.getTime())
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  })()

  const todayLocal = getLocalDateString()
  const scheduleHorizonLabel = scheduleWindowPhrase(planConfig.scheduleWindow)

  useEffect(() => {
    // Anything that arrives with content of its own is not a blank page.
    const prefilled = ['draft', 'id', 'template', 'starterTemplate', 'content', 'media']
      .some(k => searchParams.get(k))
    if (prefilled) return
    let cancelled = false
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user || cancelled) return
      const { count, error } = await supabase
        .from('posts')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', data.user.id)
      if (error) { console.warn('[compose] post count for starter failed', error); return }
      if (!cancelled && count === 0) setStarterEligible(true)
    })
    return () => { cancelled = true }
    // Arrival only: a later ?content= navigation must not bring it back.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (content.trim()) setStarterDismissed(true)
  }, [content])

  const showStarter = starterEligible && !starterDismissed && !threadMode && !abMode && !content.trim()

  // This month's post quota. Non-fatal: a failure just means no banner.
  useEffect(() => {
    fetch('/api/posts/usage')
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d && typeof d.limit === 'number') setPostUsage(d) })
      .catch(() => {})
  }, [])

  // Fetch brand voice for badge
  useEffect(() => {
    fetch('/api/user/brand-voice')
      .then(r => r.json())
      .then(d => {
        const bv = d.brand_voice
        if (bv?.voiceName) setBrandVoiceName(bv.voiceName)
      })
      .catch(() => {})
  }, [])

  // Accounts and Discord/Telegram destinations from /api/workspaces/accounts,
  // into the picker's state; returns the platforms that are connected. 'replace'
  // on load and on a workspace change. 'merge' when someone comes back from
  // connecting a platform in Accounts: the account and channel they already
  // picked for other platforms stay picked.
  const applyConnections = (
    scope: { accounts?: ConnectedAccount[]; destinations?: Destination[] },
    mode: 'replace' | 'merge',
  ): Set<string> => {
    const destData: Destination[] = scope.destinations ?? []

    if (destData.length > 0) {
      const grouped = destData.reduce((acc: Record<string, Destination[]>, d: Destination) => {
        if (!acc[d.platform]) acc[d.platform] = []
        acc[d.platform].push(d)
        return acc
      }, {})
      setDestinations(grouped)
      const autoSelected: Record<string, string> = {}
      Object.entries(grouped).forEach(([platform, list]) => {
        if ((list as Destination[]).length > 0) autoSelected[platform] = (list as Destination[])[0].id
      })
      setSelectedDestinations(prev => (mode === 'merge' ? { ...autoSelected, ...prev } : autoSelected))
    }

    const accountsData: ConnectedAccount[] = scope.accounts ?? []

    // Group accounts by platform
    const byPlatform: Record<string, ConnectedAccount[]> = {}
    accountsData.forEach((acc: ConnectedAccount) => {
      if (!byPlatform[acc.platform]) byPlatform[acc.platform] = []
      byPlatform[acc.platform].push(acc)
    })
    setConnectedAccounts(byPlatform)

    // Auto-select first account for each platform
    const autoSelected: Record<string, string> = {}
    Object.entries(byPlatform).forEach(([platform, accounts]) => {
      if (accounts.length > 0) autoSelected[platform] = accounts[0].id
    })
    setSelectedAccountIds(prev => (mode === 'merge' ? { ...autoSelected, ...prev } : autoSelected))

    // Build connected platforms set
    const platformsSet = new Set<string>(Object.keys(byPlatform))
    // Discord/Telegram are connected via post_destinations
    destData.forEach((d: Destination) => platformsSet.add(d.platform))
    setConnectedPlatforms(platformsSet)
    return platformsSet
  }

  // Back from a consent screen that was opened from this page (lib/setup-state.ts).
  // Read from the address bar before the accounts load, which ticks the platform.
  const [connectError, setConnectError] = useState<string | null>(null)
  const returnRead = useRef(false)
  useEffect(() => {
    clearComposeReturnCookie()
    const params = new URLSearchParams(window.location.search)
    const connected = params.get('connected'), refused = params.get('connect_error')
    const cameBack = (platform: string | null) => {
      if (!platform) return
      track('connect_failed', { platform, reason: 'came_back', where: 'compose' })
      setConnectError(`${connectErrorMessage(`${platform}_came_back`)} Your post is still here. Try again, or pick another.`)
    }
    const left = takeConnectLeft(), first = !returnRead.current
    returnRead.current = true
    if (first && connected && connectsHere(connected)) {
      justConnected.current = connected
      // A form on setup's last screen has already counted it.
      if (!params.get('from_setup')) track('connect_succeeded', { platform: connected, where: 'compose' })
      void markActivated()
    } else if (first && refused) {
      const [platform, ...why] = refused.split('_')
      track('connect_failed', { platform, reason: why.join('_') || refused, where: 'compose' })
      setConnectError(connectErrorMessage(refused, { until: params.get('until'), limit: params.get('limit'), plan: params.get('plan') }))
    } else if (!connected && !refused) cameBack(left)
    const restored = (e: PageTransitionEvent) => { if (e.persisted) cameBack(takeConnectLeft()) }
    window.addEventListener('pageshow', restored)
    return () => window.removeEventListener('pageshow', restored)
  }, [])

  // Reload data whenever active workspace changes
  useEffect(() => {
    if (!activeWorkspace) return
    const wsId = activeWorkspace.id || null   // guard: empty string → null

    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) { router.push('/login'); return }

      // What this workspace can post to, and the caller's role in it. Server-
      // side, because in a workspace someone else owns the accounts are the
      // owner's: a browser query on `user_id = me` listed the team member's
      // own accounts (usually none) and RLS hides the owner's rows anyway.
      //
      // The saved default platforms and the draft being reopened need nothing
      // from that answer, so all three are asked at once. They used to run one
      // after another, and the page showed nothing until the last came back.
      const draftId     = searchParams.get('draft') || searchParams.get('id')
      const hasTemplate = !!(searchParams.get('template') || searchParams.get('starterTemplate'))
      type ScopeAnswer = {
        role?: string
        canPost?: boolean
        requiresApproval?: boolean
        clientApproves?: boolean
        plan?: string
        accounts?: ConnectedAccount[]
        destinations?: Destination[]
      }
      const [scope, settingsRes, ownDraftRes] = await Promise.all([
        fetch(`/api/workspaces/accounts?workspaceId=${encodeURIComponent(wsId ?? '')}`)
          .then(r => r.ok ? r.json() : {})
          .catch(() => ({})) as Promise<ScopeAnswer>,
        // .maybeSingle(), not .single(): a user with no user_settings row is a
        // zero-row lookup, which .single() reports as PGRST116 and which the
        // discarded-error pattern would then swallow.
        hasTemplate ? null : supabase
          .from('user_settings')
          .select('default_platforms')
          .eq('user_id', data.user.id)
          .maybeSingle(),
        draftId ? supabase
          .from('posts')
          .select('*')
          .eq('id', draftId)
          .eq('user_id', data.user.id)
          .maybeSingle() : null,
      ])

      setUserRole((scope.role as typeof userRole) ?? 'owner')
      setCanPost(scope.canPost !== false)
      setApprovalRequired(!!scope.requiresApproval)
      setClientApproves(!!scope.clientApproves)

      const platformsSet = applyConnections(scope, 'replace')

      // Decide what to tick, in order of intent:
      //   1. an explicit saved default, kept only where it is still connected
      //   2. otherwise everything they have actually connected
      //   3. otherwise nothing, and the empty state takes over
      // Drafts and templates carry their own selection, so skip both here
      // rather than racing the effect that applies them.
      let defaultSelection: string[] = []
      if (settingsRes) {
        const { data: uSettings, error: settingsErr } = settingsRes
        if (settingsErr) console.warn('[compose] default_platforms lookup failed', settingsErr)

        const live     = new Set(PLATFORMS.filter(p => p.live).map(p => p.id))
        const saved    = Array.isArray(uSettings?.default_platforms) ? uSettings.default_platforms : []
        const usable   = saved.filter((p: string) => live.has(p) && platformsSet.has(p))
        // X is never ticked for you on Free: it needs a booster pack, and each
        // post there spends one.
        const fallback = Array.from(platformsSet).filter(p => live.has(p) && !(p === 'twitter' && scope.plan === 'free'))
        defaultSelection = usable.length > 0 ? usable : fallback
        // Just connected from here: that is where this post is going.
        const fresh = justConnected.current
        if (fresh && platformsSet.has(fresh) && live.has(fresh) && !defaultSelection.includes(fresh)) defaultSelection = [...defaultSelection, fresh]
        if (!draftId) setSelectedPlatforms(defaultSelection)
      }

      // Words left here earlier in this tab. Saved as a draft on the way to
      // Accounts, they open once more as that draft; unsaved, they go back in
      // the box. Only on a plain visit: a link that names a post wins.
      const owner = { userId: data.user.id, workspaceId: wsId }
      const held = keptPost(owner)
      const plainVisit = !['draft', 'id', 'template', 'starterTemplate', 'content', 'media', 'from'].some(k => searchParams.get(k))
      if (held?.draftId && (plainVisit || held.draftId === draftId)) {
        forgetPost()
        if (plainVisit) { router.replace(`/compose?draft=${held.draftId}`); return }
      } else if (held && plainVisit) {
        setContent(prev => (prev.trim() ? prev : held.text))
        if (held.media.length > 0) setDraftMediaUrls(prev => prev ?? held.media)
        setRestored(true)
      }
      keepOwner.current = owner
      setOwnUserId(data.user.id)
      // A reload must not count the same connection twice. A draft named in the
      // address stays there.
      if (searchParams.get('connected') || searchParams.get('connect_error')) {
        window.history.replaceState(null, '', draftId ? `/compose?draft=${encodeURIComponent(draftId)}` : '/compose')
      }

      // Load draft/post if editing (?draft=id or ?id=id from calendar retry)
      if (draftId && ownDraftRes) {
        const { data: ownDraft, error: draftErr } = ownDraftRes
        if (draftErr) console.warn('[compose] draft lookup failed', draftErr)
        // Not the viewer's own: a teammate's draft in this workspace, which the
        // owner or an admin may send. RLS hides it from the query above, so it
        // comes through the workspace posts API, which checks who may manage it.
        let draft = ownDraft
        if (!draft) {
          try {
            const [teamDraft] = await loadWorkspacePosts('one', activeWorkspace?.id, draftId)
            if (teamDraft?.can_manage) draft = teamDraft as typeof ownDraft
          } catch (err) {
            console.warn('[compose] team draft lookup failed', err)
          }
        }
        if (draft) {
          setContent(draft.content || '')
          // A draft saved before anything was connected (onboarding's starter
          // post) carries no platforms. It used to open with nothing ticked,
          // one more step between the person and sending it.
          const fresh = justConnected.current && platformsSet.has(justConnected.current) ? justConnected.current : null
          const saved: string[] = draft.platforms?.length > 0 ? draft.platforms : defaultSelection
          setSelectedPlatforms(fresh && !saved.includes(fresh) ? [...saved, fresh] : saved)
          if (draft.tags?.length > 0) setPostTags(draft.tags)
          // The channel and account it was written for, where they still exist.
          const savedDests = (draft.destinations ?? {}) as Record<string, string>
          const stillThere = Object.entries(savedDests).filter(([platform, id]) => (scope.destinations ?? []).some(d => d.platform === platform && d.id === id))
          if (stillThere.length > 0) setSelectedDestinations(prev => ({ ...prev, ...Object.fromEntries(stillThere) }))
          const savedAccounts = matchPicks(accountPicksOf(draft.metadata), scope.accounts ?? []).ids
          if (Object.keys(savedAccounts).length > 0) setSelectedAccountIds(prev => ({ ...prev, ...savedAccounts }))
          setYoutubePrivacy(youtubePrivacyOf((draft as { metadata?: unknown }).metadata))
          const savedYoutube = youtubeDetailsOf((draft as { metadata?: unknown }).metadata)
          setYoutubeTitleText(savedYoutube.title ?? '')
          setYoutubeMadeForKids(savedYoutube.madeForKids ?? null)
          // The poll panel says "Poll data is saved with the post", and it was,
          // but a reopened draft never read it back, so the next save wrote
          // poll_data: null over it (Nov 19, 2026).
          const poll = draftPoll(draft.poll_data)
          if (poll) {
            setPollOptions(poll.options)
            setPollDuration(poll.duration)
            setShowPollPanel(true)
          }
          setDraftMediaUrls(draft.media_urls?.length > 0 ? draft.media_urls : null)
          setCurrentDraftId(draftId)
          const isFailed = draft.status === 'failed'
          setTemplateBanner(fresh
            ? `${platformDisplayName(fresh)} is connected and your post is ready. Post it now, or pick a time.`
            : isFailed
            ? 'Retrying failed post — edit if needed, then publish.'
            : 'Editing draft — make your changes and save or publish.')
        } else {
          // Deleted, or not theirs: compose a new post as usual.
          setSelectedPlatforms(defaultSelection)
        }
      }

      setLoading(false)
    })
  }, [router, searchParams, activeWorkspace?.id])

  useEffect(() => {
    const templateId        = searchParams.get('template')
    const starterTemplateId = searchParams.get('starterTemplate')
    const draftId           = searchParams.get('draft') || searchParams.get('id')
    // Four separate "send this to Compose" buttons (Clips' Schedule, the
    // Templates library, Trend Scout's Draft Post) all navigate here with
    // ?content=<text> and none of it was ever read -- this effect only knew
    // about draft/template/starterTemplate. Every one of those buttons opened
    // a blank composer and silently dropped what the user picked.
    const contentParam      = searchParams.get('content')
    // Creator Studio's "Schedule this video" -- a video can't fit in a URL,
    // so it uploads first and hands off a URL instead of raw text.
    const mediaParam        = searchParams.get('media')

    if (mediaParam) {
      setExternalMediaUrls([mediaParam])
    }

    if (draftId) return

    // A post written in a free tool (/tools), carried here by its "Schedule
    // this post" button through /start. Left in storage until it expires, so a
    // reload or a second visit to the same link still finds it.
    const toolDraft = searchParams.get('from') === 'tool' ? readToolDraft() : null

    if (toolDraft) {
      setContent(toolDraft.text)
      setTemplateBanner(`Your post from the free ${TOOL_LABELS[toolDraft.tool]} is ready. Pick where it goes and when.`)
      track('tool_draft_used', { tool: toolDraft.tool, where: 'compose' })
    } else if (starterTemplateId) {
      const starter = STARTER_TEMPLATES.find(t => t.id === starterTemplateId)
      if (starter) {
        templateText.current = starter.content
        setContent(starter.content)
        const validPlatforms = starter.platforms.filter(p =>
          PLATFORMS.some(pl => pl.id === p && pl.live)
        )
        if (validPlatforms.length > 0) setSelectedPlatforms(validPlatforms)
        setTemplateBanner('Starter template loaded — replace the [bracketed] sections with your content.')
      }
    } else if (templateId) {
      const loadTemplate = async () => {
        const { data } = await supabase
          .from('post_templates')
          .select('*')
          .eq('id', templateId)
          .single()
        if (data) {
          templateText.current = data.content
          setContent(data.content)
          if (data.platforms && data.platforms.length > 0) {
            const validPlatforms = data.platforms.filter((p: string) =>
              PLATFORMS.some(pl => pl.id === p && pl.live)
            )
            if (validPlatforms.length > 0) setSelectedPlatforms(validPlatforms)
          }
          setTemplateBanner(`Template "${data.name}" loaded.`)
        }
      }
      loadTemplate()
    } else if (contentParam) {
      setContent(contentParam)
      setTemplateBanner('Content loaded — review and adjust before posting.')
    } else if (mediaParam) {
      setTemplateBanner('Your file is attached. Pick your platforms and write your caption.')
    }
  }, [searchParams])

  // Fetch X quota whenever twitter enters the selected platforms list
  useEffect(() => {
    if (!selectedPlatforms.includes('twitter')) return
    fetch('/api/accounts/twitter/quota')
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d) setTwitterQuota({ used: d.used, limit: d.limit, boosterBalance: d.boosterBalance ?? 0 }) })
      .catch(() => {/* non-critical */})
  }, [selectedPlatforms.includes('twitter')]) // eslint-disable-line react-hooks/exhaustive-deps

  const livePlatforms = PLATFORMS.filter(p =>
    p.live && (!(p.id in REVIEW_GATED) || REVIEW_GATED[p.id] || connectedPlatforms.has(p.id))
  )
  const comingSoon = COMING_SOON_PLATFORMS.filter(p => p.id !== 'instagram' && !livePlatforms.some(l => l.id === p.id))
  // Only Bluesky, Mastodon, and X have a real reply-chain concept this app can
  // use for Thread Mode -- Discord/Telegram messages aren't threaded the same
  // way and LinkedIn UGC posts can't reply to each other. Restricting the
  // picker here (and the same list server-side in create-thread/route.ts)
  // keeps a thread from silently including a platform that can't actually
  // thread.
  const threadCapablePlatforms = ['bluesky', 'mastodon', 'twitter']
  const threadPlatformChoices = livePlatforms.filter(p => threadCapablePlatforms.includes(p.id))
  // X on Free needs an X Booster pack (lib/x-posting.ts).
  const xAllowed = canPostToX(plan, twitterQuota?.boosterBalance ?? boosterBalance)
  // Connected platforms this composer can actually post to. TikTok takes video
  // (Video Studio) and X may be locked on Free, so someone whose only
  // connections are those has nothing to select and, until now, no explanation.
  // 22 of the 36 outside accounts with a connection are in exactly that state.
  const selectableConnected = livePlatforms.filter(
    p => connectedPlatforms.has(p.id) && !(p.id === 'twitter' && !xAllowed)
  )

  // Ticked platforms with nothing connected. Schedule and Post refuse while
  // there are any: the post used to save as Scheduled and fail at its time
  // (lib/connected-platforms.ts, which /api/posts/create checks too). A press
  // scrolls to the warning, which says why and offers Connect or Untick.
  const unconnectedSelected = missingConnections(selectedPlatforms, connectedPlatforms)
  const unconnectedKey = unconnectedSelected.join(',')
  const connectWarningRef = useRef<HTMLDivElement>(null)
  const [flashConnectWarning, setFlashConnectWarning] = useState(false)
  const showConnectWarning = () => {
    connectWarningRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    setFlashConnectWarning(true)
    window.setTimeout(() => setFlashConnectWarning(false), 1600)
  }

  // Back from connecting it in Accounts (the warning opens it in a new tab so
  // the post isn't lost): read the connections again so the warning and the
  // button catch up. Only while something ticked is unconnected.
  useEffect(() => {
    if (!unconnectedKey || !activeWorkspace) return
    const wsId = activeWorkspace.id || null
    let busy = false
    const refresh = () => {
      if (busy || document.visibilityState !== 'visible') return
      busy = true
      fetch(`/api/workspaces/accounts?workspaceId=${encodeURIComponent(wsId ?? '')}`)
        .then(r => (r.ok ? r.json() : null))
        .then(scope => { if (scope) applyConnections(scope, 'merge') })
        .catch(() => {})
        .finally(() => { busy = false })
    }
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [unconnectedKey, activeWorkspace?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const activePlatform = selectedPlatforms.length > 0
    ? (PLATFORMS.find(p => selectedPlatforms[0] === p.id) || PLATFORMS[0])
    : null

  const charCount = content.length

  // Per-platform character status — check ALL selected platforms, not just the first
  const overLimitPlatforms = selectedPlatforms
    .map(id => PLATFORMS.find(pl => pl.id === id))
    .filter((p): p is (typeof PLATFORMS)[0] => !!p && charCount > p.limit)
    .sort((a, b) => a.limit - b.limit) // most restrictive first

  const charOver  = overLimitPlatforms.length > 0

  const missingDestinations = selectedPlatforms
    .filter(p => DESTINATION_PLATFORMS.includes(p))
    .filter(p => !selectedDestinations[p] && (!destinations[p] || destinations[p].length === 0))

  const loadHashtagCollections = async () => {
    if (hashtagsLoaded) return
    try {
      const res = await fetch('/api/hashtag-collections')
      const data = await res.json()
      if (res.ok) {
        setHashtagCollections(data.collections)
        setHashtagsLoaded(true)
      }
    } catch {
      // silently fail — non-critical
    }
  }

  const handleToggleHashtagPanel = () => {
    if (!showHashtagPanel) loadHashtagCollections()
    setShowHashtagPanel(p => !p)
  }

  const handleUseCollection = (col: HashtagCollection) => {
    const tagString = col.hashtags.map(t => `#${t}`).join(' ')
    setContent(prev => prev ? `${prev}\n\n${tagString}` : tagString)
    showToast(`Added ${col.hashtags.length} hashtags from "${col.name}" ✓`)
  }

  const handleNewTagKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault()
      const tag = newTagInput.trim().replace(/^#/, '').replace(/\s+/g, '')
      if (tag && !newCollectionTags.includes(tag) && newCollectionTags.length < 30) {
        setNewCollectionTags(prev => [...prev, tag])
      }
      setNewTagInput('')
    }
    if (e.key === 'Backspace' && !newTagInput && newCollectionTags.length > 0) {
      setNewCollectionTags(prev => prev.slice(0, -1))
    }
  }

  const removeNewTag = (tag: string) => {
    setNewCollectionTags(prev => prev.filter(t => t !== tag))
  }

  const handleSaveCollection = async () => {
    setHashtagError('')
    if (!newCollectionName.trim()) { setHashtagError('Collection name is required'); return }
    if (newCollectionTags.length === 0) { setHashtagError('Add at least one hashtag'); return }
    setHashtagSaving(true)
    try {
      const res = await fetch('/api/hashtag-collections', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newCollectionName, hashtags: newCollectionTags }),
      })
      const data = await res.json()
      if (!res.ok) { setHashtagError(data.error || 'Failed to save'); return }
      setHashtagCollections(prev => [data.collection, ...prev])
      setNewCollectionName('')
      setNewCollectionTags([])
      setNewTagInput('')
      setShowNewCollectionForm(false)
      showToast(`Collection "${data.collection.name}" saved ✓`)
    } catch {
      setHashtagError('Network error. Please try again.')
    } finally {
      setHashtagSaving(false)
    }
  }

  const handleDeleteCollection = async (id: string, name: string) => {
    try {
      const res = await fetch('/api/hashtag-collections', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      })
      if (res.ok) {
        setHashtagCollections(prev => prev.filter(c => c.id !== id))
        showToast(`"${name}" deleted`)
      }
    } catch {
      showToast('Failed to delete collection', 'error')
    }
  }

  const showToast = (
    message: string,
    type: 'success' | 'error' | 'info' = 'success',
    action?: { label: string; href: string },
  ) => {
    setToast({ message, type, action })
    // 4s is enough to read a confirmation but not enough to decide to click
    // something. Give an actionable toast room to actually be acted on.
    setTimeout(() => setToast(null), action ? 12000 : 4000)
  }

  // Every failed write goes through here, so a plan limit reads the same
  // everywhere instead of depending on which handler caught it. The API sends
  // `upgrade` + `upgradeHref` on quota rejections (lib/post-limits.ts); a plain
  // error just shows its message as before.
  //
  // Says what happened, then what upgrading gets them. It used to show only the
  // upgrade copy, dropping the reason, and a route that sent `upgrade: true`
  // produced a toast whose whole message was "true". Only copy is shown now.
  const showApiError = (data: { error?: string; upgrade?: string | boolean | null; upgradeHref?: string }) => {
    if (typeof data?.upgrade === 'string' && data.upgrade) {
      const why = data.error ? `${data.error.replace(/\.$/, '')}. ` : ''
      showToast(`${why}${data.upgrade}.`, 'info', { label: 'See plans', href: data.upgradeHref || '/pricing' })
      return
    }
    showToast(data?.error || 'Something went wrong', 'error')
  }

  const togglePlatform = (id: string) => {
    if (id === 'youtube') setYoutubePressed(true)
    // By what the chip shows: YouTube can be waiting in the list, not ticked yet.
    const on = selectedPlatforms.includes(id)
    setSelectedPlatforms(prev => (on ? prev.filter(p => p !== id) : [...prev.filter(p => p !== id), id]))
  }

  const handleDateChange = (val: string) => {
    setScheduleError('')
    setBestTimeLabel(null)
    if (val && val > maxScheduleDate) {
      setScheduleError(
        `Your ${plan} plan can only schedule up to ${scheduleHorizonLabel} in advance.${plan === 'agency' ? '' : ' Upgrade to schedule further out.'}`
      )
      return
    }
    setScheduleDate(val)
  }

  const handleRateLimit = () => {
    const until = Date.now() + 30_000
    setRateLimitedUntil(until)
    setRateLimitCountdown(30)
  }

  useEffect(() => {
    if (!rateLimitedUntil) return
    const interval = setInterval(() => {
      const remaining = Math.ceil((rateLimitedUntil - Date.now()) / 1000)
      if (remaining <= 0) {
        setRateLimitedUntil(null)
        setRateLimitCountdown(0)
        clearInterval(interval)
      } else {
        setRateLimitCountdown(remaining)
      }
    }, 1000)
    return () => clearInterval(interval)
  }, [rateLimitedUntil])

  const handleAiTool = async (tool: typeof AI_TOOLS[0]) => {
    setAiError('')
    if (!content.trim()) {
      setAiError('Write something first — the AI needs your content or topic to work with.')
      return
    }
    if (credits < tool.credits) {
      setAiError(`Not enough credits. This tool costs ${tool.credits} credit${tool.credits > 1 ? 's' : ''} and you have ${credits} remaining.`)
      return
    }
    setActiveAiTool(tool.id)
    setAiLoading(true)
    setAiResult('')
    try {
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tool: tool.id,
          content,
          platform: activePlatform?.name || 'general',
        }),
      })
      const data = await res.json()
      if (!res.ok || data.error) {
        if (data.error === 'rate_limited') {
          handleRateLimit()
          setAiError(data.message || "You're going too fast — wait 30 seconds and try again.")
        } else {
          // The route says whether it timed out and that credits came back.
          setAiError(data.message || 'Something went wrong. Please try again.')
        }
        return
      }
      setAiResult(data.result)
      const newTotal = typeof data.creditsRemaining === 'number' ? data.creditsRemaining : credits - tool.credits
      if (typeof data.monthlyRemaining === 'number') {
        applyCredits(data.monthlyRemaining, data.earnedRemaining ?? 0, data.paidRemaining ?? 0)
      } else {
        setCredits(newTotal)
      }
      showToast(`Used ${tool.credits} credit${tool.credits > 1 ? 's' : ''} · ${newTotal} remaining`, 'info')
    } catch {
      setAiError('Network error. Please try again.')
    } finally {
      setAiLoading(false)
    }
  }

  const handleScorePost = async () => {
    if (!content.trim()) { setScoreError('Write some content first before scoring.'); return }
    if (credits < SCORE_CREDIT_COST) { setScoreError(`You need ${SCORE_CREDIT_COST} credits to score a post.`); return }
    setScoring(true)
    setScoreError('')
    setScoreResult(null)
    try {
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tool: 'score', content, platform: activePlatform?.name || 'general' }),
      })
      const data = await res.json()
      if (!res.ok || data.error) {
        if (data.error === 'rate_limited') {
          handleRateLimit()
          setScoreError(data.message || "You're going too fast — wait 30 seconds and try again.")
        } else {
          setScoreError('Scoring failed. Please try again.')
        }
        setScoring(false)
        return
      }
      try {
        const raw = data.result
        const scoreMatch        = raw.match(/SCORE:\s*(\d+)/i)
        const strengthsMatch    = raw.match(/STRENGTHS:([\s\S]*?)(?:IMPROVEMENTS:|$)/i)
        const improvementsMatch = raw.match(/IMPROVEMENTS:([\s\S]*?)(?:VERDICT:|$)/i)
        const verdictMatch      = raw.match(/VERDICT:([\s\S]*?)$/i)
        const score = scoreMatch ? parseInt(scoreMatch[1]) : 50
        const label = score >= 80 ? 'Great' : score >= 60 ? 'Good' : score >= 40 ? 'Fair' : 'Needs Work'
        const strengths = strengthsMatch
          ? strengthsMatch[1].trim().split('\n').filter(Boolean).map((s: string) => s.replace(/^[-•*]\s*/, ''))
          : []
        const improvements = improvementsMatch
          ? improvementsMatch[1].trim().split('\n').filter(Boolean).map((s: string) => s.replace(/^[-•*]\s*/, ''))
          : []
        const verdict = verdictMatch ? verdictMatch[1].trim() : raw
        setScoreResult({ score, label, strengths, improvements, verdict })
      } catch {
        setScoreResult({ score: 0, label: 'Unknown', strengths: [], improvements: [], verdict: data.result })
      }
      const newCredits = typeof data.creditsRemaining === 'number' ? data.creditsRemaining : credits - SCORE_CREDIT_COST
      if (typeof data.monthlyRemaining === 'number') {
        applyCredits(data.monthlyRemaining, data.earnedRemaining ?? 0, data.paidRemaining ?? 0)
      } else {
        setCredits(newCredits)
      }
    } catch {
      setScoreError('Network error. Please try again.')
    }
    setScoring(false)
  }

  const handleRepurpose = async () => {
    setRepurposeError('')
    setRepurposeResult('')
    if (!content.trim()) { setRepurposeError('Write or paste content in the composer first.'); return }
    if (credits < REPURPOSE_COST) { setRepurposeError(`Not enough credits. You need ${REPURPOSE_COST} credits.`); return }
    setRepurposeLoading(true)
    try {
      const res = await fetch('/api/ai/repurpose', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content, format: repurposeFormat }),
      })
      const data = await res.json()
      if (!res.ok || data.error) {
        if (data.error === 'rate_limited') {
          handleRateLimit()
          setRepurposeError(data.message || "You're going too fast — wait 30 seconds and try again.")
        } else {
          setRepurposeError(data.error || 'Something went wrong. Please try again.')
        }
        return
      }
      setRepurposeResult(data.result)
      if (typeof data.monthlyRemaining === 'number') {
        applyCredits(data.monthlyRemaining, data.earnedRemaining ?? 0, data.paidRemaining ?? 0)
      } else if (typeof data.creditsRemaining === 'number') {
        setCredits(data.creditsRemaining)
      } else {
        setCredits(credits - (data.creditsUsed ?? REPURPOSE_COST))
      }
      showToast(`Repurposed — ${data.creditsUsed ?? REPURPOSE_COST} credits used`, 'info')
    } catch {
      setRepurposeError('Network error. Please try again.')
    } finally {
      setRepurposeLoading(false)
    }
  }

  const handleRepurposeCopy = () => {
    if (!repurposeResult) return
    navigator.clipboard.writeText(repurposeResult).then(() => {
      setRepurposeCopied(true)
      setTimeout(() => setRepurposeCopied(false), 2000)
    })
  }

  const handleHashtagSuggest = async () => {
    setHashtagSuggestError('')
    setSuggestedHashtags([])
    if (!content.trim()) {
      setHashtagSuggestError('Write something first — the AI needs your content to suggest hashtags.')
      return
    }
    if (credits < HASHTAGS_COST) {
      setHashtagSuggestError(`Not enough credits. This tool costs ${HASHTAGS_COST} credits.`)
      return
    }
    setHashtagSuggestLoading(true)
    try {
      const res = await fetch('/api/ai/hashtags', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content, platforms: selectedPlatforms }),
      })
      const data = await res.json()
      if (!res.ok || data.error) {
        if (data.error === 'rate_limited') {
          handleRateLimit()
          setHashtagSuggestError(data.message || "You're going too fast — wait 30 seconds and try again.")
        } else {
          setHashtagSuggestError(data.error || 'Something went wrong. Please try again.')
        }
        return
      }
      setSuggestedHashtags(Array.isArray(data.hashtags) ? data.hashtags : [])
      if (typeof data.monthlyRemaining === 'number') {
        applyCredits(data.monthlyRemaining, data.earnedRemaining ?? 0, data.paidRemaining ?? 0)
      } else if (typeof data.creditsRemaining === 'number') {
        setCredits(data.creditsRemaining)
      } else {
        setCredits(credits - (data.creditsUsed ?? HASHTAGS_COST))
      }
      showToast(`Hashtags generated — ${data.creditsUsed ?? HASHTAGS_COST} credits used`, 'info')
    } catch {
      setHashtagSuggestError('Network error. Please try again.')
    } finally {
      setHashtagSuggestLoading(false)
    }
  }

  const handleAppendHashtag = (tag: string) => {
    if (content.includes(tag)) return
    setContent(prev => prev ? `${prev} ${tag}` : tag)
  }

  const handleCopyAllHashtags = () => {
    if (!suggestedHashtags.length) return
    navigator.clipboard.writeText(suggestedHashtags.join(' ')).then(() => {
      setHashtagsCopied(true)
      setTimeout(() => setHashtagsCopied(false), 2000)
    })
  }

  // ── TAG HELPERS ────────────────────────────────────────────────
  const handleTagKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault()
      const tag = tagInput.trim().toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '')
      if (tag && !postTags.includes(tag) && postTags.length < 5) {
        setPostTags(prev => [...prev, tag])
      }
      setTagInput('')
    }
    if (e.key === 'Backspace' && !tagInput && postTags.length > 0) {
      setPostTags(prev => prev.slice(0, -1))
    }
  }
  const removeTag = (tag: string) => setPostTags(prev => prev.filter(t => t !== tag))

  // ── GIF HELPERS ────────────────────────────────────────────────
  const handleGifSearch = async () => {
    if (!gifQuery.trim()) return
    setGifSearching(true)
    setGifResults([])
    try {
      const res = await fetch(`/api/gifs/search?q=${encodeURIComponent(gifQuery.trim())}`)
      const data = await res.json()
      if (data.missing_key) setGifMissingKey(true)
      setGifResults(data.results || [])
    } catch {
      setGifResults([])
    } finally {
      setGifSearching(false)
    }
  }

  const handleInsertGif = (gifUrl: string) => {
    // Add the GIF URL as a media attachment — insert as text URL so publish picks it up
    setMediaItems(prev => {
      // Prevent duplicates
      if (prev.some(m => m.url === gifUrl)) return prev
      const item: MediaItem = {
        file: new File([], 'gif.gif', { type: 'image/gif' }),
        preview: gifUrl,
        url: gifUrl,
        type: 'image',
        uploading: false,
      }
      return [...prev, item]
    })
    setShowGifPanel(false)
    showToast('GIF attached ✓')
  }

  // ── POLL HELPERS ────────────────────────────────────────────────
  const pollPlatformsActive = selectedPlatforms.some(p => p === 'twitter' || p === 'mastodon')
  const pollCharLimit = selectedPlatforms.includes('twitter') ? 25 : 50

  const handleAddPollOption = () => {
    if (pollOptions.length < 4) setPollOptions(prev => [...prev, ''])
  }
  const handleRemovePollOption = (idx: number) => {
    if (pollOptions.length <= 2) return
    setPollOptions(prev => prev.filter((_, i) => i !== idx))
  }
  const handlePollOptionChange = (idx: number, val: string) => {
    setPollOptions(prev => {
      const next = Array.from(prev)
      next[idx] = val
      return next
    })
  }

  // Build poll_data JSONB for saving
  const pollData = showPollPanel && pollPlatformsActive ? {
    options: pollOptions.filter(o => o.trim()),
    duration: pollDuration,
  } : null

  const handleInsertResult = () => {
    if (!aiResult) return
    setContent(prev => prev ? `${prev}\n\n${aiResult}` : aiResult)
    setAiResult('')
    setActiveAiTool(null)
    showToast('Inserted into post ✓')
  }

  const handleReplaceWithResult = () => {
    if (!aiResult) return
    setContent(aiResult)
    setAiResult('')
    setActiveAiTool(null)
    showToast('Post replaced ✓')
  }

  // Thread builder helpers
  const mostRestrictiveLimit = (() => {
    if (selectedPlatforms.length === 0) return 280
    const limits = selectedPlatforms.map(id => PLATFORMS.find(p => p.id === id)?.limit ?? Infinity)
    return Math.min(...limits)
  })()

  const handleToggleThreadMode = () => {
    if (!threadMode) {
      setThreadParts(content ? [content] : [''])
      // Threads only work on Bluesky/Mastodon/X -- drop any other platform
      // already selected rather than silently ignoring it later.
      setSelectedPlatforms(prev => prev.filter(p => threadCapablePlatforms.includes(p)))
      setThreadMode(true)
    } else {
      setContent(threadParts.filter(p => p.trim()).join('\n\n'))
      setThreadMode(false)
    }
  }

  const handleAutoSplit = () => {
    const limit = mostRestrictiveLimit
    const text = content.trim()
    if (!text) return
    const parts: string[] = []
    let remaining = text
    while (remaining.length > 0) {
      if (remaining.length <= limit) {
        parts.push(remaining)
        break
      }
      let cutAt = limit
      const spaceIdx = remaining.lastIndexOf(' ', limit)
      if (spaceIdx > 0) cutAt = spaceIdx
      parts.push(remaining.slice(0, cutAt).trimEnd())
      remaining = remaining.slice(cutAt).trimStart()
    }
    setThreadParts(parts.length > 0 ? parts : [''])
    setThreadMode(true)
  }

  const handleThreadPartChange = (idx: number, val: string) => {
    setThreadParts(prev => {
      const next = Array.from(prev)
      next[idx] = val
      return next
    })
  }

  const handleAddThreadPart = () => {
    setThreadParts(prev => Array.from(prev).concat(['']))
  }

  const handleRemoveThreadPart = (idx: number) => {
    setThreadParts(prev => {
      if (prev.length <= 1) return prev
      return Array.from(prev).filter((_, i) => i !== idx)
    })
  }

  const handlePublishThread = async () => {
    const parts = threadParts.filter(p => p.trim())
    if (parts.length === 0 || selectedPlatforms.length === 0 || mediaStillUploading) return
    if (unconnectedSelected.some(p => threadCapablePlatforms.includes(p))) {
      track('post_failed', { reason: 'not_connected' })
      showConnectWarning()
      return
    }
    setPublishing(true)
    setPublishResults(null)
    try {
      // Real sequential publishing, Post Now only -- part 2 needs part 1's
      // actual platform post id to reply to, which only works as one
      // synchronous request. See app/api/posts/create-thread/route.ts.
      const res = await fetch('/api/posts/create-thread', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          parts,
          platforms: selectedPlatforms,
          workspaceId: activeWorkspace?.id,
          selectedAccountIds,
          mediaUrls: attachedMediaUrls.length > 0 ? attachedMediaUrls : undefined,
        }),
      })
      const data = await res.json()

      if (!res.ok) {
        showToast(data.error || 'Thread failed to publish', 'error')
        return
      }

      const chainEntries: [string, { broke: boolean }][] = Object.entries(data.chains ?? {})
      const brokenPlatforms = chainEntries.filter(([, v]) => v.broke).map(([k]) => k)
      const publishedParts = (data.parts ?? []).filter((p: { status: string }) => p.status !== 'failed').length

      // One row per thread platform, not per part -- "did this platform's
      // chain make it all the way through" is the useful summary here.
      setPublishResults(chainEntries.map(([platform, v]) => ({
        platform,
        success: !v.broke,
        error: v.broke ? 'Stopped partway through the thread — see Queue for the part that failed' : undefined,
      })))

      if (brokenPlatforms.length > 0) {
        showToast(`Thread posted, but ${brokenPlatforms.join(', ')} stopped partway through`, 'error')
      } else {
        showToast(`Thread of ${parts.length} parts posted ✓`)
      }

      if (publishedParts > 0) {
        setThreadParts([''])
        setContent('')
        setThreadMode(false)
        setCurrentDraftId(null)
        setScoreResult(null)
        clearMedia()
      }
    } catch {
      showToast('Network error. Please try again.', 'error')
    } finally {
      setPublishing(false)
    }
  }

  const handleSaveTemplate = async () => {
    if (!templateTitle.trim()) {
      setTemplateSaveMsg({ text: 'Title is required', ok: false })
      return
    }
    const currentContent = threadMode ? threadParts.filter(p => p.trim()).join('\n\n') : content
    if (!currentContent.trim()) {
      setTemplateSaveMsg({ text: 'Write some content first', ok: false })
      return
    }
    setSavingTemplate(true)
    setTemplateSaveMsg(null)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { setTemplateSaveMsg({ text: 'Not signed in', ok: false }); return }
      const { error } = await supabase.from('post_templates').insert({
        user_id: user.id,
        name: templateTitle.trim(),
        content: currentContent,
        category: templateCategory,
        platforms: selectedPlatforms,
      })
      if (error) {
        setTemplateSaveMsg({ text: error.message || 'Save failed', ok: false })
        return
      }
      setTemplateSaveMsg({ text: 'Template saved!', ok: true })
      setTemplateTitle('')
      setTemplateCategory('Other')
      setTimeout(() => {
        setShowSaveTemplate(false)
        setTemplateSaveMsg(null)
      }, 2500)
    } catch {
      setTemplateSaveMsg({ text: 'Network error. Please try again.', ok: false })
    } finally {
      setSavingTemplate(false)
    }
  }

  // "Use best time": tomorrow, at the usual good hour for the platform, in the
  // person's own time zone. The same hours for everyone; not read from their posts.
  const handleUseBestTime = () => {
    const platforms = selectedPlatforms.filter(p => p !== 'discord' && p !== 'telegram')
    const primaryPlatform = platforms[0] || selectedPlatforms[0] || 'bluesky'

    const tomorrow = new Date()
    tomorrow.setDate(tomorrow.getDate() + 1)
    tomorrow.setHours(usualHour(primaryPlatform), 0, 0, 0)
    const yyyy = tomorrow.getFullYear()
    const mm   = String(tomorrow.getMonth() + 1).padStart(2, '0')
    const dd   = String(tomorrow.getDate()).padStart(2, '0')
    const dateStr = `${yyyy}-${mm}-${dd}`
    const timeStr = `${String(tomorrow.getHours()).padStart(2, '0')}:00`

    handleDateChange(dateStr)
    setScheduleTime(timeStr)

    // Format a friendly label
    const dayName = tomorrow.toLocaleDateString('en-US', { weekday: 'long' })
    const displayTime = tomorrow.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })
    const platformName = PLATFORMS.find(p => p.id === primaryPlatform)?.name ?? primaryPlatform
    setBestTimeLabel(`Set to ${dayName} at ${displayTime}, a good hour on ${platformName}`)
  }

  const handlePublishAB = async () => {
    if (!content.trim() || !contentB.trim() || charOver || selectedPlatforms.length === 0 || !!scheduleError || mediaStillUploading) return
    if (unconnectedSelected.length > 0) {
      track('post_failed', { reason: 'not_connected' })
      showConnectWarning()
      return
    }
    setAbPublishing(true)
    setPublishResults(null)
    try {
      // Version A always needs a scheduled time (use selected date or tomorrow)
      const time = scheduleTime || '09:00'
      const baseDate = scheduleDate || (() => {
        const d = new Date(); d.setDate(d.getDate() + 1)
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      })()
      const scheduledAtA = new Date(`${baseDate}T${time}`).toISOString()
      const scheduledAtB = new Date(new Date(`${baseDate}T${time}`).getTime() + abDelay * 60 * 60 * 1000).toISOString()
      const abTestId = crypto.randomUUID()

      const [resA, resB] = await Promise.all([
        fetch('/api/posts/create', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            content,
            platforms: selectedPlatforms,
            scheduledAt: scheduledAtA,
            destinations: selectedDestinations,
            workspaceId: activeWorkspace?.id,
            selectedAccountIds,
            mediaUrls: attachedMediaUrls.length > 0 ? attachedMediaUrls : undefined,
            ab_test_id: abTestId,
            ab_variant: 'a',
            youtubePrivacy,
            youtubeTitle: youtubeTitleText,
            youtubeMadeForKids,
          }),
        }),
        fetch('/api/posts/create', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            content: contentB,
            platforms: selectedPlatforms,
            scheduledAt: scheduledAtB,
            destinations: selectedDestinations,
            workspaceId: activeWorkspace?.id,
            selectedAccountIds,
            // The same picture or video: the B version used to go out without it.
            mediaUrls: attachedMediaUrls.length > 0 ? attachedMediaUrls : undefined,
            ab_test_id: abTestId,
            ab_variant: 'b',
            youtubePrivacy,
            youtubeTitle: youtubeTitleText,
            youtubeMadeForKids,
          }),
        }),
      ])

      const dataA = await resA.json()
      const dataB = await resB.json()

      if (!resA.ok || !resB.ok) {
        showToast((dataA.error || dataB.error || 'Failed to schedule A/B test'), 'error')
        return
      }

      showToast(dataA.sentToClient ? 'Both versions are waiting for your client ✓' : 'A/B test scheduled! Both variants queued. ✓')
      setContent('')
      setContentB('')
      setAbMode(false)
      setScheduleDate('')
      setScheduleTime('')
      setCurrentDraftId(null)
      setScoreResult(null)
      clearMedia()
    } catch {
      showToast('Network error. Please try again.', 'error')
    } finally {
      setAbPublishing(false)
    }
  }

  const handlePublish = async () => {
    // post_scheduled/post_published are now recorded server-side in
    // /api/posts/create once a post genuinely exists (see that route) --
    // this used to fire here, before the guard clause below and before the
    // request was even sent, so it recorded "clicked publish" rather than
    // "a post was actually created," and could fire on an attempt that
    // returned early and never called the API at all.
    if (!content.trim() || charOver || selectedPlatforms.length === 0 || !!scheduleError || mediaStillUploading) return
    if (unconnectedSelected.length > 0) {
      track('post_failed', { reason: 'not_connected' })
      showConnectWarning()
      return
    }
    track('post_attempted', { platforms: selectedPlatforms.length, scheduled: !!scheduleDate })
    setPublishing(true)
    setPublishResults(null)
    try {
      let scheduledAt: string | undefined
      if (scheduleDate) {
        const time = scheduleTime || '09:00'
        scheduledAt = new Date(`${scheduleDate}T${time}`).toISOString()
      }

      const res = await fetch('/api/posts/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content,
          platforms: selectedPlatforms,
          scheduledAt,
          destinations: selectedDestinations,
          draftId: currentDraftId || undefined,
          workspaceId: activeWorkspace?.id,
          selectedAccountIds,
          mediaUrls: attachedMediaUrls.length > 0 ? attachedMediaUrls : undefined,
          isRecurring: scheduledAt ? isRecurring : false,
          recurrenceRule: scheduledAt && isRecurring ? recurrenceRule : undefined,
          recurrenceEndDate: scheduledAt && isRecurring && recurrenceEndDate ? recurrenceEndDate : undefined,
          tags: postTags.length > 0 ? postTags : undefined,
          poll_data: pollData || undefined,
          youtubePrivacy,
          youtubeTitle: youtubeTitleText,
          youtubeMadeForKids,
        }),
      })

      const data = await res.json()
      if (!res.ok) { track('post_failed', { status: res.status }); showApiError(data); return }
      publishedThisVisitRef.current = true
      // Nothing but the Instagram reminder, and it's due now: hand it over here.
      if (data.status === 'reminded' && data.reminderId) { clearMedia(); router.push(`/remind/${data.reminderId}`); return }

      if (scheduledAt || data.sentToClient) {
        showToast(data.sentToClient ? 'Waiting on your client\'s page for their okay ✓' : 'Post scheduled successfully! ✓')
        setContent('')
        setScheduleDate('')
        setScheduleTime('')
        setIsRecurring(false)
        setRecurrenceRule('weekly')
        setRecurrenceEndDate('')
        setCurrentDraftId(null)
        setScoreResult(null)
        resetYoutubeChoices()
        clearMedia()
      } else {
        setPublishResults(data.results || [])
        const allFailed  = data.results?.every((r: PublishResult) => !r.success)
        const someFailed = data.results?.some((r: PublishResult) => !r.success)
        if (allFailed) { track('post_failed', { reason: 'all_platforms_failed' }); showToast('Failed to publish to all platforms', 'error') }
        else if (someFailed) {
          // Untick the ones that took it, so pressing Post now again can't post it there twice.
          setSelectedPlatforms(prev => prev.filter(p => data.results.some((r: PublishResult) => r.platform === p && !r.success)))
          showToast('Published to some platforms. The ones that refused it are still ticked.', 'info')
        } else {
          showToast('reminderId' in data ? (data.reminderId ? 'Published! Your Instagram post is ready in the Queue ✓' : 'Published, but the Instagram reminder was not saved. Please add it again.') : 'Published successfully! ✓')
          setContent('')
          setCurrentDraftId(null)
          setScoreResult(null)
          resetYoutubeChoices()
          clearMedia()
        }
      }
    } catch {
      track('post_failed', { reason: 'network' })
      showToast('Network error. Please try again.', 'error')
    } finally {
      setPublishing(false)
    }
  }

  const handleSubmitForApproval = async () => {
    if (!content.trim() || charOver || selectedPlatforms.length === 0 || !!scheduleError || mediaStillUploading) return
    if (unconnectedSelected.length > 0) { showConnectWarning(); return }
    setPublishing(true)
    try {
      let scheduledAt: string | undefined
      if (scheduleDate) {
        const time = scheduleTime || '09:00'
        scheduledAt = new Date(`${scheduleDate}T${time}`).toISOString()
      }

      // Save as pending_approval draft
      const res = await fetch('/api/posts/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content,
          platforms: selectedPlatforms,
          postId: currentDraftId || undefined,
          workspaceId: activeWorkspace?.id,
          status: 'pending_approval',
          scheduledAt,
          // Where it goes once approved: it went to the first channel and account.
          destinations: selectedDestinations,
          selectedAccountIds,
          tags: postTags.length > 0 ? postTags : undefined,
          // Attached images went nowhere: this body never carried them, so an
          // approved post published without the picture the editor added.
          // The whole list, so removing one from a saved draft sticks.
          mediaUrls: attachedMediaUrls,
          youtubePrivacy,
          youtubeTitle: youtubeTitleText,
          youtubeMadeForKids,
        }),
      })
      const data = await res.json()
      if (!res.ok) { showApiError({ error: 'Failed to submit for approval', ...data }); return }

      showToast('Submitted for review ✓')
      setContent('')
      setScheduleDate('')
      setScheduleTime('')
      setCurrentDraftId(null)
      setScoreResult(null)
      resetYoutubeChoices()
      clearMedia()
    } catch {
      showToast('Network error. Please try again.', 'error')
    } finally {
      setPublishing(false)
    }
  }

  const saveDraft = async (quiet = false, text = content): Promise<string | null> => {
    setSaving(true)
    try {
      const res = await fetch('/api/posts/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: text,
          platforms: selectedPlatforms,
          postId: currentDraftId,
          workspaceId: activeWorkspace?.id,
          destinations: selectedDestinations,
          selectedAccountIds,
          mediaUrls: attachedMediaUrls,
          tags: postTags.length > 0 ? postTags : undefined,
          poll_data: pollData || undefined,
          youtubePrivacy,
          youtubeTitle: youtubeTitleText,
          youtubeMadeForKids,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        if (!quiet) showApiError({ error: 'Failed to save draft', ...data })
        return null
      }
      setCurrentDraftId(data.postId)
      setRestored(false)
      forgetPost()
      if (!quiet) showToast('Saved to drafts ✓')
      return data.postId as string
    } catch {
      if (!quiet) showToast('Network error. Please try again.', 'error')
      return null
    } finally {
      setSaving(false)
    }
  }

  const handleSaveDraft = async () => {
    if (!content.trim()) return
    // A file still uploading has no address yet, so the draft would be saved without it.
    if (mediaStillUploading) { showToast('Your file is still uploading. Save again when it finishes.', 'info'); return }
    await saveDraft()
  }

  // Leaving for a consent screen with a post already written: save it as a draft
  // first, and coming back opens it. If the save fails the words are still held in
  // this tab. A thread's parts are saved as one text, so none of them is lost.
  const words = threadMode ? threadParts.filter(p => p.trim()).join('\n\n') : content
  const beforeLeaving = async () => {
    if (mediaStillUploading) { showToast('Your file is still uploading. Try again when it finishes.', 'info'); return false }
    const draftId = words.trim() && canPost ? await saveDraft(true, words) : null
    if (keepOwner.current) keepPost(keepOwner.current, { text: words, draftId })
    return true
  }
  const connectHere = useConnectHere({
    workspace: activeWorkspace,
    userId: ownUserId,
    beforeLeaving,
    holdWords: () => { if (threadMode && keepOwner.current) keepPost(keepOwner.current, { text: words }) },
    onConnected: platform => {
      setConnectError(null)
      void markActivated(ownUserId)
      fetch(`/api/workspaces/accounts?workspaceId=${encodeURIComponent(activeWorkspace?.id ?? '')}`)
        .then(r => (r.ok ? r.json() : Promise.reject(new Error(`status ${r.status}`))))
        .then(scope => {
          applyConnections(scope, 'merge')
          setSelectedPlatforms(prev => (prev.includes(platform) ? prev : [...prev, platform]))
          showToast(`${platformDisplayName(platform)} is connected. Post it now, or pick a time.`)
        })
        .catch(err => {
          console.warn('[compose] accounts lookup after connecting failed', err)
          showToast(`${platformDisplayName(platform)} is connected. Reload this page to use it.`, 'info')
        })
    },
  })
  const connectHereRef = useRef<HTMLDivElement>(null)
  const [flashConnectHere, setFlashConnectHere] = useState(false)
  const showConnectHere = () => {
    connectHereRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    setFlashConnectHere(true)
    window.setTimeout(() => setFlashConnectHere(false), 1600)
  }
  // A refusal is said in that card, which sits below a phone's first screen.
  useEffect(() => { if (connectError && !loading) showConnectHere() }, [connectError, loading])

  const handleMediaSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    if (!files.length) return
    e.target.value = '' // reset so same file can be reselected
    await attachFiles(files)
  }

  // What goes out with this post: what a reopened post already had, then new
  // uploads, then a video handed over by ?media=. Only the uploads used to be
  // sent, so scheduling a saved draft lost its picture (Dec 5, 2026).
  const keptFiles = postMediaUrls(draftMediaUrls)
  const attachedMediaUrls = Array.from(new Set([
    ...(draftMediaUrls ?? []),
    ...mediaItems.filter(m => m.url).map(m => m.url!),
    ...externalMediaUrls,
  ]))
  const attachedCount = keptFiles.length + mediaItems.length + externalMediaUrls.length
  const imagesLeftOut = imagesLeftOutMessage(keptFiles.filter(u => !isVideoUrl(u)).length + mediaItems.filter(m => m.type === 'image').length, selectedPlatforms)

  /** Uploads and attaches files; returns how many made it. Used by the file picker and the tool image. */
  const attachFiles = async (files: File[]): Promise<number> => {
    const slots = MAX_POST_FILES - attachedCount
    if (slots <= 0) return 0
    const toAdd = files.slice(0, slots)
    if (files.length > slots) showToast(`A post carries up to ${MAX_POST_FILES} files, so only the first ${slots} went on.`, 'error')
    let attached = 0

    for (const file of toAdd) {
      const type    = file.type.startsWith('video/') ? 'video' : 'image'
      const preview = type === 'image' ? URL.createObjectURL(file) : ''
      const item: MediaItem = { file, preview, type, uploading: true }

      setMediaItems(prev => [...prev, item])

      // Straight to storage through a signed URL (lib/media-upload.ts): the old
      // POST through a function refused anything over 4.5 MB.
      const result = await uploadMediaFile(file)
      if (result.ok) {
        attached++
        setMediaItems(prev => prev.map(m =>
          m.preview === preview && m.file === file
            ? { ...m, url: result.url, uploading: false }
            : m
        ))
      } else {
        showToast(result.error, 'error')
        setMediaItems(prev => prev.filter(m => !(m.preview === preview && m.file === file)))
        if (preview) URL.revokeObjectURL(preview)
      }
    }
    return attached
  }

  // The tool image: attached on "Use in a post", offered otherwise. Cleared
  // from the browser only once it is uploaded, or when the person discards it.
  const attachToolImage = async (found: { file: File; meta: ToolImageMeta }, how: 'auto' | 'asked') => {
    setToolImage(null)
    const attached = await attachFiles([found.file])
    if (attached > 0) {
      await clearToolImage()
      setTemplateBanner(`Your image from the free ${IMAGE_TOOL_LABELS[found.meta.tool]} is attached. Add your words, then pick where it goes and when.`)
      track('tool_draft_used', { tool: found.meta.tool, where: 'compose', kind: 'image', how })
    } else {
      setToolImage({ ...found, preview: URL.createObjectURL(found.file) })
    }
  }

  const discardToolImage = async () => {
    setToolImage(null)
    await clearToolImage()
  }

  useEffect(() => {
    if (toolImageChecked.current) return
    toolImageChecked.current = true
    const fromButton = searchParams.get('from') === 'tool-image'
    readToolImage().then(found => {
      if (!found) return
      if (fromButton) attachToolImage(found, 'auto')
      else setToolImage({ ...found, preview: URL.createObjectURL(found.file) })
    })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps -- once per visit; the image waits in the browser, not the URL

  // Let go of the offered image's preview when it is attached or discarded.
  useEffect(() => () => { if (toolImage?.preview) URL.revokeObjectURL(toolImage.preview) }, [toolImage])

  const removeMediaItem = (preview: string, file: File) => {
    setMediaItems(prev => {
      const item = prev.find(m => m.preview === preview && m.file === file)
      if (item?.preview) URL.revokeObjectURL(item.preview)
      return prev.filter(m => !(m.preview === preview && m.file === file))
    })
  }

  // Everything attached, wherever it came from. Also run once a post goes out,
  // so the next one written here doesn't carry its media.
  const clearMedia = () => {
    mediaItems.forEach(m => { if (m.preview) URL.revokeObjectURL(m.preview) })
    setMediaItems([])
    setDraftMediaUrls(null)
    setExternalMediaUrls([])
  }

  const mediaStillUploading = mediaItems.some(m => m.uploading)

  // Hold unsaved words in this tab, so leaving Compose doesn't lose them. Only a
  // new post: a draft has its saved copy, and a template's own text is not theirs.
  const attachedKey = attachedMediaUrls.join('\n')
  useEffect(() => {
    if (loading || !keepOwner.current || currentDraftId || threadMode) return
    if (content.trim()) {
      if (content === templateText.current) return
      hadWords.current = true
      keepPost(keepOwner.current, { text: content, media: attachedKey ? attachedKey.split('\n') : [] })
    } else if (hadWords.current) {
      forgetPost()
    }
  }, [content, attachedKey, currentDraftId, threadMode, loading])

  // Nothing connected that takes a post from here, and nothing ticked: the next
  // step is connecting, so the main button says so once there is something to post.
  const connectFirst = selectedPlatforms.length === 0 && selectableConnected.length === 0

  // X, LinkedIn and Bluesky process a video before it shows, and a publish
  // only waits so long (lib/publish/video.ts). Say so before they post, so a
  // Retry button on one of them later isn't a surprise.
  const videoProcessedOn = hasVideo
    ? selectedPlatforms.filter(id => VIDEO_PROCESSED_ON[id]).map(id => VIDEO_PROCESSED_ON[id])
    : []

  // What the composer looked like when the person left it. The Post button is
  // disabled whenever a gate fails, so a blocked user never fires a click and a
  // click-based event cannot see them. Flags only: no post content is recorded.
  const leaveStateRef = useRef({ hasContent: false, selected: 0, selectable: 0, blocker: '' })
  const composeLeftRef = useRef(false)
  const publishedThisVisitRef = useRef(false)
  // Written after each render, read by the leave handler (refs aren't set during render).
  useEffect(() => {
    leaveStateRef.current = {
      hasContent: content.trim().length > 0,
      selected: selectedPlatforms.length,
      selectable: selectableConnected.length,
      blocker:
        !content.trim() ? 'no_content'
        : selectedPlatforms.length === 0 ? (selectableConnected.length === 0 ? 'nothing_connected_to_post_to' : 'no_platform_selected')
        : charOver ? 'over_limit'
        : scheduleError ? 'schedule_error'
        : unconnectedSelected.length > 0 ? 'not_connected'
        : missingDestinations.length > 0 ? 'missing_destination'
        : mediaStillUploading ? 'media_uploading'
        : '',
    }
  })
  useEffect(() => {
    const sendLeft = () => {
      if (composeLeftRef.current || publishedThisVisitRef.current) return
      composeLeftRef.current = true
      const s = leaveStateRef.current
      track('compose_left', {
        had_content: s.hasContent,
        platforms_selected: s.selected,
        connected_selectable: s.selectable,
        blocking_reason: s.blocker || 'none',
      })
    }
    window.addEventListener('pagehide', sendLeft)
    return () => { window.removeEventListener('pagehide', sendLeft); sendLeft() }
  }, [])

  const scoreColor = scoreResult
    ? scoreResult.score >= 80 ? 'text-green-600'
    : scoreResult.score >= 60 ? 'text-blue-600'
    : scoreResult.score >= 40 ? 'text-yellow-600'
    : 'text-red-500' : ''

  const scoreBg = scoreResult
    ? scoreResult.score >= 80 ? 'bg-green-50 border-green-100'
    : scoreResult.score >= 60 ? 'bg-blue-50 border-blue-100'
    : scoreResult.score >= 40 ? 'bg-yellow-50 border-yellow-100'
    : 'bg-red-50 border-red-100' : ''

  if (loading) {
    // The page's own layout with a skeleton in it, not a full-screen spinner
    // (components/AppPageSkeleton.tsx). The sidebar is first in both trees, so
    // it stays mounted when the page finishes loading.
    return (
      <div className="min-h-dvh bg-theme flex">
        <Sidebar />
        <div className="md:ml-56 flex-1 min-w-0 p-4 md:p-8">
          <AppSkeletonBody title={t('app_compose.title')} />
        </div>
      </div>
    )
  }

  // A tool already in use is never hidden: a draft with a thread, poll, A/B
  // version, tags or a repeat shows Full whatever the saved mode.
  const fullView = composeMode === 'full' || threadMode || abMode || showPollPanel || postTags.length > 0 || isRecurring
  const aiOpen   = aiMenuOpen || !!activeAiTool || showRepurposePanel || showHashtagSuggestPanel || aiLoading || !!rateLimitedUntil

  return (
    <div className="min-h-dvh bg-theme flex">
      <Sidebar />
      {/* overflow-x-clip, not overflow-y-auto. This box never scrolls (the window
          does), but overflow-y-auto still made it the scroll container for every
          sticky inside, so the Post bar and the live preview never stuck at any
          size. clip keeps wide content from scrolling the page sideways without
          capturing sticky. */}
      <div className="md:ml-56 flex-1 flex flex-col min-w-0 overflow-x-clip">
        {/* phone-menu-room: clear of the fixed menu button on phones (app/globals.css). */}
        <div className="flex-1 p-4 md:p-8 phone-menu-room">
        <div className="max-w-5xl mx-auto">

          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight">{t('app_compose.title')}</h1>
              <p className="text-sm text-gray-400 dark:text-gray-500 mt-0.5">
                {activeWorkspace && !activeWorkspace.is_personal
                  ? `Posting as ${activeWorkspace.client_name || activeWorkspace.name}`
                  : t('app_compose.placeholder')}
              </p>
            </div>
            <button
              onClick={() => setShowPreview(p => !p)}
              className="lg:hidden text-xs font-bold px-3 py-2.5 min-h-[44px] border border-gray-200 dark:border-gray-700 rounded-xl hover:border-gray-400 transition-all">
              {showPreview ? 'Hide Preview' : 'Preview'}
            </button>
          </div>

          {/* WORKSPACE BANNER */}
          {activeWorkspace && !activeWorkspace.is_personal && (
            <div className="mb-4 bg-purple-50 border border-purple-100 rounded-xl px-4 py-3 flex items-center gap-3">
              <Building2 className="w-4 h-4 text-purple-600 flex-shrink-0" strokeWidth={1.75} />
              <p className="text-xs font-semibold text-purple-700">
                Active workspace: <span className="font-extrabold">{activeWorkspace.client_name || activeWorkspace.name}</span>
                {' '}— posts will be scoped to this client.
              </p>
            </div>
          )}

          {toolImage && (
            <div className="mb-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl px-4 py-3 flex flex-wrap items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element -- a local object URL */}
              <img src={toolImage.preview} alt="" className="w-11 h-11 rounded-lg object-cover flex-shrink-0 border border-amber-200 dark:border-amber-800" />
              <p className="flex-1 min-w-[180px] text-xs font-semibold text-amber-800 dark:text-amber-300">
                You made an image in the free {IMAGE_TOOL_LABELS[toolImage.meta.tool]}. Attach it to this post?
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => attachToolImage(toolImage, 'asked')}
                  disabled={attachedCount >= MAX_POST_FILES}
                  className="min-h-[44px] px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold transition-colors disabled:opacity-40">
                  Attach
                </button>
                <button
                  type="button"
                  onClick={discardToolImage}
                  className="min-h-[44px] px-3 rounded-xl text-xs font-semibold text-amber-700 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-900/40 transition-colors">
                  Discard
                </button>
              </div>
            </div>
          )}

          {templateBanner && (
            <div className="mb-4 bg-blue-50 border border-blue-100 rounded-xl px-4 py-3 flex items-center justify-between">
              <p className="text-xs font-semibold text-blue-700 flex items-center gap-1.5"><ClipboardList className="w-3.5 h-3.5 flex-shrink-0" strokeWidth={2} /> {templateBanner}</p>
              <button onClick={() => setTemplateBanner(null)} className="text-xs text-blue-400 hover:text-blue-700 ml-4 font-bold w-8 h-8 flex items-center justify-center rounded-lg hover:bg-blue-100 transition-colors flex-shrink-0"><CloseIcon className="w-3.5 h-3.5" strokeWidth={2} /></button>
            </div>
          )}

          {showPreview && (
            <div className="lg:hidden mb-4 bg-surface border border-theme rounded-2xl p-4">
              <p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wide mb-3">Preview</p>
              <div className="bg-gray-50 dark:bg-gray-900 rounded-xl p-4 min-h-24">
                {content
                  ? <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">{content}</p>
                  : <p className="text-xs text-gray-300 dark:text-gray-600 text-center mt-4">Your post preview appears here</p>
                }
              </div>
              {content && selectedPlatforms.length > 0 && (
                <div className="mt-3 pt-3 border-t border-gray-50 space-y-1.5">
                  {selectedPlatforms.map(id => {
                    const p = PLATFORMS.find(pl => pl.id === id)
                    if (!p) return null
                    const over = charCount > p.limit
                    return (
                      <div key={id} className="flex items-center gap-2">
                        <PlatformGlyph id={p.id} size={14} />
                        <span className="text-xs font-bold text-gray-500 dark:text-gray-400">{p.name}</span>
                        <span className={`ml-auto text-xs font-bold flex items-center gap-1 ${over ? 'text-red-500' : 'text-gray-400 dark:text-gray-500'}`}>
                          {charCount}/{p.limit.toLocaleString()}{over && <AlertTriangle className="w-3 h-3" strokeWidth={2} />}
                        </span>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}

          {/* CREDIT NUDGE — free plan users with ≤10 credits */}
          {!loading && plan === 'free' && credits <= 10 && (
            <div className="mb-4">
              <UpgradeNudge
                variant="banner"
                title="Running low on credits"
                description={`${credits} credit${credits !== 1 ? 's' : ''} left this month`}
                cta="Get Pro — $8/mo"
                href="/pricing"
                dismissKey="nudge_compose_credits"
              />
            </div>
          )}

          {/* POST QUOTA NUDGE — the monthly cap used to be invisible until you
              hit it mid-post and got a red error. Surface the boundary while
              there's still room to plan around it. Same banner as credits, and
              dismissible for the month. */}
          {!loading && postUsage && postUsage.limit > 0 && postUsage.remaining <= 10 && (
            <div className="mb-4">
              <UpgradeNudge
                variant="banner"
                title={postUsage.remaining === 0 ? 'Monthly post limit reached' : 'Running low on posts'}
                description={
                  postUsage.remaining === 0
                    ? `You've used all ${postUsage.limit.toLocaleString()} posts this month. Your quota resets on the 1st.`
                    : `${postUsage.remaining} of ${postUsage.limit.toLocaleString()} posts left this month`
                }
                cta={postUsage.plan === 'free' ? 'Get Pro — $8/mo' : 'See plans'}
                href="/pricing"
                dismissKey="nudge_compose_posts"
              />
            </div>
          )}

          {/* One post or Bulk, then Simple or Full */}
          <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
            <ComposeTabs active="one" />
            <div className="inline-flex items-center gap-1 bg-gray-100 dark:bg-gray-800 rounded-xl p-1" role="group" aria-label="Compose mode">
              {(['simple', 'full'] as const).map(m => (
                <button key={m} type="button" onClick={() => chooseComposeMode(m)} aria-pressed={composeMode === m}
                  title={m === 'simple' ? 'Just what a post needs' : 'Threads, polls, A/B tests, tags, Post Score, repeats and templates'}
                  className={`text-xs font-bold px-3 py-2 rounded-lg capitalize transition-all ${composeMode === m ? 'bg-white dark:bg-gray-950 text-gray-900 dark:text-white shadow-sm' : 'text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'}`}>
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-4">

              {/* TEXT AREA / THREAD BUILDER */}
              <div className="bg-surface border border-theme rounded-2xl p-4">

                {/* Thread + A/B toolbar (Full mode) */}
                {fullView && (
                <div className="flex items-center gap-2 mb-3 flex-wrap">
                  <button
                    type="button"
                    onClick={handleToggleThreadMode}
                    disabled={abMode}
                    className={`flex items-center gap-1.5 text-xs font-bold px-3 py-2 min-h-[36px] rounded-xl border transition-all disabled:opacity-40 disabled:cursor-not-allowed ${
                      threadMode
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-white dark:bg-gray-900 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:border-indigo-400 hover:text-indigo-600'
                    }`}>
                    <MessagesSquare className="w-3.5 h-3.5" strokeWidth={2} /> Thread {threadMode ? 'ON' : 'OFF'}
                  </button>
                  {!threadMode && content.trim() && (
                    <button
                      type="button"
                      onClick={handleAutoSplit}
                      disabled={abMode}
                      className="flex items-center gap-1.5 text-xs font-semibold px-3 py-2 min-h-[36px] border border-gray-200 dark:border-gray-700 rounded-xl hover:border-indigo-400 hover:text-indigo-600 transition-all text-gray-500 dark:text-gray-400 disabled:opacity-40 disabled:cursor-not-allowed">
                      <Scissors className="w-3.5 h-3.5" strokeWidth={2} /> Auto-split
                    </button>
                  )}
                  {threadMode && (
                    <span className="text-xs text-gray-400 dark:text-gray-500">
                      {threadParts.length} part{threadParts.length !== 1 ? 's' : ''} · limit {mostRestrictiveLimit} chars each
                    </span>
                  )}

                  {/* GIF button */}
                  {!threadMode && !abMode && (
                    <button
                      type="button"
                      onClick={() => setShowGifPanel(p => !p)}
                      className={`flex items-center gap-1.5 text-xs font-bold px-3 py-2 min-h-[36px] rounded-xl border transition-all ${
                        showGifPanel
                          ? 'bg-pink-500 text-white border-pink-500'
                          : 'bg-white dark:bg-gray-900 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:border-pink-400 hover:text-pink-600'
                      }`}>
                      GIF
                    </button>
                  )}

                  {/* Poll button — only when twitter/mastodon selected */}
                  {!threadMode && !abMode && (
                    pollPlatformsActive ? (
                      <button
                        type="button"
                        onClick={() => setShowPollPanel(p => !p)}
                        className={`flex items-center gap-1.5 text-xs font-bold px-3 py-2 min-h-[36px] rounded-xl border transition-all ${
                          showPollPanel
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-white dark:bg-gray-900 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:border-emerald-400 hover:text-emerald-600'
                        }`}>
                        <BarChart3 className="w-3.5 h-3.5" strokeWidth={2} /> Poll {showPollPanel ? 'ON' : 'OFF'}
                      </button>
                    ) : (
                      <span
                        title="Select X or Mastodon to enable polls"
                        className="flex items-center gap-1.5 text-xs font-bold px-3 py-2 min-h-[36px] rounded-xl border border-gray-100 dark:border-gray-800 text-gray-300 dark:text-gray-600 cursor-not-allowed select-none">
                        <BarChart3 className="w-3.5 h-3.5" strokeWidth={2} /> Poll
                      </span>
                    )
                  )}

                  {/* A/B Test toggle — Pro+ only */}
                  {!threadMode && (
                    plan === 'free' ? (
                      <button
                        type="button"
                        onClick={() => showToast('A/B testing is a Pro feature — upgrade to unlock', 'info')}
                        className="flex items-center gap-1.5 text-xs font-bold px-3 py-2 min-h-[36px] rounded-xl border border-gray-200 dark:border-gray-700 text-gray-400 dark:text-gray-500 hover:border-amber-400 hover:text-amber-600 transition-all">
                        <FlaskConical className="w-3.5 h-3.5" strokeWidth={2} /> A/B Test <span className="text-[10px] bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 px-1.5 py-0.5 rounded-full font-bold ml-0.5">Pro</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => { setAbMode(p => !p); if (abMode) setContentB('') }}
                        className={`flex items-center gap-1.5 text-xs font-bold px-3 py-2 min-h-[36px] rounded-xl border transition-all ${
                          abMode
                            ? 'bg-violet-600 text-white border-violet-600'
                            : 'bg-white dark:bg-gray-900 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:border-violet-400 hover:text-violet-600'
                        }`}>
                        <FlaskConical className="w-3.5 h-3.5" strokeWidth={2} /> A/B Test {abMode ? 'ON' : 'OFF'}
                      </button>
                    )
                  )}
                </div>
                )}

                {threadMode ? (
                  <div className="space-y-3">
                    {threadParts.map((part, idx) => {
                      const len = part.length
                      const over = len > mostRestrictiveLimit
                      const nearPct = len / mostRestrictiveLimit
                      const countColor = over ? 'text-red-500' : nearPct > 0.9 ? 'text-amber-500' : 'text-gray-400 dark:text-gray-500'
                      return (
                        <div key={idx} className="border border-gray-200 dark:border-gray-700 rounded-xl overflow-hidden">
                          <div className="flex items-center justify-between px-3 py-1.5 bg-gray-50 dark:bg-gray-900 border-b border-gray-100 dark:border-gray-800">
                            <span className="text-xs font-bold text-gray-500 dark:text-gray-400">Part {idx + 1}</span>
                            <div className="flex items-center gap-2">
                              <span className={`text-xs font-semibold flex items-center gap-1 ${countColor}`}>
                                {len}/{mostRestrictiveLimit}{over && <AlertTriangle className="w-3 h-3" strokeWidth={2} />}
                              </span>
                              {threadParts.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveThreadPart(idx)}
                                  className="text-xs text-gray-400 hover:text-red-500 transition-colors w-5 h-5 flex items-center justify-center rounded font-bold">
                                  ×
                                </button>
                              )}
                            </div>
                          </div>
                          <textarea
                            value={part}
                            onChange={e => handleThreadPartChange(idx, e.target.value)}
                            placeholder={`Part ${idx + 1} of your thread...`}
                            rows={3}
                            className="w-full outline-none resize-none text-gray-800 dark:text-gray-200 placeholder-gray-300 dark:placeholder-gray-600 p-3 bg-white dark:bg-gray-900"
                            style={{ fontSize: '16px' }}
                          />
                        </div>
                      )
                    })}
                    <button
                      type="button"
                      onClick={handleAddThreadPart}
                      className="w-full text-xs font-bold px-3 py-2.5 min-h-[44px] border border-dashed border-indigo-300 dark:border-indigo-700 rounded-xl hover:border-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-950/20 transition-all text-indigo-500 dark:text-indigo-400">
                      + Add part
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {/* Version A label (only in A/B mode) */}
                    {abMode && (
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-extrabold uppercase tracking-widest text-gray-400 dark:text-gray-500">Version A</span>
                        <span className="text-xs text-gray-400 dark:text-gray-500">· publishes first</span>
                      </div>
                    )}
                    {restored && content.trim() && (
                      <p className="flex items-center justify-between gap-3 text-xs text-gray-500 dark:text-gray-400">
                        Picked up where you left off.
                        <button
                          type="button"
                          onClick={() => { setContent(''); setDraftMediaUrls(null); setRestored(false) }}
                          className="min-h-[44px] px-2 font-bold text-gray-600 dark:text-gray-300 underline underline-offset-2 hover:opacity-70">
                          Start over
                        </button>
                      </p>
                    )}
                    <textarea
                      id="compose-box"
                      value={content}
                      onChange={e => { setContent(e.target.value); setScoreResult(null) }}
                      placeholder="What do you want to post? Write your content here, or use an AI tool to generate it..."
                      rows={abMode ? 4 : 5}
                      className="w-full outline-none resize-none text-gray-800 dark:text-gray-200 placeholder-gray-300 dark:placeholder-gray-600 min-h-[120px] sm:min-h-[160px]"
                      style={{ fontSize: '16px' }}
                    />

                    {/* Version B — only shown in A/B mode */}
                    {abMode && (
                      <div className="border border-violet-200 dark:border-violet-800 rounded-xl overflow-hidden">
                        <div className="flex items-center justify-between px-3 py-2 bg-violet-50 dark:bg-violet-950/20 border-b border-violet-200 dark:border-violet-800">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-extrabold uppercase tracking-widest text-violet-700 dark:text-violet-400">Version B</span>
                            <span className="text-xs text-violet-500 dark:text-violet-400">· alternative variant</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-violet-500 dark:text-violet-400 font-semibold">Delay:</span>
                            {([2, 4, 6, 12] as const).map(h => (
                              <button
                                key={h}
                                type="button"
                                onClick={() => setAbDelay(h)}
                                className={`text-xs font-bold px-2 py-0.5 rounded-full border transition-all ${
                                  abDelay === h
                                    ? 'bg-violet-600 text-white border-violet-600'
                                    : 'border-violet-300 dark:border-violet-700 text-violet-600 dark:text-violet-400 hover:border-violet-500'
                                }`}>
                                {h}h
                              </button>
                            ))}
                          </div>
                        </div>
                        <textarea
                          value={contentB}
                          onChange={e => setContentB(e.target.value)}
                          placeholder="Write the alternative version of your post here..."
                          rows={4}
                          className="w-full outline-none resize-none text-gray-800 dark:text-gray-200 placeholder-gray-300 dark:placeholder-gray-600 p-3 bg-white dark:bg-gray-900 min-h-[120px]"
                          style={{ fontSize: '16px' }}
                        />
                        <div className="flex items-center justify-between px-3 py-1.5 bg-violet-50/50 dark:bg-violet-950/10 border-t border-violet-100 dark:border-violet-900">
                          <span className="text-xs text-violet-500 dark:text-violet-400">
                            {contentB.length} chars
                            {overLimitPlatforms.length > 0 && contentB.length > overLimitPlatforms[0].limit && (
                              <span className="text-red-500 ml-1 inline-flex items-center gap-1"><AlertTriangle className="w-3 h-3" strokeWidth={2} /> over {overLimitPlatforms[0].name} limit</span>
                            )}
                          </span>
                          <span className="text-xs text-violet-400 dark:text-violet-500">
                            Posts {abDelay}h after Version A
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {!threadMode && (
                  <div className="flex items-center justify-between pt-3 border-t border-gray-50 dark:border-gray-800 mt-2 gap-2 flex-wrap">
                    {selectedPlatforms.length === 0 ? (
                      <span className="text-xs text-gray-300 dark:text-gray-600">Select a platform to see character limit</span>
                    ) : (
                      <div className="flex items-center gap-2 flex-wrap">
                        {selectedPlatforms.map(id => {
                          const p = PLATFORMS.find(pl => pl.id === id)
                          if (!p) return null
                          const over    = charCount > p.limit
                          const nearPct = charCount / p.limit
                          const color   = over         ? 'text-red-500'
                                        : nearPct > 0.9 ? 'text-amber-500'
                                        : 'text-gray-400 dark:text-gray-500'
                          const bg      = over         ? 'bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded-lg px-2 py-0.5'
                                        : nearPct > 0.9 ? 'bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg px-2 py-0.5'
                                        : ''
                          return (
                            <span key={id} className={`text-xs font-semibold flex items-center gap-1 ${color} ${bg}`}>
                              <PlatformGlyph id={p.id} size={13} />
                              <span className="flex items-center gap-1">{charCount.toLocaleString()}<span className="font-normal opacity-60">/{p.limit.toLocaleString()}</span>{over && <AlertTriangle className="w-3 h-3" strokeWidth={2} />}</span>
                            </span>
                          )
                        })}
                      </div>
                    )}
                    <span className="text-xs text-gray-400 dark:text-gray-500 ml-auto flex-shrink-0">
                      {selectedPlatforms.length} platform{selectedPlatforms.length !== 1 ? 's' : ''}
                    </span>
                  </div>
                )}

                {/* BULK SCHEDULER PROMPT — shown when over char limit */}
                {!threadMode && charOver && (
                  <div className="mt-2 flex items-start gap-2 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded-xl px-3 py-2.5">
                    <AlertTriangle className="w-4 h-4 text-red-500 flex-shrink-0 mt-0.5" strokeWidth={2} />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs text-red-700 dark:text-red-400 font-medium leading-relaxed">
                        {charCount - overLimitPlatforms[0].limit} characters over {overLimitPlatforms[0].name}&apos;s {overLimitPlatforms[0].limit.toLocaleString()}-character limit.
                        Split into a timed sequence instead.
                      </p>
                      <Link href="/bulk-scheduler" className="inline-flex items-center gap-1 text-xs font-bold text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-300 mt-1 transition-colors">
                        Use Bulk Scheduler →
                      </Link>
                    </div>
                  </div>
                )}

                {/* MEDIA ATTACHMENTS */}
                <div className="mt-3 pt-3 border-t border-gray-50 dark:border-gray-800">
                  {(keptFiles.length > 0 || mediaItems.length > 0) && (
                    <div className="flex flex-wrap gap-2 mb-3">
                      {keptFiles.map(url => (
                        <div key={url} className="relative w-20 h-20 rounded-xl overflow-hidden border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 flex items-center justify-center flex-shrink-0">
                          {isVideoUrl(url)
                            ? <Film className="w-6 h-6 text-gray-400" strokeWidth={1.5} />
                            // eslint-disable-next-line @next/next/no-img-element -- stored media, already uploaded
                            : <img src={url} className="w-full h-full object-cover" alt="Attached to this post" />}
                          <button
                            type="button"
                            onClick={() => setDraftMediaUrls(prev => withoutMediaFile(prev ?? [], url))}
                            aria-label="Remove attachment"
                            className="absolute top-0.5 right-0.5 w-6 h-6 bg-black/70 text-white rounded-full text-xs flex items-center justify-center font-bold">
                            ×
                          </button>
                          <div className="absolute bottom-0 left-0 right-0 bg-black/50 px-1 py-0.5">
                            <p className="text-[9px] text-white truncate">Saved</p>
                          </div>
                        </div>
                      ))}
                      {mediaItems.map((item, idx) => (
                        <div key={idx} className="relative group w-20 h-20 rounded-xl overflow-hidden border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 flex items-center justify-center flex-shrink-0">
                          {item.type === 'image' && item.preview ? (
                            <img src={item.preview} className="w-full h-full object-cover" alt="Media preview" />
                          ) : (
                            item.type === 'video'
                              ? <Film className="w-6 h-6 text-gray-400" strokeWidth={1.5} />
                              : <ImageIcon className="w-6 h-6 text-gray-400" strokeWidth={1.5} />
                          )}
                          {item.uploading && (
                            <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                              <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                            </div>
                          )}
                          {!item.uploading && item.url && (
                            <div className="absolute top-1 left-1">
                              <span className="w-4 h-4 bg-green-500 rounded-full flex items-center justify-center text-white"><Check size={10} strokeWidth={3} /></span>
                            </div>
                          )}
                          <button
                            type="button"
                            onClick={() => removeMediaItem(item.preview, item.file)}
                            aria-label="Remove attachment"
                            className="absolute top-0.5 right-0.5 w-6 h-6 bg-black/70 text-white rounded-full text-xs flex items-center justify-center font-bold">
                            ×
                          </button>
                          <div className="absolute bottom-0 left-0 right-0 bg-black/50 px-1 py-0.5">
                            <p className="text-[9px] text-white truncate">{item.file.name}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center gap-3 flex-wrap">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={attachedCount >= MAX_POST_FILES}
                      className="flex items-center gap-1.5 text-xs font-semibold px-3 py-2.5 min-h-[44px] border border-gray-200 dark:border-gray-700 rounded-xl hover:border-gray-400 dark:hover:border-gray-500 transition-all disabled:opacity-40 disabled:cursor-not-allowed">
                      <Paperclip size={13} strokeWidth={2} />
                      {attachedCount === 0 ? 'Attach image / video' : `${attachedCount}/${MAX_POST_FILES} attached`}
                    </button>
                    {attachedCount > 0 && (
                      <button
                        type="button"
                        onClick={clearMedia}
                        className="text-xs text-red-400 hover:text-red-600 transition-colors font-semibold">
                        Remove all
                      </button>
                    )}
                    {mediaStillUploading && (
                      <span className="text-xs text-amber-600 font-semibold flex items-center gap-1">
                        <div className="w-3 h-3 border-2 border-amber-400 border-t-transparent rounded-full animate-spin" />
                        Uploading...
                      </span>
                    )}
                    {!threadMode && !abMode && (
                      <button
                        type="button"
                        onClick={() => {
                          setAiMenuOpen(true)
                          requestAnimationFrame(() => document.getElementById('compose-ai-tools')?.scrollIntoView({ behavior: 'smooth', block: 'center' }))
                        }}
                        className="flex items-center gap-1.5 text-xs font-semibold px-3 py-2.5 min-h-[44px] border border-gray-200 dark:border-gray-700 rounded-xl hover:border-gray-400 dark:hover:border-gray-500 transition-all">
                        <Sparkles size={13} strokeWidth={2} className="text-amber-500" /> Write with AI
                      </button>
                    )}
                    {content.trim().length > 0 && (
                      <PostImageExporter
                        content={content}
                        platform={selectedPlatforms[0]}
                        buttonClassName="flex items-center gap-1.5 text-xs font-semibold px-3 py-2.5 min-h-[44px] border border-gray-200 dark:border-gray-700 rounded-xl hover:border-gray-400 dark:hover:border-gray-500 transition-all disabled:opacity-40"
                      />
                    )}
                    <span className="text-xs text-gray-400 dark:text-gray-500">
                      JPEG, PNG, GIF or WebP, or a video (MP4 or MOV, up to 50 MB).{selectedPlatforms.includes('discord') ? ' Discord takes 20 MB unless the server is boosted.' : ''}
                    </span>
                  </div>

                  {imagesLeftOut && (
                    <p role="status" className="mt-2 text-xs font-semibold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl px-3 py-2">{imagesLeftOut}</p>
                  )}

                  {videoProcessedOn.length > 0 && (
                    <p role="status" className="mt-2 text-xs text-gray-600 dark:text-gray-300 bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2">
                      {videoProcessedOn.length > 2
                        ? `${videoProcessedOn.slice(0, -1).join(', ')} and ${videoProcessedOn[videoProcessedOn.length - 1]}`
                        : videoProcessedOn.join(' and ')} process{videoProcessedOn.length === 1 ? 'es' : ''} a video before it appears. If {videoProcessedOn.length === 1 ? 'it isn’t' : 'one isn’t'} ready in time, that platform shows a Retry button on the post.
                    </p>
                  )}

                  {/* An Unsplash photo (SOMA, campaigns) keeps its credit, as their terms ask */}
                  <UnsplashCredit mediaUrls={draftMediaUrls} creditOnly />

                  {/* Video handed off from Creator Studio via ?media= */}
                  {externalMediaUrls.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-gray-50 dark:border-gray-800">
                      <div className="flex items-center gap-2 px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 w-fit">
                        <Film className="w-4 h-4 text-gray-400 flex-shrink-0" strokeWidth={1.75} />
                        <span className="text-xs font-semibold text-gray-600 dark:text-gray-300">Video from Creator Studio attached</span>
                        <button
                          type="button"
                          onClick={() => setExternalMediaUrls([])}
                          className="text-gray-400 hover:text-red-500 transition-colors font-bold text-xs ml-1">
                          ×
                        </button>
                      </div>
                    </div>
                  )}

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/jpg,image/png,image/gif,image/webp,video/mp4,video/quicktime,video/webm"
                    multiple
                    onChange={handleMediaSelect}
                    className="hidden"
                  />
                </div>

                {/* GIF SEARCH PANEL */}
                {showGifPanel && (
                  <div className="mt-3 pt-3 border-t border-gray-50 dark:border-gray-800">
                    <p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wide mb-2">GIF Search</p>
                    {gifMissingKey ? (
                      <p className="text-xs text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 rounded-xl px-3 py-2">
                        GIF search is not available right now. You can still attach a GIF you have saved.
                      </p>
                    ) : (
                      <>
                        <div className="flex gap-2 mb-2">
                          <input
                            type="text"
                            value={gifQuery}
                            onChange={e => setGifQuery(e.target.value)}
                            onKeyDown={e => e.key === 'Enter' && handleGifSearch()}
                            placeholder="Search GIFs..."
                            style={{ fontSize: '16px' }}
                            className="flex-1 border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2 text-xs outline-none focus:border-pink-400 bg-white dark:bg-gray-900 text-gray-800 dark:text-gray-200"
                          />
                          <button
                            type="button"
                            onClick={handleGifSearch}
                            disabled={gifSearching || !gifQuery.trim()}
                            className="px-4 py-2 bg-pink-500 text-white text-xs font-bold rounded-xl hover:bg-pink-600 disabled:opacity-40 transition-all flex items-center gap-1.5">
                            {gifSearching ? <div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : 'Search'}
                          </button>
                        </div>
                        {gifResults.length > 0 && (
                          <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5 max-h-48 overflow-y-auto rounded-xl">
                            {gifResults.map(gif => (
                              <button
                                key={gif.id}
                                type="button"
                                onClick={() => handleInsertGif(gif.url)}
                                title={gif.title}
                                className="relative overflow-hidden rounded-lg aspect-square bg-gray-100 dark:bg-gray-800 hover:ring-2 hover:ring-pink-400 transition-all">
                                <img
                                  src={gif.preview_url}
                                  alt={gif.title}
                                  className="w-full h-full object-cover"
                                  loading="lazy"
                                />
                              </button>
                            ))}
                          </div>
                        )}
                        {!gifSearching && gifResults.length === 0 && gifQuery && (
                          <p className="text-xs text-gray-400 dark:text-gray-500 text-center py-4">No results — try a different search</p>
                        )}
                      </>
                    )}
                  </div>
                )}

                {/* POLL PANEL */}
                {showPollPanel && pollPlatformsActive && (
                  <div className="mt-3 pt-3 border-t border-gray-50 dark:border-gray-800">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wide inline-flex items-center gap-1.5"><BarChart3 size={12} strokeWidth={2} /> Poll Options</p>
                      <p className="text-xs text-gray-400 dark:text-gray-500">{pollCharLimit} char limit per option</p>
                    </div>
                    <div className="space-y-2 mb-3">
                      {pollOptions.map((opt, idx) => (
                        <div key={idx} className="flex items-center gap-2">
                          <span className="text-xs font-bold text-gray-400 dark:text-gray-500 w-5 flex-shrink-0">{idx + 1}.</span>
                          <input
                            type="text"
                            value={opt}
                            onChange={e => handlePollOptionChange(idx, e.target.value)}
                            maxLength={pollCharLimit}
                            placeholder={`Option ${idx + 1}`}
                            style={{ fontSize: '16px' }}
                            className="flex-1 border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2 text-xs outline-none focus:border-emerald-400 bg-white dark:bg-gray-900 text-gray-800 dark:text-gray-200"
                          />
                          <span className="text-[10px] text-gray-400 dark:text-gray-500 w-8 text-right flex-shrink-0">{opt.length}/{pollCharLimit}</span>
                          {pollOptions.length > 2 && (
                            <button
                              type="button"
                              onClick={() => handleRemovePollOption(idx)}
                              className="text-gray-400 hover:text-red-500 transition-colors w-6 h-6 flex items-center justify-center rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 text-base font-bold flex-shrink-0">
                              ×
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                    {pollOptions.length < 4 && (
                      <button
                        type="button"
                        onClick={handleAddPollOption}
                        className="w-full text-xs font-bold px-3 py-2 border border-dashed border-emerald-300 dark:border-emerald-700 rounded-xl hover:border-emerald-500 hover:bg-emerald-50 dark:hover:bg-emerald-950/20 text-emerald-600 dark:text-emerald-400 transition-all mb-3">
                        + Add option ({pollOptions.length}/4)
                      </button>
                    )}
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs text-gray-500 dark:text-gray-400 font-semibold">Duration:</span>
                      {(['1h', '6h', '1d', '3d', '7d'] as const).map(d => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setPollDuration(d)}
                          className={`text-xs font-bold px-2.5 py-1 rounded-full border transition-all ${
                            pollDuration === d
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:border-emerald-400'
                          }`}>
                          {d}
                        </button>
                      ))}
                    </div>
                    <p className="text-xs text-gray-400 dark:text-gray-500 mt-2">
                      Poll data is saved with the post. Publishing polls to X/Mastodon will be supported in a future update.
                    </p>
                  </div>
                )}

                {/* POST TAGS (Full mode) */}
                {fullView && (
                <div className="mt-3 pt-3 border-t border-gray-50 dark:border-gray-800">
                  <p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wide mb-2">Tags <span className="font-normal normal-case">· {postTags.length}/5 · press Enter or comma to add</span></p>
                  <div
                    className="min-h-[44px] w-full border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2 bg-white dark:bg-gray-900 flex flex-wrap gap-1.5 items-center cursor-text"
                    onClick={() => document.getElementById('sm-post-tag-input')?.focus()}>
                    {postTags.map(tag => (
                      <span key={tag} className="flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full"
                        style={{ background: tagColor(tag) + '22', color: tagColor(tag), border: `1px solid ${tagColor(tag)}66` }}>
                        {tag}
                        <button type="button" onClick={() => removeTag(tag)} className="opacity-60 hover:opacity-100 transition-opacity leading-none font-bold">×</button>
                      </span>
                    ))}
                    {postTags.length < 5 && (
                      <input
                        id="sm-post-tag-input"
                        type="text"
                        value={tagInput}
                        onChange={e => setTagInput(e.target.value)}
                        onKeyDown={handleTagKeyDown}
                        placeholder={postTags.length === 0 ? 'campaign, content-type...' : ''}
                        style={{ fontSize: '16px' }}
                        className="flex-1 min-w-[120px] outline-none bg-transparent text-xs text-gray-700 dark:text-gray-300 placeholder-gray-300 dark:placeholder-gray-600"
                      />
                    )}
                  </div>
                </div>
                )}
              </div>

              {/* Under the box, not above it: the first key pressed in the box hides
                  this, and the box must not move while someone is typing. */}
              {showStarter && (
                <StarterDraftBuilder
                  where="compose"
                  tone="compose"
                  heading="Not sure what to write first?"
                  buttonLabel="Write my post"
                  onBuild={({ draft }) => {
                    setContent(draft); setScoreResult(null); setStarterDismissed(true)
                    document.getElementById('compose-box')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
                  }}
                />
              )}

              {/* Hashtag collections and the brand voice badge: Full mode */}
              {fullView && (<>
              {/* HASHTAG COLLECTIONS */}
              <div className="bg-surface border border-theme rounded-2xl p-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wide"># Collections</p>
                  <button
                    onClick={handleToggleHashtagPanel}
                    className="text-xs font-bold px-3 py-2 min-h-[36px] border border-gray-200 dark:border-gray-700 rounded-lg hover:border-gray-400 transition-all">
                    {showHashtagPanel ? 'Hide' : 'Show'}
                  </button>
                </div>

                {showHashtagPanel && (
                  <div className="mt-3 space-y-3">
                    {plan === 'free' && hashtagCollections.length >= 3 && (
                      <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800 rounded-xl px-3 py-2 flex items-center justify-between gap-3">
                        <p className="text-xs text-blue-700 dark:text-blue-300 font-semibold">Free plan: 3 collections max</p>
                        <a href="/settings?tab=Plan" className="text-xs font-bold text-blue-800 dark:text-blue-300 hover:underline flex-shrink-0">Upgrade to Pro →</a>
                      </div>
                    )}

                    {hashtagCollections.length === 0 && !showNewCollectionForm && (
                      <div className="bg-gray-50 dark:bg-gray-900 rounded-xl p-4 text-center">
                        <p className="text-xs text-gray-400 dark:text-gray-500">No collections yet. Save your favourite hashtag sets to reuse them quickly.</p>
                      </div>
                    )}

                    {hashtagCollections.map(col => (
                      <div key={col.id} className="bg-gray-50 dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-xl px-3 py-2.5">
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-xs font-bold text-gray-700 dark:text-gray-300">{col.name}</span>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => handleUseCollection(col)}
                              className="text-xs font-bold px-2.5 py-1.5 min-h-[32px] bg-black text-white rounded-lg hover:opacity-80 transition-all">
                              Use
                            </button>
                            <button
                              onClick={() => handleDeleteCollection(col.id, col.name)}
                              className="text-xs text-gray-400 hover:text-red-500 transition-colors w-6 h-6 flex items-center justify-center rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20">
                              ×
                            </button>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {col.hashtags.map(tag => (
                            <span key={tag} className="text-xs bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300 px-2 py-0.5 rounded-full">
                              #{tag}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}

                    {showNewCollectionForm ? (
                      <div className="border border-gray-200 dark:border-gray-700 rounded-xl p-3 space-y-2">
                        <input
                          type="text"
                          value={newCollectionName}
                          onChange={e => setNewCollectionName(e.target.value)}
                          placeholder="Collection name (e.g. Tech Stack)"
                          style={{ fontSize: '16px' }}
                          className="w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-xs outline-none focus:border-gray-400 bg-white dark:bg-gray-900"
                        />
                        <div
                          className="min-h-[44px] w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 bg-white dark:bg-gray-900 flex flex-wrap gap-1 items-center cursor-text"
                          onClick={() => document.getElementById('sm-new-tag-input')?.focus()}>
                          {newCollectionTags.map(tag => (
                            <span key={tag} className="flex items-center gap-1 text-xs bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 px-2 py-0.5 rounded-full">
                              #{tag}
                              <button type="button" onClick={() => removeNewTag(tag)} className="text-gray-400 hover:text-red-500 transition-colors leading-none">×</button>
                            </span>
                          ))}
                          <input
                            id="sm-new-tag-input"
                            type="text"
                            value={newTagInput}
                            onChange={e => setNewTagInput(e.target.value)}
                            onKeyDown={handleNewTagKeyDown}
                            placeholder={newCollectionTags.length === 0 ? 'Type a hashtag + Enter to add' : ''}
                            style={{ fontSize: '16px' }}
                            className="flex-1 min-w-[120px] outline-none bg-transparent text-xs text-gray-700 dark:text-gray-300 placeholder-gray-300 dark:placeholder-gray-600"
                          />
                        </div>
                        <p className="text-xs text-gray-400 dark:text-gray-500">{newCollectionTags.length}/30 tags</p>
                        {hashtagError && (
                          <p className="text-xs text-red-500">{hashtagError}</p>
                        )}
                        <div className="flex items-center gap-2">
                          <button
                            onClick={handleSaveCollection}
                            disabled={hashtagSaving}
                            className="text-xs font-bold px-3 py-2 min-h-[36px] bg-black text-white rounded-lg hover:opacity-80 transition-all disabled:opacity-40">
                            {hashtagSaving ? 'Saving...' : 'Save Collection'}
                          </button>
                          <button
                            onClick={() => { setShowNewCollectionForm(false); setNewCollectionName(''); setNewCollectionTags([]); setNewTagInput(''); setHashtagError('') }}
                            className="text-xs text-gray-400 hover:text-gray-600 transition-colors font-semibold min-h-[36px] px-2">
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      (plan !== 'free' || hashtagCollections.length < 3) && (
                        <button
                          onClick={() => setShowNewCollectionForm(true)}
                          className="w-full text-xs font-bold px-3 py-2.5 min-h-[44px] border border-dashed border-gray-300 dark:border-gray-600 rounded-xl hover:border-gray-500 hover:bg-gray-50 dark:hover:bg-gray-900 transition-all text-gray-500 dark:text-gray-400">
                          + New Collection
                        </button>
                      )
                    )}
                  </div>
                )}
              </div>

              {/* BRAND VOICE BADGE */}
              <div className="flex items-center gap-2 px-1 mb-1">
                {brandVoiceName ? (
                  <>
                    <span className="inline-flex items-center gap-1.5 bg-[#0a0a0a] border border-[#F59E0B]/40 text-[#F59E0B] text-xs font-bold px-3 py-1.5 rounded-full min-h-[32px]">
                      <Mic className="w-3.5 h-3.5" strokeWidth={2} /> {brandVoiceName}
                    </span>
                    <Link href="/settings?tab=Brand+Voice" className="text-xs text-[#9ca3af] hover:text-[#F59E0B] transition-colors underline underline-offset-2 min-h-[32px] flex items-center">
                      Edit
                    </Link>
                  </>
                ) : (
                  <Link href="/settings?tab=Brand+Voice" className="text-xs text-[#9ca3af] hover:text-[#F59E0B] transition-colors min-h-[44px] flex items-center gap-1">
                    <Mic className="w-3.5 h-3.5" strokeWidth={2} />
                    <span>No brand voice — <span className="underline underline-offset-2">add one</span></span>
                  </Link>
                )}
              </div>

              </>)}

              {/* STARTER TEMPLATES QUICK STRIP — only shown when textarea is empty */}
              {!content && !searchParams.get('draft') && !searchParams.get('id') && !searchParams.get('starterTemplate') && !searchParams.get('template') && (
                <div className="bg-surface border border-theme rounded-2xl p-4">
                  {/* Fifteen buttons, folded until someone wants one. */}
                  <button
                    type="button"
                    onClick={() => setTemplatesOpen(o => !o)}
                    aria-expanded={templatesOpen}
                    className="w-full min-h-[44px] flex items-center justify-between text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                    {t('app_compose.template')}
                    <span className="normal-case font-semibold">{templatesOpen ? 'Hide' : 'Start from one'}</span>
                  </button>
                  <div className={`${templatesOpen ? 'flex mt-2' : 'hidden'} flex-wrap gap-2`}>
                    {[
                      { id: 'starter-1',  label: 'Product Launch',         icon: Rocket },
                      { id: 'starter-2',  label: 'Tips & Tricks',          icon: Lightbulb },
                      { id: 'starter-3',  label: 'Engagement Hook',        icon: HelpCircle },
                      { id: 'starter-4',  label: 'Behind the Scenes',      icon: Eye },
                      { id: 'starter-5',  label: 'Weekly Roundup',         icon: Newspaper },
                      { id: 'starter-6',  label: 'Milestone Announcement', icon: PartyPopper },
                      { id: 'starter-7',  label: 'Hot Take',               icon: Flame },
                      { id: 'starter-8',  label: 'Storytime',              icon: BookOpen },
                      { id: 'starter-9',  label: 'Value Drop',             icon: Bookmark },
                      { id: 'starter-10', label: 'Question / Poll',        icon: BarChart3 },
                      { id: 'starter-11', label: 'Behind the Numbers',     icon: TrendingUp },
                      { id: 'starter-12', label: 'Day in My Life',         icon: CalendarDays },
                      { id: 'starter-13', label: 'Lesson Learned',         icon: Lightbulb },
                      { id: 'starter-14', label: 'Appreciation Post',      icon: HeartHandshake },
                      { id: 'starter-15', label: 'Promotion / Offer',      icon: BadgePercent },
                    ].map(t => (
                      <Link key={t.id} href={`?starterTemplate=${t.id}`}
                        className="text-xs font-semibold px-3 py-2.5 min-h-[44px] inline-flex items-center gap-1.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg hover:border-gray-400 hover:bg-white dark:hover:bg-gray-700 transition-all">
                        <t.icon size={13} strokeWidth={2} /> {t.label}
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {/* PLATFORM SELECTOR */}
              <div id="compose-platforms" className="bg-surface border border-theme rounded-2xl p-4">
                <p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wide mb-3">{t('app_compose.platforms')}</p>
                {/* Nothing connected that takes a post from here. Say so while they
                    write, and connect it right here: the button used to send people to
                    the Accounts page, and none of the six who wrote a post with
                    nothing connected in the two weeks to Jan 1, 2027 sent it. */}
                {!loading && canPost && selectableConnected.length === 0 && (
                  <div ref={connectHereRef}
                    className={`mb-3 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/20 px-4 py-3 transition-shadow ${flashConnectHere ? 'ring-2 ring-amber-500' : ''}`}>
                    <p className="text-sm font-bold text-amber-800 dark:text-amber-300">
                      {connectedPlatforms.size === 0 ? 'Where should this go?'
                        : connectedPlatforms.has('tiktok') ? 'TikTok takes video, not text' : 'X needs Pro or a Booster pack'}
                    </p>
                    <p className="text-xs text-amber-700 dark:text-amber-400 mt-1">
                      {userRole !== 'owner'
                        ? 'Nothing is connected in this workspace yet. Ask its owner to connect an account. You can save this as a draft.'
                        : connectedPlatforms.size === 0
                          ? 'Connect one account, free, and your post goes out from here. What you wrote stays with you.'
                          : connectedPlatforms.has('tiktok')
                            ? 'Post to TikTok from Video Studio. To send a written post, connect one of these too, free. What you wrote stays with you.'
                            : 'X charges per post, so posting there takes Pro or an X Booster pack. These are free. What you wrote stays with you.'}
                    </p>
                    {connectError && <p role="alert" className="mt-2 text-xs font-bold text-red-700 dark:text-red-300">{connectError}</p>}
                    {userRole === 'owner' && (
                      <ConnectHere connect={connectHere.connect} leavingFor={connectHere.leavingFor} withX={xAllowed && !connectedPlatforms.has('twitter')} />
                    )}
                    <div className="mt-1 flex flex-wrap gap-x-4">
                      {!connectedPlatforms.has('tiktok') && connectedPlatforms.has('twitter') && (
                        <Link href={X_BOOSTER_HREF} className="inline-flex min-h-[44px] items-center text-xs font-bold text-amber-800 dark:text-amber-300 underline underline-offset-2">Get an X pack</Link>
                      )}
                      <Link href="/tiktok/studio" className="inline-flex min-h-[44px] items-center text-xs font-bold text-amber-800 dark:text-amber-300 underline underline-offset-2">
                        {connectedPlatforms.has('tiktok') ? 'Open Video Studio' : 'Have a video? Use Video Studio'}
                      </Link>
                    </div>
                  </div>
                )}
                {/* The card above is this list while nothing can be ticked. */}
                <div className={`flex-wrap gap-2 ${canPost && userRole === 'owner' && !loading && connectFirst ? 'hidden' : 'flex'}`}>
                  {(threadMode ? threadPlatformChoices : livePlatforms.filter(p => p.id !== REMINDER)).map(p => {
                    // A locked X already ticked (a draft, saved defaults) stays
                    // a button, so it can be unticked.
                    if (p.id === 'twitter' && !xAllowed && !selectedPlatforms.includes('twitter')) {
                      return (
                        <Link key={p.id} href="/pricing"
                          title="X/Twitter requires Pro — $8/month or grab an X Booster pack"
                          className="flex items-center gap-1.5 px-3 py-2.5 min-h-[44px] rounded-xl text-xs font-bold border border-dashed border-gray-200 dark:border-gray-700 text-gray-400 dark:text-gray-500 hover:border-amber-300 hover:text-amber-500 transition-all">
                          <PlatformGlyph id={p.id} size={14} />{p.name}
                          <span className="text-[10px] font-extrabold text-amber-500 bg-amber-50 dark:bg-amber-950/40 px-1.5 py-0.5 rounded-full ml-0.5">Pro</span>
                        </Link>
                      )
                    }
                    return (
                      <button key={p.id} onClick={() => togglePlatform(p.id)}
                        className={`flex items-center gap-1.5 px-3 py-2.5 min-h-[44px] rounded-xl text-xs font-bold transition-all border ${
                          selectedPlatforms.includes(p.id)
                            ? 'bg-black text-white border-black'
                            : 'bg-white dark:bg-gray-900 text-gray-500 dark:text-gray-400 border-gray-200 dark:border-gray-700 hover:border-gray-400'
                        }`}>
                        <PlatformGlyph id={p.id} size={14} />{p.name}
                        {connectedPlatforms.has(p.id) && (
                          <span title={`${p.name} is connected`}
                            className="w-1.5 h-1.5 rounded-full bg-emerald-400 ml-0.5 flex-shrink-0" />
                        )}
                      </button>
                    )
                  })}
                  {!threadMode && (
                    <Link href="/tiktok/studio" title="TikTok takes video — post it from Video Studio"
                      className="flex items-center gap-1.5 px-3 py-2.5 min-h-[44px] rounded-xl text-xs font-bold border border-dashed border-pink-200 dark:border-pink-900 text-pink-500 dark:text-pink-400 hover:border-pink-400 transition-all">
                      <PlatformGlyph id="tiktok" size={14} className="text-pink-500 dark:text-pink-400" /><span>TikTok</span>
                      {connectedPlatforms.has('tiktok') && (
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 flex-shrink-0" />
                      )}
                      <span className="text-[10px] font-extrabold ml-0.5">Studio →</span>
                    </Link>
                  )}
                </div>
                {/* Its own row: it needs no account, so it is here with nothing connected too. */}
                {!threadMode && canPost && !loading && (
                  <ReminderNote on={selectedPlatforms.includes(REMINDER)} onToggle={() => togglePlatform(REMINDER)} />
                )}
                {/* Multi-account selectors — shown when a selected platform has 2+ accounts */}
                {selectedPlatforms.some(pid => (connectedAccounts[pid]?.length ?? 0) > 1) && (
                  <div className="mt-3 space-y-2">
                    {selectedPlatforms
                      .filter(pid => (connectedAccounts[pid]?.length ?? 0) > 1)
                      .map(pid => {
                        const accounts = connectedAccounts[pid]
                        const platformInfo = PLATFORMS.find(p => p.id === pid)
                        return (
                          <div key={pid} className="flex items-center gap-2">
                            <span className="text-xs text-gray-500 dark:text-gray-400 w-20 flex-shrink-0 flex items-center gap-1">
                              {platformInfo && <PlatformGlyph id={platformInfo.id} size={12} />} {platformInfo?.name}
                            </span>
                            <select
                              value={selectedAccountIds[pid] || ''}
                              onChange={e => setSelectedAccountIds(prev => ({ ...prev, [pid]: e.target.value }))}
                              style={{ fontSize: '16px' }}
                              className="flex-1 bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg px-2 py-1.5 text-gray-800 dark:text-gray-200 focus:outline-none focus:border-blue-400 transition-colors"
                            >
                              {accounts.map((acc: ConnectedAccount) => (
                                <option key={acc.id} value={acc.id}>
                                  @{acc.account_name || acc.platform_user_id}
                                </option>
                              ))}
                            </select>
                          </div>
                        )
                      })}
                  </div>
                )}
                {comingSoon.length > 0 && (
                  <p className="mt-3 text-xs text-gray-400 dark:text-gray-500">Coming soon: {comingSoon.map(p => p.name).join(', ')}.</p>
                )}
              </div>

              {selectedPlatforms.length === 0 && selectableConnected.length > 0 && (
                <div className="bg-amber-50 border border-amber-100 rounded-xl px-4 py-3">
                  <p className="text-xs font-semibold text-amber-700">{t('app_compose.no_platform_selected')}</p>
                </div>
              )}

              {/* X / TWITTER QUOTA WARNINGS */}
              {selectedPlatforms.includes('twitter') && twitterQuota && (() => {
                const { used, limit, boosterBalance } = twitterQuota
                if (!xAllowed) {
                  return (
                    <div className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/30 px-3 py-2.5 rounded-lg flex items-center gap-2 border border-red-200 dark:border-red-800">
                      <Ban className="w-3.5 h-3.5 flex-shrink-0" strokeWidth={2} />
                      <span className="flex-1">{X_NEEDS_PRO_OR_BOOSTER} <Link href={X_BOOSTER_HREF} className="underline font-semibold">Get a pack →</Link> or untick X.</span>
                    </div>
                  )
                }
                if (limit === 0) {
                  return (
                    <div className="text-xs text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 px-3 py-2.5 rounded-lg flex items-center gap-2 border border-amber-200 dark:border-amber-800">
                      <Zap className="w-3.5 h-3.5 flex-shrink-0" strokeWidth={2} />
                      <span>Each X post uses one X Booster post ({boosterBalance} left)</span>
                    </div>
                  )
                }
                if (used >= limit && boosterBalance === 0) {
                  return (
                    <div className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/30 px-3 py-2.5 rounded-lg flex items-center gap-2 border border-red-200 dark:border-red-800">
                      <Ban className="w-3.5 h-3.5 flex-shrink-0" strokeWidth={2} />
                      <span className="flex-1">X quota reached ({used}/{limit}) — <Link href="/settings?tab=Plan#x-booster" className="underline font-semibold">Buy X Booster →</Link></span>
                    </div>
                  )
                }
                if (used >= limit && boosterBalance > 0) {
                  return (
                    <div className="text-xs text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 px-3 py-2.5 rounded-lg flex items-center gap-2 border border-amber-200 dark:border-amber-800">
                      <Zap className="w-3.5 h-3.5 flex-shrink-0" strokeWidth={2} />
                      <span>Monthly quota reached — using booster balance ({boosterBalance} post{boosterBalance !== 1 ? 's' : ''} remaining)</span>
                    </div>
                  )
                }
                if (used >= Math.floor(limit * 0.8)) {
                  return (
                    <div className="text-xs text-yellow-700 dark:text-yellow-400 bg-yellow-50 dark:bg-yellow-900/20 px-3 py-2.5 rounded-lg flex items-center gap-2 border border-yellow-200 dark:border-yellow-800">
                      <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" strokeWidth={2} />
                      <span>X quota at {used}/{limit} — running low</span>
                    </div>
                  )
                }
                return null
              })()}

              {/* UNCONNECTED PLATFORM WARNINGS. Schedule and Post refuse while
                  any show, and a press on either scrolls here. Accounts opens
                  in a new tab so the post being written isn't lost; coming back
                  reads the connections again. */}
              {unconnectedSelected.length > 0 && (
                <div ref={connectWarningRef}
                  className={`space-y-1.5 rounded-lg transition-shadow ${flashConnectWarning ? 'ring-2 ring-red-400 ring-offset-2 ring-offset-transparent' : ''}`}>
                  {unconnectedSelected.map(id => {
                    const name = platformDisplayName(id)
                    return (
                      <div key={id} className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-900/20 px-3 py-1.5 rounded-lg flex items-center gap-x-3 gap-y-1 flex-wrap border border-red-200 dark:border-red-800">
                        <span className="flex items-center gap-2 flex-1 min-w-0">
                          <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" strokeWidth={2} />
                          <span>{t('app_compose.not_connected_warning', { platform: name })}</span>
                        </span>
                        {userRole === 'owner' && connectsHere(id) && (id !== 'twitter' || xAllowed) ? (
                          <button type="button" onClick={() => connectHere.connect(id)} disabled={!!connectHere.leavingFor}
                            className="inline-flex items-center min-h-[44px] sm:min-h-0 underline font-semibold hover:opacity-80 disabled:opacity-60">
                            {t('app_accounts.connect')}
                          </button>
                        ) : (
                          <a href="/accounts" target="_blank" rel="noopener"
                            className="inline-flex items-center min-h-[44px] sm:min-h-0 underline font-semibold hover:opacity-80">
                            {t('app_compose.connect_in_accounts')}
                          </a>
                        )}
                        <button type="button" onClick={() => togglePlatform(id)}
                          className="inline-flex items-center min-h-[44px] sm:min-h-0 font-semibold hover:opacity-80">
                          {t('app_compose.untick_platform', { platform: name })}
                        </button>
                      </div>
                    )
                  })}
                </div>
              )}

              {/* DESTINATION SELECTOR */}
              {selectedPlatforms.some(p => DESTINATION_PLATFORMS.includes(p)) && (
                <div className="bg-surface border border-theme rounded-2xl p-4">
                  <p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wide mb-3">Post Destinations</p>
                  <div className="space-y-3">
                    {selectedPlatforms
                      .filter(p => DESTINATION_PLATFORMS.includes(p))
                      .map(platformId => {
                        const platform = PLATFORMS.find(p => p.id === platformId)!
                        const platformDests = destinations[platformId] || []
                        return (
                          <div key={platformId}>
                            <div className="flex items-center gap-2 mb-1.5">
                              <PlatformGlyph id={platform.id} size={14} />
                              <span className="text-xs font-bold text-gray-700">{platform.name}</span>
                            </div>
                            {platformDests.length === 0 ? (
                              <div className="flex items-center justify-between bg-amber-50 border border-amber-100 rounded-xl px-3 py-2">
                                <p className="text-xs text-amber-700 font-semibold">
                                  No {platform.name} destinations configured
                                </p>
                                <Link href="/accounts/destinations"
                                  className="text-xs font-bold text-black ml-3 underline hover:opacity-70 flex-shrink-0">
                                  Add one →
                                </Link>
                              </div>
                            ) : (
                              <select
                                value={selectedDestinations[platformId] || ''}
                                onChange={e => setSelectedDestinations(prev => ({
                                  ...prev,
                                  [platformId]: e.target.value,
                                }))}
                                style={{ fontSize: '16px' }}
                                className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-xl focus:outline-none focus:border-gray-400 bg-white dark:bg-gray-900 font-semibold">
                                {platformDests.map(d => (
                                  <option key={d.id} value={d.id}>{d.label}</option>
                                ))}
                              </select>
                            )}
                          </div>
                        )
                      })}
                  </div>
                </div>
              )}

              {selectedPlatforms.includes('instagram') && attachedCount === 0 && (
                <div className="bg-amber-50 border border-amber-100 rounded-xl px-4 py-3">
                  <p className="text-xs font-semibold text-amber-700">
                    Instagram needs a photo (JPG) or a video. Add one, or the other platforms will post and Instagram will be skipped.
                  </p>
                </div>
              )}

              {selectedPlatforms.includes(REMINDER) && attachedCount === 0 && (
                <div className="bg-amber-50 border border-amber-100 rounded-xl px-4 py-3">
                  <p className="text-xs font-semibold text-amber-700">{REMINDER_NEEDS_MEDIA}</p>
                </div>
              )}

              {selectedPlatforms.includes('youtube') && !hasVideo && (
                <div className="bg-amber-50 border border-amber-100 rounded-xl px-4 py-3">
                  <p className="text-xs font-semibold text-amber-700">
                    YouTube needs a video (MP4 or MOV, up to 50 MB). Add one, or untick YouTube.
                  </p>
                </div>
              )}

              {selectedPlatforms.includes('youtube') && (
                <YouTubeVisibility
                  value={youtubePrivacy}
                  onChange={setYoutubePrivacy}
                  channelName={(connectedAccounts['youtube']?.length ?? 0) === 1 ? connectedAccounts['youtube'][0].account_name : null}
                  content={content}
                  title={youtubeTitleText}
                  onTitleChange={setYoutubeTitleText}
                  madeForKids={youtubeMadeForKids}
                  onMadeForKidsChange={setYoutubeMadeForKids}
                />
              )}

              {missingDestinations.length > 0 && (
                <div className="bg-amber-50 border border-amber-100 rounded-xl px-4 py-3 flex items-center justify-between">
                  <p className="text-xs font-semibold text-amber-700">
                    {missingDestinations.map(p => PLATFORMS.find(pl => pl.id === p)?.name).join(' and ')} need{missingDestinations.length === 1 ? 's' : ''} a destination before you can post.
                  </p>
                  <Link href="/accounts/destinations"
                    className="text-xs font-bold text-black ml-3 underline hover:opacity-70 flex-shrink-0">
                    Set up →
                  </Link>
                </div>
              )}

              {/* AI TOOLS: one "Write with AI" menu. It used to be a grid of
                  eight buttons always on screen; now it opens on demand, and
                  stays open while a tool's panel is in use. */}
              <div id="compose-ai-tools" className="bg-surface border border-theme rounded-2xl p-4">
                <button
                  type="button"
                  onClick={() => setAiMenuOpen(o => !o)}
                  aria-expanded={aiOpen}
                  className={`w-full flex items-center justify-between gap-3 text-left min-h-[44px] ${aiOpen ? 'mb-3' : ''}`}>
                  <span className="inline-flex items-center gap-2 text-sm font-bold">
                    <Sparkles className="w-4 h-4 text-amber-500" strokeWidth={2} /> Write with AI
                  </span>
                  <span className="inline-flex items-center gap-2 text-xs font-bold text-gray-500 dark:text-gray-400">
                    {credits} {t('app_compose.credits_remaining')}
                    <ChevronDown className={`w-4 h-4 transition-transform ${aiOpen ? 'rotate-180' : ''}`} strokeWidth={2} />
                  </span>
                </button>
                {aiOpen && (<>

                {rateLimitedUntil && (
                  <div className="bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800 rounded-xl px-4 py-3 text-sm text-orange-700 dark:text-orange-300 mb-3">
                    <span className="font-semibold">Rate limit reached.</span> Try again in 0:{String(rateLimitCountdown).padStart(2, '0')}
                    <p className="text-xs mt-1 opacity-75">You're generating too fast — this prevents spam and keeps SocialMate free for everyone.</p>
                  </div>
                )}

                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mb-4">
                  {AI_TOOLS.map(tool => (
                    <button key={tool.id} onClick={() => handleAiTool(tool)}
                      disabled={aiLoading || !!rateLimitedUntil} title={tool.desc}
                      aria-label={`${tool.label}: ${tool.desc}, ${tool.credits} credits`}
                      className={`p-3 rounded-xl border text-center transition-all ${
                        activeAiTool === tool.id ? 'bg-black text-white border-black'
                        : (aiLoading || !!rateLimitedUntil) ? 'bg-gray-50 dark:bg-gray-900 border-gray-100 text-gray-300 dark:text-gray-600 cursor-not-allowed'
                        : 'bg-white dark:bg-gray-900 border-gray-200 hover:border-gray-400 text-gray-700 dark:text-gray-300'
                      }`}>
                      <div className="mb-1 flex justify-center"><tool.icon size={18} strokeWidth={1.75} /></div>
                      <p className="text-xs font-bold">{tool.label}</p>
                      <p className={`text-[11px] leading-tight mt-0.5 ${activeAiTool === tool.id ? 'text-gray-300' : 'text-gray-500 dark:text-gray-400'}`}>{tool.hint}</p>
                      <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">{tool.credits} cr</p>
                    </button>
                  ))}
                  <button
                    onClick={() => { setShowRepurposePanel(p => !p); setRepurposeResult(''); setRepurposeError('') }}
                    title="Repurpose current content into a different format"
                    className={`p-3 rounded-xl border text-center transition-all ${
                      showRepurposePanel ? 'bg-amber-400 text-black border-amber-400'
                      : 'bg-white dark:bg-gray-900 border-gray-200 hover:border-amber-400 text-gray-700 dark:text-gray-300'
                    }`}>
                    <RefreshCw className="w-[18px] h-[18px] mx-auto mb-1" strokeWidth={1.75} />
                    <p className="text-xs font-bold">Formats</p>
                    <p className="text-[11px] leading-tight mt-0.5 text-gray-500 dark:text-gray-400">Email, thread, more</p>
                    <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">{REPURPOSE_COST} cr</p>
                  </button>
                  <button
                    onClick={() => { setShowHashtagSuggestPanel(p => !p); setSuggestedHashtags([]); setHashtagSuggestError('') }}
                    title="AI-powered hashtag suggestions optimized for your selected platforms"
                    className={`p-3 rounded-xl border text-center transition-all ${
                      showHashtagSuggestPanel ? 'bg-blue-500 text-white border-blue-500'
                      : 'bg-white dark:bg-gray-900 border-gray-200 hover:border-blue-400 text-gray-700 dark:text-gray-300'
                    }`}>
                    <Hash className="w-[18px] h-[18px] mx-auto mb-1" strokeWidth={1.75} />
                    <p className="text-xs font-bold">Hashtags</p>
                    <p className="text-[11px] leading-tight mt-0.5 text-gray-500 dark:text-gray-400">Suggested tags</p>
                    <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">{HASHTAGS_COST} cr</p>
                  </button>
                </div>

                {/* REPURPOSE INLINE PANEL */}
                {showRepurposePanel && (
                  <div className="mb-4 border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/20 rounded-xl p-4">
                    <div className="flex items-center justify-between mb-3">
                      <p className="text-xs font-bold text-amber-800 dark:text-amber-300 uppercase tracking-wide inline-flex items-center gap-1.5"><RefreshCw size={12} strokeWidth={2} /> Repurpose Content</p>
                      <button
                        onClick={() => { setShowRepurposePanel(false); setRepurposeResult(''); setRepurposeError('') }}
                        className="text-amber-500 hover:text-amber-700 dark:hover:text-amber-300 transition-colors w-6 h-6 flex items-center justify-center rounded-lg hover:bg-amber-100 dark:hover:bg-amber-900/30 text-base font-bold">
                        ×
                      </button>
                    </div>

                    <p className="text-xs text-amber-700 dark:text-amber-400 mb-3">
                      Uses your current compose content. Pick a format:
                    </p>

                    <div className="flex flex-wrap gap-2 mb-3">
                      {REPURPOSE_FORMATS.map(f => (
                        <button
                          key={f.id}
                          onClick={() => setRepurposeFormat(f.id)}
                          className={`text-xs font-bold px-3 py-1.5 rounded-full border transition-all ${
                            repurposeFormat === f.id
                              ? 'bg-amber-400 text-black border-amber-400'
                              : 'bg-white dark:bg-gray-900 text-gray-600 dark:text-gray-400 border-gray-200 dark:border-gray-700 hover:border-amber-400'
                          }`}>
                          {f.label}
                        </button>
                      ))}
                    </div>

                    <button
                      onClick={handleRepurpose}
                      disabled={repurposeLoading || !content.trim() || credits < REPURPOSE_COST || !!rateLimitedUntil}
                      className="w-full bg-amber-400 hover:bg-amber-500 disabled:opacity-40 disabled:cursor-not-allowed text-black text-xs font-bold py-2.5 min-h-[44px] rounded-xl transition-all flex items-center justify-center gap-2">
                      {repurposeLoading ? (
                        <><div className="w-3 h-3 border-2 border-black/30 border-t-black rounded-full animate-spin" />Repurposing...</>
                      ) : `Repurpose → (${REPURPOSE_COST} credits)`}
                    </button>

                    {repurposeError && (
                      <div className="mt-2 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded-xl px-3 py-2">
                        <p className="text-xs text-red-600 dark:text-red-400">{repurposeError}</p>
                      </div>
                    )}

                    {repurposeResult && !repurposeLoading && (
                      <div className="mt-3 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl p-4">
                        <p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wide mb-2">Result</p>
                        <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed whitespace-pre-wrap mb-3">{repurposeResult}</p>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            onClick={() => { setContent(repurposeResult); setRepurposeResult(''); setShowRepurposePanel(false); showToast('Content replaced ✓') }}
                            className="text-xs font-bold px-3 py-2.5 min-h-[44px] bg-black text-white rounded-lg hover:opacity-80 transition-all">
                            Replace
                          </button>
                          <button
                            onClick={handleRepurposeCopy}
                            className="text-xs font-bold px-3 py-2.5 min-h-[44px] border border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-300 rounded-lg hover:border-gray-500 transition-all">
                            {repurposeCopied ? 'Copied ✓' : 'Copy'}
                          </button>
                          <button
                            onClick={() => setRepurposeResult('')}
                            className="text-xs text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 transition-all ml-auto min-h-[44px] px-2">
                            Dismiss
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* HASHTAG PANEL — AI Suggestions + My Collections tabs */}
                {showHashtagSuggestPanel && (
                  <div className="mb-4 border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/20 rounded-xl p-4">
                    {/* Header row */}
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-1 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg p-0.5">
                        <button
                          onClick={() => setHashtagPanelTab('ai')}
                          className={`text-xs font-bold px-3 py-1.5 rounded-md transition-all min-h-[32px] ${
                            hashtagPanelTab === 'ai'
                              ? 'bg-blue-500 text-white'
                              : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
                          }`}>
                          AI Suggest
                        </button>
                        <button
                          onClick={() => { setHashtagPanelTab('collections'); loadHashtagCollections() }}
                          className={`text-xs font-bold px-3 py-1.5 rounded-md transition-all min-h-[32px] ${
                            hashtagPanelTab === 'collections'
                              ? 'bg-blue-500 text-white'
                              : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
                          }`}>
                          My Collections
                          {hashtagCollections.length > 0 && (
                            <span className="ml-1 text-[10px] font-bold bg-blue-100 dark:bg-blue-900 text-blue-600 dark:text-blue-300 px-1.5 py-0.5 rounded-full">
                              {hashtagCollections.length}
                            </span>
                          )}
                        </button>
                      </div>
                      <button
                        onClick={() => { setShowHashtagSuggestPanel(false); setSuggestedHashtags([]); setHashtagSuggestError('') }}
                        className="text-blue-500 hover:text-blue-700 dark:hover:text-blue-300 transition-colors w-6 h-6 flex items-center justify-center rounded-lg hover:bg-blue-100 dark:hover:bg-blue-900/30 text-base font-bold">
                        ×
                      </button>
                    </div>

                    {/* AI Suggestions tab */}
                    {hashtagPanelTab === 'ai' && (
                      <>
                        <p className="text-xs text-blue-700 dark:text-blue-400 mb-3">
                          AI picks 12 hashtags optimized for your selected platforms — {HASHTAGS_COST} credits per run.
                        </p>

                        <button
                          onClick={handleHashtagSuggest}
                          disabled={hashtagSuggestLoading || !content.trim() || credits < HASHTAGS_COST || !!rateLimitedUntil}
                          className="w-full bg-blue-500 hover:bg-blue-600 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold py-2.5 min-h-[44px] rounded-xl transition-all flex items-center justify-center gap-2">
                          {hashtagSuggestLoading ? (
                            <><div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />Generating hashtags...</>
                          ) : `Suggest Hashtags → (${HASHTAGS_COST} credits)`}
                        </button>

                        {hashtagSuggestError && (
                          <div className="mt-2 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded-xl px-3 py-2">
                            <p className="text-xs text-red-600 dark:text-red-400">{hashtagSuggestError}</p>
                          </div>
                        )}

                        {suggestedHashtags.length > 0 && !hashtagSuggestLoading && (
                          <div className="mt-3 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl p-4">
                            <div className="flex items-center justify-between mb-3">
                              <p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wide">Click to add · {suggestedHashtags.length} suggestions</p>
                              <button
                                onClick={handleCopyAllHashtags}
                                className="text-xs font-bold px-3 py-1.5 min-h-[36px] border border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-300 rounded-lg hover:border-gray-500 transition-all">
                                {hashtagsCopied ? 'Copied ✓' : 'Copy all'}
                              </button>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {suggestedHashtags.map(tag => (
                                <button
                                  key={tag}
                                  onClick={() => handleAppendHashtag(tag)}
                                  title={content.includes(tag) ? 'Already in post' : `Add ${tag} to post`}
                                  className={`text-xs font-medium px-3 py-1 rounded-full border transition-all cursor-pointer ${
                                    content.includes(tag)
                                      ? 'bg-gray-100 dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-400 dark:text-gray-500 cursor-default'
                                      : 'bg-gray-800 hover:bg-gray-700 border border-gray-700 text-blue-400'
                                  }`}>
                                  {tag}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </>
                    )}

                    {/* My Collections tab */}
                    {hashtagPanelTab === 'collections' && (
                      <div className="space-y-2">
                        {hashtagCollections.length === 0 ? (
                          <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl p-4 text-center">
                            <p className="text-xs text-gray-400 dark:text-gray-500 mb-2">No collections yet.</p>
                            <a
                              href="/hashtag-collections"
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs font-bold text-blue-500 hover:underline">
                              Create collections →
                            </a>
                          </div>
                        ) : (
                          <>
                            {hashtagCollections.map(col => (
                              <div
                                key={col.id}
                                className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2.5">
                                <div className="flex items-center justify-between mb-1.5">
                                  <div className="min-w-0">
                                    <span className="text-xs font-bold text-gray-700 dark:text-gray-300 truncate block">{col.name}</span>
                                    <span className="text-[10px] text-gray-400 dark:text-gray-500">{col.hashtags.length} tags</span>
                                  </div>
                                  <button
                                    onClick={() => handleUseCollection(col)}
                                    className="text-xs font-bold px-3 py-1.5 min-h-[36px] bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-all flex-shrink-0 ml-2">
                                    Add all
                                  </button>
                                </div>
                                <div className="flex flex-wrap gap-1">
                                  {col.hashtags.slice(0, 5).map(tag => (
                                    <span key={tag} className="text-[10px] bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 px-2 py-0.5 rounded-full">
                                      #{tag}
                                    </span>
                                  ))}
                                  {col.hashtags.length > 5 && (
                                    <span className="text-[10px] text-gray-400 dark:text-gray-500 px-1">+{col.hashtags.length - 5}</span>
                                  )}
                                </div>
                              </div>
                            ))}
                            <a
                              href="/hashtag-collections"
                              target="_blank"
                              rel="noopener noreferrer"
                              className="block text-center text-xs font-bold text-blue-500 hover:underline pt-1">
                              Manage collections →
                            </a>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {aiError && (
                  <div className="bg-red-50 border border-red-100 rounded-xl p-3 mb-3">
                    <p className="text-xs text-red-600">{aiError}</p>
                  </div>
                )}

                {aiLoading && (
                  <div className="bg-gray-50 dark:bg-gray-900 rounded-xl p-4 text-center">
                    <div className="inline-flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
                      <div className="w-3 h-3 border-2 border-gray-400 border-t-transparent rounded-full animate-spin" />
                      Generating with Gemini...
                    </div>
                  </div>
                )}

                {aiResult && !aiLoading && (
                  <div className="bg-theme border border-theme-md rounded-xl p-4">
                    <p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wide mb-2">Result</p>
                    <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap mb-3">{aiResult}</p>
                    <div className="flex flex-wrap items-center gap-2">
                      <button onClick={handleInsertResult}
                        className="text-xs font-bold px-3 py-2.5 min-h-[44px] bg-black text-white rounded-lg hover:opacity-80 transition-all">
                        Insert below
                      </button>
                      <button onClick={handleReplaceWithResult}
                        className="text-xs font-bold px-3 py-2.5 min-h-[44px] border border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-300 rounded-lg hover:border-gray-500 transition-all">
                        Replace post
                      </button>
                      <button onClick={() => { setAiResult(''); setActiveAiTool(null) }}
                        className="text-xs text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 transition-all ml-auto min-h-[44px] px-2">
                        Dismiss
                      </button>
                    </div>
                  </div>
                )}
                </>)}
              </div>

              {/* Post Score: Full mode */}
              {fullView && (<>
              {/* POST SCORE */}
              <div className="bg-surface border border-theme rounded-2xl p-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
                  <div>
                    <p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wide">Post Score <span className="ml-1 text-[10px] bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 px-1.5 py-0.5 rounded font-bold">Pro+</span></p>
                    <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">AI grades your draft before it goes out</p>
                  </div>
                  {plan === 'free' ? (
                    // Outlined, not filled. It was the boldest button on the
                    // page for a free user, above the Post button, and it leads
                    // away from the post they are writing.
                    <a href="/pricing" className="flex items-center gap-2 px-4 py-2.5 min-h-[44px] border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 text-xs font-bold rounded-xl hover:border-amber-400 hover:text-amber-600 transition-all self-start sm:self-auto">
                      <Lock className="w-3.5 h-3.5" strokeWidth={2} /> Unlock with Pro
                    </a>
                  ) : (
                    <button onClick={handleScorePost}
                      disabled={scoring || !content.trim() || credits < SCORE_CREDIT_COST || !!rateLimitedUntil}
                      className="flex items-center gap-2 px-4 py-2.5 min-h-[44px] bg-black text-white text-xs font-bold rounded-xl hover:opacity-80 transition-all disabled:opacity-40 disabled:cursor-not-allowed self-start sm:self-auto">
                      {scoring ? (
                        <><div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />Scoring...</>
                      ) : <><Zap className="w-3.5 h-3.5" strokeWidth={2} />Score Post — {SCORE_CREDIT_COST} cr</>}
                    </button>
                  )}
                </div>

                {scoreError && (
                  <div className="bg-red-50 border border-red-100 rounded-xl p-3">
                    <p className="text-xs text-red-600">{scoreError}</p>
                  </div>
                )}

                {scoreResult && (
                  <div className={`border rounded-xl p-4 ${scoreBg}`}>
                    <div className="flex items-center gap-4 mb-4">
                      <div className="text-center flex-shrink-0">
                        <p className={`text-4xl font-extrabold ${scoreColor}`}>{scoreResult.score}</p>
                        <p className={`text-xs font-bold ${scoreColor}`}>{scoreResult.label}</p>
                      </div>
                      <div className="flex-1">
                        <div className="w-full bg-white/60 rounded-full h-2.5">
                          <div className={`h-2.5 rounded-full transition-all ${
                            scoreResult.score >= 80 ? 'bg-green-500' :
                            scoreResult.score >= 60 ? 'bg-blue-500' :
                            scoreResult.score >= 40 ? 'bg-yellow-400' : 'bg-red-400'
                          }`} style={{ width: `${scoreResult.score}%` }} />
                        </div>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-2 leading-relaxed">{scoreResult.verdict}</p>
                      </div>
                    </div>
                    {scoreResult.strengths.length > 0 && (
                      <div className="mb-3">
                        <p className="text-xs font-bold text-gray-600 dark:text-gray-300 mb-1.5 flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" strokeWidth={2} /> Strengths</p>
                        <ul className="space-y-1">
                          {scoreResult.strengths.slice(0, 3).map((s, i) => (
                            <li key={i} className="text-xs text-gray-600 dark:text-gray-300">• {s}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {scoreResult.improvements.length > 0 && (
                      <div>
                        <p className="text-xs font-bold text-gray-600 dark:text-gray-300 mb-1.5 flex items-center gap-1"><Lightbulb className="w-3.5 h-3.5" strokeWidth={2} /> Improvements</p>
                        <ul className="space-y-1">
                          {scoreResult.improvements.slice(0, 3).map((s, i) => (
                            <li key={i} className="text-xs text-gray-600 dark:text-gray-300">• {s}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}

                {!scoreResult && !scoreError && (
                  <div className="bg-gray-50 dark:bg-gray-900 rounded-xl p-4 text-center">
                    <p className="text-xs text-gray-400 dark:text-gray-500">Write your post, then press Score Post for a grade and what to improve.</p>
                  </div>
                )}
              </div>

              </>)}

              {/* SCHEDULE */}
              <div id="compose-schedule" className="bg-surface border border-theme rounded-2xl p-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-3">
                  <p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wide">Schedule</p>
                  <span className="text-xs text-gray-400 dark:text-gray-500">
                    {threadMode && <span className="inline-flex items-center gap-1"><Clock className="w-3 h-3" strokeWidth={2} /> Threads publish immediately — real reply-chaining needs each part to know the last one's live post first</span>}
                    {!threadMode && plan === 'free'   && <span className="inline-flex items-center gap-1"><Clock className="w-3 h-3" strokeWidth={2} /> Free — up to 2 weeks ahead</span>}
                    {!threadMode && plan === 'pro'    && <span className="inline-flex items-center gap-1"><Clock className="w-3 h-3" strokeWidth={2} /> Pro — up to 1 month ahead</span>}
                    {!threadMode && plan === 'agency' && <span className="inline-flex items-center gap-1"><Clock className="w-3 h-3" strokeWidth={2} /> Agency — up to 3 months ahead</span>}
                  </span>
                </div>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  <input type="date" value={scheduleDate}
                    min={todayLocal}
                    max={maxScheduleDate}
                    disabled={threadMode}
                    onChange={e => handleDateChange(e.target.value)}
                    style={{ fontSize: '16px' }}
                    className="flex-1 border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2.5 outline-none focus:border-black dark:bg-gray-900 transition-all disabled:opacity-40 disabled:cursor-not-allowed" />
                  <input type="time" value={scheduleTime}
                    disabled={threadMode}
                    onChange={e => setScheduleTime(e.target.value)}
                    style={{ fontSize: '16px' }}
                    className="flex-1 border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2.5 outline-none focus:border-black dark:bg-gray-900 transition-all disabled:opacity-40 disabled:cursor-not-allowed" />
                </div>
                {/* Best time picker */}
                <div className="mt-3 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleUseBestTime}
                    className="flex items-center gap-1.5 text-xs font-semibold text-[#F59E0B] hover:text-amber-400 transition-colors">
                    <Sparkles className="w-3.5 h-3.5" strokeWidth={2} /> Use best time
                  </button>
                  {bestTimeLabel && (
                    <span className="text-xs text-gray-400 dark:text-gray-500">{bestTimeLabel}</span>
                  )}
                </div>

                {/* Repeat toggle — only shown when a future date is selected */}
                {scheduleDate && fullView && (
                  <div className="mt-3">
                    <button
                      type="button"
                      onClick={() => setIsRecurring(p => !p)}
                      className={`flex items-center gap-2 text-xs font-semibold px-3 py-2 rounded-xl border transition-all ${
                        isRecurring
                          ? 'bg-indigo-50 dark:bg-indigo-900/20 border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-400'
                          : 'border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400 hover:border-gray-400'
                      }`}>
                      <Repeat className="w-3.5 h-3.5" strokeWidth={2} />
                      <span>Repeat</span>
                      {isRecurring && <span className="text-[10px] font-bold uppercase tracking-wide bg-indigo-100 dark:bg-indigo-800 px-1.5 py-0.5 rounded-full">ON</span>}
                    </button>

                    {isRecurring && (
                      <div className="mt-2 space-y-2 pl-1">
                        <div className="flex items-center gap-2">
                          <label className="text-xs text-gray-500 dark:text-gray-400 whitespace-nowrap">Repeat every</label>
                          <select
                            value={recurrenceRule}
                            onChange={e => setRecurrenceRule(e.target.value as 'daily' | 'weekly' | 'biweekly' | 'monthly')}
                            style={{ fontSize: '16px' }}
                            className="flex-1 border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2 outline-none focus:border-indigo-400 bg-white dark:bg-gray-900 text-gray-800 dark:text-gray-200 text-xs">
                            <option value="daily">Day</option>
                            <option value="weekly">Week</option>
                            <option value="biweekly">2 Weeks</option>
                            <option value="monthly">Month</option>
                          </select>
                        </div>
                        <div className="flex items-center gap-2">
                          <label className="text-xs text-gray-500 dark:text-gray-400 whitespace-nowrap">End repeat</label>
                          <input
                            type="date"
                            value={recurrenceEndDate}
                            min={scheduleDate}
                            onChange={e => setRecurrenceEndDate(e.target.value)}
                            style={{ fontSize: '16px' }}
                            placeholder="Never"
                            className="flex-1 border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2 outline-none focus:border-indigo-400 bg-white dark:bg-gray-900 text-gray-800 dark:text-gray-200 text-xs" />
                          {recurrenceEndDate && (
                            <button
                              type="button"
                              onClick={() => setRecurrenceEndDate('')}
                              className="text-xs text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors">
                              <CloseIcon size={13} strokeWidth={2} />
                            </button>
                          )}
                        </div>
                        {!recurrenceEndDate && (
                          <p className="text-[10px] text-gray-400 dark:text-gray-500 pl-0.5">Repeats forever until you unschedule it.</p>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {scheduleError && (
                  <div className="mt-2 bg-amber-50 border border-amber-100 rounded-xl px-3 py-2 flex items-center justify-between gap-3">
                    <p className="text-xs text-amber-700">{scheduleError}</p>
                    <a href="/settings?tab=Plan" className="text-xs font-bold text-black whitespace-nowrap hover:underline">Upgrade →</a>
                  </div>
                )}
              </div>

              {/* PUBLISH RESULTS */}
              {publishResults && (
                <div className="bg-surface border border-theme rounded-2xl p-4">
                  <p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wide mb-3">Publish Results</p>
                  <div className="space-y-2">
                    {publishResults.map(result => (
                      <div key={result.platform} className={`flex items-center gap-3 p-3 rounded-xl border ${
                        result.success ? 'bg-green-50 border-green-100' : 'bg-red-50 border-red-100'
                      }`}>
                        <PlatformGlyph id={result.platform} size={18} />
                        <div className="flex-1">
                          <p className="text-xs font-bold text-gray-900">{PLATFORMS.find(p => p.id === result.platform)?.name || result.platform}</p>
                          {result.error && <p className="text-xs text-red-500 mt-0.5">{result.error}</p>}
                        </div>
                        <span className={`text-xs font-bold flex-shrink-0 inline-flex items-center gap-1 ${result.success ? 'text-green-600' : 'text-red-500'}`}>
                          {result.success ? <><CheckCircle2 size={12} strokeWidth={2} /> Published</> : <><XCircle size={12} strokeWidth={2} /> Failed</>}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Save as template: Full mode */}
              {fullView && (<>
              {/* SAVE AS TEMPLATE */}
              <div className="bg-surface border border-theme rounded-2xl p-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wide">Save as Template</p>
                  <button
                    type="button"
                    onClick={() => { setShowSaveTemplate(p => !p); setTemplateSaveMsg(null) }}
                    className="text-xs font-bold px-3 py-2 min-h-[36px] border border-gray-200 dark:border-gray-700 rounded-lg hover:border-gray-400 transition-all">
                    {showSaveTemplate ? 'Cancel' : '+ Save Template'}
                  </button>
                </div>

                {showSaveTemplate && (
                  <div className="mt-3 space-y-2">
                    <input
                      type="text"
                      value={templateTitle}
                      onChange={e => setTemplateTitle(e.target.value)}
                      placeholder="Template title (e.g. Weekly Roundup)"
                      style={{ fontSize: '16px' }}
                      className="w-full border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2.5 outline-none focus:border-gray-400 bg-white dark:bg-gray-900 text-gray-800 dark:text-gray-200"
                    />
                    <select
                      value={templateCategory}
                      onChange={e => setTemplateCategory(e.target.value)}
                      style={{ fontSize: '16px' }}
                      className="w-full border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2.5 outline-none focus:border-gray-400 bg-white dark:bg-gray-900 text-gray-800 dark:text-gray-200">
                      {TEMPLATE_CATEGORIES.map(c => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={handleSaveTemplate}
                      disabled={savingTemplate}
                      className="w-full bg-black text-white text-xs font-bold py-2.5 min-h-[44px] rounded-xl hover:opacity-80 transition-all disabled:opacity-40 disabled:cursor-not-allowed">
                      {savingTemplate ? 'Saving...' : 'Save Template'}
                    </button>
                    {templateSaveMsg && (
                      <p className={`text-xs font-semibold text-center ${templateSaveMsg.ok ? 'text-green-600' : 'text-red-500'}`}>
                        {templateSaveMsg.text}
                      </p>
                    )}
                  </div>
                )}
              </div>

              </>)}

              {/* ACTIONS — pinned to the bottom of the screen at every size. On
                  mobile that keeps the keyboard from pushing them off screen. On
                  desktop the bar used to sit below every tool panel (media, GIFs,
                  poll, tags, hashtags, AI tools, Post Score, schedule), a long
                  scroll from the editor. Two people who connected LinkedIn wrote a
                  post, had it ticked, left Compose without pressing Post, and one
                  went straight to /pricing (Oct 6 and 9, 2026).
                  Nothing that shows up after typing goes in this row. "Save as
                  image" did from April to Dec 24, 2026, and left "Post now" 30 px
                  wide on every phone. */}
              <div className="sticky bottom-0 z-10 bg-theme border-t border-theme-md pt-3 pb-4 -mx-1 px-1"
                style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}>
                {threadMode ? (
                  <div className="flex items-center gap-3">
                    <button
                      onClick={handlePublishThread}
                      disabled={
                        publishing ||
                        threadParts.every(p => !p.trim()) ||
                        threadParts.some(p => p.length > mostRestrictiveLimit) ||
                        selectedPlatforms.length === 0 ||
                        mediaStillUploading
                      }
                      className="flex-1 min-w-0 px-2 bg-indigo-600 text-white text-sm font-bold py-3 rounded-xl hover:opacity-80 transition-all disabled:opacity-40 disabled:cursor-not-allowed">
                      {publishing
                        ? 'Posting thread...'
                        : `Post Thread Now (${threadParts.filter(p => p.trim()).length} part${threadParts.filter(p => p.trim()).length !== 1 ? 's' : ''})`}
                    </button>
                  </div>
                ) : abMode ? (
                  <div className="flex items-center gap-3">
                    <button
                      onClick={handlePublishAB}
                      disabled={
                        abPublishing ||
                        !content.trim() ||
                        !contentB.trim() ||
                        charOver ||
                        selectedPlatforms.length === 0 ||
                        !!scheduleError ||
                        missingDestinations.length > 0 ||
                        mediaStillUploading
                      }
                      className="flex-1 min-w-0 px-2 bg-violet-600 text-white text-sm font-bold py-3 rounded-xl hover:opacity-80 transition-all disabled:opacity-40 disabled:cursor-not-allowed">
                      {abPublishing ? 'Scheduling A/B test...' : 'Schedule A/B Test'}
                    </button>
                    <button
                      type="button"
                      onClick={() => { setAbMode(false); setContentB('') }}
                      className="px-5 py-3 border border-gray-200 dark:border-gray-700 text-sm font-bold text-gray-500 dark:text-gray-400 rounded-xl hover:border-gray-400 transition-all">
                      Cancel
                    </button>
                  </div>
                ) : (
                  <>
                  {clientApproves && canPost && !approvalRequired && (
                    <p className="mb-3 text-xs text-gray-500 dark:text-gray-400">
                      {scheduleDate ? 'Your client approves it first, then it goes out at that time.' : 'Your client approves it first, then it goes out.'}
                    </p>
                  )}
                  <div className="flex items-center gap-3">
                    {!canPost ? (
                      <p className="flex-1 text-xs text-gray-500 dark:text-gray-400 border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-3">
                        You have view-only access to this workspace. Ask the owner to make you an Editor to create posts.
                      </p>
                    ) : approvalRequired ? (
                      <>
                        <button
                          onClick={handleSubmitForApproval}
                          disabled={
                            publishing ||
                            !content.trim() ||
                            charOver ||
                            selectedPlatforms.length === 0 ||
                            !!scheduleError ||
                            missingDestinations.length > 0 ||
                            mediaStillUploading
                          }
                          className="flex-1 min-w-0 px-2 bg-blue-600 text-white text-sm font-bold py-3 rounded-xl hover:opacity-80 transition-all disabled:opacity-40 disabled:cursor-not-allowed">
                          {publishing ? 'Submitting...'
                            : unconnectedSelected.length > 0
                              ? t('app_compose.connect_to_post', { platforms: listPlatformNames(unconnectedSelected) })
                              : 'Submit for approval'}
                        </button>
                        <button onClick={handleSaveDraft} disabled={saving || !content.trim()}
                          className="flex-shrink-0 whitespace-nowrap px-4 sm:px-5 py-3 border border-gray-200 dark:border-gray-700 text-sm font-bold text-gray-600 dark:text-gray-300 rounded-xl hover:border-gray-400 transition-all disabled:opacity-40">
                          {saving ? t('app_compose.publishing') : t('app_compose.save_draft')}
                        </button>
                      </>
                    ) : (
                      <>
                        {connectFirst && content.trim() ? (
                        <button type="button" onClick={showConnectHere} disabled={saving}
                          className="flex-1 min-w-0 px-2 bg-black text-white text-sm font-bold py-3 rounded-xl hover:opacity-80 transition-all disabled:opacity-40">
                          {saving ? 'Saving your post...' : 'Pick where it goes'}
                        </button>
                        ) : (
                        <button
                          onClick={handlePublish}
                          disabled={
                            publishing ||
                            !content.trim() ||
                            charOver ||
                            selectedPlatforms.length === 0 ||
                            !!scheduleError ||
                            missingDestinations.length > 0 ||
                            mediaStillUploading
                          }
                          className="flex-1 min-w-0 px-2 bg-black text-white text-sm font-bold py-3 rounded-xl hover:opacity-80 transition-all disabled:opacity-40 disabled:cursor-not-allowed">
                          {publishing
                            ? (scheduleDate ? t('app_compose.publishing') : t('app_compose.publishing'))
                            : unconnectedSelected.length > 0
                              ? t(scheduleDate ? 'app_compose.connect_to_schedule' : 'app_compose.connect_to_post', { platforms: listPlatformNames(unconnectedSelected) })
                              : clientApproves ? 'Send to client'
                              : (scheduleDate ? t('app_compose.schedule') : t('app_compose.schedule_now'))}
                        </button>
                        )}
                        <button onClick={handleSaveDraft} disabled={saving || !content.trim()}
                          className="flex-shrink-0 whitespace-nowrap px-4 sm:px-5 py-3 border border-gray-200 dark:border-gray-700 text-sm font-bold text-gray-600 dark:text-gray-300 rounded-xl hover:border-gray-400 transition-all disabled:opacity-40">
                          {saving ? t('app_compose.publishing') : t('app_compose.save_draft')}
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowPlatformPreview(true)}
                      disabled={!content.trim() && threadParts.every(p => !p.trim())}
                      aria-label="Preview"
                      className="px-3 sm:px-5 py-3 min-w-[44px] min-h-[44px] justify-center flex-shrink-0 border border-gray-200 dark:border-gray-700 text-sm font-bold text-gray-600 dark:text-gray-300 rounded-xl hover:border-indigo-400 hover:text-indigo-600 dark:hover:border-indigo-500 dark:hover:text-indigo-400 transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5">
                      <Eye className="w-4 h-4 sm:w-3.5 sm:h-3.5" strokeWidth={2} /> <span className="hidden sm:inline">Preview</span>
                    </button>
                  </div>
                  </>
                )}
              </div>

            </div>

            {/* DESKTOP PREVIEW */}
            <div className="hidden lg:block space-y-4">
              {/* QUICK START — shown when no content yet */}
              {!content && (
                <div className="bg-gradient-to-br from-gray-900 to-gray-800 rounded-2xl p-4 text-white">
                  <p className="text-xs font-bold uppercase tracking-wide text-gray-400 mb-3">Quick Start</p>
                  <div className="space-y-2">
                    {[
                      { text: 'Write your post or use an AI tool' },
                      connectedPlatforms.size === 0
                        ? { text: 'Connect a social account', connect: true }
                        : { text: 'Check where it goes' },
                      { text: 'Post now or schedule it' },
                    ].map((step, i) => (
                      'connect' in step
                        ? <button key={i} type="button" onClick={showConnectHere} className="flex items-center gap-2 text-xs text-gray-300 hover:text-white transition-colors">
                            <span className="w-4 h-4 rounded-full bg-white/10 flex items-center justify-center text-[10px] font-bold flex-shrink-0">{i + 1}</span> <span className="underline underline-offset-2">{step.text}</span>
                          </button>
                        : <div key={i} className="flex items-center gap-2 text-xs text-gray-400">
                            <span className="w-4 h-4 rounded-full bg-white/10 flex items-center justify-center text-[10px] font-bold flex-shrink-0">{i + 1}</span> <span>{step.text}</span>
                          </div>
                    ))}
                  </div>
                  <div className="mt-4 pt-3 border-t border-white/10">
                    <p className="text-xs text-gray-500 mb-2">Try a starter template:</p>
                    <Link href="?starterTemplate=starter-1" className="w-full text-center py-2 bg-white/10 hover:bg-white/20 text-xs font-bold rounded-lg transition-all inline-flex items-center justify-center gap-1.5">
                      <Rocket size={13} strokeWidth={2} /> Product Launch Template
                    </Link>
                  </div>
                </div>
              )}

              <div className="bg-surface border border-theme rounded-2xl p-4 sticky top-8">
                <p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wide mb-3">Preview</p>
                <div className="bg-gray-50 dark:bg-gray-900 rounded-xl p-4 min-h-32">
                  {/* Thread mode writes into threadParts, not content, so this
                      panel used to keep showing whatever the main box held. */}
                  {threadMode && threadParts.some(p => p.trim())
                    ? <div className="space-y-3">
                        {threadParts.filter(p => p.trim()).map((part, i, all) => (
                          <div key={i}>
                            <p className="text-[11px] font-bold text-gray-400 dark:text-gray-500 mb-0.5">{i + 1}/{all.length}</p>
                            <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed whitespace-pre-wrap">{part}</p>
                          </div>
                        ))}
                      </div>
                    : !threadMode && content
                    ? <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed whitespace-pre-wrap">{content}</p>
                    : <div className="text-center mt-6">
                        <p className="text-xs text-gray-300 dark:text-gray-600 mb-3">Your post preview appears here</p>
                        <p className="text-xs text-gray-400 dark:text-gray-500">Start typing or use an AI tool ↙</p>
                      </div>
                  }
                </div>
                {!threadMode && content && selectedPlatforms.length > 0 && (
                  <div className="mt-3 pt-3 border-t border-gray-50 space-y-1.5">
                    {selectedPlatforms.map(id => {
                      const p = PLATFORMS.find(pl => pl.id === id)
                      if (!p) return null
                      const over = charCount > p.limit
                      return (
                        <div key={id} className="flex items-center gap-2">
                          <PlatformGlyph id={p.id} size={14} />
                          <span className="text-xs font-bold text-gray-500 dark:text-gray-400">{p.name}</span>
                          <span className={`ml-auto text-xs font-bold flex items-center gap-1 ${over ? 'text-red-500' : 'text-gray-400 dark:text-gray-500'}`}>
                            {charCount}/{p.limit.toLocaleString()}
                            {over && <AlertTriangle className="w-3 h-3" strokeWidth={2} />}
                          </span>
                        </div>
                      )
                    })}
                  </div>
                )}
                {selectedPlatforms.some(p => DESTINATION_PLATFORMS.includes(p)) && (
                  <div className="mt-3 pt-3 border-t border-gray-50 space-y-1">
                    {selectedPlatforms
                      .filter(p => DESTINATION_PLATFORMS.includes(p))
                      .map(platformId => {
                        const destId = selectedDestinations[platformId]
                        const dest = destinations[platformId]?.find(d => d.id === destId)
                        const platform = PLATFORMS.find(p => p.id === platformId)
                        if (!dest) return null
                        return (
                          <div key={platformId} className="flex items-center gap-1.5">
                            {platform && <PlatformGlyph id={platform.id} size={12} />}
                            <span className="text-xs text-gray-400 dark:text-gray-500 truncate">→ {dest.label}</span>
                          </div>
                        )
                      })}
                  </div>
                )}
              </div>
            </div>

          </div>
        </div>
        </div>
      </div>

      {toast && (
        <div style={{ bottom: 'calc(1.5rem + env(safe-area-inset-bottom, 0px))' }} className={`fixed right-6 max-w-[calc(100vw-3rem)] flex items-center gap-3 text-white text-xs font-bold px-4 py-3 rounded-xl shadow-lg z-50 ${
          toast.type === 'error' ? 'bg-red-500' :
          toast.type === 'info'  ? 'bg-blue-600' :
          'bg-black'
        }`}>
          <span>{toast.message}</span>
          {toast.action && (
            <>
              <Link
                href={toast.action.href}
                className="shrink-0 rounded-lg bg-white/20 px-2.5 py-1 font-extrabold hover:bg-white/30 transition"
              >
                {toast.action.label}
              </Link>
              {/* Dismissible, never sticky — an upgrade prompt you can't close
                  is the kind that trains people to ignore them. */}
              <button
                onClick={() => setToast(null)}
                aria-label="Dismiss"
                className="shrink-0 text-white/70 hover:text-white transition"
              >
                <CloseIcon size={14} strokeWidth={2} />
              </button>
            </>
          )}
        </div>
      )}

      {/* PLATFORM PREVIEW MODAL */}
      {showPlatformPreview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}
          onClick={() => setShowPlatformPreview(false)}>
          <div
            className="bg-white dark:bg-gray-950 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col"
            onClick={e => e.stopPropagation()}>
            {/* Modal header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 dark:border-gray-800 flex-shrink-0">
              <div>
                <h2 className="text-sm font-extrabold text-gray-900 dark:text-gray-100">Platform Preview</h2>
                <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">How your post will look on each selected platform</p>
              </div>
              <button
                onClick={() => setShowPlatformPreview(false)}
                className="w-8 h-8 flex items-center justify-center rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 transition-colors text-lg font-bold">
                ×
              </button>
            </div>

            {/* Modal body — scrollable */}
            <div className="overflow-y-auto flex-1 p-5 space-y-4">
              {selectedPlatforms.length === 0 ? (
                <p className="text-xs text-gray-400 text-center py-6">Select at least one platform to see a preview.</p>
              ) : (
                (() => {
                  const previewText = threadMode
                    ? (threadParts[0] || '')
                    : content
                  const threadCount = threadMode ? threadParts.filter(p => p.trim()).length : 0

                  return selectedPlatforms.map(platformId => {
                    const platform = PLATFORMS.find(p => p.id === platformId)
                    if (!platform) return null

                    if (platformId === 'bluesky') {
                      return (
                        <div key={platformId} className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-4">
                          <div className="flex items-start gap-3">
                            <div className="w-10 h-10 rounded-full bg-sky-400 flex items-center justify-center flex-shrink-0">
                              <span className="text-white text-sm font-extrabold">B</span>
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1">
                                <span className="text-sm font-bold text-gray-900 dark:text-gray-100">Your Name</span>
                                <span className="text-xs text-gray-400">@yourhandle.bsky.social</span>
                                {threadCount > 1 && (
                                  <span className="ml-auto text-xs font-bold text-sky-500 bg-sky-50 dark:bg-sky-900/30 px-2 py-0.5 rounded-full">1/{threadCount}</span>
                                )}
                              </div>
                              <p className="text-sm text-gray-800 dark:text-gray-200 leading-relaxed whitespace-pre-wrap break-words">
                                {previewText || <span className="text-gray-300 dark:text-gray-600 italic">Nothing written yet...</span>}
                              </p>
                              <div className="flex items-center gap-5 mt-3 pt-3 border-t border-gray-50 dark:border-gray-800">
                                <span className="flex items-center gap-1 text-xs text-gray-400"><MessageCircle size={13} strokeWidth={2} /> <span>0</span></span>
                                <span className="flex items-center gap-1 text-xs text-gray-400"><Repeat2 size={13} strokeWidth={2} /> <span>0</span></span>
                                <span className="flex items-center gap-1 text-xs text-gray-400"><Heart size={13} strokeWidth={2} /> <span>0</span></span>
                              </div>
                            </div>
                          </div>
                          <div className="mt-2 flex items-center gap-1.5">
                            <PlatformGlyph id="bluesky" size={14} className="text-sky-400" />
                            <span className="text-xs font-bold text-sky-400">Bluesky</span>
                            <span className={`ml-auto text-xs font-semibold ${previewText.length > platform.limit ? 'text-red-500' : 'text-gray-400 dark:text-gray-500'}`}>
                              {previewText.length}/{platform.limit}
                            </span>
                          </div>
                        </div>
                      )
                    }

                    if (platformId === 'mastodon') {
                      const used = previewText.length
                      const limit = platform.limit
                      const pct = Math.min(100, Math.round(used / limit * 100))
                      return (
                        <div key={platformId} className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-4">
                          <div className="flex items-start gap-3">
                            <div className="w-10 h-10 rounded-full bg-purple-600 flex items-center justify-center flex-shrink-0">
                              <PlatformGlyph id="mastodon" size={18} className="text-white" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1">
                                <span className="text-sm font-bold text-gray-900 dark:text-gray-100">Your Name</span>
                                <span className="text-xs text-gray-400">@you@mastodon.social</span>
                                {threadCount > 1 && (
                                  <span className="ml-auto text-xs font-bold text-purple-500 bg-purple-50 dark:bg-purple-900/30 px-2 py-0.5 rounded-full">1/{threadCount}</span>
                                )}
                              </div>
                              <p className="text-sm text-gray-800 dark:text-gray-200 leading-relaxed whitespace-pre-wrap break-words">
                                {previewText || <span className="text-gray-300 dark:text-gray-600 italic">Nothing written yet...</span>}
                              </p>
                              {/* Character bar */}
                              <div className="mt-3 flex items-center gap-2">
                                <div className="flex-1 bg-gray-100 dark:bg-gray-800 rounded-full h-1.5">
                                  <div
                                    className={`h-1.5 rounded-full transition-all ${used > limit ? 'bg-red-500' : pct > 90 ? 'bg-amber-400' : 'bg-purple-500'}`}
                                    style={{ width: `${Math.min(100, pct)}%` }}
                                  />
                                </div>
                                <span className={`text-xs font-semibold flex-shrink-0 ${used > limit ? 'text-red-500' : 'text-gray-400 dark:text-gray-500'}`}>
                                  {used}/{limit}
                                </span>
                              </div>
                              <div className="flex items-center gap-5 mt-2 pt-2 border-t border-gray-50 dark:border-gray-800">
                                <span className="text-xs text-gray-400 flex items-center gap-1"><Reply size={12} strokeWidth={2} /> Reply</span>
                                <span className="text-xs text-gray-400 flex items-center gap-1"><Repeat2 size={12} strokeWidth={2} /> Boost</span>
                                <span className="text-xs text-gray-400 flex items-center gap-1"><Star size={12} strokeWidth={2} /> Fav</span>
                              </div>
                            </div>
                          </div>
                          <div className="mt-2 flex items-center gap-1.5">
                            <PlatformGlyph id="mastodon" size={14} className="text-purple-500" />
                            <span className="text-xs font-bold text-purple-500">Mastodon</span>
                          </div>
                        </div>
                      )
                    }

                    if (platformId === 'twitter') {
                      const truncated = previewText.length > 280
                      const display = truncated ? previewText.slice(0, 280) : previewText
                      return (
                        <div key={platformId} className="rounded-2xl border border-gray-700 bg-gray-950 p-4">
                          <div className="flex items-start gap-3">
                            <div className="w-10 h-10 rounded-full bg-gray-700 flex items-center justify-center flex-shrink-0">
                              <span className="text-white text-sm font-extrabold">X</span>
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1">
                                <span className="text-sm font-bold text-white">Your Name</span>
                                <span className="text-xs text-gray-500">@yourhandle</span>
                                {threadCount > 1 && (
                                  <span className="ml-auto text-xs font-bold text-blue-400 bg-blue-900/30 px-2 py-0.5 rounded-full">1/{threadCount}</span>
                                )}
                              </div>
                              <p className="text-sm text-gray-200 leading-relaxed whitespace-pre-wrap break-words">
                                {display || <span className="text-gray-600 italic">Nothing written yet...</span>}
                                {truncated && <span className="text-blue-400 ml-1">... (truncated at 280)</span>}
                              </p>
                              {truncated && (
                                <p className="text-xs text-red-400 mt-1.5 font-semibold flex items-center gap-1.5">
                                  <AlertTriangle size={12} strokeWidth={2} /> {previewText.length - 280} characters over X&apos;s 280 limit
                                </p>
                              )}
                              <div className="flex items-center gap-5 mt-3 pt-3 border-t border-gray-800">
                                <span className="flex items-center gap-1 text-xs text-gray-500"><MessageCircle size={13} strokeWidth={2} /> <span>0</span></span>
                                <span className="flex items-center gap-1 text-xs text-gray-500"><Repeat2 size={13} strokeWidth={2} /> <span>0</span></span>
                                <span className="flex items-center gap-1 text-xs text-gray-500"><Heart size={13} strokeWidth={2} /> <span>0</span></span>
                                <span className="flex items-center gap-1 text-xs text-gray-500"><BarChart3 size={13} strokeWidth={2} /> <span>0</span></span>
                              </div>
                            </div>
                          </div>
                          <div className="mt-2 flex items-center gap-1.5">
                            <span className="text-white text-sm font-extrabold">𝕏</span>
                            <span className="text-xs font-bold text-gray-400">X / Twitter</span>
                            <span className={`ml-auto text-xs font-semibold ${previewText.length > 280 ? 'text-red-400' : 'text-gray-600'}`}>
                              {previewText.length}/280
                            </span>
                          </div>
                        </div>
                      )
                    }

                    if (platformId === 'discord') {
                      return (
                        <div key={platformId} className="rounded-2xl border border-gray-700 bg-[#313338] p-4">
                          <div className="flex items-start gap-3">
                            <div className="w-10 h-10 rounded-full bg-indigo-500 flex items-center justify-center flex-shrink-0">
                              <span className="text-white text-sm font-extrabold">D</span>
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1">
                                <span className="text-sm font-bold text-indigo-300">Your Name</span>
                                <span className="text-xs text-gray-500 bg-gray-700 px-1.5 py-0.5 rounded text-[10px] font-bold">BOT</span>
                                <span className="text-xs text-gray-500">Today at {new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}</span>
                              </div>
                              <p className="text-sm text-gray-100 leading-relaxed whitespace-pre-wrap break-words">
                                {previewText || <span className="text-gray-500 italic">Nothing written yet...</span>}
                              </p>
                            </div>
                          </div>
                          <div className="mt-2 flex items-center gap-1.5">
                            <PlatformGlyph id="discord" size={14} className="text-indigo-400" />
                            <span className="text-xs font-bold text-indigo-400">Discord</span>
                            <span className={`ml-auto text-xs font-semibold ${previewText.length > platform.limit ? 'text-red-400' : 'text-gray-500'}`}>
                              {previewText.length}/{platform.limit.toLocaleString()}
                            </span>
                          </div>
                        </div>
                      )
                    }

                    if (platformId === 'telegram') {
                      return (
                        <div key={platformId} className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-4">
                          <div className="flex justify-end">
                            <div className="max-w-[85%] bg-[#2AABEE] rounded-2xl rounded-br-sm px-4 py-3 shadow-sm">
                              <p className="text-sm text-white leading-relaxed whitespace-pre-wrap break-words">
                                {previewText || <span className="text-white/60 italic">Nothing written yet...</span>}
                              </p>
                              <p className="text-[11px] text-white/70 text-right mt-1">
                                {new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })} ✓✓
                              </p>
                            </div>
                          </div>
                          <div className="mt-2 flex items-center gap-1.5">
                            <PlatformGlyph id="telegram" size={14} className="text-[#2AABEE]" />
                            <span className="text-xs font-bold text-[#2AABEE]">Telegram</span>
                            <span className={`ml-auto text-xs font-semibold ${previewText.length > platform.limit ? 'text-red-500' : 'text-gray-400 dark:text-gray-500'}`}>
                              {previewText.length}/{platform.limit.toLocaleString()}
                            </span>
                          </div>
                        </div>
                      )
                    }

                    // Generic fallback for any other live platform
                    return (
                      <div key={platformId} className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-4">
                        <div className="flex items-center gap-2 mb-3">
                          <PlatformGlyph id={platform.id} size={18} />
                          <span className="text-sm font-bold text-gray-800 dark:text-gray-200">{platform.name}</span>
                          {threadCount > 1 && (
                            <span className="ml-auto text-xs font-bold text-gray-500 bg-gray-100 dark:bg-gray-800 px-2 py-0.5 rounded-full">1/{threadCount}</span>
                          )}
                        </div>
                        <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed whitespace-pre-wrap break-words">
                          {previewText || <span className="text-gray-300 dark:text-gray-600 italic">Nothing written yet...</span>}
                        </p>
                        <div className="mt-3 flex items-center justify-end">
                          <span className={`text-xs font-semibold ${previewText.length > platform.limit ? 'text-red-500' : 'text-gray-400 dark:text-gray-500'}`}>
                            {previewText.length}/{platform.limit.toLocaleString()}
                          </span>
                        </div>
                      </div>
                    )
                  })
                })()
              )}

              {threadMode && threadParts.filter(p => p.trim()).length > 1 && (
                <div className="text-center py-2">
                  <p className="text-xs text-gray-400 dark:text-gray-500">
                    Showing part 1 of {threadParts.filter(p => p.trim()).length} — remaining parts post 30s apart
                  </p>
                </div>
              )}
            </div>

            {/* Modal footer */}
            <div className="px-5 py-3 border-t border-gray-100 dark:border-gray-800 flex-shrink-0 flex justify-end">
              <button
                onClick={() => setShowPlatformPreview(false)}
                className="px-5 py-2.5 bg-black dark:bg-white text-white dark:text-black text-xs font-bold rounded-xl hover:opacity-80 transition-all">
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {connectHere.forms}
    </div>
  )
}

export default function Compose() {
  // The fallback is what the server sends: the page's shape and title rather
  // than a spinner, so a phone paints something real before the JavaScript runs.
  return (
    <Suspense fallback={<AppPageSkeleton title="Compose" />}>
      <ComposeInner />
    </Suspense>
  )
}