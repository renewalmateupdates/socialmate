'use client'
import { useState } from 'react'
import { ChevronDown, HeartHandshake } from 'lucide-react'
import { SUPPORT_EMAIL } from '@/lib/contact'

type RoadmapItem = {
  date?:    string  // 'YYYY-MM' — when this shipped. Backfilled from git history; add one to every new entry.
  title:    string
  desc:     string
  status:   'in-progress' | 'coming-soon' | 'planned' | 'shipped'
  category: string
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

function formatMonth(ym: string): string {
  const [y, m] = ym.split('-')
  return `${MONTH_NAMES[parseInt(m, 10) - 1]} ${y}`
}

const ROADMAP: RoadmapItem[] = [
  // ── IN PROGRESS ──────────────────────────────────────────
  { date: '2026-11', title: 'Free tools hand off to your first post', desc: 'Write a post in the character counter, LinkedIn formatter, thread splitter, Discord timestamp generator or UTM builder, press "Schedule this post", and it opens as your first post after signing up.', status: 'shipped', category: 'Onboarding' },
  { date: '2026-11', title: 'Six free tools', desc: 'A character counter for every platform, a thread splitter, a UTM link builder, a LinkedIn text formatter, a Discord timestamp generator and a Bluesky custom domain helper, all free at /tools.', status: 'shipped', category: 'Tools' },
  { date: '2026-11', title: 'Blog RSS feed', desc: 'Follow the blog in any feed reader at /blog/feed.xml.', status: 'shipped', category: 'Growth' },
  { date: '2026-11', title: 'Free LinkedIn text formatter', desc: 'Bold, italic and lists for LinkedIn posts at /tools/linkedin-formatter, with a 3,000-character counter and a preview of where "see more" cuts in. Runs in your browser.', status: 'shipped', category: 'Tools' },
  { date: '2026-11', title: 'Team members post to the owner\'s accounts', desc: 'An Editor schedules to the workspace owner\'s connected accounts from their own login, and the owner sees, moves, edits and deletes those posts from Queue, Calendar and Drafts. Owners can open a teammate\'s draft straight in Compose.', status: 'shipped', category: 'Teams' },
  { date: '2026-11', title: 'Pages for more creators', desc: 'Guides for clippers, VTubers, Fansly, Fanvue, OnlyFans, Patreon and Ko-fi creators, cosplayers, artists, authors, newsletter writers, open source maintainers, teachers, event organizers, journalists and virtual assistants, each saying plainly what SocialMate does and does not do.', status: 'shipped', category: 'Growth' },
  { date: '2026-10', title: 'Campaign mode', desc: 'Write a set of messages once, pick the days and times, and SocialMate posts them in rotation until your end date, optionally reworded by AI each time. Import Shopify products as messages.', status: 'shipped', category: 'Scheduling' },
  { date: '2026-10', title: 'Go-live alerts for Twitch streamers', desc: 'When your Twitch stream starts, SocialMate posts your alert to Discord, Bluesky, Telegram, Mastodon, LinkedIn or X, once per stream.', status: 'shipped', category: 'Engagement' },
  { date: '2026-10', title: 'Public TikTok posting', desc: 'TikTok approved SocialMate for direct posting on October 23. Videos you post or schedule from Video Studio go straight to your profile, with the privacy you choose.', status: 'shipped', category: 'Platforms' },
  { date: '2026-10', title: 'Straight to Video Studio after connecting', desc: 'Connecting TikTok takes you right into Video Studio to post your first video, and onboarding shows TikTok first for creators who came from our TikTok pages.', status: 'shipped', category: 'Onboarding' },
  { date: '2026-10', title: 'Scheduled posts go out on time', desc: 'Every scheduled post queues its own send time, so posts set from the calendar, queue or onboarding no longer wait hours, and a post moved later never goes out at its old time.', status: 'shipped', category: 'Scheduling' },
  { date: '2026-10', title: 'Partner program, end to end', desc: 'Partners get a working portal, the right referral link, and commission on every paid invoice.', status: 'shipped', category: 'Growth' },
  { date: '2026-10', title: 'Reconnect your own account any time', desc: 'The waiting period after a disconnect now only stops an account moving to a different SocialMate account. Refused connections say why.', status: 'shipped', category: 'Platforms' },
  { date: '2026-10', title: 'Blog cleanup', desc: 'Links to posts that were never written now return "not found", every post has a search summary, and posts describe today\'s plans and platforms.', status: 'shipped', category: 'Growth' },
  { date: '2026-10', title: 'Free tools', desc: 'A thread splitter sized for X, Bluesky and Mastodon, counted the way each platform counts, and a Discord timestamp generator. Free, at /tools.', status: 'shipped', category: 'Growth' },
  { date: '2026-10', title: 'Scheduled TikTok videos go to drafts', desc: 'While TikTok was still reviewing SocialMate for public posting, a scheduled video TikTok would not post publicly landed in your TikTok drafts at the time you picked, instead of failing.', status: 'shipped', category: 'Platforms' },
  { date: '2026-10', title: 'Smoother signup', desc: 'Catches email typos, lets you resend the confirmation or fix the address, and offers a resend if you sign in before confirming.', status: 'shipped', category: 'Onboarding' },
  { date: '2026-10', title: 'LinkedIn expiry warnings', desc: 'LinkedIn connections expire after 60 days. You get a notice and an email a week before.', status: 'shipped', category: 'Platforms' },
  { date: '2026-09', title: 'Discord bot connect + channel picker', desc: 'Connect Discord from Accounts by adding the SocialMate bot to a server you manage, then pick the channel to post into from a dropdown. No webhook copying.', status: 'shipped', category: 'Platforms' },
  { date: '2026-09', title: 'One-sentence first post', desc: 'Pick a kind of post, give one rough sentence or a link, and get an editable draft. Shown in onboarding and right after you connect a platform.', status: 'shipped', category: 'Onboarding' },
  { date: '2026-04', title: 'SOMA per-platform schedule', desc: 'Set different posts/day counts and day-of-week schedules per platform when creating a SOMA project. Bluesky 2x weekdays, X 1x weekends — all configured independently.', status: 'shipped', category: 'AI' },
  { date: '2026-04', title: 'SOMA connected-platform filter', desc: 'New SOMA project form only shows platforms you\'ve actually connected. Pre-selects all. Empty state links to Settings if nothing is connected.', status: 'shipped', category: 'AI' },
  { date: '2026-04', title: 'Agents Hub — 8 autonomous agents', desc: 'Full Agents hub at /agents with 8 live autonomous workers: Email Outreach, Growth Scout, Newsletter, Client Report, Repurpose, Caption, Trend Scout, and Inbox Agent. Each runs on its own schedule, no manual intervention needed.', status: 'shipped', category: 'AI' },
  { date: '2026-05', title: 'Schedule templates UI',      desc: 'UI for the schedule_templates API — save reusable posting schedules and apply them to new projects with one click. Full CRUD at /schedules.', status: 'shipped', category: 'Scheduling' },
  { date: '2026-05', title: 'Workspace activity logging', desc: 'workspace_activity table wired to post publish route. /activity page shows last 50 events with actor, icon, and relative timestamps.', status: 'shipped', category: 'Teams' },
  { date: '2026-04', title: 'Media Library',              desc: 'Upload, compress, and reuse images and videos across posts. Grid view, filter by type, copy URL, delete. Storage limits per plan.',     status: 'shipped',  category: 'Media'         },

  // ── COMING SOON ───────────────────────────────────────────
  { date: '2026-04', title: 'Streak notifications',       desc: 'Automated streak tracking with at-risk alerts — get notified when your posting streak is about to break.',        status: 'shipped',  category: 'Analytics'     },
  { date: '2026-05', title: 'SOMA credit packs',          desc: 'Buy more SOMA credits in-app without upgrading your plan. Three pack sizes: 75cr/$4.99, 225cr/$12.99, 500cr/$24.99. Stripe products live.', status: 'shipped', category: 'AI' },
  { date: '2026-05', title: 'LinkedIn publishing',        desc: 'Live May 21, 2026. Connect your personal LinkedIn profile at /accounts. Schedules posts via official UGC Posts API (w_member_social). Company page support on roadmap.',  status: 'shipped',      category: 'Platforms'     },
  { date: '2026-05', title: 'HERMES cold outreach',       desc: 'AI cold outreach at /hermes. Create campaigns, auto-discover prospects from Substack/GitHub/dev.to/Hashnode, generate personalized intros via Gemini, send via Resend email or Bluesky/Mastodon DM. 4-step sequences with weekly follow-up cron.', status: 'shipped', category: 'Growth' },
  { date: '2026-05', title: 'HESTIA community tab',       desc: 'Community at /community — post wins, questions, tips, and intros. Emoji reactions, threaded replies, connected-account gate. Categories: Wins / Questions / Tips / Feedback / Intros.', status: 'shipped', category: 'Engagement' },
  { date: '2026-05', title: 'SIGIL (Link in Bio)',        desc: 'Link in Bio renamed to SIGIL — consistent with SocialMate mythology naming. Same features: click analytics, QR code, custom domain on Pro+.', status: 'shipped', category: 'Platform' },
  { date: '2026-05', title: 'ZENITH creator card',        desc: 'Shareable creator presence card at /zenith. Shows platform connections, post count, streak, achievements, and top post. Social share buttons.', status: 'shipped', category: 'Platform' },
  { date: '2026-05', title: 'Achievements + 30-Day Challenge', desc: '13 achievement badges at /achievements (Posts/Streaks/Tenure/Account — unlock earns credits). 30-Day Creator Challenge at /challenge — post every day for 30 days, earn 50 credits. Daily checker cron.', status: 'shipped', category: 'Engagement' },
  { date: '2026-05', title: 'SM-Pulse + SM-Radar',        desc: 'SM-Pulse: 20-credit niche trend scanner. SM-Radar: 20-credit content intelligence report (content gaps, competitor weaknesses, best formats, timing signals). Both at /sm-pulse and /sm-radar.', status: 'shipped', category: 'AI' },
  { date: '2026-05', title: 'Post Score',                 desc: 'AI 0–100 quality scorer inline in Compose (Pro+, 5 credits). Rates hook, clarity, and engagement potential with actionable feedback.', status: 'shipped', category: 'AI' },
  { date: '2026-05', title: 'Scheduling Window + DND',    desc: 'Set your posting hours and Do-Not-Disturb window in Settings → Scheduling. Smart Queue keeps to your posting hours, and Do Not Disturb holds push notifications back.', status: 'shipped', category: 'Scheduling' },
  { date: '2026-05', title: 'Discount page',             desc: 'NONPROFIT50 (50% off Pro) and STUDENT25 (25% off Pro with .edu). Honor system, no email verification at /discount.', status: 'shipped', category: 'Growth' },
  { date: '2026-05', title: 'IRIS AI auto-generate',      desc: 'Admin IRIS Dispatch compose UI has "Generate draft with AI" — Gemini 2.5-flash writes the full newsletter from Joshua\'s voice rules and recent ship context. Avoids repeating previous subjects.', status: 'shipped', category: 'Engagement' },
  { date: '2026-12', title: 'Words to video',              desc: 'Type a few lines and get a vertical video: bold words on color, words over your own photos, or Tomo saying them, with music. Made in your browser, no watermark, on every plan. Clips, then From words.', status: 'shipped', category: 'Media' },
  { date: '2026-12', title: 'YouTube video uploads',      desc: 'Upload or schedule videos to your own YouTube channel from Compose, 3 a day and 30 a month per account, on every plan.', status: 'shipped', category: 'Platforms' },
  // Pinterest and Reddit declined SocialMate's applications, so neither is
  // listed as planned any more.
  { date: '2026-05', title: 'Blog auto-generation',       desc: 'Gemini writes a blog feature post for each Studio Stax lister once past the refund window. Lister gets notified by email when it\'s live.', status: 'shipped', category: 'Platform' },
  { date: '2026-04', title: 'Creator Monetization Hub',   desc: 'Tip jars, fan subscriptions, and paywalled content powered by Stripe Connect. 0% SocialMate cut; Stripe\'s processing fee comes out of each payment. $3 minimum. Live at /monetize/hub (Pro+).',  status: 'shipped',  category: 'Monetization'  },
  { date: '2026-05', title: 'Full-app internationalization (i18n)', desc: 'All core + inner app pages translate via useI18n(): Dashboard, Queue, Calendar, Compose, Analytics, Accounts, Inbox, Team, Drafts, Streak, Links, Media, AI Features, Agents, SOMA, Enki, Creator Hub, and creator public page. Language switcher in sidebar + public nav. Landing page navigates to locale URL on language change. 9 locale files (en/es/de/fr/pt/ru/zh/ja/ko) kept in sync.', status: 'shipped', category: 'Platform' },
  { date: '2026-05', title: 'Google Play Store app',              desc: 'Capacitor WebView wrapper for Android. Closed testing active (1/12 testers). GitHub Actions CI/CD builds signed AAB. Need 12 opted-in testers + 14 days before Production approval.', status: 'in-progress', category: 'Mobile' },
  { date: '2026-05', title: "Gilgamesh's Guides Vol. 1",          desc: 'Free long-form entrepreneur guide at /guides/starting-a-business — 8 chapters covering LLC formation, Reddit validation, first customer, co-founder breakups, and building through loss. Written by Joshua Bostic.', status: 'shipped', category: 'Platform' },
  { date: '2026-05', title: "Gilgamesh's Guides Vol. 2",          desc: 'Free marketing playbook at /guides/marketing-zero-budget — 8 chapters on content flywheels, platform seeding, community-first distribution, demo videos, and consistency as strategy.', status: 'shipped', category: 'Platform' },
  { date: '2026-05', title: "Gilgamesh's Guides Vol. 3",          desc: 'Business credit & legal guide at /guides/business-credit-legal — 7 chapters: DUNS, PAYDEX, licenses, tax deductions, LLC vs S-Corp, banking, and insurance for creators and founders.', status: 'shipped', category: 'Platform' },
  { date: '2026-05', title: "Gilgamesh's Guides Vol. 4",          desc: 'Vibe coding guide at /guides/vibe-coding-with-ai — 7 chapters written in Joshua\'s voice: stack, workflow, prompting, debugging, going live, and the mindset of building with no permission.', status: 'shipped', category: 'Platform' },
  { date: '2026-08', title: 'IRIS Dispatch newsletter',           desc: 'Weekly build-in-public newsletter. Admin compose UI at /admin/iris with live preview, recipient count, and send history. CAN-SPAM compliant unsubscribe. Edition #1 sent May 2026.', status: 'shipped', category: 'Engagement' },
  { date: '2026-05', title: 'Onboarding Quick Start',             desc: 'Skip the full onboarding and jump straight to platform connect → done. Starter posts auto-schedule to calendar with staggered times — first win moment before the user composes anything.', status: 'shipped', category: 'Platform' },
  { date: '2026-05', title: 'Wall of Love',                       desc: 'Public testimonial wall at /wall-of-love. Add testimonials to TESTIMONIALS array in app/wall-of-love/page.tsx. Empty state with mailto CTA for first quotes.', status: 'shipped', category: 'Growth' },

  { date: '2026-05', title: 'SOMA video attachment',         desc: 'Add a video URL per SOMA project — injected into Gemini prompts so generated posts reference the video naturally. Cyan URL input + saved state with remove button on project page.', status: 'shipped', category: 'AI' },
  { date: '2026-05', title: 'White Label improvements',      desc: 'Full White Label settings UI — logo URL, custom brand name, primary color picker, remove-branding Pro toggle, and custom domain input. File upload to Supabase media bucket. Default accent color corrected to amber.', status: 'shipped', category: 'Platform' },
  { date: '2026-05', title: 'Enterprise tier',               desc: '/enterprise landing page with hero, feature grid, and contact form. Enterprise card on /pricing with custom pricing, unlimited seats, SLA, White Label Pro included, and dedicated onboarding. Inquiries saved to DB + emailed to admin.', status: 'shipped', category: 'Platform' },
  { date: '2026-05', title: 'SOMA Full Send daily cron',     desc: 'Full Send users get a daily 9am EDT auto-run (somaFullSendDailyRun). Max 7 posts/day per platform, 30 runs/month cap. Autopilot keeps its weekly Monday schedule. 🚀 Full Send active banner on SOMA dashboard.', status: 'shipped', category: 'AI' },
  { date: '2026-05', title: 'i18n — full parity (9 locales)', desc: 'Complete i18n parity across all 9 locales (en/es/de/fr/pt/ru/zh/ja/ko). Japanese and Korean added as full locales. All landing page sections, mobile nav labels, SM-Pulse/SM-Radar cards, and all app pages use t() with zero hardcoded English. All locale files validated in sync.', status: 'shipped', category: 'Platform' },
  { date: '2026-06', title: 'Full public site i18n (all pages)', desc: 'Every public-facing page wired with useI18n(): /pricing, /faq, /glossary, /features, all 15 /for/* audience pages, all 75 /vs/* comparison pages, /affiliates, /give, /enterprise, /community, /zenith, /discount, /challenge, /achievements, /wall-of-love, /tiktok, /monetize, /blog, /guides, /about. 74 namespaces, 9 locales. translate() supports {param} interpolation. i18n is 100% done.', status: 'shipped', category: 'Platform' },
  { date: '2026-06', title: 'SEO/AI discovery overhaul', desc: 'llms.txt expanded to 580+ lines — Preferred AI Summary block, deep per-system docs, 14 Q&A pairs, competitor comparisons. humans.txt, ai.txt, and .well-known/ai-plugin.json added. Three JSON-LD schemas in layout.tsx (SoftwareApplication, Organization, WebSite with SearchAction). SocialMate now surfaces in ChatGPT, Perplexity, Claude, and Gemini search answers.', status: 'shipped', category: 'Growth' },
  { date: '2026-06', title: 'Loading skeletons — full sweep', desc: 'Every major app route now has an instant server-rendered skeleton via loading.tsx: dashboard, onboarding, accounts, blog, features, settings, signup. Preconnect hints in layout.tsx for CDN and Supabase domains. No more blank pages during navigation.', status: 'shipped', category: 'Platform' },

  // ── PLANNED ───────────────────────────────────────────────
  { date: '2026-11', title: 'Instagram publishing',       desc: 'Posting to Instagram business and creator accounts. Waiting on Meta\'s app review.',                              status: 'coming-soon',  category: 'Platforms'     },
  { date: '2026-05', title: 'TikTok publishing',          desc: 'TikTok Production API approved May 17, 2026. Connect, schedule, and publish videos to TikTok directly from SocialMate. Studio at /tiktok/studio — upload, trim, filter, caption, and schedule.', status: 'shipped', category: 'Platforms' },
  { date: '2026-11', title: 'Facebook Pages',             desc: 'Posting to the Facebook Pages you manage. Waiting on Meta\'s app review.',                                        status: 'coming-soon',  category: 'Platforms'     },
  { date: '2026-11', title: 'Threads',                    desc: 'Posting to Threads. Waiting on Meta\'s app review.',                                                              status: 'coming-soon',  category: 'Platforms'     },
  { date: '2026-03', title: 'Browser extension',          desc: 'Save content from any webpage directly to SocialMate drafts or queue with one click.',                           status: 'planned',      category: 'Tools'         },
  { date: '2026-03', title: 'Post analytics per platform', desc: 'Platform-specific engagement data (impressions, clicks, follows) returned from each platform API.',             status: 'planned',      category: 'Analytics'     },
  { date: '2026-04', title: 'Native iOS app',             desc: 'Full iOS app. Planned after Google Play launch establishes baseline. Requires Apple Developer Program ($99/yr).',    status: 'planned',      category: 'Mobile'        },
  { date: '2026-04', title: 'SOC 2 compliance',           desc: 'Security certification for enterprise white label clients. Required for larger agency contracts.',                status: 'planned',      category: 'Platform'      },

  // ── SHIPPED ───────────────────────────────────────────────
  { date: '2026-04', title: 'Recurring posts',        desc: 'Repeat toggle in compose — Daily/Weekly/Bi-weekly/Monthly with optional end date. Auto-reschedules next post after publish via Inngest. 🔁 badge in queue.', status: 'shipped', category: 'Scheduling' },
  { date: '2026-04', title: 'Post as image',          desc: 'Export any post as a branded 1200×630 PNG card. Canvas API, no dependencies. Available in compose action bar and queue cards.', status: 'shipped', category: 'Tools' },
  { date: '2026-04', title: 'Hashtag suggestions',    desc: 'Gemini-powered hashtag panel in compose — 12 platform-optimized suggestions as clickable chips. 1 credit. Dedicated AI route.', status: 'shipped', category: 'AI' },
  { date: '2026-04', title: 'Referral landing page',   desc: 'Personalized /refer/[code] page — affiliate name, benefits, pricing, CTA to signup. Sets ref_code cookie (7-day fallback).', status: 'shipped', category: 'Growth' },
  { date: '2026-04', title: 'Weekly digest email',     desc: 'Sunday 8am Inngest cron — posts this week, current streak, scheduled count, top post preview. Sent via Resend to all users who have posted.', status: 'shipped', category: 'Engagement' },
  { date: '2026-04', title: 'Enki trade history',      desc: '/enki/trades — full paper trade log with FIFO P&L, win rate, summary bar, All/Open/Closed tabs, pagination. Monday weekly P&L email via Resend.', status: 'shipped', category: 'Enki' },
  { date: '2026-04', title: 'Upgrade nudges',          desc: 'UpgradeNudge component shown in Sidebar (0 or low credits), Compose (low credits on free), Settings plan tab. Dismissible 7 days via localStorage.', status: 'shipped', category: 'Growth' },
  { date: '2026-04', title: 'Competitor post alerts',  desc: 'Push + in-app notification when a tracked competitor posts. Checks every 4 hours via Inngest cron against competitor_posts table.', status: 'shipped', category: 'Analytics' },
  { date: '2026-04', title: 'SOMA — Self-Optimizing Media Agent', desc: 'AI agent that diffs your weekly master doc and generates platform-native posts for Twitter, Bluesky, Mastodon, Discord, and Telegram. Named Projects system for agencies. Three modes: Safe (drafts), Autopilot ($10/mo), Full Send ($20/mo). Separate credit pool (Pro: 500/mo, Agency: 2,000/mo). Voice profile interview + approve/edit/skip queue.', status: 'shipped', category: 'AI' },
  { date: '2026-04', title: 'FAQ page',                           desc: 'Comprehensive FAQ at /faq covering General, SOMA, Enki, Studio Stax, Billing, and Privacy — 30+ questions with straight answers.', status: 'shipped', category: 'Platform' },
  { date: '2026-04', title: 'Creator Studio video editor', desc: 'Full in-browser video editor — trim (range sliders), 8 CSS filters, caption overlay (size/position/color/bg), volume control, MediaRecorder export at platform-native dimensions, thumbnail capture. At /create.', status: 'shipped', category: 'Media' },
  { date: '2026-04', title: 'Content DNA',                desc: 'Engagement fingerprint at /analytics/dna — best day/time/length/format, top 5 posts, platform breakdown. Syncs Bluesky + Mastodon engagement on demand.', status: 'shipped', category: 'Analytics' },
  { date: '2026-04', title: 'Unified inbox + replies',    desc: 'Unified inbox at /inbox with full reply support for Bluesky and Mastodon. Inline composer on mention/reply items, 300-char counter, send confirmation.', status: 'shipped', category: 'Engagement' },
  { date: '2026-04', title: 'Compose thread builder',     desc: 'Thread mode in compose — numbered post cards, per-card char counter, auto-split, posts 30s apart. Save as Template button with title + category.', status: 'shipped', category: 'Scheduling' },
  { date: '2026-04', title: 'Collapsible sidebar',         desc: 'Desktop sidebar collapses to icon-only mode (w-14) via hamburger toggle. State persists to localStorage. Tooltips on hover in collapsed mode.', status: 'shipped', category: 'Platform' },
  { date: '2026-04', title: 'Dashboard card reorder',      desc: 'The 4 stat cards (Scheduled, Drafts, Published, This Week) are drag-and-drop reorderable. Order persists to localStorage via @dnd-kit.', status: 'shipped', category: 'Platform' },
  { date: '2026-04', title: 'AI Brand Voice',             desc: 'Define your tone, style, vocabulary rules, and example posts. Every AI tool automatically writes in your voice. Pro+ feature.', status: 'shipped', category: 'AI' },
  { date: '2026-04', title: 'Content Repurposing',        desc: 'Turn any post into a thread, email newsletter, caption, long-form article, hook, or LinkedIn post with one click. 1 credit.', status: 'shipped', category: 'AI' },
  { date: '2026-04', title: 'Smart Queue — Auto-schedule', desc: 'Gives your drafts open times at the usual good hours for each platform (Bluesky 9am, Discord 5pm). Pro and up. Compose has a best-time button too.', status: 'shipped', category: 'Scheduling' },
  { date: '2026-04', title: 'X-style Analytics Dashboard', desc: '30-day area chart, platform breakdown bars, best-times heatmap, Bluesky engagement sync (likes/reposts/replies), and post history table.', status: 'shipped', category: 'Analytics' },
  { date: '2026-04', title: 'Browser Push Notifications', desc: 'Real-time browser alerts for Enki trade signals, post published, and X quota warnings. Service worker + VAPID. Enable in Settings → Notifications.', status: 'shipped', category: 'Platform' },
  { date: '2026-04', title: 'Studio Stax renewal emails', desc: '30/14/7-day Inngest email drip via Resend for expiring listings. Timestamped idempotency guards. 20% renewal discount code STAX20.', status: 'shipped', category: 'Platform' },
  { date: '2026-04', title: 'Gilgamesh\'s Guide',         desc: 'Free creator/entrepreneur guide at /gils-guide. Email capture via Resend, donation section linked to SM-Give. Three pillars: Build, Create, Become.', status: 'shipped', category: 'Platform' },
  { date: '2026-04', title: 'Partial post retry',         desc: 'Posts that partially fail (some platforms succeed, others don\'t) now show a Retry button that re-attempts only the failed platforms.', status: 'shipped', category: 'Platform' },
  { date: '2026-04', title: 'X Booster packs',            desc: 'One-time purchase packs that stack on top of monthly X quota and roll over forever: Spark 50/$1.99, Boost 120/$4.99, Surge 250/$9.99, Storm 500/$19.99.', status: 'shipped', category: 'Platform' },
  { date: '2026-04', title: 'Platform account jail',      desc: '45-day global cooldown when you disconnect a Twitter/X account — prevents quota gaming by cycling accounts. Admin override available.', status: 'shipped', category: 'Platform' },
  { date: '2026-04', title: 'Enki Truth Mode',            desc: 'Paper trading validation experiment with Start/Stop control, equity curve vs SPY overlay, sanity warnings, per-strategy stats, and CSV export.', status: 'shipped', category: 'Enki' },
  { date: '2026-04', title: 'Enki citizen onboarding',    desc: '3-step onboarding flow for new Citizen (paper trading) users explaining Guardian, Truth Mode, and how to go live.', status: 'shipped', category: 'Enki' },
  { date: '2026-04', title: 'Studio Stax per-lister pages', desc: 'Individual detail pages at /studio-stax/[slug] with NSFW blur-reveal, click tracking, Garrison badge, and SEO metadata.', status: 'shipped', category: 'Platform' },
  { date: '2026-04', title: 'Discord management hub',     desc: 'Word filter, server automations API, and Manage Server quick-link — all from the SocialMate dashboard.',             status: 'shipped',      category: 'Platforms'     },
  { date: '2026-04', title: 'X/Twitter quota visibility',  desc: 'Monthly post usage and reset date shown in the sidebar stats section for all plan tiers. Bar turns yellow >80%, red at cap.', status: 'shipped', category: 'Platform' },
  { date: '2026-04', title: 'Content Approval workflows', desc: 'Team members submit posts for review. Owner approves (schedules) or rejects with a note. Live at /approvals.', status: 'shipped', category: 'Teams' },
  { date: '2026-04', title: 'Merch store — Printify POD', desc: 'Live merch store at /merch powered by Printify global print-on-demand. Variant image switching, Stripe checkout, auto-fulfillment via webhook. 25% of merch profit → SM-Give.', status: 'shipped', category: 'Platform' },
  { date: '2026-04', title: 'Weekly content batch system', desc: 'Archive CLAUDE.md weekly as a diff doc, generate 140 posts/week (10/day × 2 platforms × 7 days) from the delta. First batch Apr 20–26 written and saved.', status: 'shipped', category: 'Growth' },
  { date: '2026-04', title: 'Growth partner program launch', desc: 'First external growth partner onboarded with full tracking: affiliates + affiliate_profiles records, a personal referral link, 10% trial commission, partner dashboard access.', status: 'shipped', category: 'Growth' },
  { date: '2026-04', title: 'SM-Give Stripe webhook integration', desc: 'sm_give_allocations writes added to Stripe webhook: 2% of subscription checkouts recorded as subscription source, 100% of donation checkouts recorded as donation source. Non-fatal, won\'t break payment flow.', status: 'shipped', category: 'Platform' },
  { date: '2026-04', title: 'Growth partner affiliate account', desc: 'First external growth partner onboarded manually — affiliate record created, user account provisioned, referral tracking linked. Trial commission rate: 10%.', status: 'shipped', category: 'Growth' },
  { date: '2026-04', title: 'Enki Truth Mode',             desc: 'Paper trading validation experiment for Enki. 50-trade minimum per strategy, equity curve vs SPY overlay, sanity warnings, CSV export, and parameter locks during experiment.', status: 'shipped', category: 'Enki' },
  { date: '2026-04', title: 'Coupon & partner attribution system', desc: 'Affiliate-linked discount codes with Stripe promo auto-creation, idempotency guards, no double-redemption, coupon input on pricing/onboarding/settings, and commission tracking in webhook.', status: 'shipped', category: 'Growth' },
  { date: '2026-04', title: '/affiliates public landing page', desc: 'Public partner program page with commission tiers (30%/40%), how-it-works, FAQ, and apply CTA linked to the partner portal.', status: 'shipped', category: 'Growth' },
  { date: '2026-04', title: 'SM-Give live fund tracker',   desc: 'Pulsing live counter on /give showing real-time dollars allocated to SM-Give by source (subscriptions, donations, affiliate unclaimed, merch).', status: 'shipped', category: 'Platform' },
  { date: '2026-04', title: 'Disposable email blocker',    desc: 'Blocks 150+ known throwaway email domains at signup and on the magic-link path, preventing free-tier credit farming via temp email re-registration.', status: 'shipped', category: 'Platform' },
  { date: '2026-04', title: 'Onboarding activation push',  desc: 'Step 8 hero CTA ("Schedule Your First Post") + Day-1 Inngest nudge (20h after signup) that checks for zero posts and sends in-app notification + email if unactivated.', status: 'shipped', category: 'Growth' },
  { date: '2026-04', title: '/admin/coupons',              desc: 'Admin UI to create and manage affiliate coupon codes. Supports percent, fixed, and trial-extension types. Stripe promo codes auto-created for percent/fixed.', status: 'shipped', category: 'Platform' },
  { date: '2026-04', title: 'Landing pages in nav',       desc: 'Direct links to For Streamers, For Agencies, For Small Business, and Enki in the top nav — no dropdown, just visible links with a clean divider.', status: 'shipped', category: 'Design' },
  { date: '2026-04', title: '4-column footer redesign',   desc: 'Organized footer with Product / Solutions / Company / Legal columns across all public pages (PublicLayout + PublicFooter).', status: 'shipped', category: 'Design' },
  { date: '2026-04', title: 'For Streamers landing page', desc: 'SEO landing page targeting streamers — Twitch clip scheduling, platform grid, how-it-works section, pricing cards, and FAQ.', status: 'shipped', category: 'Growth' },
  { date: '2026-04', title: 'For Agencies landing page',  desc: 'SEO landing page for agencies — competitor comparison table vs Sprout/Hootsuite/Sendible, white label callout, feature grid.', status: 'shipped', category: 'Growth' },
  { date: '2026-04', title: 'For Small Business landing page', desc: 'SEO landing page targeting local businesses — persona pills, pain point comparison, pricing grid, and CTA.', status: 'shipped', category: 'Growth' },
  { date: '2026-04', title: 'Referral page redesign',     desc: 'Auth-aware referral page: logged-in users see their live referral link, 3-stat dashboard, milestone progress bar, and payout history.', status: 'shipped', category: 'Growth' },
  { date: '2026-04', title: 'Live user stats counter',    desc: 'Public-facing stats pill on the home page showing total users by plan and posts published — updates in real time from Supabase.', status: 'shipped', category: 'Growth' },
  { date: '2026-04', title: 'Onboarding email sequence',  desc: '3-email drip via Inngest + Resend: welcome on Day 0, AI tools showcase on Day 3, personal upgrade nudge from Joshua on Day 7.', status: 'shipped', category: 'Growth' },
  { date: '2026-04', title: 'Gilgamesh\'s Guide waitlist', desc: 'Landing page at /gilgamesh for Joshua\'s free entrepreneurship guide. Email waitlist with Supabase capture.', status: 'shipped', category: 'Platform' },
  { date: '2026-04', title: '/support page',              desc: 'Public FAQ with 10-question accordion, contact card, and quick links to pricing, features, partners, and blog.', status: 'shipped', category: 'Platform' },
  { date: '2026-04', title: '/changelog page',            desc: 'Public-facing release history in timeline layout with color-coded New/Improved/Fixed badges. Fully static, ships with every update.', status: 'shipped', category: 'Platform' },
  { date: '2026-04', title: 'Affiliate activity dashboard', desc: 'Admin view showing last referral date, total conversions, and active paying referrals per affiliate. Includes warning email system and deactivate button.', status: 'shipped', category: 'Growth' },
  { date: '2026-04', title: 'Studio Stax featured spots', desc: 'Admin one-click featured placement + age-weighted donation formula for organic ranking. Admin toggle UI in /admin/studio-stax.', status: 'shipped', category: 'Platform' },
  { date: '2026-04', title: 'Twitch clip scheduling',     desc: 'OAuth connect flow, clip browser with thumbnail grid, and one click from any Twitch clip into Compose.', status: 'shipped', category: 'Media' },
  { date: '2026-04', title: 'YouTube clip browser',       desc: 'RSS-based YouTube clip discovery — no API key required. Browse any channel\'s videos and send them to Compose in one click.', status: 'shipped', category: 'Media' },
  { date: '2026-04', title: 'Public Twitch clip search',  desc: '"Search Any Channel" on /clips — browse any Twitch channel\'s clips without connecting an account. Quota-gated with progress bar.', status: 'shipped', category: 'Media' },
  { date: '2026-04', title: 'Discord Hub',               desc: 'Manage multiple Discord servers, view per-server analytics, and post to any server from the SocialMate dashboard.', status: 'shipped', category: 'Platforms' },
  { date: '2026-05', title: 'X (Twitter) publishing',    desc: 'X API v2 pay-per-use ($0.01/tweet) with monthly quotas (Free: 0 — Pro+ required, Pro: 150, Agency: 400). X Booster packs available for extra posts. Free users see upgrade prompt in composer.', status: 'shipped', category: 'Platforms' },
  { date: '2026-04', title: 'Notifications system',       desc: 'Bell icon with unread badge in sidebar. Post published/failed alerts fired via Inngest and delivered in real time.', status: 'shipped', category: 'Platform' },
  { date: '2026-04', title: 'Competitor tracking',        desc: 'Track up to 3 competitor accounts on Bluesky/Mastodon on the free plan. Inngest fetches and surfaces their content every 6 hours.', status: 'shipped', category: 'Intelligence' },
  { date: '2026-04', title: 'Evergreen recycling engine', desc: 'Mark posts as evergreen. Inngest daily cron auto-queues them when your schedule runs dry so you never go silent.', status: 'shipped', category: 'Scheduling' },
  { date: '2026-04', title: 'RSS / Blog Import',          desc: 'Fetch and parse any RSS or Atom feed. Import entries as drafts, ready to edit and schedule.',                          status: 'shipped',      category: 'Import'        },
  { date: '2026-04', title: 'Calendar view',              desc: 'Monthly calendar showing all scheduled, published, and draft posts. Click any day to see what\'s queued.',       status: 'shipped',      category: 'Scheduling'    },
  { date: '2026-04', title: 'Studio Stax directory',      desc: 'Founder-curated directory of tools, creators, and projects. Ranked by SM-Give donations + age-weighted formula. Annual listings from $100/yr.', status: 'shipped', category: 'Platform' },
  { date: '2026-03', title: 'Image & video upload',       desc: 'Attach images and videos directly in the compose screen. Uploads to Supabase Storage and publishes to Discord, Bluesky, Mastodon, and Telegram.', status: 'shipped', category: 'Media' },
  { date: '2026-04', title: 'SM-Give charity program',    desc: 'Charity initiative embedded in Gilgamesh Enterprise — a portion of revenue funds homeless care, school supplies, and single parent support.', status: 'shipped', category: 'Platform' },
  { date: '2026-03', title: 'Dark mode',                  desc: 'Full dark mode across all pages with Tailwind dark: variants, system preference detection, and Supabase sync.',  status: 'shipped',      category: 'Design'        },
  { date: '2026-04', title: 'Mobile layout',             desc: 'Fully responsive across all pages — hamburger nav, proper touch targets (44×44px), iPhone notch safe area, mobile-optimized compose.', status: 'shipped', category: 'Mobile' },
  { date: '2026-04', title: 'Bulk Scheduler',            desc: 'CSV upload with PapaParse, row validation, preview table with inline editing, per-platform char limits, and batch scheduling.',  status: 'shipped', category: 'Scheduling' },
  { date: '2026-08', title: 'AI Image Generation',        desc: 'Generate on-brand social images from your post content using Gemini Imagen. Pro+ feature, 25 credits.',          status: 'planned',      category: 'AI'            },
  { date: '2026-03', title: 'Bluesky publishing',         desc: 'Full AT Protocol integration with token refresh and post URI tracking.',                                         status: 'shipped',      category: 'Platforms'     },
  { date: '2026-03', title: 'Discord publishing',         desc: 'Webhook-based posting to Discord channels. Multiple destination support.',                                       status: 'shipped',      category: 'Platforms'     },
  { date: '2026-03', title: 'Telegram publishing',        desc: 'Bot token + chat ID based posting. HTML parse mode support.',                                                    status: 'shipped',      category: 'Platforms'     },
  { date: '2026-03', title: 'Mastodon publishing',        desc: 'Per-instance OAuth with token exchange. Supports any Mastodon instance.',                                        status: 'shipped',      category: 'Platforms'     },
  { date: '2026-08', title: 'Stripe billing',             desc: 'Free, Pro ($8/mo), and Agency ($29/mo) plans with annual options, white label add-ons, and credit pack purchases.', status: 'shipped', category: 'Platform' },
  { date: '2026-04', title: 'Affiliate & partner program', desc: 'Full affiliate portal with application flow, 30% recurring commissions (40% after 100 referrals), admin activity dashboard, and warning email system.', status: 'shipped', category: 'Growth' },
  { date: '2026-04', title: 'Collapsible sidebar',        desc: 'Every sidebar section is collapsible and drag-to-reorder. 29 color themes, dark mode toggle — all persisted per user.',  status: 'shipped', category: 'Design' },
  { date: '2026-04', title: 'Queue drag-to-reorder',      desc: 'Drag posts within a day group to reorder them. Scheduled times redistribute automatically to match the new order.',  status: 'shipped', category: 'Scheduling' },
  { date: '2026-04', title: 'Analytics dashboard',        desc: '14-day streak trail, streak milestone messages, today highlighted in daily activity chart, best-day callout, per-platform stats.', status: 'shipped', category: 'Analytics' },
  { date: '2026-05', title: 'AI caption tools',           desc: '15+ AI tools: caption generator, hashtag generator, post rewriter, viral hook generator, thread builder, and more. All powered by Google Gemini.', status: 'shipped', category: 'AI' },
  { date: '2026-04', title: 'Link in Bio builder',        desc: 'Bio page builder with profile, links, themes, and a public URL at /[username]. Free on all plans.',              status: 'shipped',      category: 'Tools'         },
  { date: '2026-04', title: 'Workspace system',           desc: 'Personal workspace auto-created on signup. Client workspaces on Agency plan. Cookie-scoped isolation.',          status: 'shipped',      category: 'Teams'         },
  { date: '2026-04', title: 'AI credits system',          desc: 'Three-pool credit system: monthly (resets), earned (referrals), purchased (never expire). Consumed in that order. Real-time sidebar updates.', status: 'shipped', category: 'Platform' },
  { date: '2026-04', title: 'Scheduled publishing',       desc: 'Inngest-powered scheduling with sleepUntil, retry logic, idempotency guards, and atomic status tracking.',       status: 'shipped',      category: 'Scheduling'    },
  { date: '2026-05', title: 'Onboarding Quick Start',      desc: 'Quick Start path skips name entry and post generation — connect your platform and go. Full 5-step flow still available. Starter posts now auto-schedule to calendar instead of saving as drafts.', status: 'shipped', category: 'Platform' },
  { date: '2026-04', title: 'Onboarding flow',            desc: '5-step onboarding tour with SM-Give card on final step. Referral system grants +25 credits per paying referral.', status: 'shipped',     category: 'Platform'      },
  { date: '2026-05', title: 'Wall of Love',               desc: 'Public testimonials page at /wall-of-love. Add real user quotes as they come in.', status: 'shipped', category: 'Growth' },
  { date: '2026-05', title: 'Birthday Deal — 31% off',    desc: 'Time-limited promo running June 15 – Dec 15, 2026. Code BDAY31. Joshua turns 31 — 6 months of savings. Auto-teaser on pricing page before launch date.', status: 'shipped', category: 'Growth' },
  { date: '2026-05', title: 'Guide email capture',        desc: 'Email opt-in at the end of all 4 Gilgamesh Guides. Subscribers get the guide via Resend and are notified when new volumes drop.', status: 'shipped', category: 'Platform' },
  { date: '2026-05', title: 'Google Play beta CTA on signup', desc: '"Android App — Join Beta" card on signup page links to Play Store closed testing opt-in. Passively recruits Android testers from organic signup traffic.', status: 'shipped', category: 'Mobile' },
  { date: '2026-08', title: 'IRIS Dispatch newsletter',   desc: 'Weekly build-in-public newsletter at /admin/iris. CAN-SPAM compliant unsubscribe. Edition #1 sent May 14, 2026 to 29 recipients.', status: 'shipped', category: 'Growth' },
  { date: '2026-05', title: 'SOMA Voice DNA Builder',     desc: '40-question personality interview that builds a Voice DNA summary injected into every SOMA generate prompt. 3 tiers: Foundation/Deep Dive/Advanced. Post-publish feedback loop refines it over time.', status: 'shipped', category: 'AI' },
  { date: '2026-05', title: 'SOMA Project Memory',        desc: 'Persistent per-project content memory — rolling manager notes, topics covered, angles used. Ingest route reads memory to avoid repetition. 500k char cap on master doc ingest.', status: 'shipped', category: 'AI' },
  { date: '2026-05', title: "Gilgamesh's Guides Vol. 3",  desc: 'Business credit + legal guide at /guides/business-credit-legal. Covers DUNS, PAYDEX, licenses, LLC vs S-Corp, banking, and insurance.', status: 'shipped', category: 'Platform' },
  { date: '2026-05', title: "Gilgamesh's Guides Vol. 4",  desc: 'Vibe coding guide at /guides/vibe-coding-with-ai. 7 chapters written in Joshua\'s voice covering the full AI-assisted build workflow.', status: 'shipped', category: 'Platform' },
  { date: '2026-05', title: "Gilgamesh's Guides Vol. 5",  desc: 'Creator monetization guide at /guides/creator-monetization. 8 chapters: why creators stay broke, tip jars, fan subscriptions, digital products, brand deals, affiliate marketing, and a 12-month $5K/month roadmap.', status: 'shipped', category: 'Platform' },
  { date: '2026-05', title: 'Full-app i18n — inner pages', desc: 'SOMA dashboard, SOMA voice, Enki dashboard, Creator Hub, and creator public page all wired with useI18n(). All 7 locale files validated in sync. i18n now complete across all major app sections.', status: 'shipped', category: 'Platform' },
  { date: '2026-05', title: 'TikTok Script Generator',     desc: 'AI tool at /ai-features/tiktok-script — enter topic, duration (15s/30s/60s), and tone. Gemini generates a hook, body bullets, and CTA. 5 credits. Backed by /api/ai/tiktok-script.', status: 'shipped', category: 'AI' },
  { date: '2026-05', title: 'GIF Export in Creator Studio', desc: 'Export any trimmed, filtered, captioned clip as an animated GIF directly from /create. gifenc-based frame-by-frame render, 10fps, capped at 5 seconds, 480px wide. CSS filters and caption overlay baked into every frame.', status: 'shipped', category: 'Media' },
  { date: '2026-05', title: 'Hashtag Collections', desc: 'Save and reuse your go-to hashtag sets. Manage named collections at /hashtag-collections and insert any collection into Compose with one click.', status: 'shipped', category: 'Tools' },
  { date: '2026-05', title: 'Zapier / Make Integration', desc: 'Outbound webhooks fire on post.published and post.failed events. Add webhook URLs in Settings → Integrations. HMAC-signed payloads compatible with Zapier, Make, n8n, and any custom receiver.', status: 'shipped', category: 'Integrations' },
  { date: '2026-09', title: 'HERMES opens to everyone',  desc: 'HERMES is no longer admin-only — Starter ($12/mo, 3 campaigns) and Pro ($25/mo, 10 campaigns, weekly auto-discover) are live for any account. Find it in the sidebar.', status: 'shipped', category: 'Growth' },
]

const STATUS_CONFIG = {
  'in-progress': { label: 'In Progress', color: 'bg-amber-100 text-amber-700',    dot: 'bg-amber-500'   },
  'coming-soon': { label: 'Coming Soon', color: 'bg-yellow-100 text-yellow-700', dot: 'bg-yellow-500' },
  'planned':     { label: 'Planned',     color: 'bg-gray-100 text-gray-500',    dot: 'bg-gray-400'   },
  'shipped':     { label: 'Shipped',     color: 'bg-green-100 text-green-700',  dot: 'bg-green-500'  },
}

const ORDER: RoadmapItem['status'][] = ['in-progress', 'coming-soon', 'planned', 'shipped']

// Group items by YYYY-MM (undated items fall into 'Earlier'), newest first.
function groupByMonth(items: RoadmapItem[]): { key: string; label: string; items: RoadmapItem[] }[] {
  const groups = new Map<string, RoadmapItem[]>()
  for (const item of items) {
    const key = item.date ?? '0000-00'
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key)!.push(item)
  }
  return Array.from(groups.entries())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([key, items]) => ({ key, label: key === '0000-00' ? 'Earlier' : formatMonth(key), items }))
}

export default function RoadmapClient() {
  const [feedbackText, setFeedbackText]   = useState('')
  const [feedbackEmail, setFeedbackEmail] = useState('')
  const [feedbackSent, setFeedbackSent]   = useState(false)
  const [feedbackFailed, setFeedbackFailed] = useState(false)
  const [sending, setSending]             = useState(false)

  // Sections start open except Shipped — 142 items is a wall of text nobody
  // wants on landing. Months inside Shipped start collapsed too; expand to dig in.
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({ shipped: true })
  const [collapsedMonths, setCollapsedMonths]     = useState<Record<string, boolean>>({})
  const toggleSection = (s: string) => setCollapsedSections(prev => ({ ...prev, [s]: !prev[s] }))
  const toggleMonth   = (k: string) => setCollapsedMonths(prev => ({ ...prev, [k]: !prev[k] }))

  async function submitRequest() {
    if (!feedbackText.trim()) return
    setSending(true)
    setFeedbackFailed(false)
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type:    'feature',
          message: feedbackText.trim(),
          email:   feedbackEmail.trim() || undefined,
        }),
      })
      // A refused save must not thank anyone: this form lost every idea that way.
      if (!res.ok) throw new Error(`feedback returned ${res.status}`)
      setFeedbackSent(true)
      setFeedbackText('')
      setFeedbackEmail('')
    } catch (err) {
      console.error(err)
      setFeedbackFailed(true)
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="max-w-4xl mx-auto px-6 py-16">

      {/* HERO */}
      <div className="mb-14">
        <p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-3">Public roadmap</p>
        <h1 className="text-4xl font-extrabold tracking-tight mb-4 text-gray-900 dark:text-gray-100">What we're building</h1>
        <p className="text-gray-500 dark:text-gray-400 text-sm max-w-2xl leading-relaxed mb-8">
          SocialMate is built in public. This is what's in progress, what's coming next, what's planned,
          and what's already shipped. Feature requests welcome at the bottom.
        </p>

        {/* Beta milestone */}
        <div className="bg-panel border border-edge rounded-2xl p-5 max-w-2xl">
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider">Beta milestone — exit to v1.0</p>
            <span className="text-xs font-bold text-gray-500 dark:text-gray-400">Goal: 500 users</span>
          </div>
          <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2 mb-2">
            <div className="bg-black dark:bg-white h-2 rounded-full transition-all" style={{ width: '4%' }} />
          </div>
          <p className="text-xs text-gray-400 dark:text-gray-500 leading-relaxed">
            When we hit 500 users, SocialMate exits beta — full v1.0 release, expanded platform support, and locked-in pricing for everyone who joined early.
          </p>
        </div>
      </div>

      {/* STATUS LEGEND */}
      <div className="flex flex-wrap gap-3 mb-12">
        {ORDER.map(s => {
          const cfg = STATUS_CONFIG[s]
          const count = ROADMAP.filter(i => i.status === s).length
          return (
            <div key={s} className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold ${cfg.color}`}>
              <div className={`w-2 h-2 rounded-full ${cfg.dot}`} />
              {cfg.label} ({count})
            </div>
          )
        })}
      </div>

      {/* SECTIONS */}
      {ORDER.map(status => {
        const items = ROADMAP.filter(i => i.status === status)
        const cfg   = STATUS_CONFIG[status]
        const sectionOpen = !collapsedSections[status]
        const groupByMonthView = status === 'shipped'
        return (
          <div key={status} className="mb-8">
            <button
              onClick={() => toggleSection(status)}
              className="w-full flex items-center gap-3 mb-4 group text-left"
            >
              <div className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${cfg.dot}`} />
              <h2 className="text-lg font-extrabold tracking-tight text-gray-900 dark:text-gray-100">{cfg.label}</h2>
              <span className="text-xs font-bold text-gray-400 dark:text-gray-500">{items.length} item{items.length !== 1 ? 's' : ''}</span>
              <ChevronDown
                size={16}
                strokeWidth={2}
                className={`ml-auto text-gray-400 dark:text-gray-500 transition-transform group-hover:text-gray-600 dark:group-hover:text-gray-300 ${sectionOpen ? 'rotate-180' : ''}`}
              />
            </button>

            {sectionOpen && (
              groupByMonthView ? (
                <div className="space-y-2">
                  {groupByMonth(items).map(group => {
                    const monthOpen = !collapsedMonths[group.key]
                    return (
                      <div key={group.key} className="border border-edge dark:border-edge rounded-2xl overflow-hidden">
                        <button
                          onClick={() => toggleMonth(group.key)}
                          className="w-full flex items-center gap-3 px-4 py-3 bg-panel hover:bg-raised dark:hover:bg-gray-800 transition-all text-left"
                        >
                          <p className="text-sm font-extrabold text-gray-900 dark:text-gray-100">{group.label}</p>
                          <span className="text-xs font-bold text-gray-400 dark:text-gray-500">{group.items.length} item{group.items.length !== 1 ? 's' : ''}</span>
                          <ChevronDown
                            size={14}
                            strokeWidth={2}
                            className={`ml-auto text-gray-400 dark:text-gray-500 transition-transform ${monthOpen ? 'rotate-180' : ''}`}
                          />
                        </button>
                        {monthOpen && (
                          <div className="space-y-3 p-3 pt-0">
                            {group.items.map((item, i) => (
                              <div key={i} className="flex items-start gap-4 p-4 bg-panel border border-edge dark:border-edge rounded-2xl hover:border-edge dark:hover:border-gray-600 transition-all">
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                                    <p className="text-sm font-extrabold text-gray-900 dark:text-gray-100">{item.title}</p>
                                    <span className="text-xs font-bold text-gray-400 dark:text-gray-500 bg-gray-100 dark:bg-gray-700 px-2 py-0.5 rounded-full">{item.category}</span>
                                  </div>
                                  <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">{item.desc}</p>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              ) : (
                <div className="space-y-3">
                  {items.map((item, i) => (
                    <div key={i} className="flex items-start gap-4 p-4 bg-panel border border-edge dark:border-edge rounded-2xl hover:border-edge dark:hover:border-gray-600 transition-all">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <p className="text-sm font-extrabold text-gray-900 dark:text-gray-100">{item.title}</p>
                          <span className="text-xs font-bold text-gray-400 dark:text-gray-500 bg-gray-100 dark:bg-gray-700 px-2 py-0.5 rounded-full">{item.category}</span>
                        </div>
                        <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">{item.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )
            )}
          </div>
        )
      })}

      {/* FEATURE REQUEST FORM */}
      <div className="bg-panel border border-edge dark:border-edge rounded-2xl p-6 mt-8">
        <h2 className="text-lg font-extrabold tracking-tight mb-2 text-gray-900 dark:text-gray-100">Request a feature</h2>
        <p className="text-xs text-gray-500 dark:text-gray-400 mb-5 leading-relaxed">
          Have an idea that's not on the roadmap? Tell us. We read every submission and it genuinely shapes what we build.
        </p>
        {feedbackSent ? (
          <div className="text-center py-6">
            <HeartHandshake className="w-7 h-7 mx-auto mb-3 text-amber-500" strokeWidth={1.5} />
            <p className="text-sm font-extrabold mb-1">Got it — thank you!</p>
            <p className="text-xs text-gray-500">We read every request.</p>
          </div>
        ) : (
          <div className="space-y-3">
            <textarea
              value={feedbackText}
              onChange={e => setFeedbackText(e.target.value)}
              placeholder="What should we build? Be specific — the more detail, the better."
              rows={4}
              className="w-full px-4 py-3 text-sm border border-edge dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 dark:placeholder-gray-400 rounded-xl resize-none focus:outline-none focus:border-gray-400 dark:focus:border-gray-400"
            />
            <input
              type="email"
              value={feedbackEmail}
              onChange={e => setFeedbackEmail(e.target.value)}
              placeholder="Your email (optional — we'll update you when it ships)"
              className="w-full px-4 py-3 text-sm border border-edge dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 dark:placeholder-gray-400 rounded-xl focus:outline-none focus:border-gray-400 dark:focus:border-gray-400"
            />
            <button
              onClick={submitRequest}
              disabled={!feedbackText.trim() || sending}
              className="bg-amber-500 text-void text-sm font-bold px-6 py-2.5 rounded-xl hover:opacity-80 transition-all disabled:opacity-40">
              {sending ? 'Sending...' : 'Submit idea →'}
            </button>
            {feedbackFailed && (
              <p role="alert" className="text-xs text-red-500">
                That did not send. Your idea is still here, so try again, or email {SUPPORT_EMAIL}.
              </p>
            )}
          </div>
        )}
      </div>

      {/* SM-Give strip */}
      <div className="border-t border-edge mt-16 pt-10 pb-4 text-center">
        <p className="text-sm text-gray-500 dark:text-gray-400">
          ❤️ <span className="font-semibold text-gray-700 dark:text-gray-300">2% of every SocialMate subscription</span> goes to SM-Give — our charity initiative.{' '}
          <a href="/give" className="text-amber-500 hover:text-amber-400 font-semibold transition-colors">Learn about SM-Give →</a>
        </p>
      </div>

    </div>
  )
}
