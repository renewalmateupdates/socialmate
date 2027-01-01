'use client'

import Link from 'next/link'
import PublicLayout from '@/components/PublicLayout'
import { useI18n } from '@/contexts/I18nContext'
import { AlarmClock, Banknote, Bot, CalendarDays, Clapperboard, Music2, PenLine, Rocket, Smartphone } from 'lucide-react'
import PlatformIcon, { hasPlatformIcon } from '@/components/landing/PlatformIcon'
import { SOON_PLATFORMS } from '@/lib/site-facts'
import { YOUTUBE_UPLOADS_PER_DAY, YOUTUBE_UPLOADS_PER_MONTH } from '@/lib/youtube-limits'
import { Globe } from 'lucide-react'


function PlatformGlyph({ id, size = 16, className = '' }: { id: string; size?: number; className?: string }) {
  if (!hasPlatformIcon(id)) return <Globe size={size} className={className} strokeWidth={1.75} />
  return <PlatformIcon name={id} size={size} className={className} />
}

const FAQ = [
  {
    q: 'Is TikTok scheduling really free on SocialMate?',
    a: "Yes. The free plan schedules 20 TikTok videos a month, and posting one right away never counts against a limit. TikTok charges us nothing per post, so we don't charge you for it. Need more? 20 extra scheduled videos are $1.99, one time, and they never expire.",
  },
  {
    q: 'What is the TikTok video limit per month?',
    a: 'Free plan: 20 TikTok videos per month. Pro ($8/month): 60 videos per month. Agency ($29/month): 200 videos per month. Those are scheduled videos. Post now and Send to drafts keep working after you reach the number.',
  },
  {
    q: 'Do I need a TikTok Pro or Business account to use SocialMate?',
    a: "No Pro or Business account required. SocialMate uses TikTok's Content Posting API which works with standard personal TikTok accounts. Just connect your account at /accounts and you're ready to schedule.",
  },
  {
    q: 'How does SocialMate post to TikTok?',
    a: "SocialMate uses TikTok's official Content Posting API, approved for production. TikTok has also approved SocialMate for direct posting. When you schedule a video, SocialMate stores it securely and posts it to your TikTok profile at the time you picked, with the privacy setting you chose. No third-party workarounds.",
  },
  {
    q: 'Can I post the same video to YouTube Shorts?',
    a: `Yes, from one upload. Add the video in Video Studio, tick "Also post to YouTube Shorts", and it goes to both, now or at the time you pick. A vertical or square video of up to 3 minutes becomes a Short. Use your original file rather than a download with a TikTok watermark. It is free on every plan, up to ${YOUTUBE_UPLOADS_PER_DAY} uploads a day and ${YOUTUBE_UPLOADS_PER_MONTH} a month per account.`,
  },
  {
    q: 'Can I schedule TikTok videos from my computer?',
    a: 'Yes. SocialMate runs in any browser, on a computer or a phone. Open Video Studio, choose an MP4 or MOV file of up to 50 MB, write the caption, pick who can see it and set the time. Your computer can be off when it posts.',
  },
  {
    q: 'What if I have no video to post?',
    a: 'Make one in your browser. Words to video turns a few lines of text into a vertical video with music, the clip maker cuts a long recording into captioned clips, and Video Studio can turn your photos into a video. All three are free with an account and add no watermark.',
  },
  {
    q: 'Does SocialMate put a watermark on my videos?',
    a: 'No. Nothing is added to your video on any plan, including Free.',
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

const LIVE_PLATFORMS = [
  { name: 'TikTok',     icon: 'tiktok', note: 'Live', highlight: true },
  { name: 'YouTube',    icon: 'youtube', note: 'Live', highlight: false },
  { name: 'Bluesky',   icon: 'bluesky', note: 'Live', highlight: false },
  { name: 'X / Twitter', icon: 'twitter', note: 'Live', highlight: false },
  { name: 'Mastodon',  icon: 'mastodon', note: 'Live', highlight: false },
  { name: 'Discord',   icon: 'discord', note: 'Live', highlight: false },
  { name: 'Telegram',  icon: 'telegram', note: 'Live', highlight: false },
  { name: 'LinkedIn',  icon: 'linkedin', note: 'Live', highlight: false },
]

const COMING_PLATFORMS = SOON_PLATFORMS

const PAIN_POINTS = [
  {
    before: 'Set an alarm at 7 PM. Open TikTok. Hope you don\'t forget. Post manually every single day.',
    after:  'Schedule weeks of TikTok videos in one session. Each one reaches TikTok at the time you picked.',
    icon:   AlarmClock,
  },
  {
    before: 'Manage TikTok in one app, Bluesky in another, Discord in a third. Five tabs, all chaos.',
    after:  'One dashboard for all 8 platforms: TikTok from its own Studio, everything else from Compose, one calendar.',
    icon:   Smartphone,
  },
  {
    before: 'Pay $18+/month to a tool that charges extra or locks TikTok behind a paid plan.',
    after:  'TikTok scheduling is free on SocialMate. No per-post charges. No upgrade required.',
    icon:   Banknote,
  },
]

const FEATURES = [
  {
    title: 'TikTok Direct Scheduling',
    desc:  'Schedule TikTok videos through the official Content Posting API. Pick your video, write a caption, set a time, and SocialMate posts it to your TikTok profile then.',
    icon:  Music2,
    live:  true,
    badge: 'Live now',
  },
  {
    title: 'Video Studio',
    desc:  'Trim your video, choose who can see it, add a caption, then post it now, schedule it or send it to your TikTok drafts.',
    icon:  Clapperboard,
    live:  true,
    badge: 'Live now',
  },
  {
    title: 'TikTok Script Generator',
    desc:  'Describe your idea and get a script with a hook, a body and a closing line to film from. Uses 5 AI credits per script, on every plan.',
    icon:  Bot,
    live:  true,
    badge: 'Live now',
  },
  {
    title: 'Cross-Platform Posting',
    desc:  'One upload in Video Studio posts to TikTok and YouTube Shorts together. Bluesky, Mastodon, Discord, Telegram and LinkedIn go out from Compose on the same calendar, and X on Pro.',
    icon:  Rocket,
    live:  true,
    badge: 'Live now',
  },
  {
    title: 'AI Caption Writer',
    desc:  'Write TikTok captions with hashtags, hooks, and emojis in one click. The AI knows TikTok character limits and what captions actually perform.',
    icon:  PenLine,
    live:  true,
    badge: 'Live now',
  },
  {
    title: 'TikTok Queue',
    desc:  'Every scheduled TikTok video shows in your Queue with its time, and you can cancel one before it goes out.',
    icon:  CalendarDays,
    live:  true,
    badge: 'Live now',
  },
]

const PRICING = [
  {
    plan:     'Free',
    price:    '$0',
    note:     'forever',
    tiktok:   '20 TikTok videos/month',
    credits:  '50 AI credits/month',
    cta:      'Connect TikTok Free',
    href:     '/signup',
    highlight: false,
  },
  {
    plan:     'Pro',
    price:    '$8',
    note:     '/month',
    tiktok:   '60 TikTok videos/month',
    credits:  '500 AI credits/month',
    cta:      'Go Pro',
    href:     '/signup',
    highlight: true,
  },
  {
    plan:     'Agency',
    price:    '$29',
    note:     '/month',
    tiktok:   '200 TikTok videos/month',
    credits:  '2,000 AI credits/month',
    cta:      'Go Agency',
    href:     '/signup',
    highlight: false,
  },
]

export default function TikTokCreatorsPage() {
  const { t } = useI18n()
  return (
    <PublicLayout>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />

      {/* ─── HERO ─── */}
      <section className="bg-[#0a0a0a] text-ink-high py-24 px-6 text-center">
        <div className="inline-flex items-center gap-2 bg-jade/10 border border-jade/40 rounded-full px-4 py-1.5 text-xs font-bold text-jade mb-6">
          {t('for_tiktok.api_badge')}
        </div>
        <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-tight max-w-3xl mx-auto mb-6">
          {t('for_tiktok.hero_title_1')}{' '}
          <span className="text-[#f59e0b]">{t('for_tiktok.hero_title_2')}</span>
        </h1>
        <p className="text-ink-body max-w-xl mx-auto text-base leading-relaxed mb-8">
          {t('for_tiktok.hero_desc')}
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center items-center">
          <Link
            href="/signup"
            className="bg-[#f59e0b] hover:opacity-90 text-ink-high font-bold px-8 py-4 rounded-xl text-sm transition-all w-full sm:w-auto text-center"
          >
            {t('for_tiktok.hero_cta_primary')}
          </Link>
          <Link
            href="/pricing"
            className="border border-edge hover:border-edge text-ink-body hover:text-ink-high font-bold px-8 py-4 rounded-xl text-sm transition-all w-full sm:w-auto text-center"
          >
            {t('for_tiktok.hero_cta_secondary')}
          </Link>
        </div>
        <p className="text-ink-muted text-xs mt-4">
          {t('for_tiktok.hero_note')}
        </p>
      </section>

      {/* ─── PAIN POINTS ─── */}
      <section className="text-ink-high py-20 px-6">
        <div className="max-w-4xl mx-auto">
          <p className="text-center text-xs font-bold text-ink-muted uppercase tracking-widest mb-3">{t('for_tiktok.pain_eyebrow')}</p>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-center mb-12">
            {t('for_tiktok.pain_title')}
          </h2>
          <div className="space-y-6">
            {PAIN_POINTS.map((p, i) => (
              <div key={i} className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                <div className="bg-panel border border-edge rounded-2xl p-5">
                  <p className="text-xs text-alert font-bold uppercase tracking-wide mb-2">{t('for_tiktok.pain_before_label')}</p>
                  <p className="text-sm text-ink-body leading-relaxed">{p.before}</p>
                </div>
                <div className="bg-[#f59e0b]/10 border border-[#f59e0b]/30 rounded-2xl p-5">
                  <p className="text-xs text-[#f59e0b] font-bold uppercase tracking-wide mb-2">{t('for_tiktok.pain_after_label')}</p>
                  <p className="text-sm text-ink-high leading-relaxed"><p.icon className="inline w-4 h-4 align-text-bottom mr-1" strokeWidth={1.75} />{p.after}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── FEATURES ─── */}
      <section className="bg-[#0a0a0a] text-ink-high py-20 px-6">
        <div className="max-w-5xl mx-auto">
          <p className="text-center text-xs font-bold text-[#f59e0b] uppercase tracking-widest mb-3">{t('for_tiktok.features_eyebrow')}</p>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-center mb-3">
            {t('for_tiktok.features_title')}
          </h2>
          <p className="text-center text-ink-body text-sm mb-12 max-w-xl mx-auto">
            {t('for_tiktok.features_desc')}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {FEATURES.map((f, i) => (
              <div
                key={i}
                className="rounded-2xl p-5 border bg-panel border-edge"
              >
                <div className="flex items-start justify-between mb-3">
                  <f.icon className="w-6 h-6 text-ink-muted" strokeWidth={1.75} />
                  <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-jade/10 text-jade">
                    {f.badge}
                  </span>
                </div>
                <h3 className="text-sm font-extrabold mb-2">{f.title}</h3>
                <p className="text-xs text-ink-body leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── WHY FREE ─── */}
      <section className="bg-gradient-to-b from-[#f59e0b]/10 to-gray-950 text-ink-high py-20 px-6">
        <div className="max-w-3xl mx-auto text-center">
          <p className="text-xs font-bold text-[#f59e0b] uppercase tracking-widest mb-3">{t('for_tiktok.why_free_eyebrow')}</p>
          <h2 className="text-2xl sm:text-3xl font-extrabold mb-6">
            {t('for_tiktok.why_free_title')}
          </h2>
          <p className="text-ink-body text-sm leading-relaxed mb-8 max-w-2xl mx-auto">
            {t('for_tiktok.why_free_desc')}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-left">
            {[
              { platform: 'TikTok', cost: '$0 per post', note: 'Free on all plans', color: 'text-jade' },
              { platform: 'Bluesky / Mastodon / Discord / Telegram', cost: '$0 per post', note: 'Open APIs — always free', color: 'text-jade' },
              { platform: 'X / Twitter', cost: 'Paid per post', note: 'With Pro, Agency or an X Booster pack', color: 'text-amber' },
            ].map((r, i) => (
              <div key={i} className="bg-void border border-edge rounded-2xl p-5">
                <p className="text-xs font-extrabold text-ink-body mb-1">{r.platform}</p>
                <p className={`text-lg font-black mb-1 ${r.color}`}>{r.cost}</p>
                <p className="text-xs text-ink-muted">{r.note}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── PLATFORMS ─── */}
      <section className="bg-[#0a0a0a] text-ink-high py-20 px-6">
        <div className="max-w-4xl mx-auto text-center">
          <p className="text-xs font-bold text-ink-muted uppercase tracking-widest mb-3">{t('for_tiktok.platforms_eyebrow')}</p>
          <h2 className="text-2xl sm:text-3xl font-extrabold mb-3">{t('for_tiktok.platforms_title')}</h2>
          <p className="text-ink-body text-sm mb-8">{t('for_tiktok.platforms_desc')}</p>

          <div className="flex flex-wrap justify-center gap-3 mb-12">
            {LIVE_PLATFORMS.map((p) => (
              <div
                key={p.name}
                className={`flex items-center gap-2 rounded-xl px-4 py-2.5 border ${
                  p.highlight
                    ? 'bg-[#f59e0b]/10 border-[#f59e0b]/40'
                    : 'bg-panel border-edge'
                }`}
              >
                <PlatformGlyph id={p.icon} size={18} />
                <span className="text-sm font-bold">{p.name}</span>
                <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${
                  p.highlight ? 'bg-[#f59e0b]/20 text-[#f59e0b]' : 'bg-jade/10 text-jade'
                }`}>
                  {t('for_tiktok.platforms_live_badge')}
                </span>
              </div>
            ))}
          </div>

          <h3 className="text-base font-extrabold text-ink-body mb-4">{t('for_tiktok.platforms_coming_title')}</h3>
          <div className="flex flex-wrap justify-center gap-3">
            {COMING_PLATFORMS.map((p) => (
              <div
                key={p.name}
                className="flex items-center gap-2 bg-panel border border-edge rounded-xl px-4 py-2.5 opacity-60"
              >
                <PlatformGlyph id={p.icon} size={18} />
                <span className="text-sm font-bold text-ink-body">{p.name}</span>
                <span className="text-xs bg-raised text-ink-muted px-2 py-0.5 rounded-full font-bold">{t('for_tiktok.platforms_coming_badge')}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── PRICING ─── */}
      <section className="text-ink-high py-20 px-6">
        <div className="max-w-4xl mx-auto text-center">
          <p className="text-xs font-bold text-ink-muted uppercase tracking-widest mb-3">{t('for_tiktok.pricing_eyebrow')}</p>
          <h2 className="text-2xl sm:text-3xl font-extrabold mb-3">
            {t('for_tiktok.pricing_title')}
          </h2>
          <p className="text-ink-body text-sm mb-12">
            {t('for_tiktok.pricing_desc')}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
            {PRICING.map((tier) => (
              <div
                key={tier.plan}
                className={`rounded-2xl p-6 border ${
                  tier.highlight
                    ? 'bg-[#f59e0b]/10 border-[#f59e0b]/50 ring-1 ring-[#f59e0b]/30'
                    : 'bg-panel border-edge'
                }`}
              >
                {tier.highlight && (
                  <p className="text-xs font-bold text-[#f59e0b] uppercase tracking-widest mb-3">{t('for_tiktok.pricing_most_popular')}</p>
                )}
                <p className="text-sm font-extrabold mb-1">{tier.plan}</p>
                <div className="flex items-end gap-1 mb-4">
                  <span className="text-3xl font-black">{tier.price}</span>
                  <span className="text-ink-body text-sm mb-1">{tier.note}</span>
                </div>
                <ul className="text-xs text-ink-body space-y-2 mb-6 text-left">
                  <li>✓ {tier.tiktok}</li>
                  <li>✓ {tier.credits}</li>
                  <li>✓ {tier.plan === 'Free' ? t('common.free_plan_platforms') : t('for_tiktok.pricing_feature_platforms')}</li>
                  <li>✓ {t('for_tiktok.pricing_feature_ai')}</li>
                  <li>✓ {t('for_tiktok.pricing_feature_script')}</li>
                  <li>✓ {t('for_tiktok.pricing_feature_calendar')}</li>
                </ul>
                <Link
                  href={tier.href}
                  className={`block text-center text-sm font-bold py-3 rounded-xl transition-all ${
                    tier.highlight
                      ? 'bg-[#f59e0b] hover:opacity-90 text-ink-high'
                      : 'bg-panel text-ink-high hover:opacity-80'
                  }`}
                >
                  {tier.cta} →
                </Link>
              </div>
            ))}
          </div>
          <p className="text-ink-muted text-xs">{t('for_tiktok.pricing_note')}</p>
        </div>
      </section>

      {/* ─── FAQ ─── */}
      <section className="bg-[#0a0a0a] text-ink-high py-20 px-6">
        <div className="max-w-3xl mx-auto">
          <p className="text-center text-xs font-bold text-ink-muted uppercase tracking-widest mb-3">{t('for_tiktok.faq_eyebrow')}</p>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-center mb-12">{t('for_tiktok.faq_title')}</h2>
          <div className="space-y-6">
            {FAQ.map((item, i) => (
              <div key={i} className="border-b border-edge pb-6 last:border-0">
                <h3 className="text-sm font-extrabold mb-2">{item.q}</h3>
                <p className="text-sm text-ink-body leading-relaxed">{item.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── BOTTOM CTA ─── */}
      <section className="bg-gradient-to-br from-[#f59e0b]/20 via-gray-950 to-[#0a0a0a] text-ink-high py-20 px-6 text-center">
        <h2 className="text-2xl sm:text-3xl font-extrabold mb-4">
          {t('for_tiktok.bottom_title')}
        </h2>
        <p className="text-ink-body text-sm mb-8 max-w-md mx-auto">
          {t('for_tiktok.bottom_desc')}
        </p>
        <Link
          href="/signup"
          className="inline-block bg-[#f59e0b] hover:opacity-90 text-ink-high font-bold px-10 py-4 rounded-xl text-sm transition-all"
        >
          {t('for_tiktok.bottom_cta')}
        </Link>
        <p className="text-ink-muted text-xs mt-4">{t('for_tiktok.bottom_note')}</p>
      </section>
    </PublicLayout>
  )
}
