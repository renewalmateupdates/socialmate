'use client'
import { SUPPORT_MAILTO } from '@/lib/contact'
import Link from 'next/link'
import PublicNav from '@/components/PublicNav'
import PublicFooter from '@/components/PublicFooter'
import FaqAccordion from './FaqAccordion'
import { useI18n } from '@/contexts/I18nContext'
import { BRAND } from '@/lib/site-facts'
import { TIKTOK_PACK, TIKTOK_PACK_PRICE } from '@/lib/tiktok-pack'

const sections = [
  {
    title: 'General',
    faqs: [
      {
        q: 'What is SocialMate?',
        a: 'SocialMate is a Creator OS — a multi-platform social media scheduler and AI-powered toolkit built for creators, agencies, and businesses who want to build an online presence without paying $99/month for the privilege. We charge $8/month for Pro. Free plan available, no credit card required.',
      },
      {
        q: 'Is this the same SocialMate as socialmate.app?',
        a: `No. ${BRAND.notThem} If you have an account here, you sign in at socialmate.studio.`,
      },
      {
        q: 'What platforms does SocialMate support?',
        a: 'Live today: Bluesky, Mastodon, Discord, Telegram (all free), X/Twitter (with Pro, Agency or an X Booster pack, because X charges us for every post), TikTok (Production API approved May 2026), LinkedIn (personal profile, live since May 2026), and YouTube video uploads (approved by Google, December 2026). Clip support: Twitch and YouTube. Not available: Instagram, Facebook and Threads (they need app review by Meta), Pinterest and Reddit (both declined the SocialMate application).',
      },
      {
        q: 'Is there a free plan?',
        a: 'Yes. The free plan includes 50 AI credits/month, 2 seats, post scheduling on 7 platforms (X needs Pro), drafts, a content calendar, a Link in Bio builder, competitor tracking (3 accounts), and evergreen recycling. No credit card required to sign up.',
      },
      {
        q: 'What does "credits" mean?',
        a: 'Credits power AI features — caption generation, rewriting, thread creation, SOMA content generation, and more. Each plan includes a monthly credit pool that resets on the 1st. You can also purchase credit packs that never expire. Credits are consumed in order: monthly first, then purchased.',
      },
      {
        q: 'Who built this?',
        a: 'SocialMate was built by Joshua Bostic, a solo bootstrapped founder. No VC funding, no team, no gatekeeping — built nights and weekends while working a day job. The mission: power to the people.',
      },
      {
        q: 'Is SocialMate available on mobile?',
        a: 'Yes — SocialMate is a Progressive Web App (PWA). On mobile, open socialmate.studio in your browser and tap "Add to Home Screen" for a near-native app experience. An Android app for Google Play is in testing. There is no iOS App Store app; on an iPhone, add SocialMate to your Home Screen from Safari.',
      },
      {
        q: 'Does SocialMate have a referral program?',
        a: 'Yes. Share your referral link from the dashboard. When someone signs up through your link and subscribes to a paid plan, you earn +25 credits. Hit milestones (10, 25, 50, 100 referrals) for bonus credit rewards. You can also join the affiliate program for cash commissions at /affiliates.',
      },
    ],
  },
  {
    title: 'SOMA — AI Marketing Agent',
    faqs: [
      {
        q: 'What is SOMA?',
        a: 'SOMA is your AI marketing agent. Each week, you drop in a "master doc" — a brain dump of what happened, what you shipped, what changed, how you\'re feeling. SOMA diffs it against last week\'s doc, extracts what\'s new, and generates a content calendar of platform-native posts for X, LinkedIn, Bluesky, Mastodon, Discord and Telegram. One upload, one click, and one to four weeks of posts depending on your mode.',
      },
      {
        q: 'What\'s a master doc?',
        a: 'It\'s anything. A brain dump, a journal entry, a Notion export, a list of wins and challenges, a product changelog, meeting notes — whatever captures what happened this week. SOMA doesn\'t need it to be polished. It extracts the story from the raw content.',
      },
      {
        q: 'How does the diff work?',
        a: 'When you submit a new master doc, SOMA compares it to the previous version using Gemini AI. It identifies what\'s NEW this week — new wins, new challenges, shifts in direction, fresh themes. Your content calendar is built from the delta, not the full document, so posts stay current and don\'t repeat last week\'s content.',
      },
      {
        q: 'What are the three SOMA modes?',
        a: 'Safe: SOMA generates posts as drafts. You review and approve each one before anything goes live. Autopilot: Posts are auto-scheduled. You get a notification to review the batch — you can still edit or remove before publish time. Full Send: Everything in Autopilot, plus a run every day and the highest caps. No review required. You set it, SOMA runs it.',
      },
      {
        q: 'Will SOMA spam my followers?',
        a: 'No. SOMA has hard monthly run caps per mode (Safe: 4 runs/mo, Autopilot: 8 runs/mo, Full Send: 12 runs/mo plus a daily run), daily caps per platform (2, 5 or 7 posts), and a credit check before every generation run. You also control posts per day and how far ahead each run fills (up to 7, 14 or 30 days by mode). We built responsible defaults into every layer. We also include a usage disclaimer in-app for transparency.',
      },
      {
        q: 'What does SOMA cost?',
        a: 'SOMA comes with Pro and Agency; it isn\'t on the free plan. Safe Mode is included at no extra cost. Autopilot is $10/month: posts schedule themselves and wait in your queue, where you can edit or remove them. Full Send is $20/month and adds a run every day. Each generation run costs 75 SOMA credits, so daily runs need more credits than a plan includes. Weekly ingestion costs 25 credits. Pro users receive 500 credits/month, Agency 2,000/month. Credit packs start at $4.99.',
      },
      {
        q: 'Can I use SOMA for multiple clients?',
        a: 'Yes — if you\'re on the Agency plan. Agency gives you up to 10 SOMA projects, each with its own master doc history, memory, platforms and schedule. Projects share the workspace\'s voice profile. Pro users get 1 project.',
      },
      {
        q: 'Does SOMA learn my voice?',
        a: 'Yes. The Voice DNA interview (10 questions for Foundation, 25 for Deep Dive, 40 for Advanced, all free) builds a voice summary, and you can add posts you have written and house rules SOMA must always follow. SOMA uses that profile in every generation so posts sound like you, not like a generic AI assistant.',
      },
    ],
  },
  {
    title: 'Studio Stax',
    faqs: [
      {
        q: 'What is Studio Stax?',
        a: 'Studio Stax is a curated creator services marketplace. Vetted freelancers and studios list their services — editing, design, strategy, production, and more. Every listing goes through an admin approval process. Founding Member spots are limited.',
      },
      {
        q: 'How do I get listed?',
        a: 'Apply at /studio-stax/apply. We\'ll review your submission against our criteria checklist and approve or request changes. Founding Member pricing ($100/yr) is available while spots last. Standard listing is $150/yr after.',
      },
      {
        q: 'What\'s included in a Studio Stax listing?',
        a: 'Your public listing page at /studio-stax/[your-slug], visible to all SocialMate users and organic search. You control your description, categories, portfolio links, and contact method. Founding Members get a badge and priority placement.',
      },
    ],
  },
  {
    title: 'Platforms & Pricing',
    faqs: [
      {
        q: 'Why does X/Twitter cost extra?',
        a: 'X charges us for every post sent through its API. That\'s their fee, not ours. So the monthly X posts come with paid plans: Pro gets 150 a month and Agency gets 400. The free plan has none, but a one-time X Booster pack (Spark: 50 posts for $1.99, up to Storm: 500 for $19.99) lets a free account post to X. Packs also add extra posts on Pro and Agency.',
      },
      {
        q: 'Why is TikTok free (or so cheap)?',
        a: `TikTok's Content Posting API is free for developers — no per-post charges. We only pay for storage bandwidth (pennies per GB). That means we can offer generous free limits: 20 videos/month on Free, 60 on Pro, 200 on Agency. No catch. Past those, Post now keeps working, and a one-time TikTok pack adds ${TIKTOK_PACK.videos} scheduled videos for ${TIKTOK_PACK_PRICE} that never expire. Our philosophy is simple: open APIs with no per-post cost → free for users. Gated APIs that charge per post → we pass the cost through.`,
      },
      {
        q: 'Is TikTok fully live?',
        a: 'Yes — TikTok Production API was approved in May 2026. Connect your account at /accounts and publish videos directly from Video Studio at /tiktok/studio. You can upload, trim, add filters and captions, schedule, and post. Available on all plans.',
      },
      {
        q: 'Can I schedule YouTube Shorts?',
        a: 'Yes. Add a vertical or square video of up to 3 minutes in Compose, give it a title, answer YouTube\'s "made for kids" question, choose Public, Unlisted or Private, tick YouTube and pick a time. YouTube makes it a Short. Video files can be up to 50 MB, and every plan allows 3 YouTube uploads a day and 30 a month.',
      },
      {
        q: 'Can I schedule TikToks ahead of time?',
        a: 'Yes. In Video Studio, choose the video, write the caption, pick who can see it and the content disclosure, then choose Schedule and a time. Free schedules 20 TikTok videos a month, Pro 60 and Agency 200. Post now and sending to TikTok drafts are never limited.',
      },
      {
        q: 'My Telegram post failed with "Chat not found". What do I do?',
        a: 'Your bot can no longer see the channel. Check that the bot is still an administrator of the channel with permission to post, and that the channel\'s username or ID hasn\'t changed. Then press Retry on the failed post in your Queue. The full checklist is in our blog post on Telegram\'s "chat not found" error.',
      },
      {
        q: 'What happens if a scheduled post fails?',
        a: 'It shows in red in your Queue with the reason. Fix the cause (usually a disconnected account or a removed bot), then press Retry. A post that fails on one platform still goes out on the others.',
      },
      {
        q: 'What\'s the platform philosophy?',
        a: 'Open social is free. Gatekept social costs extra. Platforms like Bluesky, Mastodon, Discord, and Telegram have open APIs with no per-post charges — so we pass that freedom straight to users. Platforms like X/Twitter charge developers per post — so we charge accordingly. TikTok, YouTube and LinkedIn are free. We\'re not adding platform paywalls arbitrarily. Every gate has a real cost behind it.',
      },
      {
        q: 'Which platforms are live today?',
        a: 'Live now: Bluesky, Mastodon, Discord, Telegram (all free), X/Twitter (Pro, Agency or an X Booster pack), TikTok (Production API approved May 2026 — connect at /accounts), LinkedIn (personal profile, live since May 2026), and YouTube video uploads from Compose (free, up to 3 a day and 30 a month per account). Clip support: Twitch (OAuth connect + clip scheduler) and YouTube (RSS-based, no API key needed). Not available: Instagram, Facebook and Threads (they need app review by Meta), Pinterest and Reddit (both declined the SocialMate application).',
      },
    ],
  },
  {
    title: 'Billing & Plans',
    faqs: [
      {
        q: 'What\'s included in Pro ($8/month)?',
        a: '500 AI credits/month, 10 AI video edits/month, posting to X, 5 seats, 1 client workspace, all scheduling features, 15+ AI tools, Link in Bio, competitor tracking, evergreen recycling, smart queue, brand voice, analytics dashboard, push notifications, and 1 SOMA project (with Autopilot add-on).',
      },
      {
        q: 'What\'s included in Agency ($29/month)?',
        a: 'Everything in Pro, plus 2,000 credits/month, 15 seats, 5 client workspaces, 10 SOMA projects, all 8 AI agents, and priority support.',
      },
      {
        q: 'Can I cancel anytime?',
        a: 'Yes. No contracts, no cancellation fees. Cancel from Settings → Plan and your subscription won\'t renew. You keep access until the end of your billing period.',
      },
      {
        q: 'Do credits roll over?',
        a: 'Monthly credits reset on the 1st. Purchased credit pack credits never expire. Credits are consumed monthly first, then purchased — so you always burn the expiring pool first.',
      },
      {
        q: 'Is there an affiliate program?',
        a: 'Yes. 30% recurring commission on all subscription payments. Hits 100+ active referrals? Jumps to 40% forever. Apply or learn more at /affiliates.',
      },
      {
        q: 'Are there annual plan discounts?',
        a: 'Yes. Pro Annual is $80/year and Agency Annual is $290/year. That is two months free, about 17% less than paying monthly. Both include the same features as the monthly equivalents. You can switch from monthly to annual in Settings → Plan.',
      },
      {
        q: 'What\'s SM-Give?',
        a: 'SM-Give is SocialMate\'s community fund. 2% of every subscription, 100% of direct donations, and unclaimed affiliate proceeds all go toward school supply bookbags, baby essentials for struggling parents, and homeless care packages. You can donate directly at /give or learn more about the program there.',
      },
    ],
  },
  {
    title: 'Privacy & Safety',
    faqs: [
      {
        q: 'Who can see my posts and content?',
        a: 'Only you (and workspace members you invite). All data is isolated by workspace using Supabase Row-Level Security. No one outside your workspace can access your content, drafts, or analytics.',
      },
      {
        q: 'Does SocialMate store my social media passwords?',
        a: 'Never. We use OAuth for platform connections — we receive a scoped access token, not your password. You can disconnect any platform from Settings at any time.',
      },
      {
        q: 'What happens to my master docs in SOMA?',
        a: 'Master docs are stored securely in your workspace, versioned for diffing. They\'re sent to Google Gemini API for analysis (governed by Google\'s data usage policies). We don\'t sell or share your content with third parties.',
      },
      {
        q: 'How do I delete my account?',
        a: 'Go to Settings → Account and use the "Delete Account" option. This permanently removes your account, posts, drafts, and all associated data. Connected platform tokens are revoked. This action cannot be undone.',
      },
      {
        q: 'Is my payment information stored securely?',
        a: 'We never store your card details. All payments are processed by Stripe, which is PCI DSS Level 1 compliant. SocialMate only receives a customer ID and subscription status — never raw card data.',
      },
    ],
  },
]

const faqSchema = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: sections.flatMap(s => s.faqs).map(f => ({
    '@type': 'Question',
    name: f.q,
    acceptedAnswer: { '@type': 'Answer', text: f.a },
  })),
}

export default function FaqPage() {
  const { t } = useI18n()
  return (
    <div className="min-h-screen bg-void text-white">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
      <PublicNav />

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-16 sm:py-24">

        <div className="text-center mb-14">
          <p className="text-xs font-bold uppercase tracking-widest text-amber-400 mb-3">{t('faq.headline')}</p>
          <h1 className="text-3xl sm:text-5xl font-extrabold text-white mb-4 leading-tight">
            {t('faq.subheadline')}
          </h1>
          <p className="text-gray-400 text-lg max-w-xl mx-auto">
            Straight answers. No marketing fluff. Click any section to expand or collapse it.
          </p>
        </div>

        <FaqAccordion sections={sections} />

        <div className="mt-16 rounded-2xl border border-amber-500/20 bg-amber-500/5 p-8 text-center">
          <p className="text-white font-bold text-lg mb-2">Still have questions?</p>
          <p className="text-gray-400 text-sm mb-5">We're a small team and we actually read messages.</p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <a
              href={SUPPORT_MAILTO}
              className="px-6 py-3 rounded-xl bg-amber-500 text-black font-extrabold text-sm hover:bg-amber-400 transition-all"
            >
              Email Us
            </a>
            <Link
              href="/blog"
              className="px-6 py-3 rounded-xl border border-edge text-gray-300 font-semibold text-sm hover:border-gray-500 transition-all"
            >
              Read the Blog
            </Link>
          </div>
        </div>

      </main>

      <PublicFooter />
    </div>
  )
}
