/**
 * What SocialMate is, costs and does, in one typed module.
 *
 * Everything public reads from here: /llms.txt, /llms-full.txt, /ai.txt, the
 * JSON-LD in app/layout.tsx, the comparison pages (lib/vs-facts.ts), the
 * workspace context and the upgrade copy. `npm run verify:content`
 * (scripts/verify-site-content.mjs) fails when a page, a blog post or one of
 * the ask-first files that keep their own copy of a number disagrees with it.
 *
 * Rules for editing:
 *  - Limits are derived from lib/plan.ts, which is what the server enforces.
 *    Change a limit there, never here.
 *  - A platform is `live` only when someone outside the team can connect an
 *    account and publish today. Built-but-unapproved is `unavailable`.
 *  - A feature is `live` only when it is reachable in the app and has been
 *    used for real. Built, reachable and not yet proven by an outside user is
 *    `beta`. Nothing here is `planned` unless there is no code for it at all.
 *  - No customer counts, ratings or awards. Those are queried, never typed.
 *
 * Relative imports only: the verify script loads this file outside Next.
 */
import {
  PLAN_ACCOUNTS_PER_PLATFORM,
  PLAN_AI_CREDITS,
  PLAN_CLIENT_WORKSPACES,
  PLAN_POST_LIMITS,
  PLAN_PRICES,
  PLAN_SCHEDULE_WINDOW,
  scheduleWindowPhrase,
  PLAN_SEATS,
  PLAN_TIKTOK_VIDEOS,
  PLAN_VIDEO_EDITS,
  PLAN_ANALYTICS_DAYS,
  PLAN_STORAGE_GB,
  PLAN_X_POSTS,
  type PlanTier,
} from './plan'
import { TIKTOK_PACK } from './tiktok-pack'
import { VIDEO_EDIT_PACK, VIDEO_EDIT_PLAN } from './video-edit'
import { YOUTUBE_UPLOADS_PER_DAY, YOUTUBE_UPLOADS_PER_MONTH } from './youtube-limits'

// ─── Brand ──────────────────────────────────────────────────────────────────

export const BRAND = {
  name: 'SocialMate',
  /** What the logo, page titles, share cards and video endings say (Joshua, Jan 1, 2027): another
      company, at socialmate.app, is called SocialMate too. Sentences about the product may still
      say SocialMate, and the sign-in screens at Google and TikTok do. */
  fullName: 'SocialMate Studio',
  /** One calm line, for the FAQ and the files AI assistants read. */
  notThem:
    'SocialMate Studio is the social media scheduler at socialmate.studio, made by Gilgamesh Enterprise LLC. It is not connected to socialmate.app, a WhatsApp tool from a different company with a similar name.',
  domain: 'socialmate.studio',
  /** The one canonical origin: https, no www, no trailing slash. */
  url: 'https://socialmate.studio',
  tagline: 'Free social media scheduler and Creator OS',
  /** One sentence, safe to quote anywhere. */
  summary:
    'SocialMate is a social media scheduler with built-in AI writing tools. It posts to TikTok, YouTube, LinkedIn, X, Bluesky, Discord, Telegram and Mastodon, and its free plan covers all of them except X, with no credit card needed.',
  supportEmail: 'socialmatehq@gmail.com',
  legalEntity: 'Gilgamesh Enterprise LLC',
  entityNote: 'a Wyoming LLC',
  founder: 'Joshua Bostic',
  location: 'Indiana, USA',
  /** Soft launch. The Product Hunt launch was April 1, 2026. */
  launched: '2026-03-26',
  social: {
    x: 'https://x.com/socialmatehq',
    bluesky: 'https://bsky.app/profile/socialmatehq.bsky.social',
    tiktok: 'https://www.tiktok.com/@socialmatehq',
    youtube: 'https://www.youtube.com/@SocialMateHQ',
    discord: 'https://discord.gg/2se6FGrbRU',
  },
  xHandle: '@socialmatehq',
  languages: ['en', 'es', 'de', 'fr', 'pt', 'ru', 'zh', 'ja', 'ko'],
} as const

// ─── Plans ──────────────────────────────────────────────────────────────────

export type PaidTier = Exclude<PlanTier, 'free'>

export interface PlanFacts {
  id: PlanTier
  name: string
  /** Whole US dollars. 0 for Free. */
  monthly: number
  annual: number
  postsPerMonth: number
  aiCreditsPerMonth: number
  /** AI video edits included a month (lib/video-edit.ts). */
  aiVideoEditsPerMonth: number
  seats: number
  clientWorkspaces: number
  accountsPerPlatform: number
  scheduleWindow: string
  tiktokVideosPerMonth: number
  xPostsPerMonth: number
  /** How far back Analytics looks. */
  analyticsDays: number
  /** The media library's space. */
  storageGb: number
}

function plan(id: PlanTier, name: string): PlanFacts {
  return {
    id,
    name,
    monthly: id === 'free' ? 0 : PLAN_PRICES[id].monthly,
    annual: id === 'free' ? 0 : PLAN_PRICES[id].annual,
    postsPerMonth: PLAN_POST_LIMITS[id],
    aiCreditsPerMonth: PLAN_AI_CREDITS[id],
    aiVideoEditsPerMonth: PLAN_VIDEO_EDITS[id],
    seats: PLAN_SEATS[id],
    clientWorkspaces: PLAN_CLIENT_WORKSPACES[id],
    accountsPerPlatform: PLAN_ACCOUNTS_PER_PLATFORM[id],
    scheduleWindow: scheduleWindowPhrase(PLAN_SCHEDULE_WINDOW[id]),
    tiktokVideosPerMonth: PLAN_TIKTOK_VIDEOS[id],
    xPostsPerMonth: PLAN_X_POSTS[id],
    analyticsDays: PLAN_ANALYTICS_DAYS[id],
    storageGb: PLAN_STORAGE_GB[id],
  }
}

export const PLANS: Record<PlanTier, PlanFacts> = {
  free: plan('free', 'Free'),
  pro: plan('pro', 'Pro'),
  agency: plan('agency', 'Agency'),
}

export const PLAN_ORDER: PlanTier[] = ['free', 'pro', 'agency']

/**
 * Billing terms, as sold. There is no free trial: the free plan is the trial,
 * it does not expire and it never asks for a card.
 */
export const BILLING = {
  currency: 'USD',
  intervals: ['monthly', 'annual'] as const,
  /** Annual costs ten months: two months free. */
  annualMonthsCharged: 10,
  freeTrial: false,
  cardRequiredForFree: false,
  cancelAnytime: true,
  /** lib/refund-policy.ts and Terms section 8. */
  refunds: 'All sales are final. Subscriptions can be canceled anytime to stop the next renewal.',
  /** Enterprise is a contract, priced by quote. Its seat count is the one uncapped number. */
  enterprise: 'Custom pricing by contract',
} as const

/**
 * The Stripe prices that charge the plan amounts above. Checkout screens and
 * the webhook each keep their own copy; scripts/verify-site-content.mjs (in
 * `npm test`) fails if any of them names a different ID.
 */
export const STRIPE_PLAN_PRICE_IDS = {
  proMonthly: 'price_1U3jSI7OMwDowUuUm0oMEpiT',
  agencyMonthly: 'price_1U3jSJ7OMwDowUuUjK3igDLr',
  proAnnual: 'price_1U3jSJ7OMwDowUuUO3utSP0R',
  agencyAnnual: 'price_1U3jSJ7OMwDowUuUTMLaC9Fu',
} as const

/** The add-on subscriptions sold through /api/stripe/checkout. */
export const STRIPE_ADDON_PRICE_IDS = {
  hermesStarter: 'price_1UEHaA7OMwDowUuUJ2OA4jic',
  hermesPro: 'price_1UEHcB7OMwDowUuUFwqE1Hk6',
  somaAutopilot: 'price_1TP8rU7OMwDowUuUYLBNAVux',
  somaFullSend: 'price_1TPlGE7OMwDowUuUWS0QUnLw',
} as const

/**
 * Every subscription on sale. Checkout refuses any other price, so taking one off
 * this list takes it off sale. A retired price stays in the webhook, for whoever has one.
 */
export const SUBSCRIPTIONS_ON_SALE: readonly string[] = [...Object.values(STRIPE_PLAN_PRICE_IDS), ...Object.values(STRIPE_ADDON_PRICE_IDS)]

/** Add-ons and one-time packs. Prices in US dollars. */
export const ADDONS = {
  aiCreditPacks: [
    { name: 'Starter', credits: 100, price: 1.99 },
    { name: 'Popular', credits: 300, price: 4.99 },
    { name: 'Pro', credits: 750, price: 9.99 },
    { name: 'Max', credits: 2000, price: 19.99 },
  ],
  xBoosters: [
    { name: 'Spark', posts: 50, price: 1.99 },
    { name: 'Boost', posts: 120, price: 4.99 },
    { name: 'Surge', posts: 250, price: 9.99 },
    { name: 'Storm', posts: 500, price: 19.99 },
  ],
  // Scheduled TikTok videos past the month's allowance (lib/tiktok-pack.ts).
  tiktokPack: { videos: TIKTOK_PACK.videos, price: TIKTOK_PACK.priceCents / 100 },
  // The AI Video Editor add-on (lib/video-edit.ts).
  videoEditor: { editsPerMonth: VIDEO_EDIT_PLAN.editsPerMonth, price: VIDEO_EDIT_PLAN.priceCents / 100, packEdits: VIDEO_EDIT_PACK.edits, packPrice: VIDEO_EDIT_PACK.priceCents / 100 },
  soma: [
    { name: 'SOMA Autopilot', monthly: 10 },
    { name: 'SOMA Full Send', monthly: 20 },
  ],
  somaCreditPacks: [
    { name: 'Starter', credits: 75, price: 4.99 },
    { name: 'Growth', credits: 225, price: 12.99 },
    { name: 'Pro', credits: 500, price: 24.99 },
  ],
  hermes: [
    { name: 'HERMES Starter', monthly: 12 },
    { name: 'HERMES Pro', monthly: 25 },
  ],
} as const

/** Partner program rates, as percentages. lib/partner-rate.ts applies them. */
export const AFFILIATE = {
  recurringPercent: 30,
  milestonePercent: 40,
  milestoneActivePayments: 100,
  smallPackPercent: 10,
  largePackPercent: 15,
} as const

// ─── Platforms ──────────────────────────────────────────────────────────────

export type PlatformId = 'tiktok' | 'youtube' | 'linkedin' | 'x' | 'bluesky' | 'discord' | 'telegram' | 'mastodon'

export interface PlatformFacts {
  id: PlatformId
  name: string
  /** The cheapest plan that can post here. */
  minPlan: PlanTier
  /** Characters per post, as SocialMate enforces it. */
  charLimit: number
  text: boolean
  /** Images per post. 0 means none. */
  maxImages: number
  video: boolean
  /** Threads published as real reply chains (posted right away, see THREADS_NOTE). */
  threads: boolean
  /** Engagement numbers synced back into Analytics. */
  analytics: boolean
  /** Mentions and replies arrive in the inbox. */
  inbox: boolean
  /** How an account is connected. */
  connect: string
  /** What is true and worth knowing, including what it cannot do. */
  notes: string
}

/**
 * Platforms a customer can post to today, in the order the site lists them.
 * Capabilities are read from lib/publish/* and app/tiktok/studio.
 * Not supported on any platform: carousels as a distinct format, stories,
 * first-comment scheduling.
 */
export const NOT_SUPPORTED_ANYWHERE = ['stories', 'carousels as their own format', 'first-comment scheduling'] as const

/**
 * Threads are real reply chains on Bluesky, Mastodon and X, and they post
 * right away (app/api/posts/create-thread). A thread cannot be scheduled.
 */
export const THREADS_NOTE = 'Threads post as real reply chains on Bluesky, Mastodon and X. They post right away; a thread cannot be scheduled for later.'
export const PLATFORMS: PlatformFacts[] = [
  {
    id: 'tiktok', name: 'TikTok', minPlan: 'free', charLimit: 2200,
    text: false, maxImages: 0, video: true, threads: false, analytics: false, inbox: false,
    connect: 'TikTok sign-in',
    notes: 'Video only, posted or scheduled from Video Studio. Direct posting to public profiles was approved by TikTok on October 23, 2026.',
  },
  {
    id: 'youtube', name: 'YouTube', minPlan: 'free', charLimit: 5000,
    text: false, maxImages: 0, video: true, threads: false, analytics: false, inbox: false,
    connect: 'Google sign-in',
    notes: `Video uploads to your own channel from Compose: you set the title, who can watch and whether it is made for kids, and the post becomes the description. MP4 or MOV up to 50 MB, ${YOUTUBE_UPLOADS_PER_DAY} a day and ${YOUTUBE_UPLOADS_PER_MONTH} a month per account (SocialMate's limits, not YouTube's). YouTube treats a vertical or square video of up to 3 minutes as a Short.`,
  },
  {
    id: 'linkedin', name: 'LinkedIn', minPlan: 'free', charLimit: 3000,
    text: true, maxImages: 9, video: true, threads: false, analytics: false, inbox: false,
    connect: 'LinkedIn sign-in',
    notes: 'Personal profiles only. Company Pages are not supported. LinkedIn sign-ins last 60 days, then the account is reconnected.',
  },
  {
    id: 'x', name: 'X', minPlan: 'pro', charLimit: 280,
    text: true, maxImages: 4, video: true, threads: true, analytics: false, inbox: false,
    connect: 'X sign-in',
    notes: 'X charges for every post made through its API, so the monthly X allowance comes with Pro and Agency. One-time X Booster packs add posts on any plan, which is also how a Free account posts to X.',
  },
  {
    id: 'bluesky', name: 'Bluesky', minPlan: 'free', charLimit: 300,
    text: true, maxImages: 4, video: true, threads: true, analytics: true, inbox: true,
    connect: 'app password',
    notes: 'Likes, reposts and replies sync into Analytics.',
  },
  {
    id: 'discord', name: 'Discord', minPlan: 'free', charLimit: 2000,
    text: true, maxImages: 10, video: true, threads: false, analytics: false, inbox: true,
    connect: 'the SocialMate bot, added to a server you manage',
    notes: 'Posts to the channel you pick, with up to 10 attached files. Discord takes uploads of up to 20 MB on servers without boosts, so a larger video is refused.',
  },
  {
    id: 'telegram', name: 'Telegram', minPlan: 'free', charLimit: 4096,
    text: true, maxImages: 10, video: true, threads: false, analytics: false, inbox: true,
    connect: 'a bot you create with @BotFather',
    notes: 'Channels and groups. Telegram fits 1,024 characters under a photo or video, so longer text follows the file as its own message.',
  },
  {
    id: 'mastodon', name: 'Mastodon', minPlan: 'free', charLimit: 500,
    text: true, maxImages: 4, video: true, threads: true, analytics: true, inbox: true,
    connect: 'sign-in on your own instance',
    notes: 'Any instance. Favourites, boosts and replies sync into Analytics.',
  },
]

export const LIVE_PLATFORM_NAMES: string[] = PLATFORMS.map(p => p.name)
export const FREE_PLATFORM_NAMES: string[] = PLATFORMS.filter(p => p.minPlan === 'free').map(p => p.name)
export const PAID_ONLY_PLATFORM_NAMES: string[] = PLATFORMS.filter(p => p.minPlan !== 'free').map(p => p.name)

/** Platforms people ask about that SocialMate cannot post to, and why. */
export const UNAVAILABLE_PLATFORMS: { name: string; why: string }[] = [
  { name: 'Instagram', why: "needs Meta's app review, which SocialMate has not passed yet" },
  { name: 'Facebook', why: "needs Meta's app review, which SocialMate has not passed yet" },
  { name: 'Threads', why: "needs Meta's app review, which SocialMate has not passed yet" },
  { name: 'Pinterest', why: "Pinterest declined SocialMate's application" },
  { name: 'Reddit', why: "Reddit declined SocialMate's application" },
]

export const UNAVAILABLE_PLATFORM_NAMES: string[] = UNAVAILABLE_PLATFORMS.map(p => p.name)

/**
 * The only platforms a "coming soon" may name: each waits on that platform's
 * own approval (Meta's app review). Pinterest and Reddit
 * declined SocialMate's applications, so they are never on it. Eleven /for
 * pages kept their own copies of this list until Nov 27, 2026, and they still
 * named Pinterest after it declined, LinkedIn six months after it went live,
 * and Kick, which nothing supports.
 */
export const SOON_PLATFORMS: { name: string; icon: string }[] = [
  { name: 'Instagram', icon: 'instagram' },
  { name: 'Facebook',  icon: 'facebook' },
  { name: 'Threads',   icon: 'threads' },
]
export const SOON_PLATFORM_NAMES: string[] = SOON_PLATFORMS.map(p => p.name)
export const DECLINED_PLATFORM_NAMES: string[] = ['Pinterest', 'Reddit']

// ─── AI tools ───────────────────────────────────────────────────────────────

export interface AiToolFacts {
  name: string
  /** AI credits per use. */
  credits: number
  /** One plain sentence: what you get back. */
  what: string
  where: string
  minPlan: PlanTier
}

/**
 * Every AI tool a customer can run, with what the route actually charges
 * (app/api/ai/route.ts, app/api/ai/*, lib/ai-tool-costs.ts).
 */
export const AI_TOOLS: AiToolFacts[] = [
  { name: 'Caption', credits: 5, what: 'Writes the full post from your topic', where: 'Compose', minPlan: 'free' },
  { name: 'Rewrite', credits: 5, what: 'Rewrites the post you have to be punchier', where: 'Compose', minPlan: 'free' },
  { name: 'Hook', credits: 5, what: 'Gives 3 opening lines to start a post with', where: 'Compose', minPlan: 'free' },
  { name: 'Thread', credits: 10, what: 'Turns one idea into a numbered thread', where: 'Compose', minPlan: 'free' },
  { name: 'Repurpose', credits: 10, what: 'Reshapes long content into another format', where: 'Compose', minPlan: 'free' },
  { name: 'Hashtags', credits: 5, what: 'Suggests hashtags for the post and its platforms', where: 'Compose', minPlan: 'free' },
  { name: 'Post Score', credits: 5, what: 'Scores a draft out of 100 with what to fix', where: 'Compose', minPlan: 'pro' },
  { name: 'Bio Writer', credits: 5, what: 'Writes a profile bio', where: '/ai-features/bio-writer', minPlan: 'free' },
  { name: 'Profile Optimizer', credits: 5, what: 'Suggests improvements to a platform profile', where: '/ai-features/profile-optimizer', minPlan: 'free' },
  { name: 'TikTok Script', credits: 5, what: 'Writes a hook, body and call to action for a video', where: '/ai-features/tiktok-script', minPlan: 'free' },
  { name: 'Content Calendar', credits: 5, what: 'Plans 30 days of post ideas, each with a theme and an opening line', where: '/ai-features/content-calendar', minPlan: 'free' },
  { name: 'Content Gaps', credits: 10, what: 'Lists topics in your niche you have not covered', where: '/content-gap', minPlan: 'free' },
  { name: 'SM-Pulse', credits: 20, what: 'Scans what is trending in your niche', where: '/sm-pulse', minPlan: 'free' },
  { name: 'SM-Radar', credits: 20, what: 'Reports content gaps, formats and timing for your niche', where: '/sm-radar', minPlan: 'free' },
  { name: 'Campaign rewording', credits: 2, what: 'Writes 6 versions of each campaign message (charged per message, once)', where: 'Campaigns', minPlan: 'free' },
]

// ─── Features ───────────────────────────────────────────────────────────────

export type FeatureStatus = 'live' | 'beta' | 'planned'

export interface FeatureFacts {
  name: string
  what: string
  status: FeatureStatus
  /** Where it lives. A public URL when there is one, else the in-app path. */
  href: string
  minPlan: PlanTier
  /** Why it is beta, when it is. */
  note?: string
}

export const FEATURES: FeatureFacts[] = [
  // Scheduling
  { name: 'Compose', what: 'Write one post and send it to several platforms, now or later, with per-platform previews and character counts', status: 'live', href: '/compose', minPlan: 'free' },
  { name: 'Schedule (calendar and list) and Drafts', what: 'See, move, retry and edit everything scheduled, by month, week or list, TikTok posts included', status: 'live', href: '/calendar', minPlan: 'free' },
  { name: 'Bulk scheduler', what: 'Schedule many posts at once, typed in or imported from a CSV file, each checked against its platform character limit', status: 'live', href: '/bulk-scheduler', minPlan: 'free' },
  { name: 'Video Studio', what: 'Trim a video, record your voice over it, add pictures and text, then post or schedule it to TikTok and YouTube Shorts; with no video, start from a few words, photos or a long recording', status: 'live', href: '/tiktok/studio', minPlan: 'free' },
  { name: 'Campaigns', what: 'Write a set of messages once and have them post in rotation on the days and times you choose', status: 'live', href: '/campaigns', minPlan: 'free' },
  { name: 'Recurring and evergreen posts', what: 'Repeat a post on a schedule, or requeue evergreen posts', status: 'live', href: '/evergreen', minPlan: 'free' },
  { name: 'RSS import', what: 'Turn items from an RSS or Atom feed into drafts', status: 'live', href: '/rss-import', minPlan: 'free' },
  { name: 'Smart Queue', what: 'Fills open slots with your drafts at the usual best hours for each platform', status: 'live', href: '/queue', minPlan: 'pro' },
  { name: 'Media library', what: 'Upload images and videos once and reuse them', status: 'live', href: '/media', minPlan: 'free' },
  { name: 'Words to video', what: 'Type a few lines and get a vertical video: bold words on color, words over your own photos, or Tomo saying them, with 20 music tracks SocialMate made or your own; made in the browser with no upload and no watermark, then posted from Video Studio', status: 'live', href: '/clips?tab=words', minPlan: 'free' },
  { name: 'Clip maker', what: 'Open a stream, podcast or long video and get its best moments as vertical clips with word by word captions, made in the browser with no upload and no watermark, then posted one after another from Video Studio; free with an account', status: 'live', href: '/clips', minPlan: 'free' },
  { name: 'Catch live', what: 'Watch up to 10 Twitch chats from an open browser tab and make a Twitch clip, on your own account, the moment one goes off (up to 100 clips a day); or only mark the moments and add them to a recording afterwards', status: 'live', href: '/clips', minPlan: 'free' },
  { name: 'Clips', what: 'Browse your Twitch clips and YouTube videos and schedule a post about one', status: 'live', href: '/clips', minPlan: 'free' },
  // Team
  { name: 'Team seats and roles', what: 'Invite people as Admin, Editor, Viewer or Client', status: 'live', href: '/team', minPlan: 'free' },
  { name: 'Approvals', what: 'Editors and clients submit posts; an owner or admin approves them', status: 'live', href: '/approvals', minPlan: 'pro' },
  { name: 'Client workspaces', what: 'A separate workspace, accounts and queue per client', status: 'live', href: '/workspaces', minPlan: 'pro' },
  { name: 'Instagram reminders', what: 'SocialMate does not post to Instagram for you yet, so it reminds you: plan the post next to the others, and at its time it pings your phone with the caption and the picture ready, and you post it in Instagram yourself', status: 'live', href: '/compose', minPlan: 'free' },
  { name: 'Client pages', what: 'One private link per client workspace where the client connects their own LinkedIn, X, TikTok, YouTube or Bluesky and approves posts or asks for a change, with no SocialMate account and no password shared; connected by you: Discord, Telegram and Mastodon', status: 'live', href: '/workspaces', minPlan: 'pro' },
  // Insight
  { name: 'Analytics', what: 'What you posted, where and when, with likes, reposts and replies from Bluesky and Mastodon, and a month as a spreadsheet; Agency adds a PDF report to hand a client', status: 'live', href: '/analytics', minPlan: 'free' },
  { name: 'Best times', what: 'A heatmap of when your own posts go out, beside the usual best times for each platform', status: 'live', href: '/best-times', minPlan: 'free' },
  { name: 'Inbox', what: 'Bluesky and Mastodon mentions, Telegram and Discord messages in one feed, with replies for Bluesky and Mastodon', status: 'live', href: '/inbox', minPlan: 'free' },
  { name: 'Competitor tracking', what: 'Follow up to 3 public accounts and see what they post', status: 'live', href: '/competitor-tracking', minPlan: 'free' },
  // Creator tools
  { name: 'SIGIL link in bio', what: 'A link-in-bio page with click counts', status: 'live', href: '/link-in-bio', minPlan: 'free' },
  { name: 'Link shortener', what: 'Short links on socialmate.studio/go with click counts', status: 'live', href: '/links', minPlan: 'free' },
  { name: 'Free tools', what: 'Character counter, thread splitter, UTM builder, LinkedIn formatter, Discord timestamps and a Bluesky domain helper. Free with an account', status: 'live', href: '/tools', minPlan: 'free' },
  { name: 'SOMA', what: 'Reads a master document and your voice profile, then drafts or schedules a week of posts', status: 'live', href: '/soma', minPlan: 'pro' },
  { name: 'AI agents', what: 'Eight scheduled helpers: newsletter, client report, repurpose, caption, trend scout, growth scout, inbox replies and email outreach drafts', status: 'live', href: '/agents', minPlan: 'pro' },
  { name: 'HERMES', what: 'Cold outreach campaigns by email, Bluesky and Mastodon, sold as an add-on', status: 'live', href: '/hermes', minPlan: 'free' },
  { name: 'Go-live alerts', what: 'Posts your alert when your Twitch stream starts', status: 'beta', href: '/for/streamers', minPlan: 'free', note: 'Built and tested; not yet run by a streamer outside the team.' },
  { name: 'Creator Hub', what: 'Tips, paid posts and fan subscriptions through your own Stripe account', status: 'beta', href: '/monetize', minPlan: 'pro', note: 'No live payment has been taken yet.' },
  { name: 'Android app', what: 'The web app in a Google Play wrapper', status: 'beta', href: '/signup', minPlan: 'free', note: 'Closed testing on Google Play.' },
]

// ─── Sentences other files should not retype ────────────────────────────────

/** "TikTok, LinkedIn, X, Bluesky, Discord, Telegram and Mastodon" */
export function listWords(items: readonly string[], conjunction = 'and'): string {
  if (items.length <= 1) return items.join('')
  return `${items.slice(0, -1).join(', ')} ${conjunction} ${items[items.length - 1]}`
}

export function usd(amount: number): string {
  return Number.isInteger(amount) ? `$${amount}` : `$${amount.toFixed(2)}`
}

/** "$8/month or $80/year" */
export function priceLine(tier: PaidTier): string {
  return `${usd(PLANS[tier].monthly)}/month or ${usd(PLANS[tier].annual)}/year`
}

/** One line per plan, for llms.txt, emails and anywhere a plan is summarized. */
export function planLine(tier: PlanTier): string {
  const p = PLANS[tier]
  const price = tier === 'free' ? '$0' : priceLine(tier)
  const workspaces = p.clientWorkspaces === 0
    ? 'no client workspaces'
    : `${p.clientWorkspaces} client workspace${p.clientWorkspaces === 1 ? '' : 's'}`
  return `${p.name} (${price}): ${p.postsPerMonth.toLocaleString('en-US')} posts a month, ${p.aiCreditsPerMonth.toLocaleString('en-US')} AI credits a month, ${p.aiVideoEditsPerMonth ? `${p.aiVideoEditsPerMonth} AI video edits a month, ` : ''}${p.seats} seats, ${p.accountsPerPlatform} account${p.accountsPerPlatform === 1 ? '' : 's'} per platform, ${workspaces}, ${p.analyticsDays} days of analytics, ${p.storageGb} GB of media`
}

export const SENTENCES = {
  platforms: `SocialMate posts to ${listWords(LIVE_PLATFORM_NAMES)}.`,
  /** Under the sign-up headline, so nobody finds out after making an account (Joshua, Jan 1, 2027). */
  signupNote: `Free plan, no card, about a minute. ${listWords(SOON_PLATFORM_NAMES)} aren't open yet.`,
  freePlatforms: `The free plan covers ${listWords(FREE_PLATFORM_NAMES)}. ${listWords(PAID_ONLY_PLATFORM_NAMES)} needs Pro or Agency, because X charges for every post made through its API.`,
  notAvailable: `SocialMate does not post to ${listWords(UNAVAILABLE_PLATFORM_NAMES, 'or')}.`,
  soon: `${listWords(SOON_PLATFORM_NAMES)} come next, once Meta approves SocialMate. ${listWords(DECLINED_PLATFORM_NAMES)} declined SocialMate's applications.`,
  free: `Free: ${PLANS.free.postsPerMonth} posts and ${PLANS.free.aiCreditsPerMonth} AI credits a month, ${PLANS.free.seats} seats, no credit card.`,
  metaDescription: `Schedule posts to ${listWords(LIVE_PLATFORM_NAMES)}. Free plan with ${PLANS.free.postsPerMonth} posts a month and ${AI_TOOLS.length} AI tools. No credit card required.`,
} as const
