'use client'

import Link from 'next/link'
import PublicLayout from '@/components/PublicLayout'
import { useI18n } from '@/contexts/I18nContext'
import { Banknote, BarChart3, Bot, Building2, Clapperboard, Globe, Package, Puzzle, Recycle, Satellite, Sparkles, Tag, Users } from 'lucide-react'
const PAIN_POINTS = [
  {
    before: 'Pay per seat, so every writer and client you add raises the bill.',
    after:  'One flat $29 a month for 5 client workspaces and 15 seats. White label it if you want.',
    icon: Banknote,
  },
  {
    before: 'Juggle 6 different logins across 6 different tools for 6 different clients.',
    after:  'One dashboard. Switch between client workspaces in one click.',
    icon: Puzzle,
  },
  {
    before: 'Write every caption from scratch. Pay a copywriter per post.',
    after:  '15+ built-in AI tools. Generate captions, hooks, and threads in seconds.',
    icon: Bot,
  },
  {
    before: 'Manually report results to clients every month. 3 hours in spreadsheets.',
    after:  'Download a monthly report per client: posts sent and failed on each platform, plus likes, reposts and replies where the platform shares them.',
    icon: BarChart3,
  },
]

const FEATURES = [
  {
    title: 'Client Workspaces',
    desc:  '5 isolated client workspaces on the Agency plan. Each client sees only their data — no cross-contamination, no accidental posts.',
    icon:  Building2,
    badge: 'Agency',
  },
  {
    title: 'White Label — Your Brand',
    desc:  'Custom logo, colors, and brand name for $20/month add-on. Your clients never know what\'s powering it.',
    icon:  Tag,
    badge: 'Add-on',
  },
  {
    title: 'White Label — Custom Domain',
    desc:  'Go further: serve the platform from your own domain. app.youragency.com instead of socialmate.studio.',
    icon:  Globe,
    badge: 'Add-on',
  },
  {
    title: 'Monthly Client Reports',
    desc:  'One click on Analytics downloads a month of a client workspace as a spreadsheet: every post, where it went, what failed, and likes, reposts and replies from Bluesky and Mastodon. Included on every plan.',
    icon: BarChart3,
  },
  {
    title: '15 Team Seats',
    desc:  'Add your entire team without paying per-seat fees. Everyone gets full access to the workspace.',
    icon:  Users,
    badge: 'Agency',
  },
  {
    title: '2,000 AI Credits / Month',
    desc:  '15+ AI tools — caption writer, hook generator, thread builder, rewriter, and more. 2,000 credits go a long way across multiple clients.',
    icon:  Sparkles,
    badge: 'Agency',
  },
  {
    title: '8 Live Platforms',
    desc:  'Schedule to Bluesky, X/Twitter, Mastodon, Discord, Telegram, TikTok, YouTube and LinkedIn today. Instagram, Facebook and Threads come next, once Meta approves SocialMate.',
    icon:  Satellite,
    badge: 'Live now',
  },
  {
    title: 'Bulk Scheduling',
    desc:  'Upload a CSV or paste multiple posts at once. Assign platforms, days, and times in bulk. Perfect for high-volume agencies.',
    icon:  Package,
    badge: 'Live now',
  },
  {
    title: 'Clips Studio',
    desc:  'Manage Twitch and YouTube clip distribution for streamer clients. Browse clips, send any of them to Compose with the link filled in, and schedule the posts in minutes.',
    icon:  Clapperboard,
    badge: 'Live now',
  },
  {
    title: 'Evergreen Recycling',
    desc:  'Set top-performing posts to auto-recycle. Keep client content calendars full without manual effort.',
    icon:  Recycle,
    badge: 'Live now',
  },
]

const PRICING = [
  {
    name:    'Agency',
    price:   '$29',
    period:  '/month',
    annual:  '$290/year (save $58)',
    credits: '2,000 AI credits/mo',
    seats:   '15 team seats',
    workspaces: '5 client workspaces',
    highlight: true,
    cta:     'Start Agency plan',
    href:    '/signup',
  },
  {
    name:    'White Label Basic',
    price:   '+$20',
    period:  '/month',
    annual:  'Add-on to Agency plan',
    credits: 'Custom logo + colors',
    seats:   'Custom brand name',
    workspaces: 'Your branding throughout',
    highlight: false,
    cta:     'Learn about white label',
    href:    '/pricing',
  },
  {
    name:    'White Label Pro',
    price:   '+$40',
    period:  '/month',
    annual:  'Add-on to Agency plan',
    credits: 'Everything in Basic',
    seats:   'Custom domain',
    workspaces: 'Full white label',
    highlight: false,
    cta:     'Learn about white label',
    href:    '/pricing',
  },
]

const COMPARISON = [
  { tool: 'Sprout Social', price: '$249–$799/mo', seats: '1–5', ai: 'Add-on',    wl: '✗', reports: 'Included' },
  { tool: 'Hootsuite',     price: '$69–$399/user/mo', seats: '1, then per user', ai: '100 cr',  wl: '✗', reports: '$199/user plan+' },
  { tool: 'Buffer',        price: '$64–$124/mo (11 channels)', seats: '1 (Team: more)', ai: 'Included', wl: '✗', reports: 'Paid plans' },
  { tool: 'Sendible',      price: '$89–$299/mo',  seats: '3–7', ai: 'Limited',   wl: 'Paid', reports: 'Included' },
  { tool: 'SocialMate',    price: '$29/mo',        seats: '15',  ai: '2,000 cr',  wl: '+$20', reports: 'Included (CSV)', highlight: true },
]

const FAQ = [
  {
    q: 'How do client workspaces work?',
    a: 'Each client workspace is fully isolated — separate social accounts, separate post history, separate analytics. You switch between them from the workspace switcher in the sidebar. Clients never see each other\'s data.',
  },
  {
    q: 'Can I give clients access to their own workspace?',
    a: 'Yes. Add a client as a team member to their workspace. They\'ll see only their workspace, nothing else. You control what they can access.',
  },
  {
    q: 'What\'s the difference between white label Basic and Pro?',
    a: 'Basic ($20/mo add-on) gives you custom logo, brand colors, and brand name — your clients see your brand, not SocialMate. Pro ($40/mo add-on) adds a custom domain so the platform runs on your own URL.',
  },
  {
    q: 'What platforms can I post to right now?',
    a: 'Bluesky, X/Twitter, Mastodon, Discord, Telegram, TikTok, YouTube and LinkedIn are live today: 8 platforms. Instagram, Facebook and Threads come next, once Meta approves SocialMate, with no fixed date. Pinterest and Reddit declined our applications. The roadmap shows the honest status.',
  },
  {
    q: 'Can I resell SocialMate to my clients?',
    a: 'Yes — with white label, you can package it under your own brand at whatever price point works for your agency. We don\'t restrict resale.',
  },
  {
    q: 'Is there a setup fee or long-term contract?',
    a: 'No setup fee, no contract. Month-to-month on the Agency plan ($29/mo) or save $58 with annual ($290/yr). Cancel anytime.',
  },
  {
    q: 'Do the 15 seats include client seats?',
    a: 'The 15 seats apply to your entire workspace — that includes team members and clients you invite. Most agencies use 2–3 internal seats per workspace and fill the rest with client contacts.',
  },
  {
    q: 'How do AI credits work across multiple clients?',
    a: 'Your 2,000 monthly credits are shared across all workspaces and team members. You can top up with credit packs ($1.99–$19.99) if you run out. Credits reset monthly and never carry over.',
  },
]

export default function AgenciesPage() {
  const { t } = useI18n()
  return (
    <PublicLayout>

      {/* ─── HERO ─── */}
      <section className="text-ink-high py-24 px-6 text-center">
        <p className="text-xs font-bold text-amber uppercase tracking-widest mb-4">{t('for_agencies.eyebrow')}</p>
        <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-tight max-w-3xl mx-auto mb-6">
          {t('for_agencies.hero_title_1')}<br />
          <span className="text-amber">{t('for_agencies.hero_title_2')}</span>
        </h1>
        <p className="text-ink-body max-w-xl mx-auto text-base leading-relaxed mb-8">
          {t('for_agencies.hero_desc')}
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center items-center">
          <Link href="/signup"
            className="bg-amber/10 hover:bg-amber/10 text-ink-high font-bold px-8 py-4 rounded-xl text-sm transition-all w-full sm:w-auto text-center">
            {t('for_agencies.hero_cta_primary')}
          </Link>
          <Link href="/pricing"
            className="border border-edge hover:border-edge text-ink-body hover:text-ink-high font-bold px-8 py-4 rounded-xl text-sm transition-all w-full sm:w-auto text-center">
            {t('for_agencies.hero_cta_secondary')}
          </Link>
        </div>
        <p className="text-ink-muted text-xs mt-4">{t('for_agencies.hero_note')}</p>
      </section>

      {/* ─── PAIN POINTS ─── */}
      <section className="text-ink-high py-20 px-6">
        <div className="max-w-4xl mx-auto">
          <p className="text-center text-xs font-bold text-ink-muted uppercase tracking-widest mb-3">{t('for_agencies.pain_eyebrow')}</p>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-center mb-12">
            {t('for_agencies.pain_title_1')}<br />{t('for_agencies.pain_title_2')}
          </h2>
          <div className="space-y-5">
            {PAIN_POINTS.map((p, i) => (
              <div key={i} className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-stretch">
                <div className="bg-panel border border-edge rounded-2xl p-5">
                  <p className="text-xs text-alert font-bold uppercase tracking-wide mb-2">{t('for_agencies.pain_before_label')}</p>
                  <p className="text-sm text-ink-body leading-relaxed">{p.before}</p>
                </div>
                <div className="bg-amber/10 border border-amber rounded-2xl p-5">
                  <p className="text-xs text-amber font-bold uppercase tracking-wide mb-2">{t('for_agencies.pain_after_label')}</p>
                  <p className="text-sm text-ink-high leading-relaxed"><p.icon className="inline w-4 h-4 align-text-bottom mr-1" strokeWidth={1.75} />{p.after}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── COMPARISON TABLE ─── */}
      <section className="text-ink-high py-20 px-6">
        <div className="max-w-3xl mx-auto">
          <p className="text-center text-xs font-bold text-ink-muted uppercase tracking-widest mb-3">{t('for_agencies.comparison_eyebrow')}</p>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-center mb-10">{t('for_agencies.comparison_title')}</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-edge text-xs text-ink-muted uppercase tracking-wide">
                  <th className="text-left py-3 pr-4">{t('for_agencies.comparison_col_tool')}</th>
                  <th className="text-left py-3 pr-4">{t('for_agencies.comparison_col_cost')}</th>
                  <th className="text-left py-3 pr-4">{t('for_agencies.comparison_col_seats')}</th>
                  <th className="text-left py-3 pr-4">{t('for_agencies.comparison_col_ai')}</th>
                  <th className="text-left py-3 pr-4">{t('for_agencies.comparison_col_wl')}</th>
                  <th className="text-left py-3">{t('for_agencies.comparison_col_reports')}</th>
                </tr>
              </thead>
              <tbody>
                {COMPARISON.map((row, i) => (
                  <tr key={i} className={`border-b border-edge ${row.highlight ? 'bg-amber/10' : ''}`}>
                    <td className={`py-3 pr-4 font-bold ${row.highlight ? 'text-amber' : 'text-ink-body'}`}>
                      {row.tool} {row.highlight && '←'}
                    </td>
                    <td className={`py-3 pr-4 ${row.highlight ? 'text-amber font-extrabold' : 'text-ink-body'}`}>{row.price}</td>
                    <td className={`py-3 pr-4 ${row.highlight ? 'text-ink-high font-bold' : 'text-ink-body'}`}>{row.seats}</td>
                    <td className={`py-3 pr-4 ${row.highlight ? 'text-ink-high font-bold' : 'text-ink-body'}`}>{row.ai}</td>
                    <td className={`py-3 pr-4 ${row.highlight ? 'text-ink-high font-bold' : 'text-ink-body'}`}>{row.wl}</td>
                    <td className={`py-3 ${row.highlight ? 'text-ink-high font-bold' : 'text-ink-body'}`}>{row.reports}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-ink-muted mt-4">{t('for_agencies.comparison_note')}</p>
        </div>
      </section>

      {/* ─── FEATURES ─── */}
      <section className="text-ink-high py-20 px-6">
        <div className="max-w-5xl mx-auto">
          <p className="text-center text-xs font-bold text-amber uppercase tracking-widest mb-3">{t('for_agencies.features_eyebrow')}</p>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-center mb-3">
            {t('for_agencies.features_title')}
          </h2>
          <p className="text-center text-ink-body text-sm mb-12 max-w-xl mx-auto">
            {t('for_agencies.features_desc')}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {FEATURES.map((f, i) => (
              <div key={i} className="bg-panel border border-edge rounded-2xl p-5">
                <div className="flex items-start justify-between mb-3">
                  <f.icon className="w-6 h-6 text-ink-muted" strokeWidth={1.75} />
                  <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                    f.badge === 'Agency'   ? 'bg-amber/10 text-amber' :
                    f.badge === 'Add-on'  ? 'bg-raised text-ink-body' :
                    'bg-jade/10 text-jade'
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

      {/* ─── PRICING ─── */}
      <section className="text-ink-high py-20 px-6">
        <div className="max-w-4xl mx-auto text-center">
          <p className="text-xs font-bold text-ink-muted uppercase tracking-widest mb-3">{t('for_agencies.pricing_eyebrow')}</p>
          <h2 className="text-2xl sm:text-3xl font-extrabold mb-3">{t('for_agencies.pricing_title')}</h2>
          <p className="text-ink-body text-sm mb-12 max-w-xl mx-auto">
            {t('for_agencies.pricing_desc')}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
            {PRICING.map((tier) => (
              <div key={tier.name}
                className={`rounded-2xl p-6 border text-left ${tier.highlight
                  ? 'bg-amber/10 border-amber ring-1 ring-amber'
                  : 'bg-panel border-edge'
                }`}>
                {tier.highlight && (
                  <p className="text-xs font-bold text-amber uppercase tracking-widest mb-3">{t('for_agencies.pricing_start_here')}</p>
                )}
                <p className="text-sm font-extrabold mb-1">{tier.name}</p>
                <div className="flex items-end gap-1 mb-4">
                  <span className="text-3xl font-black">{tier.price}</span>
                  <span className="text-ink-body text-sm mb-1">{tier.period}</span>
                </div>
                <p className="text-xs text-ink-muted mb-4">{tier.annual}</p>
                <ul className="text-xs text-ink-body space-y-2 mb-6">
                  <li>✓ {tier.credits}</li>
                  <li>✓ {tier.seats}</li>
                  <li>✓ {tier.workspaces}</li>
                </ul>
                <Link href={tier.href}
                  className={`block text-center text-sm font-bold py-3 rounded-xl transition-all ${tier.highlight
                    ? 'bg-amber/10 hover:bg-amber/10 text-ink-high'
                    : 'bg-raised text-ink-body hover:bg-raised'
                  }`}>
                  {tier.cta} →
                </Link>
              </div>
            ))}
          </div>
          <p className="text-ink-muted text-xs">{t('for_agencies.pricing_need_more')} <Link href="/support" className="text-amber hover:text-amber underline">{t('for_agencies.pricing_contact')}</Link></p>
        </div>
      </section>

      {/* ─── WHITE LABEL CALLOUT ─── */}
      <section className="bg-gradient-to-br from-amber-950 via-gray-950 to-black text-ink-high py-20 px-6">
        <div className="max-w-3xl mx-auto text-center">
          <p className="text-xs font-bold text-amber uppercase tracking-widest mb-3">{t('for_agencies.wl_eyebrow')}</p>
          <h2 className="text-2xl sm:text-3xl font-extrabold mb-4">
            {t('for_agencies.wl_title_1')}<br />{t('for_agencies.wl_title_2')}
          </h2>
          <p className="text-ink-body text-sm mb-8 max-w-xl mx-auto leading-relaxed">
            {t('for_agencies.wl_desc')}
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link href="/pricing"
              className="bg-amber/10 hover:bg-amber/10 text-ink-high font-bold px-8 py-4 rounded-xl text-sm transition-all">
              {t('for_agencies.wl_cta_primary')}
            </Link>
            <Link href="/signup"
              className="border border-edge hover:border-edge text-ink-body hover:text-ink-high font-bold px-8 py-4 rounded-xl text-sm transition-all">
              {t('for_agencies.wl_cta_secondary')}
            </Link>
          </div>
        </div>
      </section>

      {/* ─── FAQ ─── */}
      <section className="text-ink-high py-20 px-6">
        <div className="max-w-3xl mx-auto">
          <p className="text-center text-xs font-bold text-ink-muted uppercase tracking-widest mb-3">{t('for_agencies.faq_eyebrow')}</p>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-center mb-12">{t('for_agencies.faq_title')}</h2>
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
      <section className="text-ink-high py-20 px-6 text-center">
        <h2 className="text-2xl sm:text-3xl font-extrabold mb-4">
          {t('for_agencies.bottom_title')}
        </h2>
        <p className="text-ink-body text-sm mb-8 max-w-md mx-auto">
          {t('for_agencies.bottom_desc')}
        </p>
        <Link href="/signup"
          className="inline-block bg-amber/10 hover:bg-amber/10 text-ink-high font-bold px-10 py-4 rounded-xl text-sm transition-all">
          {t('for_agencies.bottom_cta')}
        </Link>
        <p className="text-ink-muted text-xs mt-4">{t('for_agencies.bottom_note')}</p>
      </section>

    </PublicLayout>
  )
}
