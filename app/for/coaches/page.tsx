'use client'

import Link from 'next/link'
import PublicLayout from '@/components/PublicLayout'
import { useI18n } from '@/contexts/I18nContext'
import { Activity, BarChart3, Bot, Brain, Briefcase, CalendarDays, Clock, DollarSign, Megaphone, MessageCircle, Mic, PenLine, Recycle, Sprout, Target, TrendingUp, Zap } from 'lucide-react'
import PlatformIcon, { hasPlatformIcon } from '@/components/landing/PlatformIcon'
import { Globe } from 'lucide-react'


function PlatformGlyph({ id, size = 16, className = '' }: { id: string; size?: number; className?: string }) {
  if (!hasPlatformIcon(id)) return <Globe size={size} className={className} strokeWidth={1.75} />
  return <PlatformIcon name={id} size={size} className={className} />
}

const PERSONAS = [
  { label: 'Life coach',           icon: Sprout },
  { label: 'Business coach',       icon: Briefcase },
  { label: 'Health coach',         icon: Activity },
  { label: 'Career consultant',    icon: TrendingUp },
  { label: 'Executive coach',      icon: Target },
  { label: 'Financial advisor',    icon: DollarSign },
  { label: 'Marketing consultant', icon: Megaphone },
  { label: 'Mindset coach',        icon: Brain },
]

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

const PAIN_POINTS = [
  {
    before: 'Client work fills every hour. No time left to post. No visibility, no new clients.',
    after:  'Schedule a full week of content on Sunday. Show up every day without lifting a finger.',
    icon:   Clock,
  },
  {
    before: 'Stare at a blank screen trying to write something that sounds "thought leader-y." 45 minutes gone.',
    after:  'AI writes thought leadership posts in your voice in 3 seconds. You just review and approve.',
    icon:   PenLine,
  },
  {
    before: 'Feel weird promoting yourself. Posting feels inauthentic.',
    after:  'SOMA generates content from your actual ideas and methods — not generic fluff.',
    icon:   Target,
  },
  {
    before: 'LinkedIn is where your clients are, but you never post consistently enough to matter.',
    after:  'Schedule LinkedIn posts in advance and build authority without being glued to your phone.',
    icon:   Briefcase,
  },
]

const FEATURES = [
  {
    title: 'LinkedIn Scheduling',
    desc:  'Your clients are on LinkedIn. Schedule thought leadership posts, client wins, and offers in advance. Show up consistently without the daily grind.',
    icon:  Briefcase,
    badge: 'Free',
  },
  {
    title: 'AI Thought Leadership Writer',
    desc:  'Type a topic or paste a voice note. AI generates a polished post that sounds like you — your framework, your voice, your clients. Not generic coaching-speak.',
    icon:  Bot,
    badge: 'Free',
  },
  {
    title: 'SOMA — Coaching Content on Autopilot',
    desc:  'Upload your methodology, client FAQs, or coaching frameworks. SOMA generates a week of platform-native content automatically — LinkedIn posts, X threads, Discord insights, all in your voice.',
    icon:  Zap,
    badge: 'Pro',
  },
  {
    title: 'Batch Your Week in 30 Minutes',
    desc:  'Schedule all 8 platforms in one sitting (X needs Pro). Use templates, bulk-upload content ideas, or let Smart Queue (Pro) give your drafts open times at the usual good hours for each platform.',
    icon:  CalendarDays,
    badge: 'Free',
  },
  {
    title: 'Content Repurposer',
    desc:  'Turn one piece of content into 6 formats: LinkedIn post, X thread, email snippet, short hook, Telegram update, Discord message. 1 click, 5 minutes saved.',
    icon:  Recycle,
    badge: 'Pro',
  },
  {
    title: 'Brand Voice AI',
    desc:  'Train the AI on your tone, vocabulary, and style once. Every AI-generated post will sound like you — not a template. Pro feature.',
    icon:  Mic,
    badge: 'Pro',
  },
  {
    title: 'Client Community via Discord & Telegram',
    desc:  'Schedule community updates, accountability check-ins, and group challenges to your client Discord or Telegram group automatically.',
    icon:  MessageCircle,
    badge: 'Free',
  },
  {
    title: 'Analytics & Best Times',
    desc:  'See what you posted, when it went out, and which posts got the most likes, reposts and replies on Bluesky and Mastodon. Double down on what works.',
    icon:  BarChart3,
    badge: 'Free',
  },
]

const PRICING = [
  {
    plan:    'Free',
    price:   '$0',
    period:  'forever',
    credits: '50 AI credits/mo',
    seats:   '2 seats',
    highlight: false,
    cta:     'Start free — no card',
    href:    '/signup',
  },
  {
    plan:    'Pro',
    price:   '$8',
    period:  '/month',
    credits: '500 AI credits/mo',
    seats:   '5 seats',
    highlight: true,
    cta:     'Go Pro',
    href:    '/signup',
  },
]

const FAQ = [
  {
    q: 'Can I really schedule a week of content in 30 minutes?',
    a: 'Yes. Open compose, write or generate a post with AI, pick all your platforms, choose your schedule (or let Smart Queue, on Pro, pick the times), and repeat. Most coaches do a Sunday batch session and have the whole week covered in 30–45 minutes.',
  },
  {
    q: 'Will the AI actually sound like me, or will it sound generic?',
    a: 'Pro plan has Brand Voice — you set your tone, vocabulary, and style once, and every AI output reflects it. You can also give the AI specific topic prompts, frameworks, or phrases you use. It\'s not perfect out of the box, but it gets better the more you use it.',
  },
  {
    q: 'I\'m mostly on LinkedIn. Do I have to use all 8 platforms?',
    a: 'No. Connect only what you want. You can literally just connect LinkedIn and use SocialMate as a LinkedIn scheduler. But having Bluesky, X, or Telegram connected costs nothing extra — you might as well let the post go everywhere.',
  },
  {
    q: 'What is SOMA and should I use it?',
    a: 'SOMA is SocialMate\'s AI content system. You upload your coaching methodology, client FAQs, or any source material, and it generates a full week of posts in your voice across all your platforms. If you hate writing content, SOMA handles it. It\'s a Pro+ feature.',
  },
  {
    q: 'Can I schedule content for a client I manage?',
    a: 'Yes. Agency plan includes client workspaces — separate content calendars, connected accounts, and team access per client. If you manage social media for other coaches or businesses, Agency is built for you.',
  },
  {
    q: 'Is there a contract or long-term commitment?',
    a: 'No contract. Cancel anytime from your settings. No "call to cancel" nonsense. Free plan is free forever with no expiration.',
  },
]

export default function CoachesPage() {
  const { t } = useI18n()
  return (
    <PublicLayout>

      {/* ─── HERO ─── */}
      <section className="text-ink-high py-24 px-6 text-center">
        <p className="text-xs font-bold text-jade uppercase tracking-widest mb-4">{t('for_coaches.eyebrow')}</p>
        <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-tight max-w-3xl mx-auto mb-6">
          {t('for_coaches.hero_title_1')}<br />
          <span className="text-jade">{t('for_coaches.hero_title_2')}</span>
        </h1>
        <p className="text-ink-body max-w-xl mx-auto text-base leading-relaxed mb-6">
          {t('for_coaches.hero_desc')}
        </p>

        <div className="flex flex-wrap justify-center gap-2 mb-8 max-w-2xl mx-auto">
          {PERSONAS.map((p) => (
            <span key={p.label}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-panel border border-edge rounded-full text-xs text-ink-body font-medium">
              <p.icon className="w-3.5 h-3.5" strokeWidth={1.75} /> {p.label}
            </span>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-3 justify-center items-center">
          <Link href="/signup"
            className="bg-jade/10 hover:bg-jade/10 text-ink-high font-bold px-8 py-4 rounded-xl text-sm transition-all w-full sm:w-auto text-center">
            {t('for_coaches.hero_cta_primary')}
          </Link>
          <Link href="/pricing"
            className="border border-edge hover:border-edge text-ink-body hover:text-ink-high font-bold px-8 py-4 rounded-xl text-sm transition-all w-full sm:w-auto text-center">
            {t('for_coaches.hero_cta_secondary')}
          </Link>
        </div>
        <p className="text-ink-muted text-xs mt-4">{t('for_coaches.hero_note')}</p>
      </section>

      {/* ─── PAIN POINTS ─── */}
      <section className="text-ink-high py-20 px-6">
        <div className="max-w-4xl mx-auto">
          <p className="text-center text-xs font-bold text-ink-muted uppercase tracking-widest mb-3">{t('for_coaches.pain_eyebrow')}</p>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-center mb-12">
            {t('for_coaches.pain_title')}
          </h2>
          <div className="space-y-5">
            {PAIN_POINTS.map((p, i) => (
              <div key={i} className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-stretch">
                <div className="bg-panel border border-edge rounded-2xl p-5">
                  <p className="text-xs text-alert font-bold uppercase tracking-wide mb-2">{t('for_coaches.pain_before_label')}</p>
                  <p className="text-sm text-ink-body leading-relaxed">{p.before}</p>
                </div>
                <div className="bg-jade/10 border border-jade/40 rounded-2xl p-5">
                  <p className="text-xs text-jade font-bold uppercase tracking-wide mb-2">{t('for_coaches.pain_after_label')}</p>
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
          <p className="text-center text-xs font-bold text-jade uppercase tracking-widest mb-3">{t('for_coaches.features_eyebrow')}</p>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-center mb-3">
            {t('for_coaches.features_title')}
          </h2>
          <p className="text-center text-ink-body text-sm mb-12 max-w-lg mx-auto">
            {t('for_coaches.features_desc')}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {FEATURES.map((f, i) => (
              <div key={i} className="bg-panel border border-edge rounded-2xl p-5">
                <div className="flex items-start justify-between mb-3">
                  <f.icon className="w-6 h-6 text-ink-muted" strokeWidth={1.75} />
                  <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                    f.badge === 'Free'
                      ? 'bg-jade/10 text-jade'
                      : 'bg-jade/10 text-jade'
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
          <p className="text-xs font-bold text-ink-muted uppercase tracking-widest mb-3">{t('for_coaches.platforms_eyebrow')}</p>
          <h2 className="text-2xl sm:text-3xl font-extrabold mb-3">{t('for_coaches.platforms_title')}</h2>
          <p className="text-ink-body text-sm mb-8">{t('for_coaches.platforms_desc')}</p>
          <div className="flex flex-wrap justify-center gap-3">
            {LIVE_PLATFORMS.map((p) => (
              <div key={p.name}
                className={`flex items-center gap-2 border rounded-xl px-4 py-2.5 ${
                  p.name === 'LinkedIn'
                    ? 'bg-raised border-edge-lit'
                    : 'bg-panel border-edge'
                }`}>
                <PlatformGlyph id={p.icon} size={18} />
                <span className="text-sm font-bold">{p.name}</span>
                <span className="text-xs bg-jade/10 text-jade px-2 py-0.5 rounded-full font-bold">{t('for_coaches.platforms_live_badge')}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── PRICING ─── */}
      <section className="text-ink-high py-20 px-6">
        <div className="max-w-3xl mx-auto text-center">
          <p className="text-xs font-bold text-ink-muted uppercase tracking-widest mb-3">{t('for_coaches.pricing_eyebrow')}</p>
          <h2 className="text-2xl sm:text-3xl font-extrabold mb-3">{t('for_coaches.pricing_title')}</h2>
          <p className="text-ink-body text-sm mb-12 max-w-lg mx-auto">{t('for_coaches.pricing_desc')}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 max-w-xl mx-auto mb-8">
            {PRICING.map((tier) => (
              <div key={tier.plan}
                className={`rounded-2xl p-6 border text-left ${tier.highlight
                  ? 'bg-jade/10 border-jade/40 ring-1 ring-jade'
                  : 'bg-panel border-edge'
                }`}>
                {tier.highlight && (
                  <p className="text-xs font-bold text-jade uppercase tracking-widest mb-3">{t('for_coaches.pricing_most_popular')}</p>
                )}
                <p className="text-sm font-extrabold mb-1">{tier.plan}</p>
                <div className="flex items-end gap-1 mb-4">
                  <span className="text-3xl font-black">{tier.price}</span>
                  <span className="text-ink-body text-sm mb-1">{tier.period}</span>
                </div>
                <ul className="text-xs text-ink-body space-y-2 mb-6">
                  <li>✓ {tier.credits}</li>
                  <li>✓ {tier.seats}</li>
                  <li>✓ {tier.plan === 'Free' ? '7 platforms (X needs Pro)' : 'All 8 live platforms'}</li>
                  <li>✓ LinkedIn scheduling</li>
                  <li>✓ AI caption writer</li>
                  <li>✓ Link in Bio page</li>
                </ul>
                <Link href={tier.href}
                  className={`block text-center text-sm font-bold py-3 rounded-xl transition-all ${tier.highlight
                    ? 'bg-jade/10 hover:bg-jade/10 text-ink-high'
                    : 'bg-panel text-ink-high hover:opacity-80'
                  }`}>
                  {tier.cta} →
                </Link>
              </div>
            ))}
          </div>
          <p className="text-ink-muted text-xs">{t('for_coaches.pricing_note')}</p>
        </div>
      </section>

      {/* ─── FAQ ─── */}
      <section className="text-ink-high py-20 px-6">
        <div className="max-w-3xl mx-auto">
          <p className="text-center text-xs font-bold text-ink-muted uppercase tracking-widest mb-3">{t('for_coaches.faq_eyebrow')}</p>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-center mb-12">{t('for_coaches.faq_title')}</h2>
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
      <section className="bg-gradient-to-b from-emerald-950 to-black text-ink-high py-20 px-6 text-center">
        <h2 className="text-2xl sm:text-3xl font-extrabold mb-4">
          {t('for_coaches.bottom_title')}
        </h2>
        <p className="text-ink-body text-sm mb-8 max-w-md mx-auto">
          {t('for_coaches.bottom_desc')}
        </p>
        <Link href="/signup"
          className="inline-block bg-jade/10 hover:bg-jade/10 text-ink-high font-bold px-10 py-4 rounded-xl text-sm transition-all">
          {t('for_coaches.bottom_cta')}
        </Link>
        <p className="text-ink-muted text-xs mt-4">{t('for_coaches.bottom_note')}</p>
      </section>

    </PublicLayout>
  )
}
