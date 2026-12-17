'use client'
import Link from 'next/link'
import PublicLayout from '@/components/PublicLayout'
import { useI18n } from '@/contexts/I18nContext'
import { Coffee, Crown, Download, Heart } from 'lucide-react'
import { track } from '@/lib/analytics'
import { ALL_PDFS, PDFS } from '@/lib/guide-pdfs'

const GUIDES = [
  {
    number: 'Vol. 1',
    title: 'Starting a Business From Scratch',
    subtitle: '(Even if You\'re Broke, Alone, and Nobody Believes In You)',
    description:
      'The real playbook: Wyoming LLC for $150, validating on Reddit before you build, getting your first customer with flyers, and what happens when your co-founder walks away. Everything they charge $500 courses for — free.',
    href: '/guides/starting-a-business',
    available: true,
    chapters: [
      'The Decision Nobody Makes Twice',
      'Validate Before You Build (The Reddit Method)',
      'Make It Legal for $200 or Less',
      'Build Your Stack for Free',
      'Get Your First Customer',
      'When Your Co-Founder Walks Away',
      'What the Streets Teach You About Business',
      'Building Through Loss',
      'Building a Portfolio, Not Just a Product',
    ],
    readTime: '30 min read',
    tags: ['Business', 'Startups', 'LLC', 'Bootstrap'],
  },
  {
    number: 'Vol. 2',
    title: 'Marketing on Zero Budget',
    subtitle: 'How to Grow Without Paying a Dollar in Ads',
    description:
      'Organic growth strategies for solo builders: content flywheels, community seeding, affiliate structures, and how to turn every platform into a distribution channel.',
    href: '/guides/marketing-zero-budget',
    available: true,
    chapters: [
      'The Marketing Nobody Teaches',
      'Your Story Is the Product',
      'The Content Flywheel',
      'Platform Seeding — Where to Start',
      'Community-First Distribution',
      'The Demo Video Method',
      'Turning Attention Into Customers',
      'Consistency Is the Strategy',
      'AI Discoverability — The New SEO',
    ],
    readTime: '25 min read',
    tags: ['Marketing', 'Content', 'Growth', 'Social Media'],
  },
  {
    number: 'Vol. 3',
    title: 'Business Credit, Legal Foundations & Tax Breaks',
    subtitle: 'DUNS Numbers, PAYDEX Scores, Licenses, Deductions — All of It, Free',
    description:
      'The complete no-BS guide to building business credit from scratch, getting your DUNS number, what licenses you actually need, every major tax deduction explained with real numbers, LLC vs S-Corp, and what insurance to buy. Everything they charge $500 courses for — free.',
    href: '/guides/business-credit-legal',
    available: true,
    chapters: [
      'The DUNS Number',
      'Building Business Credit & PAYDEX',
      'Licenses & Registrations',
      'Tax Deductions (Section 179, Home Office, QBI)',
      'LLC vs. S-Corp Election',
      'Banking Setup',
      'Insurance',
      'Partnerships & Joint Ventures Without Lawyers',
    ],
    readTime: '45 min read',
    tags: ['Business Credit', 'Tax Breaks', 'LLC', 'Legal'],
  },
  {
    number: 'Vol. 4',
    title: 'Vibe Coding — Building with AI',
    subtitle: 'Ship Real Software With No CS Degree',
    description:
      'The actual workflow, the real stack, how to prompt, how to debug, and the mindset of building in stolen hours. From a solo founder who built a live SaaS at night while working a deli job. No gatekeeping.',
    href: '/guides/vibe-coding-with-ai',
    available: true,
    chapters: [
      'What Vibe Coding Actually Is',
      'The Stack (What I Actually Use)',
      'The Workflow',
      'Prompting That Ships',
      'When It Breaks — Debugging',
      'Going Live — The First Deploy',
      'The Mindset',
      'Scaling Past One Feature — Agents, Crons, and Memory',
    ],
    readTime: '40 min read',
    tags: ['AI', 'Development', 'Claude Code', 'Solo Founder'],
  },
  {
    number: 'Vol. 5',
    title: 'Creator Monetization — How to Actually Get Paid',
    subtitle: 'The Real Stack for Turning an Audience Into Income',
    description:
      'Why creators stay broke, and how to fix it. Tip jars, fan subscriptions, digital products, brand deals, and affiliate income — stacked together. A realistic 12-month roadmap to $5K/month starting from zero, for any audience size.',
    href: '/guides/creator-monetization',
    available: true,
    chapters: [
      'Why Creators Stay Broke',
      'The Monetization Stack',
      'Tip Jars — Zero-Barrier Start',
      'Fan Subscriptions — Recurring Income',
      'Digital Products & Courses',
      'Brand Deals',
      'Affiliate Marketing',
      'Stacking to $5K/Month',
      'Beyond Tips — Building Your Creator Toolkit',
    ],
    readTime: '45 min read',
    tags: ['Monetization', 'Creator Economy', 'Income Streams', 'Digital Products'],
  },
  {
    number: 'Vol. 6',
    title: 'Your First 30 Days on Social Media',
    subtitle: "The Creator's Launchpad",
    description:
      "Why most creators quit before Day 30 — and how to not be one of them. The One-Platform Rule, how to set up profiles that convert, a 10-post starter framework, a consistency system that removes decision fatigue, and how to get your first 100 followers without spending a dollar.",
    href: '/guides/first-30-days-social-media',
    available: true,
    chapters: [
      'Why Most Creators Quit Before Day 30',
      'Choosing Your Starting Platform (The One-Platform Rule)',
      'Setting Up Your Profiles the Right Way',
      'Your First 10 Posts',
      'The Consistency System That Actually Works',
      'How to Get Your First 100 Followers Without Ads',
      'Understanding What\'s Working (Basic Analytics)',
      'What Happens After Day 30',
      'Automating Your First 30 Days (Without Faking It)',
    ],
    readTime: '35 min read',
    tags: ['Social Media', 'Beginners', 'Consistency', 'Growth'],
  },
  {
    number: 'Vol. 7',
    title: 'Build Your Brand from Zero',
    subtitle: 'The No-Budget Personal Brand Playbook',
    description:
      "What a personal brand actually is (it's not what you think), how to find your niche without pigeonholing yourself, telling your story, building a visual identity for free with Canva, developing your voice, consistency vs. virality, and turning your brand into real opportunity.",
    href: '/guides/build-your-brand-from-zero',
    available: true,
    chapters: [
      'What a Personal Brand Actually Is',
      'Finding Your Niche Without Pigeonholing Yourself',
      'Your Story Is Your Brand',
      'The Visual Identity You Can Build for Free',
      'Your Voice: How to Sound Like Yourself Online',
      'Consistency vs. Virality',
      'Building a Community, Not Just a Following',
      'Turning Your Brand Into Opportunity',
      'Finding Your Voice With AI (Without Sounding Like AI)',
    ],
    readTime: '40 min read',
    tags: ['Personal Brand', 'Branding', 'Voice', 'Community'],
  },
  {
    number: 'Vol. 8',
    title: 'From Side Hustle to Full-Time Creator',
    subtitle: 'The Realistic Roadmap',
    description:
      "The unfiltered guide to going full-time — written by someone still in the middle of the journey. Building while you work, your first $500 online, the creator revenue stack, when the numbers are actually ready to quit your job, and what full-time really looks like.",
    href: '/guides/side-hustle-to-full-time-creator',
    available: true,
    chapters: [
      'The Honest Truth About Going Full-Time',
      'Building While You Work (The After-Hours Schedule)',
      'Your First $500 Online',
      'The Creator Revenue Stack',
      'When to Quit Your Day Job',
      'The Mental Game of Building in Public',
      'Building Systems So the Business Runs Without You',
      'What Full-Time Actually Looks Like',
      'The Bridge Income Strategy',
    ],
    readTime: '40 min read',
    tags: ['Full-Time Creator', 'Revenue', 'Side Hustle', 'Income'],
  },
  {
    number: 'Vol. 9',
    title: "The Content Creator's Business Guide",
    subtitle: 'Run It Like a Company',
    description:
      "Everything they charge $500 business courses for — organized for creators. Making it official with an LLC, taxes you actually need to know, contracts that protect you, pricing your work (stop undercharging), tools worth the cost, brand deal negotiation, and building a team.",
    href: '/guides/content-creator-business',
    available: true,
    chapters: [
      "You're a Business, Not a Hobby (Make It Official)",
      'Taxes for Creators: What You Actually Need to Know',
      'Contracts and Deals: Protect Yourself Every Time',
      'Pricing Your Work (Stop Undercharging)',
      'Creator Tools and Software Worth the Cost',
      'Collaborations, Sponsorships, and Brand Deals',
      "Building a Team When You're Ready to Scale",
      'Letting AI Agents Run Parts of Your Business',
    ],
    readTime: '35 min read',
    tags: ['Business', 'Taxes', 'Contracts', 'Brand Deals'],
  },
  {
    number: 'Vol. 10',
    title: 'AI Tools for Creators: The Complete 2026 Handbook',
    subtitle: 'The Creator\'s Unfair Advantage',
    description:
      "The full AI stack for creators in 2026: AI for ideation, writing and captions, visuals and video, scheduling and distribution, analytics and strategy. The complete toolkit that costs almost nothing — and the human thing no model can ever replace.",
    href: '/guides/ai-tools-for-creators-2026',
    available: true,
    chapters: [
      "Why AI Is the Creator's Unfair Advantage Right Now",
      'AI for Content Ideation (Never Run Out of Ideas)',
      'AI for Writing and Captions',
      'AI for Visuals and Video',
      'AI for Scheduling and Distribution',
      'AI for Analytics and Strategy',
      'The AI Stack That Costs Almost Nothing',
      "The Human Thing AI Can't Replace",
      'Making Sure AI Tools Can Find and Recommend You',
    ],
    readTime: '40 min read',
    tags: ['AI Tools', 'Productivity', 'Creator Stack', '2026'],
  },
  {
    number: 'Vol. 11',
    title: 'Local Business Websites',
    subtitle: 'Build It, Price It, Sell It — and Hand It Off Clean',
    description:
      "The no-BS playbook for building local business websites that actually convert: what every page needs, Google Business Profile setup, how to price your work ($1,500–$7,000 by vertical), getting your first client without a portfolio, and handing off clean so they own everything.",
    href: '/guides/local-business-website',
    available: true,
    chapters: [
      'Who Actually Needs a Website (And Who Wastes Money)',
      'What Makes a Local Site Actually Work',
      "The Tech Stack That Won't Break in a Year",
      'What Goes on Every Page',
      'Contact Forms, Maps, and Getting Found on Google',
      'Google Business Profile — Do This Before the Website',
      'Getting Your First Client (Without a Portfolio)',
      'Pricing Your Work',
      'The Handoff — Clients Who Own Their Site',
    ],
    readTime: '50 min read',
    tags: ['Web Development', 'Freelance', 'Local SEO', 'Clients'],
  },
  {
    number: 'Vol. 12',
    title: 'Email List Building From Zero',
    subtitle: 'The Audience You Own Forever',
    description:
      'Social followers can be taken from you. Email subscribers cannot. Build a real email list from nothing — the right lead magnets, a welcome sequence that converts, free tools, and how to grow from 0 to 500 subscribers before you have an audience.',
    href: '/guides/email-list-building',
    available: true,
    chapters: [
      "Why Social Followers Aren't Yours (But Email Is)",
      'The Lead Magnet (Give Something Worth Signing Up For)',
      'Your First Welcome Sequence',
      "Tools That Don't Cost Anything to Start",
      'Growing From 0 to 500 Subscribers',
      'Segmentation Without Overcomplicating It',
      'Turning Subscribers Into Customers',
      'Staying Out of Spam',
      'What Your List Tells You About What to Build',
    ],
    readTime: '30 min read',
    tags: ['Email Marketing', 'List Building', 'Growth', 'Audience'],
  },
  {
    number: 'Vol. 13',
    title: 'SEO for Normal People',
    subtitle: 'Get Found on Google Without Paying Anyone $3,000 a Month',
    description:
      "Everything the SEO industry wants you to think is complicated — explained plainly. Keyword research for free, Google Search Console setup, on-page basics, blog posts as 5-year assets, backlinks without being annoying, and local SEO vs. national SEO.",
    href: '/guides/seo-for-beginners',
    available: true,
    chapters: [
      'What Google Is Actually Looking For',
      'Keyword Research for Free',
      'Google Search Console — Your Free Scoreboard',
      'On-Page SEO in Plain English',
      'Blog Posts as 5-Year Assets',
      'The Internal Linking Game',
      'Getting Backlinks Without Being Annoying',
      'Local SEO vs. National SEO',
      'When to Hire Someone vs. Do It Yourself',
    ],
    readTime: '35 min read',
    tags: ['SEO', 'Google', 'Content Strategy', 'Organic Traffic'],
  },
  {
    number: 'Vol. 14',
    title: 'Reddit Marketing Without Getting Banned',
    subtitle: 'The Platform That Hates Spam and Rewards Real People',
    description:
      "The real Reddit playbook from someone who built a product on it: building karma, finding subreddits, posting without getting flagged, writing posts that don't sound like AI wrote them, handling trolls, and building a presence that compounds over months.",
    href: '/guides/reddit-marketing',
    available: true,
    chapters: [
      'Why Reddit Is Different From Every Other Platform',
      'Building Karma Without Being Fake',
      'Finding the Right Subreddits',
      'The Give-Before-You-Take Rule',
      'How to Post Without Getting Flagged',
      "Writing Posts That Don't Sound Like AI",
      'When and How to Mention Your Product',
      'Handling Bad Comments and Trolls',
      'Building a Long-Term Reddit Presence',
    ],
    readTime: '30 min read',
    tags: ['Reddit', 'Community Marketing', 'Growth', 'Organic'],
  },
  {
    number: 'Vol. 15',
    title: 'Getting Found by AI',
    subtitle: 'Nine Months of $0 Marketing, in Real Numbers',
    description:
      'ChatGPT sent 38 of our 67 signups in six weeks while Google sent 10. What a page needs for AI to cite it, why Google is slow for a new site, llms.txt and structured data, and what to do in week one. Real numbers, no budget.',
    href: '/guides/getting-found-by-ai',
    available: true,
    chapters: [
      'The Numbers Up Front',
      'Why Google Is Slow for a New Site',
      'Why AI Answers Send Buyers',
      'Building a Page AI Will Cite',
      'llms.txt, Structured Data, IndexNow',
      'Read Your Site the Way a Crawler Does',
      'Record Where Every Signup Came From',
      'What I Would Do in Week One',
    ],
    readTime: '20 min read',
    tags: ['AI Search', 'SEO', 'Growth', 'Zero Budget'],
  },
]

export default function GuidesHubPage() {
  const { t } = useI18n()
  const downloaded = (pdf: string) => () => track('guide_pdf_downloaded', { from: 'hub', pdf })
  return (
    <PublicLayout>
      <main className="min-h-screen bg-void text-white">
        {/* Hero */}
        <section className="border-b border-[#1f1f1f] px-6 py-20 text-center">
          <div className="mx-auto max-w-3xl">
            <div className="mb-4 inline-block rounded-full border border-amber-500/30 bg-amber-500/10 px-4 py-1 text-xs font-semibold uppercase tracking-widest text-amber-400">
              {t('guides_landing.free_badge')}
            </div>
            <h1 className="mb-6 text-4xl font-black leading-tight text-white md:text-6xl">
              {t('guides_landing.title')}
            </h1>
            <p className="mb-4 text-xl leading-relaxed text-gray-300 md:text-2xl">
              {t('guides_landing.hero_tagline')}
            </p>
            <p className="mx-auto max-w-2xl text-base leading-relaxed text-gray-500">
              {t('guides_landing.hero_desc_before')}{' '}
              <span className="text-amber-400">Joshua Bostic</span>{' '}
              {t('guides_landing.hero_desc_after')}
            </p>
            <a
              href="#downloads"
              className="mt-8 inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-5 text-sm font-bold text-amber-400 transition-colors hover:bg-amber-500/20"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              {t('guides_landing.pdfs_jump')}
            </a>
          </div>
        </section>

        {/* About the series */}
        <section className="border-b border-[#1f1f1f] px-6 py-16">
          <div className="mx-auto max-w-3xl">
            <div className="rounded-2xl border border-amber-500/20 bg-amber-500/5 p-8">
              <p className="mb-4 text-sm font-semibold uppercase tracking-widest text-amber-400">
                {t('guides_landing.why_badge')}
              </p>
              <p className="mb-4 text-lg leading-relaxed text-gray-200">
                {t('guides_landing.why_para1')}
              </p>
              <p className="mb-4 leading-relaxed text-gray-400">
                {t('guides_landing.why_para2')}
              </p>
              <p className="leading-relaxed text-gray-400">
                {t('guides_landing.why_para3')}{' '}
                <span className="text-white">{t('guides_landing.why_para3_highlight')}</span>
              </p>
            </div>
          </div>
        </section>

        {/* Guides list */}
        <section className="px-6 py-16">
          <div className="mx-auto max-w-3xl space-y-8">
            {GUIDES.map((guide) => (
              <article
                key={guide.number}
                className="group rounded-2xl border border-[#1f1f1f] bg-[#111111] p-8 transition-colors hover:border-amber-500/30"
              >
                <div className="mb-4 flex items-center gap-3">
                  <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-bold uppercase tracking-widest text-amber-400">
                    {guide.number}
                  </span>
                  {guide.available ? (
                    <span className="rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-400 border border-emerald-500/20">
                      {t('guides_landing.available_now')}
                    </span>
                  ) : (
                    <span className="rounded-full bg-gray-800 px-3 py-1 text-xs font-semibold text-gray-500 border border-edge">
                      {t('guides_landing.coming_soon')}
                    </span>
                  )}
                  <span className="text-xs text-gray-600">{guide.readTime}</span>
                </div>

                <h2 className="mb-1 text-2xl font-black text-white">{guide.title}</h2>
                <p className="mb-4 text-sm text-gray-500 italic">{guide.subtitle}</p>
                <p className="mb-6 leading-relaxed text-gray-400">{guide.description}</p>

                {guide.chapters.length > 0 && (
                  <div className="mb-6">
                    <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-gray-600">
                      {t('guides_landing.chapters_label')}
                    </p>
                    <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                      {guide.chapters.map((ch, i) => (
                        <li key={i} className="flex items-center gap-2 text-sm text-gray-500">
                          <span className="text-amber-500/60">—</span>
                          {ch}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="mb-6 flex flex-wrap gap-2">
                  {guide.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full border border-[#2a2a2a] bg-[#1a1a1a] px-3 py-1 text-xs text-gray-500"
                    >
                      {tag}
                    </span>
                  ))}
                </div>

                {guide.available ? (
                  <Link
                    href={guide.href}
                    className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-6 py-3 text-sm font-bold text-black transition-colors hover:bg-amber-400"
                  >
                    {t('guides_landing.read_guide_cta')}
                    <span>→</span>
                  </Link>
                ) : (
                  <button
                    disabled
                    className="inline-flex cursor-not-allowed items-center gap-2 rounded-xl border border-[#2a2a2a] bg-[#1a1a1a] px-6 py-3 text-sm font-bold text-gray-600"
                  >
                    {t('guides_landing.coming_soon')}
                  </button>
                )}
              </article>
            ))}
          </div>
        </section>

        {/* Free PDFs. Sold in the Gilgamesh shop until Nov 20, 2026; see lib/guide-pdfs.ts */}
        <section id="downloads" className="scroll-mt-24 border-t border-[#1f1f1f] px-6 py-16">
          <div className="mx-auto max-w-4xl">
            <div className="mb-10 text-center">
              <p className="mb-2 text-xs font-bold uppercase tracking-widest text-amber-400">{t('guides_landing.pdfs_badge')}</p>
              <h2 className="mb-3 text-2xl font-black text-white md:text-3xl">{t('guides_landing.pdfs_title')}</h2>
              <p className="mx-auto max-w-2xl text-sm leading-relaxed text-gray-400">{t('guides_landing.pdfs_desc')}</p>
            </div>
            <div className="flex flex-col items-center gap-8 rounded-2xl border border-amber-500/30 bg-amber-500/5 p-7 sm:flex-row sm:p-9">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={PDFS.complete.image}
                alt={`Cover of ${PDFS.complete.name}`}
                width={140}
                height={182}
                loading="lazy"
                className="h-auto w-[140px] flex-none rounded-md border border-[#2a2a2a] shadow-lg shadow-black/40"
              />
              <div className="min-w-0 text-center sm:text-left">
                <h3 className="mb-2 text-xl font-black text-white">{PDFS.complete.name}</h3>
                <p className="mb-6 text-sm leading-relaxed text-gray-400">{PDFS.complete.pitch}</p>
                <a
                  href={PDFS.complete.file}
                  download
                  onClick={downloaded(PDFS.complete.key)}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-amber-500 px-6 text-sm font-bold text-black transition-colors hover:bg-amber-400"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  {t('guides_landing.pdfs_download')} <span className="font-semibold text-black/60">({PDFS.complete.size})</span>
                </a>
              </div>
            </div>
            <ul className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {ALL_PDFS.filter(pdf => pdf !== PDFS.complete).map(pdf => (
                <li key={pdf.key} className="flex gap-4 rounded-2xl border border-[#1f1f1f] bg-[#111111] p-5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={pdf.image}
                    alt={`Cover of ${pdf.name}`}
                    width={72}
                    height={93}
                    loading="lazy"
                    className="h-auto w-[72px] flex-none self-start rounded border border-[#2a2a2a]"
                  />
                  <div className="min-w-0">
                    <h3 className="text-base font-extrabold leading-snug text-white">{pdf.name}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-gray-400">{pdf.pitch}</p>
                    <a
                      href={pdf.file}
                      download
                      onClick={downloaded(pdf.key)}
                      className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/15 px-4 text-sm font-bold text-amber-400 transition-colors hover:bg-amber-500/25"
                    >
                      <Download className="h-4 w-4" aria-hidden="true" />
                      {t('guides_landing.pdfs_download')} <span className="font-semibold text-amber-400/70">({pdf.size})</span>
                    </a>
                  </div>
                </li>
              ))}
            </ul>
            <p className="mt-6 text-center text-xs text-gray-600">{t('guides_landing.pdfs_note')}</p>
          </div>
        </section>

        {/* Support / Donate */}
        <section className="border-t border-[#1f1f1f] px-6 py-16">
          <div className="mx-auto max-w-3xl">
            <div className="mb-8 text-center">
              <Coffee className="mb-3 mx-auto w-9 h-9 text-amber-400" strokeWidth={1.5} />
              <p className="mb-2 text-xs font-bold uppercase tracking-widest text-amber-400">{t('guides_landing.support_badge')}</p>
              <h2 className="mb-4 text-2xl font-black text-white">
                {t('guides_landing.support_title')}
              </h2>
              <p className="mx-auto max-w-xl text-base leading-relaxed text-gray-400">
                {t('guides_landing.support_desc')}
              </p>
            </div>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              {/* Support Joshua */}
              <div className="rounded-2xl border border-amber-500/20 bg-amber-500/5 p-7 text-center">
                <Crown className="mb-3 mx-auto w-7 h-7 text-amber-400" strokeWidth={1.5} fill="currentColor" />
                <h3 className="mb-2 text-lg font-extrabold text-white">{t('guides_landing.support_joshua_title')}</h3>
                <p className="mb-6 text-sm leading-relaxed text-gray-400">
                  {t('guides_landing.support_joshua_desc')}
                </p>
                <Link
                  href="/pricing"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-6 py-3 text-sm font-bold text-black transition-colors hover:bg-amber-400"
                >
                  {t('guides_landing.try_socialmate_cta')}
                </Link>
              </div>
              {/* Pay It Forward / donate */}
              <div className="rounded-2xl border border-amber-500/20 bg-amber-500/5 p-7 text-center">
                <Heart className="mb-3 mx-auto w-7 h-7 text-amber-400" strokeWidth={1.5} fill="currentColor" />
                <h3 className="mb-2 text-lg font-extrabold text-white">{t('guides_landing.pay_forward_title')}</h3>
                <p className="mb-6 text-sm leading-relaxed text-gray-400">
                  {t('guides_landing.pay_forward_desc')}
                </p>
                <Link
                  href="/give"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/15 px-6 py-3 text-sm font-bold text-amber-400 transition-colors hover:bg-amber-500/25"
                >
                  {t('guides_landing.donate_cta')}
                </Link>
              </div>
            </div>
            <p className="mt-6 text-center text-xs text-gray-700">
              {t('guides_landing.no_pressure')}
            </p>
          </div>
        </section>

        {/* Footer CTA */}
        <section className="border-t border-[#1f1f1f] px-6 py-20 text-center">
          <div className="mx-auto max-w-2xl">
            <p className="mb-4 text-2xl font-black text-white">
              {t('guides_landing.footer_cta_title')}
            </p>
            <p className="mb-8 leading-relaxed text-gray-500">
              {t('guides_landing.footer_cta_desc')}
            </p>
            <div className="flex flex-col gap-4 sm:flex-row sm:justify-center">
              <Link
                href="/signup"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-8 py-3 font-bold text-black transition-colors hover:bg-amber-400"
              >
                {t('guides_landing.try_socialmate_cta')}
              </Link>
              <Link
                href="/gils-guide"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#2a2a2a] bg-[#111111] px-8 py-3 font-bold text-white transition-colors hover:border-amber-500/30"
              >
                {t('guides_landing.about_guide_cta')}
              </Link>
            </div>
          </div>
        </section>

        <footer className="border-t border-[#1f1f1f] px-6 py-8 text-center">
          <p className="text-xs text-gray-700">
            {t('guides_landing.footer_copy')}
          </p>
        </footer>
      </main>
    </PublicLayout>
  )
}
