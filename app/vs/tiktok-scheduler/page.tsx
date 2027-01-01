'use client'

import Link from 'next/link'
import PublicFooter from '@/components/PublicFooter'
import { useI18n } from '@/contexts/I18nContext'

const COMPARISON = [
  { feature: 'Price',                       tiktoknative: 'Free (built into TikTok)',  socialmate: '$0 — free forever'        },
  { feature: 'Schedule to TikTok',          tiktoknative: '✅',                         socialmate: '✅ (Production API live)' },
  { feature: 'Schedule to Discord',         tiktoknative: '❌',                         socialmate: '✅'                       },
  { feature: 'Schedule to LinkedIn',        tiktoknative: '❌',                         socialmate: '✅'                       },
  { feature: 'Schedule to Bluesky',         tiktoknative: '❌',                         socialmate: '✅'                       },
  { feature: 'Schedule to Telegram',        tiktoknative: '❌',                         socialmate: '✅'                       },
  { feature: 'Schedule to Mastodon',        tiktoknative: '❌',                         socialmate: '✅'                       },
  { feature: 'Schedule to X / Twitter',     tiktoknative: '❌',                         socialmate: '✅ (Pro+)'                       },
  { feature: 'TikTok Script AI Generator',  tiktoknative: '❌',                         socialmate: '✅ 5 credits'              },
  { feature: 'AI caption tools',            tiktoknative: '❌',                         socialmate: '15+ tools, 50 credits/mo free'            },
  { feature: 'Schedule to YouTube',         tiktoknative: '❌',                         socialmate: '✅ (video uploads)'        },
  { feature: 'Bulk scheduling (text posts)', tiktoknative: '❌',                        socialmate: '✅ Free'                   },
  { feature: 'Content calendar',            tiktoknative: 'TikTok-only calendar',       socialmate: '✅ All 8 platforms'        },
  { feature: 'Link in bio (SIGIL)',          tiktoknative: '❌',                         socialmate: '✅ Free'                   },
  { feature: 'Competitor tracking',         tiktoknative: '❌',                         socialmate: '✅ Free (3 accounts)'     },
  { feature: 'Analytics across platforms',  tiktoknative: 'TikTok analytics only',      socialmate: 'Bluesky and Mastodon likes'        },
]

const FAQ = [
  {
    q: "Does TikTok have a built-in scheduler?",
    a: "Yes. TikTok's own tools let you schedule videos ahead of time, but only to TikTok. You cannot use them to schedule content for YouTube, Discord, LinkedIn, Bluesky, or any other platform.",
  },
  {
    q: 'Why use SocialMate instead of Video Studio?',
    a: "If TikTok is your only platform, Video Studio is a reasonable free option. SocialMate helps when you also post to YouTube, Discord, LinkedIn, Bluesky, Telegram or Mastodon: TikTok videos go out from its Video Studio, everything else from Compose, and it all shows on one calendar. You also get a TikTok Script AI generator, 15+ other AI tools, and analytics.",
  },
  {
    q: 'Does SocialMate support TikTok scheduling?',
    a: "Yes. SocialMate received Production API approval from TikTok in May 2026. You can connect your TikTok account at /accounts and schedule TikTok posts from the same dashboard you use for all other platforms. The quota is free — 20 posts/month on the free plan, 60 on Pro, 200 on Agency.",
  },
  {
    q: 'Can SocialMate generate TikTok scripts?',
    a: "Yes. SocialMate has a dedicated TikTok Script Generator AI tool at /ai-features/tiktok-script. Enter your topic, video duration, and tone — it returns a hook, body sections, and CTA. Costs 5 credits (free users get 50 credits/month).",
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

export default function VsTiktokSchedulerPage() {
  const { t } = useI18n()
  return (
    <div className="dark min-h-screen bg-panel">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
      <nav className="border-b border-edge bg-panel sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <img src="/logo.png" alt="SocialMate" className="w-8 h-8 rounded-xl" />
            <span className="font-bold tracking-tight text-ink-high leading-tight">SocialMate Studio</span>
          </Link>
          <div className="flex items-center gap-3">
            <Link href="/login" className="text-xs font-semibold text-ink-body hover:text-ink-high transition-colors">{t('vs_shared.nav_login')}</Link>
            <Link href="/signup" className="text-xs font-bold px-4 py-2 bg-amber/10 text-ink-high rounded-xl hover:opacity-80 transition-all">{t('vs_shared.nav_start_free')}</Link>
          </div>
        </div>
      </nav>

      <div className="max-w-5xl mx-auto px-6 py-12">
        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-2 bg-raised border border-edge-lit rounded-full px-4 py-1.5 text-xs font-bold text-ink-muted mb-4">
            Updated December 2026 — TikTok Production API Live
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight mb-4 text-ink-high">
            SocialMate vs TikTok Native Scheduler
          </h1>
          <p className="text-lg text-ink-body max-w-2xl mx-auto">
            Video Studio only schedules to TikTok. SocialMate schedules TikTok plus 7 other platforms, YouTube included — with a TikTok Script AI generator and analytics. Free to start.
          </p>
          <div className="flex items-center justify-center gap-4 mt-6">
            <Link href="/signup" className="px-6 py-3 bg-amber/10 text-ink-high font-bold rounded-2xl hover:opacity-80 transition-all text-sm">
              {t('vs_shared.cta_try_free')}
            </Link>
            <Link href="/pricing" className="px-6 py-3 border border-edge font-semibold rounded-2xl hover:border-edge transition-all text-sm text-ink-high">
              {t('vs_shared.cta_see_pricing')}
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-12">
          <div className="bg-panel border-2 border-edge rounded-2xl p-6">
            <p className="text-xs font-bold text-ink-body uppercase tracking-wide mb-2">TikTok Native Scheduler</p>
            <p className="font-extrabold text-lg mb-2 text-ink-high">Free TikTok-only scheduling</p>
            <ul className="space-y-1 text-xs text-ink-body">
              <li>✅ Free and built into TikTok</li>
              <li>✅ Schedules TikTok videos ahead of time</li>
              <li>❌ TikTok only — no other platforms</li>
              <li>❌ No AI caption or script tools</li>
              <li>❌ No bulk scheduling</li>
              <li>❌ No link in bio, analytics, or competitor tracking</li>
            </ul>
          </div>
          <div className="bg-void text-ink-high rounded-2xl p-6">
            <p className="text-xs font-bold text-ink-body uppercase tracking-wide mb-2">SocialMate</p>
            <p className="font-extrabold text-lg mb-2">TikTok + 7 platforms. AI Script Generator. Free.</p>
            <ul className="space-y-1 text-xs text-ink-body">
              <li>✅ TikTok scheduling (Production API approved)</li>
              <li>✅ YouTube, Discord, LinkedIn, Bluesky, Telegram, Mastodon, X</li>
              <li>✅ TikTok Script AI Generator built in</li>
              <li>✅ 15+ AI tools, bulk scheduling for text posts</li>
              <li>✅ SIGIL link in bio, analytics, competitor tracking</li>
              <li>✅ No credit card required</li>
            </ul>
          </div>
        </div>

        <div className="mb-12">
          <h2 className="text-xl font-extrabold tracking-tight mb-6 text-ink-high">{t('vs_shared.feature_comparison')}</h2>
          <div className="overflow-x-auto"><div className="bg-panel border border-edge rounded-2xl overflow-hidden min-w-[480px]">
            <div className="grid grid-cols-3 bg-raised px-5 py-3 text-xs font-extrabold text-ink-body uppercase tracking-wide">
              <span>{t('vs_shared.table_feature')}</span>
              <span>TikTok Scheduler</span>
              <span>{t('vs_shared.table_socialmate')}</span>
            </div>
            {COMPARISON.map((row, i) => (
              <div key={i} className={`grid grid-cols-3 px-5 py-3.5 text-sm border-t border-edge ${i % 2 === 0 ? 'bg-panel' : 'bg-raised'}`}>
                <span className="font-semibold text-ink-body text-xs">{row.feature}</span>
                <span className="text-xs text-ink-body">{row.tiktoknative}</span>
                <span className="text-xs font-semibold text-ink-high">{row.socialmate}</span>
              </div>
            ))}
          </div></div>
        </div>

        <div className="mb-12">
          <h2 className="text-xl font-extrabold tracking-tight mb-6 text-ink-high">Why TikTok creators need more than Video Studio</h2>
          <div className="space-y-4">
            {[
              {
                n: '1',
                title: 'Your audience is not only on TikTok',
                desc: "TikTok creators often have Discord servers, LinkedIn profiles, Bluesky followings, and Telegram channels. Video Studio ignores all of them. In SocialMate, one Compose post announces your new video to all of those at once, and the clip itself can go to YouTube as a Short.",
              },
              {
                n: '2',
                title: 'TikTok Script Generator — free with SocialMate',
                desc: "SocialMate includes a dedicated TikTok Script AI generator. Enter your topic, preferred duration (30s, 60s, 3min), and tone — get a complete hook, body breakdown, and CTA. Video Studio has no equivalent AI tool.",
              },
              {
                n: '3',
                title: 'Queue the posts around every video',
                desc: "SocialMate's bulk scheduler lets you upload a spreadsheet of text posts and queue them in one sitting: teasers before a video, links and reminders after it. TikTok videos themselves are scheduled one at a time in Video Studio.",
              },
              {
                n: '4',
                title: 'Platform independence matters',
                desc: "If your whole content plan lives inside one app, it changes whenever that app does. SocialMate keeps your calendar, captions and other platforms in one place, and posts to TikTok through TikTok's official API.",
              },
            ].map((r) => (
              <div key={r.n} className="flex gap-4 p-5 bg-raised border border-edge rounded-2xl hover:border-edge transition-all">
                <div className="w-8 h-8 bg-amber/10 text-ink-high rounded-full flex items-center justify-center text-sm font-extrabold flex-shrink-0">{r.n}</div>
                <div>
                  <p className="text-sm font-extrabold mb-1 text-ink-high">{r.title}</p>
                  <p className="text-xs text-ink-body leading-relaxed">{r.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="mb-12">
          <h2 className="text-xl font-extrabold tracking-tight mb-6 text-ink-high">{t('vs_shared.faq_heading')}</h2>
          <div className="space-y-4">
            {FAQ.map((faq, i) => (
              <div key={i} className="p-5 bg-raised border border-edge rounded-2xl">
                <p className="text-sm font-extrabold mb-2 text-ink-high">{faq.q}</p>
                <p className="text-xs text-ink-body leading-relaxed">{faq.a}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-void text-ink-high rounded-2xl p-8 text-center">
          <h2 className="text-2xl font-extrabold tracking-tight mb-3">TikTok is just one platform. Reach all 8.</h2>
          <p className="text-ink-body text-sm mb-6 max-w-lg mx-auto">
            TikTok + 7 more platforms (X needs Pro), YouTube included, AI Script Generator — free to start.
          </p>
          <Link href="/signup" className="inline-block bg-amber/10 text-ink-high font-bold px-8 py-3.5 rounded-2xl hover:opacity-90 transition-all text-sm">
            {t('vs_shared.cta_create_free')}
          </Link>
          <p className="text-ink-muted text-xs mt-3">{t('vs_shared.cta_no_card')}</p>
        </div>
      </div>
      <PublicFooter />
    </div>
  )
}
