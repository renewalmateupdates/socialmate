'use client'

import Link from 'next/link'
import PublicFooter from '@/components/PublicFooter'
import { useI18n } from '@/contexts/I18nContext'



// Metricool's side is from metricool.com/pricing and its list of networks, read Dec 31, 2026.
// Until then this page said Metricool had no Bluesky (it does) and 50 free posts (it is 20).
const COMPARISON = [
  { feature: 'Cheapest paid plan',      metricool: '$25/mo Starter ($20 billed yearly)', socialmate: '$8/mo Pro ($80/yr)' },
  { feature: 'Free plan post limit',    metricool: '20 posts/month',         socialmate: '250 posts/month'         },
  { feature: 'Free plan brands',        metricool: '1 brand',                socialmate: '1 workspace'             },
  { feature: 'LinkedIn on Free',        metricool: '❌',                      socialmate: '✅'                      },
  { feature: 'X',                       metricool: 'Paid add-on, Starter and up', socialmate: 'Pro and up'         },
  { feature: 'Instagram, Facebook, Threads, Pinterest', metricool: '✅',      socialmate: '❌'                      },
  { feature: 'TikTok and YouTube',      metricool: '✅',                      socialmate: '✅ Free'                  },
  { feature: 'Bluesky',                 metricool: '✅',                      socialmate: '✅ Free'                  },
  { feature: 'Discord',                 metricool: 'Not listed',             socialmate: '✅ Free'                  },
  { feature: 'Telegram',                metricool: 'Not listed',             socialmate: '✅ Free'                  },
  { feature: 'Mastodon',                metricool: 'Not listed',             socialmate: '✅ Free'                  },
  { feature: 'Analytics',               metricool: '30 days on Free, full history on paid', socialmate: 'Likes and replies from Bluesky and Mastodon' },
  { feature: 'Competitor tracking',     metricool: '5 on Free, 100 on Starter', socialmate: '3 on Free'            },
  { feature: 'AI writing tools',        metricool: 'AI assistant on Free',   socialmate: '15+ tools, 50 credits/month free' },
  { feature: 'Team and client access',  metricool: 'Advanced, from $67/mo',  socialmate: '2 seats on Free, 5 on Pro' },
]

const FAQ = [
  {
    q: 'Does Metricool have a real free plan?',
    a: 'Yes. It covers 1 brand and 20 scheduled posts a month, with 30 days of analytics. LinkedIn and X are not part of it. SocialMate\'s free plan allows 250 posts a month and includes LinkedIn.',
  },
  {
    q: 'Does SocialMate have analytics like Metricool?',
    a: 'Metricool goes deeper, particularly for Instagram and TikTok. SocialMate shows what you posted, where and when, with likes, replies and reposts from Bluesky and Mastodon. If analytics are your main need, Metricool is the stronger pick. If you mostly want to write and schedule for less, SocialMate is the better fit.',
  },
  {
    q: 'Which platforms does SocialMate support that Metricool does not?',
    a: 'Discord, Telegram and Mastodon. Metricool does not list any of them. It does support Instagram, Facebook, Threads and Pinterest, which SocialMate does not post to yet, so if you need those, Metricool is the better fit.',
  },
  {
    q: 'What does SocialMate\'s free plan include?',
    a: '250 posts a month, 50 AI credits a month, bulk scheduling, link in bio, a hashtag manager, competitor tracking, RSS import and evergreen recycling. X needs Pro. You do not need a credit card.',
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

export default function VsMetricoolPage() {
  const { t } = useI18n()
  return (
    <div className="dark min-h-screen bg-panel">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
      {/* NAV */}
      <nav className="border-b border-edge bg-panel bg-panel sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <img src="/logo.png" alt="SocialMate" className="w-8 h-8 rounded-xl" />
            <span className="font-bold tracking-tight text-ink-high leading-tight">SocialMate Studio</span>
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
            Updated December 2026
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight mb-4 text-ink-high">
            SocialMate vs Metricool
          </h1>
          <p className="text-lg text-ink-muted max-w-2xl mx-auto">
            Metricool is the stronger analytics tool. SocialMate gives you more room to post for free, and covers Discord, Telegram and Mastodon.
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
            <p className="text-xs font-bold text-ink-body uppercase tracking-wide mb-2">Metricool</p>
            <p className="font-extrabold text-lg mb-2 text-ink-high">Strong analytics, limited free tier</p>
            <ul className="space-y-1 text-xs text-ink-muted">
              <li>✅ Deep Instagram &amp; TikTok analytics</li>
              <li>✅ Instagram, Facebook, Threads and Pinterest</li>
              <li>❌ 20 posts a month on the free plan</li>
              <li>❌ Doesn&apos;t list Discord, Telegram or Mastodon</li>
              <li>❌ No LinkedIn or X on the free plan</li>
            </ul>
          </div>
          <div className="bg-void text-ink-high rounded-2xl p-6">
            <p className="text-xs font-bold text-ink-body uppercase tracking-wide mb-2">SocialMate</p>
            <p className="font-extrabold text-lg mb-2">250 posts / month. 15+ AI tools. $0.</p>
            <ul className="space-y-1 text-xs text-ink-body">
              <li>✅ 250 posts a month on the free plan</li>
              <li>✅ 15+ AI tools, 50 credits a month free</li>
              <li>✅ Discord, Telegram, Mastodon, Bluesky</li>
              <li>✅ Bulk scheduling free</li>
              <li>✅ Competitor tracking free</li>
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
              <span>Metricool</span>
              <span>{t('vs_shared.table_socialmate')}</span>
            </div>
            {COMPARISON.map((row, i) => (
              <div key={i} className={`grid grid-cols-3 px-5 py-3.5 text-sm border-t border-edge border-edge ${i % 2 === 0 ? 'bg-panel' : 'bg-raised bg-raised'}`}>
                <span className="font-semibold text-ink-body text-xs">{row.feature}</span>
                <span className="text-xs text-ink-muted">{row.metricool}</span>
                <span className="text-xs font-semibold text-ink-high">{row.socialmate}</span>
              </div>
            ))}
          </div>
          </div>
        </div>

        {/* WHY SWITCH */}
        <div className="mb-12">
          <h2 className="text-xl font-extrabold tracking-tight mb-6 text-ink-high">Why teams switch from Metricool</h2>
          <div className="space-y-4">
            {[
              {
                n: '1',
                title: '20 posts a month go quickly',
                desc: 'Metricool\'s free plan is less than one post a day. After that, Starter is $25 a month, or $20 billed yearly. SocialMate\'s free plan allows 250 posts a month, with 1,000 on Pro and 5,000 on Agency.',
              },
              {
                n: '2',
                title: 'Discord, Telegram and Mastodon',
                desc: 'If you run a server, a channel or a Mastodon account, SocialMate posts there on the free plan. Metricool doesn\'t list any of the three.',
              },
              {
                n: '3',
                title: '15+ AI writing tools',
                desc: 'SocialMate includes caption generation, hashtag research, viral hook writing, content repurposing, thread generation, post scoring, trend scanning, competitor intelligence, and more — all on the free tier.',
              },
              {
                n: '4',
                title: 'Bulk scheduling and RSS import are free',
                desc: 'Schedule up to 10 posts at a time and import posts from an RSS feed on the free plan. Pro raises a batch to 50.',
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
          <h2 className="text-2xl font-extrabold tracking-tight mb-3">Need more than 20 posts a month?</h2>
          <p className="text-ink-body text-sm mb-6 max-w-lg mx-auto">
            SocialMate gives you 250 posts/month, 15+ AI tools, 7 platforms (X needs Pro), completely free to start. No credit card required.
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
