'use client'

import Link from 'next/link'
import PublicFooter from '@/components/PublicFooter'
import { useI18n } from '@/contexts/I18nContext'



const COMPARISON = [
  { feature: 'Starting price',               shield: '$8/month',                  socialmate: '$0 — free forever'       },
  { feature: 'Post scheduling',              shield: '❌ Analytics only',          socialmate: '✅ All 8 platforms'      },
  { feature: 'LinkedIn analytics',           shield: '✅ Deep LinkedIn metrics',   socialmate: '❌ Not yet'       },
  { feature: 'LinkedIn scheduling',          shield: '❌',                         socialmate: '✅ Free'                  },
  { feature: 'Bluesky scheduling',           shield: '❌',                         socialmate: '✅ Free'                  },
  { feature: 'X / Twitter scheduling',       shield: '❌',                         socialmate: '✅ (Pro+)'                },
  { feature: 'TikTok scheduling',            shield: '❌',                         socialmate: '✅ Free (20 videos/mo)'  },
  { feature: 'Discord + Telegram',           shield: '❌',                         socialmate: '✅ Free'                  },
  { feature: 'AI writing tools',             shield: '❌',                         socialmate: '15+ tools, 50 credits/mo free'           },
  { feature: 'Content calendar',            shield: '❌',                         socialmate: '✅ Free'                  },
  { feature: 'Bulk scheduling',             shield: '❌',                         socialmate: '✅ Free'                  },
  { feature: 'RSS import',                   shield: '❌',                         socialmate: '✅ Free'                  },
  { feature: 'Evergreen recycling',          shield: '❌',                         socialmate: '✅ Free'                  },
  { feature: 'Link in bio',                  shield: '❌',                         socialmate: '✅ Built in free'         },
  { feature: 'Competitor tracking',          shield: '✅ LinkedIn profiles',       socialmate: '✅ Free (3 accounts)'    },
  { feature: 'Engagement analytics',         shield: '✅ LinkedIn-focused',        socialmate: 'Bluesky and Mastodon likes'       },
  { feature: 'Content DNA insights',         shield: '✅ (best post patterns)',    socialmate: '✅ Bluesky, Mastodon'   },
  { feature: 'Team collaboration',           shield: '$24+/month',                socialmate: 'Free (2 seats)'          },
  { feature: 'Creator Monetization Hub',     shield: '❌',                         socialmate: '✅ Tip jar + fan subs'   },
]

const FAQ = [
  {
    q: 'What is Shield App and who is it for?',
    a: 'Shield App is a LinkedIn analytics tool that tracks post performance, profile views, follower growth, and content patterns on LinkedIn. It\'s designed for LinkedIn power users who want deeper analytics than LinkedIn\'s native dashboard. It does not schedule posts — for scheduling, Shield users need a separate tool.',
  },
  {
    q: 'Does SocialMate replace Shield App?',
    a: 'For scheduling, yes. SocialMate shows what you posted, where and when, and its Content DNA page finds your best day, time, length and format from the likes, reposts and replies on your Bluesky and Mastodon posts. It does not read LinkedIn numbers. Shield App is built for those: post impressions, SSI score and audience demographics. If LinkedIn analytics are your priority, keep Shield.',
  },
  {
    q: 'Why would I pay for Shield if it can\'t schedule posts?',
    a: 'Shield fills a specific analytics gap: LinkedIn\'s native analytics only retains 60 days of data. Shield stores your full history. If you\'re a LinkedIn-first creator who needs historical post performance, Shield adds value alongside your scheduler. SocialMate can be that scheduler: LinkedIn is on the free plan, so Shield is the only one you pay for.',
  },
  {
    q: 'What LinkedIn analytics does SocialMate show?',
    a: 'Which LinkedIn posts you published and when they went out. SocialMate does not read likes, comments or impressions from LinkedIn. Likes, reposts and replies come from Bluesky and Mastodon.',
  },
  {
    q: 'Can I use SocialMate and Shield App together?',
    a: 'Yes, they don\'t conflict. Use SocialMate to schedule and publish to all 8 platforms, and Shield App for your LinkedIn numbers, which SocialMate does not read.',
  },
]

const faqSchema = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: FAQ.map(f => ({
    '@type': 'Question',
    name: f.q,
    acceptedAnswer: { '@type': 'Answer', text: f.a },
  })),
}

export default function VsShieldAppPage() {
  const { t } = useI18n()
  return (
    <div className="dark min-h-screen bg-panel">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
      {/* NAV */}
      <nav className="border-b border-edge bg-panel bg-panel sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <img src="/logo.png" alt="SocialMate" className="w-8 h-8 rounded-xl" />
            <span className="font-bold tracking-tight text-ink-high">SocialMate</span>
          </Link>
          <div className="flex items-center gap-3">
            <Link href="/login" className="text-xs font-semibold text-ink-muted hover:text-ink-high dark:hover:text-ink-high transition-colors">{t('vs_shared.nav_login')}</Link>
            <Link href="/signup" className="text-xs font-bold px-4 py-2 bg-void text-ink-high rounded-xl hover:opacity-80 transition-all">{t('vs_shared.nav_start_free')}</Link>
          </div>
        </div>
      </nav>

      <div className="max-w-5xl mx-auto px-6 py-12">

        {/* HERO */}
        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-2 bg-raised bg-raised border border-edge-lit border-edge-lit rounded-full px-4 py-1.5 text-xs font-bold text-ink-muted mb-4">
            Updated May 2026
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight mb-4 text-ink-high">
            SocialMate vs Shield App
          </h1>
          <p className="text-lg text-ink-muted max-w-2xl mx-auto">
            Shield App tracks LinkedIn analytics — but it can&apos;t schedule posts. SocialMate schedules LinkedIn and seven more platforms, starting free, and leaves the LinkedIn numbers to Shield.
          </p>
          <div className="flex items-center justify-center gap-4 mt-6">
            <Link href="/signup" className="px-6 py-3 bg-void text-ink-high font-bold rounded-2xl hover:opacity-80 transition-all text-sm">
              {t('vs_shared.cta_try_free')}
            </Link>
            <Link href="/pricing" className="px-6 py-3 border border-edge font-semibold rounded-2xl hover:border-edge transition-all text-sm text-ink-high">
              {t('vs_shared.cta_see_pricing')}
            </Link>
          </div>
        </div>

        {/* VERDICT */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-12">
          <div className="bg-panel border-2 border-edge rounded-2xl p-6">
            <p className="text-xs font-bold text-ink-body uppercase tracking-wide mb-2">Shield App</p>
            <p className="font-extrabold text-lg mb-2 text-ink-high">LinkedIn analytics — no scheduling</p>
            <ul className="space-y-1 text-xs text-ink-muted">
              <li>✅ Deep LinkedIn post analytics</li>
              <li>✅ Historical data beyond LinkedIn&apos;s 60-day limit</li>
              <li>✅ Content patterns + best-time insights</li>
              <li>❌ Cannot schedule or publish posts</li>
              <li>❌ LinkedIn only — no other platforms</li>
              <li>❌ Requires a separate scheduling tool</li>
            </ul>
          </div>
          <div className="bg-void text-ink-high rounded-2xl p-6">
            <p className="text-xs font-bold text-ink-body uppercase tracking-wide mb-2">SocialMate</p>
            <p className="font-extrabold text-lg mb-2">Scheduling. 8 platforms, 7 free.</p>
            <ul className="space-y-1 text-xs text-ink-body">
              <li>✅ Schedules LinkedIn posts via official API</li>
              <li>✅ Likes, reposts and replies from Bluesky and Mastodon</li>
              <li>✅ Bluesky, X, TikTok, YouTube, Discord, Telegram, Mastodon</li>
              <li>✅ 12 AI writing tools, 50 credits a month free</li>
              <li>❌ No LinkedIn numbers</li>
              <li>✅ Pro plan $8/month for everything</li>
            </ul>
          </div>
        </div>

        {/* TABLE */}
        <div className="mb-12">
          <h2 className="text-xl font-extrabold tracking-tight mb-6 text-ink-high">{t('vs_shared.feature_comparison')}</h2>
          <div className="overflow-x-auto"><div className="bg-panel border border-edge rounded-2xl overflow-hidden min-w-[480px]">
            <div className="grid grid-cols-3 bg-raised px-5 py-3 text-xs font-extrabold text-ink-muted uppercase tracking-wide">
              <span>{t('vs_shared.table_feature')}</span>
              <span>Shield App</span>
              <span>{t('vs_shared.table_socialmate')}</span>
            </div>
            {COMPARISON.map((row, i) => (
              <div key={i} className={`grid grid-cols-3 px-5 py-3.5 text-sm border-t border-edge border-edge ${i % 2 === 0 ? 'bg-panel' : 'bg-raised bg-raised'}`}>
                <span className="font-semibold text-ink-body text-xs">{row.feature}</span>
                <span className="text-xs text-ink-muted">{row.shield}</span>
                <span className="text-xs font-semibold text-ink-high">{row.socialmate}</span>
              </div>
            ))}
          </div>
          </div>
        </div>

        {/* WHY SWITCH */}
        <div className="mb-12">
          <h2 className="text-xl font-extrabold tracking-tight mb-6 text-ink-high">Why creators choose SocialMate over Shield App</h2>
          <div className="space-y-4">
            {[
              {
                n: '1',
                title: 'Shield can\'t schedule a single post',
                desc: 'Shield App is a read-only analytics tool. It shows you what\'s working — but you still need another tool to actually publish content. That means a second login and often a second monthly fee. SocialMate schedules LinkedIn on the free plan, so the second tool costs nothing.',
              },
              {
                n: '2',
                title: 'You\'re paying $8+/month on top of your scheduler',
                desc: 'Most Shield users also pay for Buffer, Publer, or another scheduling tool. SocialMate schedules LinkedIn and 6 other platforms for free, so Shield can be the only one you pay for.',
              },
              {
                n: '3',
                title: 'Content DNA for your Bluesky and Mastodon posts',
                desc: 'SocialMate\'s Content DNA page shows which day, time, length and format got the most likes, reposts and replies on your Bluesky and Mastodon posts, with your top 5. It does not cover LinkedIn.',
              },
              {
                n: '4',
                title: 'Your content doesn\'t live only on LinkedIn',
                desc: 'The best creators repurpose content — a LinkedIn post becomes a tweet, a Bluesky thread, a Discord update. Shield App only sees LinkedIn. SocialMate sees the full picture across all 8 platforms and shows you what\'s landing everywhere.',
              },
            ].map((r) => (
              <div key={r.n} className="flex gap-4 p-5 bg-panel border border-edge border-edge rounded-2xl hover:border-edge dark:hover:border-edge transition-all">
                <div className="w-8 h-8 bg-void text-ink-high rounded-full flex items-center justify-center text-sm font-extrabold flex-shrink-0">{r.n}</div>
                <div>
                  <p className="text-sm font-extrabold mb-1 text-ink-high">{r.title}</p>
                  <p className="text-xs text-ink-muted leading-relaxed">{r.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* FAQ */}
        <div className="mb-12">
          <h2 className="text-xl font-extrabold tracking-tight mb-6 text-ink-high">{t('vs_shared.faq_heading')}</h2>
          <div className="space-y-4">
            {FAQ.map((faq, i) => (
              <div key={i} className="p-5 bg-panel border border-edge border-edge rounded-2xl">
                <p className="text-sm font-extrabold mb-2 text-ink-high">{faq.q}</p>
                <p className="text-xs text-ink-muted leading-relaxed">{faq.a}</p>
              </div>
            ))}
          </div>
        </div>

        {/* BOTTOM CTA */}
        <div className="text-center py-12 bg-void text-ink-high rounded-3xl px-8">
          <p className="text-xs font-bold text-ink-body uppercase tracking-wide mb-3">Schedule for free</p>
          <h2 className="text-3xl font-extrabold mb-4">Free LinkedIn scheduling to go with Shield</h2>
          <p className="text-ink-body mb-6 max-w-lg mx-auto text-sm">
            Keep Shield for the numbers and stop paying for a scheduler.
            SocialMate connects to LinkedIn via official OAuth, schedules posts, and tells you what went out, all on the free plan.
          </p>
          <Link href="/signup" className="inline-block px-8 py-3 bg-panel text-ink-high font-bold rounded-2xl hover:opacity-80 transition-all text-sm">
            Start free — no credit card →
          </Link>
        </div>

        <div className="mt-8 text-center">
          <Link href="/vs" className="text-xs text-ink-body hover:text-ink-muted dark:hover:text-ink-body transition-colors">
            ← View all comparisons
          </Link>
        </div>

      </div>
      <PublicFooter />
    </div>
  )
}
