'use client'

import Link from 'next/link'
import PublicFooter from '@/components/PublicFooter'
import { useI18n } from '@/contexts/I18nContext'



const COMPARISON = [
  { feature: 'Starting price',          feedhive: '$19/month (Creator)',        socialmate: '$0 — free forever'        },
  { feature: 'Free plan',               feedhive: '❌ None',                     socialmate: '✅ Free forever'          },
  { feature: 'Platforms supported',     feedhive: '~6 (no Discord/Telegram)',   socialmate: '8 live platforms'         },
  { feature: 'Discord support',         feedhive: '❌',                          socialmate: '✅'                       },
  { feature: 'Telegram support',        feedhive: '❌',                          socialmate: '✅'                       },
  { feature: 'Mastodon support',        feedhive: '❌',                          socialmate: '✅'                       },
  { feature: 'Bluesky support',         feedhive: '❌',                          socialmate: '✅'                       },
  { feature: 'TikTok support',          feedhive: '❌',                          socialmate: '✅'                       },
  { feature: 'AI writing tools',        feedhive: 'AI Inspiration (limited)',   socialmate: '15+ tools included'        },
  { feature: 'AI credits free tier',    feedhive: 'N/A (no free plan)',         socialmate: '50/month free'            },
  { feature: 'Autonomous AI content',   feedhive: '❌',                          socialmate: '✅ SOMA'                  },
  { feature: 'Bulk scheduling',         feedhive: 'Paid plans',                 socialmate: '✅ Free'                  },
  { feature: 'Link in bio (SIGIL)',      feedhive: '❌',                          socialmate: '✅ Free'                  },
  { feature: 'Evergreen recycling',     feedhive: 'Paid plans',                 socialmate: '✅ Free'                  },
  { feature: 'Competitor tracking',     feedhive: '❌',                          socialmate: '✅ Free (3 accounts)'    },
  { feature: 'Team seats',              feedhive: '1 user on Creator',          socialmate: '2 seats free'             },
  { feature: 'Client workspaces',       feedhive: 'Higher tier required',       socialmate: 'Pro+: from $8/mo'         },
  { feature: 'White label',             feedhive: '❌',                          socialmate: '✅ Add-on available'      },
]

const FAQ = [
  {
    q: 'Does FeedHive have a free plan?',
    a: 'No. FeedHive has no free plan. Their Creator plan starts at $19/month for a single user. SocialMate is completely free to start — no credit card, no time limit, no catch.',
  },
  {
    q: 'Which platforms does SocialMate support that FeedHive does not?',
    a: 'SocialMate supports Discord, Telegram, Mastodon, Bluesky, TikTok, and YouTube — none of which FeedHive covers. If any part of your audience is on community platforms, group chats, or decentralized networks, FeedHive simply cannot reach them. SocialMate covers all five for free.',
  },
  {
    q: 'How does SocialMate\'s AI compare to FeedHive\'s?',
    a: 'FeedHive offers AI-assisted post ideas primarily for Twitter/LinkedIn. SocialMate has 12 dedicated AI tools (captions, hooks, rewrites, hashtags, threads, repurposing, and more) powered by Google Gemini — plus SOMA, an autonomous AI content system that learns your brand voice and generates a full week of content automatically. FeedHive has no equivalent to SOMA.',
  },
  {
    q: 'Is SocialMate actually free with no catch?',
    a: 'Yes. The free tier includes 250 posts/month, 50 AI credits per month, bulk scheduling, SIGIL (link in bio), hashtag manager, competitor tracking (3 accounts), RSS import, and evergreen recycling. No credit card required and no trial countdown.',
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

export default function VsFeedHivePage() {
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
            SocialMate vs FeedHive
          </h1>
          <p className="text-lg text-ink-muted max-w-2xl mx-auto">
            FeedHive has AI features but no free plan, no Discord or Telegram, and misses TikTok and Bluesky entirely. SocialMate covers all 8 platforms, and 7 of them are free.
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

        {/* VERDICT BANNER */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-12">
          <div className="bg-panel border-2 border-edge rounded-2xl p-6">
            <p className="text-xs font-bold text-ink-body uppercase tracking-wide mb-2">FeedHive</p>
            <p className="font-extrabold text-lg mb-2 text-ink-high">AI-assisted scheduling with major platform gaps</p>
            <ul className="space-y-1 text-xs text-ink-muted">
              <li>✅ AI post idea generation</li>
              <li>✅ Content recycling on paid plans</li>
              <li>❌ No free plan — $19/month minimum</li>
              <li>❌ No Discord, Telegram, or Mastodon</li>
              <li>❌ No Bluesky or TikTok support</li>
              <li>❌ No autonomous AI content system</li>
            </ul>
          </div>
          <div className="bg-void text-ink-high rounded-2xl p-6">
            <p className="text-xs font-bold text-ink-body uppercase tracking-wide mb-2">SocialMate</p>
            <p className="font-extrabold text-lg mb-2">7 platforms. 15+ AI tools. $0.</p>
            <ul className="space-y-1 text-xs text-ink-body">
              <li>✅ Free forever — no trial countdown</li>
              <li>✅ 15+ AI tools, 50 credits a month free</li>
              <li>✅ Discord, Telegram, Mastodon, Bluesky, TikTok, YouTube</li>
              <li>✅ SOMA: autonomous AI content OS</li>
              <li>✅ Bulk scheduling free</li>
              <li>✅ No credit card required</li>
            </ul>
          </div>
        </div>

        {/* COMPARISON TABLE */}
        <div className="mb-12">
          <h2 className="text-xl font-extrabold tracking-tight mb-6 text-ink-high">{t('vs_shared.feature_comparison')}</h2>
          <div className="overflow-x-auto"><div className="bg-panel border border-edge rounded-2xl overflow-hidden min-w-[480px]">
            <div className="grid grid-cols-3 bg-raised px-5 py-3 text-xs font-extrabold text-ink-muted uppercase tracking-wide">
              <span>{t('vs_shared.table_feature')}</span>
              <span>FeedHive</span>
              <span>{t('vs_shared.table_socialmate')}</span>
            </div>
            {COMPARISON.map((row, i) => (
              <div key={i} className={`grid grid-cols-3 px-5 py-3.5 text-sm border-t border-edge border-edge ${i % 2 === 0 ? 'bg-panel' : 'bg-raised bg-raised'}`}>
                <span className="font-semibold text-ink-body text-xs">{row.feature}</span>
                <span className="text-xs text-ink-muted">{row.feedhive}</span>
                <span className="text-xs font-semibold text-ink-high">{row.socialmate}</span>
              </div>
            ))}
          </div>
          </div>
        </div>

        {/* WHY SWITCH */}
        <div className="mb-12">
          <h2 className="text-xl font-extrabold tracking-tight mb-6 text-ink-high">Why people switch from FeedHive</h2>
          <div className="space-y-4">
            {[
              {
                n: '1',
                title: 'No free plan means you commit $19/month before you know if it fits',
                desc: "FeedHive has no free tier — only a trial. Once the trial ends, you're paying $19/month or walking away. SocialMate's free plan is permanent. Use it indefinitely at no cost, upgrade only when you decide you want more.",
              },
              {
                n: '2',
                title: 'FeedHive misses five major platforms your audience uses',
                desc: 'Discord, Telegram, Mastodon, Bluesky, TikTok, and YouTube are all missing from FeedHive. If you run a Discord community, send updates to a Telegram channel, or post on TikTok — FeedHive leaves you with a gap. SocialMate covers all eight live platforms from one dashboard.',
              },
              {
                n: '3',
                title: 'SOMA vs FeedHive AI: autonomous vs assisted',
                desc: "FeedHive offers AI-assisted post idea generation — you still do the work. SocialMate's SOMA is a fully autonomous AI content OS: it learns your brand Voice DNA through a 40-question interview, generates a full week of platform-native content, and schedules it automatically. It gets smarter every run through post-publish feedback loops. FeedHive has nothing comparable.",
              },
              {
                n: '4',
                title: 'Flat pricing beats per-feature upgrades',
                desc: "FeedHive's feature gates push you toward higher tiers as you grow. SocialMate Pro is $8/month — flat — with 15+ AI tools, 8 platforms, SOMA, team seats, and client workspaces. The Agency plan is $29/month. What competitors charge $99/month for, we give for $8.",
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

        {/* CTA */}
        <div className="bg-void text-ink-high rounded-2xl p-8 text-center">
          <h2 className="text-2xl font-extrabold tracking-tight mb-3">7 platforms. 15+ AI tools. Free forever.</h2>
          <p className="text-ink-body text-sm mb-6 max-w-lg mx-auto">
            SocialMate covers everything FeedHive does — plus Discord, Telegram, Mastodon, Bluesky, TikTok, and SOMA. No credit card required.
          </p>
          <Link href="/signup" className="inline-block bg-panel text-ink-high font-bold px-8 py-3.5 rounded-2xl hover:opacity-90 transition-all text-sm">
            {t('vs_shared.cta_create_free')}
          </Link>
          <p className="text-ink-muted text-xs mt-3">{t('vs_shared.cta_no_card')}</p>
        </div>
      </div>
      {/* FOOTER */}
      <PublicFooter />
    </div>
  )
}
