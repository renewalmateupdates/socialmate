import type { Metadata } from 'next'
import Link from 'next/link'
import PublicFooter from '@/components/PublicFooter'
import {
  ArrowUp, Beer, Bell, Bird, BarChart3, Bot, BookOpen, Brain, Briefcase,
  Building2, CalendarClock, CalendarDays, Camera, CheckCircle2,
  ClipboardList, Clock, Diamond, DollarSign, Eye, Feather, Film, Flame,
  FolderOpen, Globe, Globe2, Hexagon, Image as ImageIcon, Keyboard,
  Landmark, Link2, Mail, Mailbox, Megaphone, Package, Palette, PenLine,
  Pin, Plane, Radio, RefreshCw, Repeat, Send, Share2, Shield, Smartphone,
  Sprout, Swords, Trophy, Wrench,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs Everyone — 56+ Competitor Comparisons (2026)',
  description: 'How SocialMate compares to Hootsuite, Buffer, Canva, SocialOomph and 55+ more scheduling tools: features and prices side by side. Free plan, no card needed.',
  openGraph: {
    title:       'SocialMate vs Every Competitor (2026)',
    description: 'Honest, detailed comparisons: SocialMate vs Buffer, Hootsuite, Taplio, Shield App, Canva, PostPickr, SocialOomph, eClincher, and 51+ more. See who wins on price, platforms, and features.',
    url:         'https://socialmate.studio/vs',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs' },
}

const COMPARISONS = [
  {
    slug:        'hootsuite',
    name:        'Hootsuite',
    icon:       Bird,
    headline:    'Hootsuite starts at $99/month',
    angle:       'No free plan. Prices have tripled since 2023. SocialMate gives you bulk scheduling and multi-platform posting for $0.',
    tag:         'Most expensive',
    tagColor:    'bg-alert/10 text-alert',
  },
  {
    slug:        'buffer',
    name:        'Buffer',
    icon:       Package,
    headline:    'Buffer bills $6 a month for every account',
    angle:       "Buffer prices each channel separately and doesn't post to Discord or Telegram. Its free plan holds 10 queued posts per channel on 3 channels.",
    tag:         'Priced per channel',
    tagColor:    'bg-amber/10 text-amber',
  },
  {
    slug:        'later',
    name:        'Later',
    icon:       Camera,
    headline:    "Later's free plan is Instagram-only",
    angle:       'Later was built for Instagram and TikTok. If you post on Bluesky, Discord, Telegram, or Mastodon — Later is useless.',
    tag:         'Instagram-only focus',
    tagColor:    'bg-raised text-ink-muted',
  },
  {
    slug:        'sendible',
    name:        'Sendible',
    icon:       Radio,
    headline:    'Sendible starts at $29/month — no free plan',
    angle:       'Built for agencies, priced for agencies. Solo creators and small teams pay for features they\'ll never use.',
    tag:         'Agency-priced',
    tagColor:    'bg-violet/10 text-violet',
  },
  {
    slug:        'metricool',
    name:        'Metricool',
    icon:       BarChart3,
    headline:    'Metricool free plan caps at 50 posts/month',
    angle:       'Hit 50 posts and you stop. Per-brand pricing means costs multiply fast if you manage multiple clients or projects.',
    tag:         'Post-limit free plan',
    tagColor:    'bg-amber/10 text-amber',
  },
  {
    slug:        'publer',
    name:        'Publer',
    icon:       Send,
    headline:    'Publer free plan: 3 accounts, 10 posts each',
    angle:       'Publer looks affordable until you add accounts. Features like AI assist and bulk upload are paywalled.',
    tag:         'Account-capped',
    tagColor:    'bg-raised text-ink-muted',
  },
  {
    slug:        'planable',
    name:        'Planable',
    icon:       FolderOpen,
    headline:    'Planable free plan: 50 posts total — lifetime',
    angle:       "Not 50 posts per month. 50 posts ever. Once you hit the limit, you're done unless you pay $33/month.",
    tag:         'Lifetime post cap',
    tagColor:    'bg-alert/10 text-alert',
  },
  {
    slug:        'sprout-social',
    name:        'Sprout Social',
    icon:       Sprout,
    headline:    'Sprout Social starts at $249/month',
    angle:       'The most expensive tool in the space by far. 5 social profiles for $249/mo. Built for enterprise, priced for enterprise.',
    tag:         'Enterprise pricing',
    tagColor:    'bg-alert/10 text-alert',
  },
  {
    slug:        'socialpilot',
    name:        'SocialPilot',
    icon:       Plane,
    headline:    'SocialPilot has no free plan at all',
    angle:       "$25.50/month minimum, billed annually. No way to try it before paying. Heavy Instagram/Facebook focus — Bluesky and Discord aren't supported.",
    tag:         'No free tier',
    tagColor:    'bg-amber/10 text-amber',
  },
  {
    slug:        'zoho-social',
    name:        'Zoho Social',
    icon:       Diamond,
    headline:    'Zoho Social is a Zoho ecosystem product',
    angle:       'Powerful if you already use Zoho CRM. Overkill — and confusing — if you just want to schedule posts.',
    tag:         'CRM-first tool',
    tagColor:    'bg-raised text-ink-muted',
  },
  {
    slug:        'loomly',
    name:        'Loomly',
    icon:       CalendarDays,
    headline:    'Loomly starts at $32/month — no free plan',
    angle:       'Per-workspace pricing means your costs multiply fast. SocialMate gives you multi-brand management for free.',
    tag:         'Per-workspace pricing',
    tagColor:    'bg-amber/10 text-amber',
  },
  {
    slug:        'coschedule',
    name:        'CoSchedule',
    icon:       CalendarClock,
    headline:    "CoSchedule free plan can't auto-publish",
    angle:       "Free tier requires you to manually click publish every time. If you want actual scheduling, you're paying from day one.",
    tag:         'No free auto-publish',
    tagColor:    'bg-alert/10 text-alert',
  },
  {
    slug:        'meetedgar',
    name:        'MeetEdgar',
    icon:       RefreshCw,
    headline:    'MeetEdgar charges $29/month for evergreen recycling',
    angle:       "MeetEdgar's main selling point — content recycling — is free on SocialMate. And we support Bluesky, Discord, and Mastodon too.",
    tag:         'Recycling not worth $29',
    tagColor:    'bg-violet/10 text-violet',
  },
  {
    slug:        'iconosquare',
    name:        'Iconosquare',
    icon:       Camera,
    headline:    'Iconosquare starts at $49/month — analytics-first, not scheduling-first',
    angle:       "Iconosquare is an analytics tool that added scheduling, not the other way around. You're paying for data you probably don't need yet.",
    tag:         'Analytics-first, expensive',
    tagColor:    'bg-raised text-ink-muted',
  },
  {
    slug:        'tailwind-social',
    name:        'Tailwind',
    icon:       Pin,
    headline:    "Tailwind's free plan is limited to 20 posts/month",
    angle:       "Tailwind was built for Pinterest and Instagram. If you're on Bluesky, Discord, Mastodon, or Telegram — Tailwind doesn't support them at all.",
    tag:         'Pinterest/Instagram only',
    tagColor:    'bg-raised text-ink-muted',
  },
  {
    slug:        'crowdfire',
    name:        'Crowdfire',
    icon:       Flame,
    headline:    "Crowdfire free plan: 3 accounts, 10 scheduled posts total",
    angle:       "Crowdfire's free tier is practically unusable for real scheduling. And most of the differentiating features — curated content, advanced analytics — require paid plans.",
    tag:         'Minimal free tier',
    tagColor:    'bg-amber/10 text-amber',
  },
  {
    slug:        'pallyy',
    name:        'Pallyy',
    icon:       Palette,
    headline:    "Pallyy free plan: 1 social group, 15 scheduled posts/month",
    angle:       "Pallyy's UI looks great but the free plan barely lets you get started. Heavy Instagram/TikTok focus means Bluesky, Discord, and Mastodon users get nothing.",
    tag:         'Visual-first, limited free',
    tagColor:    'bg-violet/10 text-violet',
  },
  {
    slug:        'agorapulse',
    name:        'Agorapulse',
    icon:       Mailbox,
    headline:    'Agorapulse starts at $49/month — no free plan',
    angle:       'Built for agencies with heavy team workflows most solo creators never need. SocialMate gives you everything for free without the agency markup.',
    tag:         'Agency-focused, no free plan',
    tagColor:    'bg-violet/10 text-violet',
  },
  {
    slug:        'sprinklr',
    name:        'Sprinklr',
    icon:       Building2,
    headline:    'Sprinklr starts at $299+/month — enterprise only',
    angle:       'Built for Fortune 500 companies with dedicated social teams. Requires a demo just to get a price. SocialMate is free, self-serve, and ready in minutes.',
    tag:         'Enterprise-only',
    tagColor:    'bg-alert/10 text-alert',
  },
  {
    slug:        'socialbee',
    name:        'SocialBee',
    icon:       Hexagon,
    headline:    'SocialBee starts at $29/month — no free plan',
    angle:       "Content categories are useful but paywalled. AI tools locked to higher tiers. SocialMate gives you categories, recycling, and 15+ AI tools for $0.",
    tag:         'Paywalled features',
    tagColor:    'bg-amber/10 text-amber',
  },
  {
    slug:        'contentstudio',
    name:        'ContentStudio',
    icon:       PenLine,
    headline:    'ContentStudio starts at $25/month — no free plan',
    angle:       'Complex UI with a steep learning curve and no free tier. SocialMate is ready in minutes with a clean interface and no monthly fee to get started.',
    tag:         'Complex UI, no free plan',
    tagColor:    'bg-amber/10 text-amber',
  },
  {
    slug:        'missinglettr',
    name:        'Missinglettr',
    icon:       Mail,
    headline:    'Missinglettr charges $19/month — no free plan',
    angle:       'Auto-campaign drip posts are clever but cost $19/month minimum. SocialMate gives you evergreen recycling and scheduling for free.',
    tag:         'Auto-campaigns, no free tier',
    tagColor:    'bg-raised text-ink-muted',
  },
  {
    slug:        'postplanner',
    name:        'Post Planner',
    icon:       ClipboardList,
    headline:    "Post Planner free plan: 10 posts/month — nearly useless",
    angle:       "10 posts per month is not a real social media strategy. SocialMate's free plan allows 250 posts a month — an actual usable amount.",
    tag:         '10-post free plan cap',
    tagColor:    'bg-amber/10 text-amber',
  },
  {
    slug:        'recurpost',
    name:        'RecurPost',
    icon:       Repeat,
    headline:    'RecurPost free plan: 3 accounts, 100 posts lifetime',
    angle:       "Not 100 posts per month — 100 posts ever. Use them up and you're done unless you pay $25/month. SocialMate has no lifetime post cap.",
    tag:         'Lifetime post cap',
    tagColor:    'bg-alert/10 text-alert',
  },
  {
    slug:        'nuelink',
    name:        'Nuelink',
    icon:       Link2,
    headline:    'Nuelink starts at $15/month — no free plan at all',
    angle:       'Clean UI and bulk scheduling, but only a 7-day trial before you pay. SocialMate gives you the same core features plus 15+ AI tools for free.',
    tag:         'No free plan',
    tagColor:    'bg-raised text-ink-muted',
  },
  {
    slug:        'fedica',
    name:        'Fedica',
    icon:       Feather,
    headline:    'Fedica is a Twitter/X-only analytics tool — $15/month',
    angle:       "If you post on Bluesky, Discord, Instagram, or Mastodon — Fedica can't help. SocialMate supports 8 platforms with full scheduling and analytics, free on 7 of them.",
    tag:         'Twitter/X only',
    tagColor:    'bg-raised text-ink-muted',
  },
  {
    slug:        'statusbrew',
    name:        'Statusbrew',
    icon:       Beer,
    headline:    'Statusbrew starts at $69/month — no free plan',
    angle:       'Enterprise-focused with a unified inbox and team workflows. $69/month for one user with no free plan. SocialMate is free forever for small teams.',
    tag:         'Enterprise pricing',
    tagColor:    'bg-alert/10 text-alert',
  },
  {
    slug:        'canva',
    name:        'Canva',
    icon:       Palette,
    headline:    "Canva is a design tool — scheduling is bolt-on at $15/month",
    angle:       "Canva Pro is $15/month for design features and basic scheduling. No Discord, Telegram, or Bluesky. No autonomous AI content. SocialMate Pro is $8/month and purpose-built for scheduling.",
    tag:         'Design tool, not scheduler',
    tagColor:    'bg-raised text-ink-muted',
  },
  {
    slug:        'plann',
    name:        'Plann',
    icon:       ImageIcon,
    headline:    "Plann is Instagram-centric at $13/month",
    angle:       "Built around Instagram feed aesthetics. No Discord, Telegram, Bluesky, or TikTok. No autonomous AI content system. SocialMate covers 8 platforms for less.",
    tag:         'Instagram-only focus',
    tagColor:    'bg-raised text-ink-muted',
  },
  {
    slug:        'social-champ',
    name:        'Social Champ',
    icon:       Trophy,
    headline:    "Social Champ starts at $29/month — 6x more than SocialMate Pro",
    angle:       "Budget Buffer alternative but still $29/month. No Discord, Telegram, or Bluesky. SocialMate Pro is $8/month with more platforms, SOMA, and 15 AI tools.",
    tag:         'Overpriced for what it offers',
    tagColor:    'bg-amber/10 text-amber',
  },
  {
    slug:        'ripl',
    name:        'Ripl',
    icon:       Film,
    headline:    "Ripl is a video creator — not a real scheduling platform ($15/month)",
    angle:       "Ripl makes animated videos. No bulk scheduling, no Discord/Telegram/Bluesky, no AI content system. SocialMate is purpose-built for scheduling and starts free.",
    tag:         'Video creator, not scheduler',
    tagColor:    'bg-violet/10 text-violet',
  },
  {
    slug:        'preview-app',
    name:        'Preview App',
    icon:       Eye,
    headline:    "Preview App: Instagram/Pinterest only, $8/month",
    angle:       "Instagram and Pinterest planning only. No TikTok, Discord, Telegram, Bluesky, or X. No AI content tools. SocialMate covers 8 platforms, 7 of them free.",
    tag:         'Instagram/Pinterest only',
    tagColor:    'bg-alert/10 text-alert',
  },
  {
    slug:        'gain-app',
    name:        'Gain',
    icon:       CheckCircle2,
    headline:    "Gain charges $99/month for client approvals SocialMate includes free",
    angle:       "Gain is an approval workflow tool at $99/month. SocialMate has full client approval workflows built in on the free plan — plus 8 platforms (7 free, X on Pro) and 15 AI tools.",
    tag:         '$99/mo for what we give free',
    tagColor:    'bg-alert/10 text-alert',
  },
  {
    slug:        'kontentino',
    name:        'Kontentino',
    icon:       Building2,
    headline:    "Kontentino: $99/month enterprise tool — SocialMate Agency is $29",
    angle:       "Enterprise collaboration tool at $99/month with no Discord, Telegram, or Bluesky. SocialMate Agency is $29/month with 5x more platform coverage and 15 AI tools.",
    tag:         '5x more expensive',
    tagColor:    'bg-alert/10 text-alert',
  },
  {
    slug:        'unum',
    name:        'Unum',
    icon:       Smartphone,
    headline:    "Unum is Instagram visual planning — no Discord, Telegram, or Bluesky",
    angle:       "Instagram/TikTok/X visual planner at $8/month. No community platforms, no AI content system, no autonomous content. SocialMate covers 8 platforms, 7 of them free.",
    tag:         'Instagram-first, limited',
    tagColor:    'bg-raised text-ink-muted',
  },
  {
    slug:        'taplio',
    name:        'Taplio',
    icon:       Briefcase,
    headline:    'Taplio charges $39/month for LinkedIn-only scheduling',
    angle:       "A single-platform tool at $39/month. SocialMate schedules LinkedIn plus 7 other platforms — Bluesky, X (on Pro), TikTok, YouTube, Discord, Telegram, and Mastodon — starting free.",
    tag:         'LinkedIn-only, $39/month',
    tagColor:    'bg-raised text-ink-muted',
  },
  {
    slug:        'shield-app',
    name:        'Shield App',
    icon:       Shield,
    headline:    "Shield App tracks LinkedIn analytics — but can't schedule posts",
    angle:       "Analytics-only tool at $8+/month. You still need a separate scheduler. SocialMate does both — LinkedIn scheduling and analytics — free to start.",
    tag:         'Analytics only, no scheduling',
    tagColor:    'bg-raised text-ink-muted',
  },
  {
    slug:        'storychief',
    name:        'StoryChief',
    icon:       BookOpen,
    headline:    'StoryChief charges $99/month — a content platform, not a social scheduler',
    angle:       'Built for content teams producing blog posts and campaigns. No Discord, Telegram, or Bluesky. No autonomous AI content. SocialMate is $8/month for 8 platforms and 15+ AI tools.',
    tag:         'Content platform, high price',
    tagColor:    'bg-amber/10 text-amber',
  },
  {
    slug:        'oneup',
    name:        'OneUp',
    icon:       ArrowUp,
    headline:    "OneUp is $18/month with no AI tools and no Discord or Telegram",
    angle:       'Basic scheduling at $18/month with no free plan. No AI writing, no Discord, no Telegram, no Bluesky. SocialMate Pro has 15+ AI tools and 8 platforms for $8/month.',
    tag:         'No AI, limited platforms',
    tagColor:    'bg-amber/10 text-amber',
  },
  {
    slug:        'brand24',
    name:        'Brand24',
    icon:       Radio,
    headline:    "Brand24 charges $79/month for monitoring — it can't schedule posts",
    angle:       "Social listening-only tool at $79/month. No post scheduling, no AI writing, no Discord/Telegram. SocialMate schedules, monitors, and creates content across 8 platforms (7 free, X on Pro) — starting free.",
    tag:         'Monitoring only, no scheduling',
    tagColor:    'bg-alert/10 text-alert',
  },
  {
    slug:        'post-beyond',
    name:        'PostBeyond',
    icon:       Megaphone,
    headline:    'PostBeyond is $1,000+/month employee advocacy — not a general scheduler',
    angle:       "Enterprise employee advocacy platform that requires a procurement process. SocialMate is self-serve, free to start, and built for individual creators and small teams — not corporate advocacy programs.",
    tag:         'Enterprise advocacy only',
    tagColor:    'bg-alert/10 text-alert',
  },
  {
    slug:        'combin',
    name:        'Combin',
    icon:       Camera,
    headline:    "Combin is Instagram-only — no scheduling for any other platform",
    angle:       "Instagram growth tool at $15/month. Cannot schedule to Bluesky, Discord, Telegram, TikTok, LinkedIn, or X. SocialMate covers 8 platforms (7 free, X on Pro) with 15+ AI tools — starting free.",
    tag:         'Instagram-only, single platform',
    tagColor:    'bg-raised text-ink-muted',
  },
  {
    slug:        'keystroke',
    name:        'Keystroke',
    icon:       Keyboard,
    headline:    "Keystroke is a LinkedIn-only scheduler at $29/month",
    angle:       "LinkedIn-focused scheduling tool with basic AI. No Discord, Telegram, Bluesky, TikTok, or Mastodon. SocialMate covers LinkedIn plus 7 other platforms — starting free.",
    tag:         'LinkedIn-only, $29/month',
    tagColor:    'bg-raised text-ink-muted',
  },
  {
    slug:        'mention',
    name:        'Mention',
    icon:       Bell,
    headline:    "Mention charges $41/month for listening — it cannot publish posts",
    angle:       "$41/month for social listening with no scheduling, no AI writing, and no Discord/Telegram. SocialMate schedules, monitors, and creates content across 8 platforms (7 free, X on Pro) — starting free.",
    tag:         'Monitoring only, no publishing',
    tagColor:    'bg-amber/10 text-amber',
  },
  {
    slug:        'emplifi',
    name:        'Emplifi',
    icon:       Building2,
    headline:    "Emplifi is $200+/month enterprise — no Discord, Telegram, or free plan",
    angle:       "Enterprise social platform formerly Socialbakers. $200+/month, no self-serve. No Discord or Telegram. SocialMate is free for creators on 7 platforms (X needs Pro), with 15+ AI tools built in.",
    tag:         'Enterprise only, $200+/month',
    tagColor:    'bg-alert/10 text-alert',
  },
  {
    slug:        'postoplan',
    name:        'Postoplan',
    icon:       ClipboardList,
    headline:    "Postoplan is $19/month with no AI and a 1-account free plan",
    angle:       "Basic scheduler with a free plan limited to one account. No AI writing, no Discord, Telegram, or Bluesky. SocialMate Pro has 15+ AI tools and 8 platforms for $8/month.",
    tag:         'No AI, 1-account free limit',
    tagColor:    'bg-amber/10 text-amber',
  },
  {
    slug:        'social-report',
    name:        'Social Report',
    icon:       BarChart3,
    headline:    "Social Report is $49/month — no AI tools and no Discord or Telegram",
    angle:       "Strong analytics but no AI writing and no Discord, Telegram, or Bluesky support. Starts at $49/month with a 30-day trial. SocialMate has 15+ AI tools and 8 platforms (7 free, X on Pro) — starting free.",
    tag:         'Analytics-strong, AI-absent',
    tagColor:    'bg-raised text-ink-muted',
  },
  {
    slug:        'khoros',
    name:        'Khoros',
    icon:       Landmark,
    headline:    "Khoros is $500+/month enterprise — requires a demo and a signed contract",
    angle:       "Enterprise community + social management platform at $500+/month. Demo required, no self-serve. No Discord, Telegram, or Bluesky. SocialMate starts free on 7 platforms (X needs Pro); SOMA comes with Pro.",
    tag:         'Enterprise, $500+/month',
    tagColor:    'bg-alert/10 text-alert',
  },
  {
    slug:        'talkwalker',
    name:        'Talkwalker',
    icon:       Eye,
    headline:    "Talkwalker is $9,600+/year — enterprise listening with zero scheduling",
    angle:       "Billion-source social listening at enterprise prices. No post scheduling, no AI content tools, no Discord or Telegram support. SocialMate schedules, monitors, and creates — starting free.",
    tag:         'Listening only, $9,600+/year',
    tagColor:    'bg-alert/10 text-alert',
  },
  {
    slug:        'feedhive',
    name:        'FeedHive',
    icon:       Hexagon,
    headline:    "FeedHive starts at $19/month — no free plan, no Discord or Telegram",
    angle:       "AI-assisted scheduling with no Discord, Telegram, Bluesky, or TikTok support. No free plan either. SocialMate covers 8 platforms (7 free, X on Pro) with 15+ AI tools and SOMA on Pro, starting free.",
    tag:         'Limited platforms, no free plan',
    tagColor:    'bg-amber/10 text-amber',
  },
  {
    slug:        'socialoomph',
    name:        'SocialOomph',
    icon:       Clock,
    headline:    "SocialOomph is $15/month — no TikTok, LinkedIn, or Discord support",
    angle:       "Old-school queue-based scheduler with no TikTok, LinkedIn, Bluesky, Discord, or Telegram. SocialMate Pro is $8/month and covers all 8 live platforms with 15+ AI tools and SOMA.",
    tag:         'Outdated platform coverage',
    tagColor:    'bg-raised text-ink-muted',
  },
  {
    slug:        'eclincher',
    name:        'eClincher',
    icon:       Wrench,
    headline:    "eClincher charges $65/month for features SocialMate includes free",
    angle:       "Agency-focused tool at $65–$425/month with no Discord, Telegram, Bluesky, or Mastodon. SocialMate is free to start on 7 platforms (X needs Pro), with 15+ AI tools and SOMA built in.",
    tag:         'Agency-priced, missing platforms',
    tagColor:    'bg-alert/10 text-alert',
  },
  {
    slug:        'postpickr',
    name:        'PostPickr',
    icon:       Globe,
    headline:    "PostPickr charges €8/month with no TikTok, Discord, Telegram, or Bluesky",
    angle:       "European-focused scheduler at €8+/month with no free plan and no TikTok, Discord, Telegram, or Bluesky support. SocialMate covers 8 platforms, including all four, and 7 of them are free.",
    tag:         'Missing key platforms, no free plan',
    tagColor:    'bg-amber/10 text-amber',
  },
  // Nov 2026. Facts on each page were checked against the competitor's own
  // pricing page on Nov 11; the page says which.
  {
    slug:        'postiz',
    name:        'Postiz',
    icon:       Wrench,
    headline:    'Postiz is free only if you host it yourself',
    angle:       'Open source and free to self-host, with 30+ channels including Instagram. Hosted plans start at $29/month. SocialMate is hosted and free for 250 posts a month.',
    tag:         'Open source',
    tagColor:    'bg-amber/10 text-amber',
  },
  {
    slug:        'planoly',
    name:        'Planoly',
    icon:       Camera,
    headline:    'Planoly is built for Instagram, from $14/month',
    angle:       'A grid planner with a 10-upload free plan in its app, and X as reminders only. SocialMate posts to X, Bluesky, Discord, Telegram and Mastodon, but not Instagram yet.',
    tag:         'Instagram-first',
    tagColor:    'bg-amber/10 text-amber',
  },
  {
    slug:        'predis-ai',
    name:        'Predis.ai',
    icon:       ImageIcon,
    headline:    'Predis.ai makes visuals, and auto-posts from $40/month',
    angle:       'AI images, carousels and video with no free plan and no auto posting on its $19 plan. SocialMate posts on every plan, free included.',
    tag:         'AI visuals, no free plan',
    tagColor:    'bg-amber/10 text-amber',
  },
  {
    slug:        'ocoya',
    name:        'Ocoya',
    icon:       Palette,
    headline:    'Ocoya starts at $29/month after a card-required trial',
    angle:       'A big AI suite with a design studio and 18+ networks. SocialMate is the scheduler part, free for 250 posts a month, Pro $8.',
    tag:         'AI suite, no free plan',
    tagColor:    'bg-amber/10 text-amber',
  },
  {
    slug:        'repurpose-io',
    name:        'Repurpose.io',
    icon:       Repeat,
    headline:    'Repurpose.io re-posts videos; SocialMate schedules new posts',
    angle:       'Video cross-posting from $35/month. SocialMate schedules text, images and TikTok video to 8 platforms, free on 7 of them.',
    tag:         'Different job',
    tagColor:    'bg-amber/10 text-amber',
  },
  {
    slug:        'mixpost',
    name:        'Mixpost',
    icon:       Package,
    headline:    'Mixpost: free if you run the server, $29/month if not',
    angle:       'Self-hosted Lite posts to 3 networks; Pro is $299 one-time; Cloud starts at $29/month. SocialMate is hosted and free for 250 posts a month.',
    tag:         'Self-hosted',
    tagColor:    'bg-amber/10 text-amber',
  },
  // Nov 12, 2026. Each page says which of the competitor's own pages it was
  // checked against, and when.
  {
    slug:        'post-bridge',
    name:        'Post Bridge',
    icon:       Send,
    headline:    'Post Bridge starts at $39/month after a 7-day trial',
    angle:       'Unlimited posts to 10 platforms including Instagram, but no Discord, Telegram or Mastodon. SocialMate is free for 250 posts a month, Pro $8.',
    tag:         'No free plan',
    tagColor:    'bg-amber/10 text-amber',
  },
  {
    slug:        'blotato',
    name:        'Blotato',
    icon:       Bot,
    headline:    'Blotato starts at $29/month, with a card-required trial',
    angle:       'AI images and video plus 9 platforms including Instagram and YouTube. SocialMate is free to start and adds Discord, Telegram and Mastodon.',
    tag:         'AI visuals, no free plan',
    tagColor:    'bg-amber/10 text-amber',
  },
  {
    slug:        'supergrow',
    name:        'Supergrow',
    icon:       Sprout,
    headline:    'Supergrow is LinkedIn only, from $39/month',
    angle:       'Deep LinkedIn AI with no free plan; Teams is $199/month. SocialMate schedules LinkedIn plus 7 more platforms, free to start.',
    tag:         'LinkedIn only',
    tagColor:    'bg-amber/10 text-amber',
  },
  {
    slug:        'authoredup',
    name:        'AuthoredUp',
    icon:       PenLine,
    headline:    'AuthoredUp is $19.95/month per LinkedIn profile',
    angle:       'A LinkedIn editor that schedules through a Chrome extension. SocialMate schedules LinkedIn and 7 other platforms from the web, free to start.',
    tag:         'LinkedIn only',
    tagColor:    'bg-amber/10 text-amber',
  },
  {
    slug:        'opus-clip',
    name:        'OpusClip',
    icon:       Film,
    headline:    'OpusClip makes clips; posting starts at $15/month',
    angle:       'AI clipping with auto-posting on paid plans. SocialMate has a free clip maker with no watermark, and posts to 7 platforms on the free plan.',
    tag:         'Clipping',
    tagColor:    'bg-amber/10 text-amber',
  },
  {
    slug:        'highlightz',
    name:        'Highlightz',
    icon:       Film,
    headline:    'Highlightz clips streams from its servers; its free plan ends Dec 26, 2026',
    angle:       'Always-on clipping for Twitch and Kick, from $5/month. SocialMate clips recordings and live Twitch chats free in your browser, and posts to TikTok today.',
    tag:         'Clipping',
    tagColor:    'bg-amber/10 text-amber',
  },
]

const SOCIALMATE_WINS: { icon: LucideIcon; text: string }[] = [
  { icon: CheckCircle2, text: 'Genuinely free forever — no credit card, no trial' },
  { icon: Package,      text: 'Bulk scheduler included on the free plan' },
  { icon: Globe2,       text: 'Discord + Telegram — platforms 99% of competitors skip entirely' },
  { icon: Share2,       text: 'Bluesky, Mastodon, TikTok, YouTube, LinkedIn — 8 live platforms total' },
  { icon: DollarSign,   text: 'Flat pricing — Pro $8/mo, Agency $29/mo. No per-brand fees' },
  { icon: Bot,          text: '15 AI tools built in — no add-ons, no extra cost' },
  { icon: Brain,        text: 'SOMA: autonomous AI content system learns your brand voice' },
]

export default function VsIndex() {
  return (
    <div className="dark min-h-dvh bg-panel">
      {/* NAV */}
      <nav className="border-b border-edge px-6 py-4 flex items-center justify-between max-w-5xl mx-auto">
        <Link href="/" className="flex items-center gap-2">
          <img src="/logo.png" alt="SocialMate" className="w-8 h-8 rounded-xl" />
          <span className="text-sm font-extrabold tracking-tight text-ink-high">SocialMate</span>
        </Link>
        <div className="flex items-center gap-4">
          <Link href="/blog" className="text-xs font-semibold text-ink-muted hover:text-ink-high dark:hover:text-ink-high transition-colors">
            Blog
          </Link>
          <Link href="/pricing" className="text-xs font-semibold text-ink-muted hover:text-ink-high dark:hover:text-ink-high transition-colors">
            Pricing
          </Link>
          <Link href="/signup"
            className="text-xs font-bold bg-void bg-panel text-ink-high px-4 py-2 rounded-xl hover:opacity-80 transition-all">
            Try free →
          </Link>
        </div>
      </nav>

      <div className="max-w-5xl mx-auto px-6 py-16">

        {/* HERO */}
        <div className="text-center mb-14">
          <Swords className="w-12 h-12 mx-auto mb-5 text-ink-high" strokeWidth={1.5} />
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-ink-high mb-4">
            SocialMate vs Everyone —<br className="hidden sm:block" /> 56+ Competitor Comparisons
          </h1>
          <p className="text-base text-ink-muted max-w-2xl mx-auto leading-relaxed">
            Honest, detailed comparisons. No fluff. We break down pricing, free plans, feature limits,
            and who each tool is actually built for — so you can pick the right one.
          </p>
          <p className="text-xs text-ink-muted mt-3">Updated May 2026 · Now includes PostPickr, SocialOomph, eClincher, FeedHive, Taplio, Shield App, and all 56+ comparisons</p>
        </div>

        {/* WHY SOCIALMATE WINS */}
        <div className="bg-void text-ink-high rounded-2xl p-7 mb-12">
          <p className="text-xs font-bold text-ink-high uppercase tracking-widest mb-5">What SocialMate does differently</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {SOCIALMATE_WINS.map(w => (
              <div key={w.text} className="flex items-start gap-3">
                <w.icon className="w-4 h-4 flex-shrink-0 mt-0.5 text-ink-high" strokeWidth={1.75} />
                <p className="text-sm text-ink-body leading-relaxed">{w.text}</p>
              </div>
            ))}
          </div>
          <div className="mt-6 pt-6 border-t border-edge-lit flex flex-col sm:flex-row items-start sm:items-center gap-4">
            <Link href="/signup"
              className="inline-block bg-panel text-ink-high text-sm font-bold px-6 py-3 rounded-xl hover:opacity-90 transition-all">
              Start free — no credit card →
            </Link>
            <p className="text-xs text-ink-high">Free forever. Not a trial.</p>
          </div>
        </div>

        {/* COMPARISON CARDS */}
        <h2 className="text-lg font-extrabold text-ink-high mb-5">
          Pick a comparison
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-16">
          {COMPARISONS.map(c => (
            <Link
              key={c.slug}
              href={`/vs/${c.slug}`}
              className="group bg-panel border border-edge rounded-2xl p-5 hover:border-edge dark:hover:border-edge transition-all block">
              <div className="flex items-start justify-between gap-3 mb-3">
                <div className="flex items-center gap-3">
                  <c.icon className="w-6 h-6 text-ink-body" strokeWidth={1.75} />
                  <p className="text-sm font-extrabold text-ink-high">
                    SocialMate vs {c.name}
                  </p>
                </div>
                <span className={`text-xs font-bold px-2 py-0.5 rounded-full flex-shrink-0 ${c.tagColor}`}>
                  {c.tag}
                </span>
              </div>
              <p className="text-xs font-bold text-ink-body mb-1">{c.headline}</p>
              <p className="text-xs text-ink-muted leading-relaxed mb-3">{c.angle}</p>
              <span className="text-xs font-bold text-ink-muted group-hover:text-ink-high dark:group-hover:text-ink-body transition-colors">
                See full comparison →
              </span>
            </Link>
          ))}
        </div>

        {/* BOTTOM CTA */}
        <div className="bg-panel border border-edge rounded-2xl p-7 text-center">
          <p className="text-base font-extrabold text-ink-high mb-2">
            Done comparing. Ready to try it?
          </p>
          <p className="text-sm text-ink-muted mb-5">
            Free forever. Bulk scheduler included. No credit card.
          </p>
          <Link href="/signup"
            className="inline-block bg-void bg-panel text-ink-high text-sm font-bold px-7 py-3 rounded-xl hover:opacity-80 transition-all">
            Create your free account →
          </Link>
        </div>

        {/* FOOTER */}
        <div className="border-t border-edge mt-16 pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-ink-body">
          <p>© {new Date().getFullYear()} SocialMate · Free social media scheduling</p>
          <div className="flex items-center gap-4">
            <Link href="/blog" className="hover:text-ink-muted dark:hover:text-ink-body transition-colors">Blog</Link>
            <Link href="/pricing" className="hover:text-ink-muted dark:hover:text-ink-body transition-colors">Pricing</Link>
            <Link href="/privacy" className="hover:text-ink-muted dark:hover:text-ink-body transition-colors">Privacy</Link>
          </div>
        </div>

      </div>
    </div>
  )
}
