'use client'

import Link from 'next/link'
import PublicLayout from '@/components/PublicLayout'
import { useI18n } from '@/contexts/I18nContext'
import { Banknote, Bot, CalendarDays, Clock, Flame, Gift, Mic, PenLine, Recycle, Rocket, Satellite, Zap } from 'lucide-react'
import PlatformIcon, { hasPlatformIcon } from '@/components/landing/PlatformIcon'
import { SOON_PLATFORMS } from '@/lib/site-facts'
import { Globe } from 'lucide-react'


function PlatformGlyph({ id, size = 16, className = '' }: { id: string; size?: number; className?: string }) {
  if (!hasPlatformIcon(id)) return <Globe size={size} className={className} strokeWidth={1.75} />
  return <PlatformIcon name={id} size={size} className={className} />
}

const LIVE_PLATFORMS = [
  { name: 'Bluesky',     icon: 'bluesky', note: 'Live' },
  { name: 'X / Twitter', icon: 'twitter', note: 'Live' },
  { name: 'Mastodon',    icon: 'mastodon', note: 'Live' },
  { name: 'Discord',     icon: 'discord', note: 'Live' },
  { name: 'Telegram',    icon: 'telegram', note: 'Live' },
  { name: 'TikTok',      icon: 'tiktok', note: 'Live' },
  { name: 'YouTube',     icon: 'youtube', note: 'Live' },
  { name: 'LinkedIn',    icon: 'linkedin', note: 'Live' },
]

const COMING_PLATFORMS = SOON_PLATFORMS

const PAIN_POINTS = [
  {
    before: 'Open TikTok. Post. Open X. Post. Open LinkedIn. Post. Open Bluesky. Post. 45 minutes gone.',
    after:  'Write once and send it to Bluesky, LinkedIn, Mastodon, Discord and Telegram together. Videos go to YouTube and TikTok from the same app.',
    icon:   Clock,
  },
  {
    before: 'Try to post daily. Miss three days. Engagement tanks. Feel guilty. Repeat.',
    after:  'Batch a week of content in one sitting. Post consistently without burning out.',
    icon:   CalendarDays,
  },
  {
    before: 'Stare at the caption box. No ideas. No energy. Skip posting entirely.',
    after:  'AI writes your captions, hooks, threads, and content ideas. You just edit and approve.',
    icon:   PenLine,
  },
  {
    before: 'Hootsuite wants $99/month. Buffer wants $18. You have 5 platforms and a $0 budget.',
    after:  'Get the same scheduling power for $8/month — or completely free.',
    icon:   Banknote,
  },
]

const FEATURES = [
  {
    title: '8 Platforms, One Dashboard',
    desc:  'Bluesky, TikTok, YouTube, LinkedIn, Discord, Telegram and Mastodon free, plus X on Pro. Text posts go out together from Compose, videos to YouTube and TikTok from the same app.',
    icon:  Satellite,
    badge: 'Free',
  },
  {
    title: 'SOMA — AI Content OS',
    desc:  'Tell SOMA your niche and voice. It generates a full week of platform-native posts automatically — LinkedIn thoughts, X threads, Discord updates. Done.',
    icon:  Zap,
    badge: 'Pro',
  },
  {
    title: 'AI Caption & Hook Writer',
    desc:  '20+ AI tools: caption generator, viral hook writer, thread builder, content repurposer, hashtag suggestions, post scorer. All powered by Google Gemini.',
    icon:  Bot,
    badge: 'Free',
  },
  {
    title: 'Content Calendar',
    desc:  'Visual calendar view of everything scheduled. Drag, drop, reschedule. See your whole month at a glance. Never wonder "did I post today?" again.',
    icon:  CalendarDays,
    badge: 'Free',
  },
  {
    title: 'Content Repurposer',
    desc:  'Turn one piece of content into 6 formats: Twitter thread, LinkedIn post, email, short hook, caption, audiogram text. 1 click.',
    icon:  Recycle,
    badge: 'Pro',
  },
  {
    title: 'Posting Streak Tracker',
    desc:  'GitHub-style 365-day heatmap. See your consistency, longest streak, and total posts. Streak notifications keep you motivated when you\'re close to a milestone.',
    icon:  Flame,
    badge: 'Free',
  },
  {
    title: 'Free Plan That Actually Works',
    desc:  '50 AI credits, 7 platforms (X needs Pro), full scheduling calendar, link in bio, drafts, evergreen recycling. Not a demo. A real tool you can run your whole presence on.',
    icon:  Gift,
    badge: 'Free',
  },
  {
    title: 'Brand Voice AI',
    desc:  'Train the AI on your tone, vocabulary, and style. Every generated post sounds like you — not a template. Your audience will never know it was AI-assisted.',
    icon:  Mic,
    badge: 'Pro',
  },
  {
    title: 'Smart Queue & Auto-Schedule',
    desc:  'Have drafts piling up? Smart Queue automatically fills your schedule at optimal times on each platform. 1 click and your queue is full.',
    icon:  Rocket,
    badge: 'Pro',
  },
]

const COMPARISON = [
  { tool: 'Hootsuite Pro',      price: '$99/mo',  platforms: 10, ai: 'Add-on',  free: '✗' },
  { tool: 'Buffer Essentials',  price: '$18/mo',  platforms: 3,  ai: 'Limited', free: '✗' },
  { tool: 'Later Starter',      price: '$18/mo',  platforms: 1,  ai: 'Limited', free: '✗' },
  { tool: 'SocialMate Pro',     price: '$8/mo',   platforms: 8,  ai: '500 cr',  free: '50cr', highlight: true },
]

const FAQ = [
  {
    q: 'Is the free plan actually useful or is it a bait-and-switch?',
    a: 'It\'s genuinely useful. 50 AI credits, 7 platforms (X needs Pro), scheduling calendar, link in bio, drafts, evergreen recycling. The free plan isn\'t a demo — it\'s a real tool. You\'ll outgrow it at some point, but it\'s not stripped down to force upgrades.',
  },
  {
    q: 'Do I need to be on all 8 platforms?',
    a: 'No. Connect only what you actually use. You could connect just TikTok and Bluesky and use SocialMate as a two-platform scheduler. But having more connected costs nothing extra, so you might as well let posts go everywhere.',
  },
  {
    q: 'What is SOMA and do I need it?',
    a: 'SOMA is SocialMate\'s AI content system. You give it context about your brand and niche, and it generates a full week of platform-native posts automatically. If you hate creating content from scratch, SOMA handles it. It\'s a Pro+ feature.',
  },
  {
    q: 'Can I use this if I\'m just starting out with zero followers?',
    a: 'Yes, and it\'s actually more valuable early on when you need consistency to build an audience. The free plan covers everything you need to stay consistent across 7 platforms (X needs Pro) while you grow.',
  },
  {
    q: 'What platforms are actually live today?',
    a: 'Bluesky, X/Twitter, Mastodon, Discord, Telegram, TikTok, YouTube and LinkedIn are all live. Instagram, Facebook and Threads come next, once Meta approves SocialMate; /roadmap has honest status updates. Pinterest declined our application.',
  },
  {
    q: 'Can I schedule TikTok posts?',
    a: 'Yes. TikTok Production API is live. Connect at /accounts and schedule TikTok posts from the same compose window as all your other platforms.',
  },
]

export default function ContentCreatorsPage() {
  const { t } = useI18n()
  return (
    <PublicLayout>

      {/* ─── HERO ─── */}
      <section className="text-ink-high py-24 px-6 text-center">
        <p className="text-xs font-bold text-amber uppercase tracking-widest mb-4">{t('for_content.eyebrow')}</p>
        <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-tight max-w-3xl mx-auto mb-6">
          {t('for_content.hero_title_1')}<br />
          <span className="text-amber">{t('for_content.hero_title_2')}</span>
        </h1>
        <p className="text-ink-body max-w-xl mx-auto text-base leading-relaxed mb-8">
          {t('for_content.hero_desc')}
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center items-center">
          <Link href="/signup"
            className="bg-amber/10 hover:bg-amber/10 text-ink-high font-bold px-8 py-4 rounded-xl text-sm transition-all w-full sm:w-auto text-center">
            {t('for_content.hero_cta_primary')}
          </Link>
          <Link href="/features"
            className="border border-edge hover:border-edge text-ink-body hover:text-ink-high font-bold px-8 py-4 rounded-xl text-sm transition-all w-full sm:w-auto text-center">
            {t('for_content.hero_cta_secondary')}
          </Link>
        </div>
        <p className="text-ink-muted text-xs mt-4">{t('for_content.hero_note')}</p>
      </section>

      {/* ─── PAIN POINTS ─── */}
      <section className="text-ink-high py-20 px-6">
        <div className="max-w-4xl mx-auto">
          <p className="text-center text-xs font-bold text-ink-muted uppercase tracking-widest mb-3">{t('for_content.pain_eyebrow')}</p>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-center mb-12">
            {t('for_content.pain_title')}
          </h2>
          <div className="space-y-5">
            {PAIN_POINTS.map((p, i) => (
              <div key={i} className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-stretch">
                <div className="bg-panel border border-edge rounded-2xl p-5">
                  <p className="text-xs text-alert font-bold uppercase tracking-wide mb-2">{t('for_content.pain_before_label')}</p>
                  <p className="text-sm text-ink-body leading-relaxed">{p.before}</p>
                </div>
                <div className="bg-amber/10 border border-amber rounded-2xl p-5">
                  <p className="text-xs text-amber font-bold uppercase tracking-wide mb-2">{t('for_content.pain_after_label')}</p>
                  <p className="text-sm text-ink-high leading-relaxed"><p.icon className="inline w-4 h-4 align-text-bottom mr-1" strokeWidth={1.75} />{p.after}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── FEATURES ─── */}
      <section className="text-ink-high py-20 px-6">
        <div className="max-w-5xl mx-auto">
          <p className="text-center text-xs font-bold text-amber uppercase tracking-widest mb-3">{t('for_content.features_eyebrow')}</p>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-center mb-3">
            {t('for_content.features_title')}
          </h2>
          <p className="text-center text-ink-body text-sm mb-12 max-w-lg mx-auto">
            {t('for_content.features_desc')}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {FEATURES.map((f, i) => (
              <div key={i} className="bg-panel border border-edge rounded-2xl p-5">
                <div className="flex items-start justify-between mb-3">
                  <f.icon className="w-6 h-6 text-ink-muted" strokeWidth={1.75} />
                  <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                    f.badge === 'Free'
                      ? 'bg-jade/10 text-jade'
                      : 'bg-amber/10 text-amber'
                  }`}>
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

      {/* ─── PLATFORMS ─── */}
      <section className="text-ink-high py-20 px-6">
        <div className="max-w-4xl mx-auto text-center">
          <p className="text-xs font-bold text-ink-muted uppercase tracking-widest mb-3">{t('for_content.platforms_eyebrow')}</p>
          <h2 className="text-2xl sm:text-3xl font-extrabold mb-3">{t('for_content.platforms_title')}</h2>
          <p className="text-ink-body text-sm mb-8">{t('for_content.platforms_desc')}</p>

          <div className="flex flex-wrap justify-center gap-3 mb-12">
            {LIVE_PLATFORMS.map((p) => (
              <div key={p.name}
                className="flex items-center gap-2 bg-panel border border-edge rounded-xl px-4 py-2.5">
                <PlatformGlyph id={p.icon} size={18} />
                <span className="text-sm font-bold">{p.name}</span>
                <span className="text-xs bg-jade/10 text-jade px-2 py-0.5 rounded-full font-bold">{t('for_content.platforms_live_badge')}</span>
              </div>
            ))}
          </div>

          <h3 className="text-base font-extrabold text-ink-body mb-4">{t('for_content.platforms_coming_title')}</h3>
          <p className="text-ink-muted text-xs mb-6 max-w-md mx-auto">
            Actively working through platform API applications. See the full{' '}
            <Link href="/roadmap" className="text-amber hover:text-amber underline">roadmap</Link>{' '}
            for honest ETAs.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            {COMING_PLATFORMS.map((p) => (
              <div key={p.name}
                className="flex items-center gap-2 bg-panel border border-edge rounded-xl px-4 py-2.5 opacity-60">
                <PlatformGlyph id={p.icon} size={18} />
                <span className="text-sm font-bold text-ink-body">{p.name}</span>
                <span className="text-xs bg-raised text-ink-muted px-2 py-0.5 rounded-full font-bold">{t('for_content.platforms_coming_badge')}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── COMPARISON ─── */}
      <section className="text-ink-high py-20 px-6">
        <div className="max-w-3xl mx-auto">
          <p className="text-center text-xs font-bold text-ink-muted uppercase tracking-widest mb-3">{t('for_content.pricing_eyebrow')}</p>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-center mb-3">{t('for_content.pricing_title')}</h2>
          <p className="text-center text-ink-body text-sm mb-12">{t('for_content.pricing_desc')}</p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-edge text-xs text-ink-muted uppercase tracking-wide">
                  <th className="py-3 pr-4">Tool</th>
                  <th className="py-3 pr-4">Monthly</th>
                  <th className="py-3 pr-4">Platforms</th>
                  <th className="py-3 pr-4">AI</th>
                  <th className="py-3">Free tier</th>
                </tr>
              </thead>
              <tbody>
                {COMPARISON.map((row, i) => (
                  <tr key={i} className={`border-b border-edge ${row.highlight ? 'bg-amber/10' : ''}`}>
                    <td className={`py-3 pr-4 font-bold ${row.highlight ? 'text-amber' : 'text-ink-body'}`}>
                      {row.tool} {row.highlight && '←'}
                    </td>
                    <td className={`py-3 pr-4 ${row.highlight ? 'text-amber font-extrabold' : 'text-ink-body'}`}>{row.price}</td>
                    <td className={`py-3 pr-4 ${row.highlight ? 'text-ink-high font-bold' : 'text-ink-body'}`}>{row.platforms}</td>
                    <td className={`py-3 pr-4 ${row.highlight ? 'text-ink-high font-bold' : 'text-ink-body'}`}>{row.ai}</td>
                    <td className={`py-3 ${row.highlight ? 'text-ink-high font-bold' : 'text-ink-body'}`}>{row.free}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-xs text-ink-muted mt-3">Prices approximate as of May 2026.</p>
          </div>
        </div>
      </section>

      {/* ─── FAQ ─── */}
      <section className="text-ink-high py-20 px-6">
        <div className="max-w-3xl mx-auto">
          <p className="text-center text-xs font-bold text-ink-muted uppercase tracking-widest mb-3">{t('for_content.faq_eyebrow')}</p>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-center mb-12">{t('for_content.faq_title')}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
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
      <section className="bg-gradient-to-b from-amber-950 to-black text-ink-high py-20 px-6 text-center">
        <h2 className="text-2xl sm:text-3xl font-extrabold mb-4">
          {t('for_content.bottom_title')}
        </h2>
        <p className="text-ink-body text-sm mb-8 max-w-md mx-auto">
          {t('for_content.bottom_desc')}
        </p>
        <Link href="/signup"
          className="inline-block bg-amber/10 hover:bg-amber/10 text-ink-high font-bold px-10 py-4 rounded-xl text-sm transition-all">
          {t('for_content.bottom_cta')}
        </Link>
        <p className="text-ink-muted text-xs mt-4">{t('for_content.bottom_note')}</p>
      </section>

    </PublicLayout>
  )
}
