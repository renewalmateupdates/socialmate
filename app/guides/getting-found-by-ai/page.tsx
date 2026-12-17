import type { Metadata } from 'next'
import Link from 'next/link'
import PublicLayout from '@/components/PublicLayout'
import GuideEmailCapture from '@/components/GuideEmailCapture'
import GuidePdfCard from '@/components/GuidePdfCard'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  alternates: { canonical: 'https://socialmate.studio/guides/getting-found-by-ai' },
  title: 'Getting Found by AI: $0 Marketing in Real Numbers (Free Guide) — Gilgamesh\'s Guides',
  description:
    'How a $0-budget SaaS got 38 of 67 signups from ChatGPT in six weeks while Google sent 10. Question pages, llms.txt, structured data, and checking what crawlers actually see, with real numbers and timelines.',
  keywords: [
    'how to get recommended by chatgpt',
    'ai search optimization',
    'answer engine optimization',
    'llms.txt',
    'get traffic from chatgpt',
    'seo for new websites',
    'marketing with no budget',
    'how long does seo take',
  ],
  openGraph: {
    title: 'Getting Found by AI — Gilgamesh\'s Guide Vol. 15',
    description:
      'ChatGPT sent 38 of 67 signups in six weeks. Google sent 10. What worked, how long it took, and what to do in week one.',
    type: 'article',
    images: OG_IMAGES,
  },
}

const CHAPTERS = [
  { id: 'preface',  label: 'Preface' },
  { id: 'ch1',     label: '1. The Numbers Up Front' },
  { id: 'ch2',     label: '2. Why Google Is Slow for a New Site' },
  { id: 'ch3',     label: '3. Why AI Answers Send Buyers' },
  { id: 'ch4',     label: '4. Building a Page AI Will Cite' },
  { id: 'ch5',     label: '5. llms.txt, Structured Data, IndexNow' },
  { id: 'ch6',     label: '6. Read Your Site the Way a Crawler Does' },
  { id: 'ch7',     label: '7. Record Where Every Signup Came From' },
  { id: 'ch8',     label: '8. What I Would Do in Week One' },
  { id: 'epilogue', label: 'Epilogue' },
]

export default function GettingFoundByAiPage() {
  return (
    <PublicLayout>
      <div className="min-h-screen bg-void text-white">
        <header className="border-b border-[#1f1f1f] px-6 py-16">
          <div className="mx-auto max-w-3xl">
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <Link href="/guides" className="text-xs text-gray-600 hover:text-amber-400 transition-colors">
                ← All Guides
              </Link>
              <span className="text-gray-700">·</span>
              <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-bold uppercase tracking-widest text-amber-400">
                Vol. 15
              </span>
              <span className="text-xs text-gray-600">20 min read</span>
            </div>
            <h1 className="mb-3 text-4xl font-black leading-tight text-white md:text-5xl">
              Getting Found by AI
            </h1>
            <p className="mb-6 text-xl text-gray-400 italic">
              Nine Months of $0 Marketing, in Real Numbers
            </p>
            <div className="flex flex-wrap items-center gap-4 text-sm text-gray-600">
              <span>Written by <span className="text-amber-400">Joshua Bostic</span></span>
              <span>·</span>
              <span>Founder, SocialMate</span>
              <span>·</span>
              <span>© Gilgamesh Enterprise LLC</span>
            </div>
          </div>
        </header>

        <div className="mx-auto max-w-6xl px-6 py-12">
          <div className="flex gap-12">
            <aside className="hidden w-64 shrink-0 lg:block">
              <div className="sticky top-8 rounded-2xl border border-[#1f1f1f] bg-[#111111] p-6">
                <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-gray-600">
                  Table of Contents
                </p>
                <nav className="space-y-2">
                  {CHAPTERS.map(ch => (
                    <a key={ch.id} href={`#${ch.id}`}
                      className="block text-sm leading-snug text-gray-500 transition-colors hover:text-amber-400">
                      {ch.label}
                    </a>
                  ))}
                </nav>
                <div className="mt-6 border-t border-[#1f1f1f] pt-6">
                  <Link href="/guides" className="block text-center text-xs text-gray-600 hover:text-amber-400 transition-colors">
                    ← More Guides
                  </Link>
                </div>
              </div>
            </aside>

            <article className="min-w-0 flex-1">
              <div className="mb-10 rounded-2xl border border-[#1f1f1f] bg-[#111111] p-6 lg:hidden">
                <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-gray-600">Chapters</p>
                <div className="columns-2 gap-4 space-y-1">
                  {CHAPTERS.map(ch => (
                    <a key={ch.id} href={`#${ch.id}`}
                      className="block text-sm text-gray-500 hover:text-amber-400 transition-colors">
                      {ch.label}
                    </a>
                  ))}
                </div>
              </div>

              <Sec id="preface" title="Preface: Where Buyers Look Now">
                <P>
                  I launched SocialMate in March 2026 with no marketing budget. Not a small one. Zero. Everything
                  in this guide comes from what happened next, with the real numbers, including the parts that
                  went wrong.
                </P>
                <P>
                  The short version: Google took months to notice the site, and when it did, it sent a trickle.
                  The channel that actually brought people in was AI. Someone asks ChatGPT for a tool, ChatGPT
                  names one, and they click. That changes what a small builder should spend their hours on.
                </P>
              </Sec>

              <Sec id="ch1" title="Chapter 1: The Numbers Up Front" sub="Six weeks of signups, by where they came from.">
                <P>
                  From October 15 to November 27, 2026, SocialMate got 67 signups from outside accounts (our own
                  test accounts are excluded from every number here). Where they came from:
                </P>
                <UL items={[
                  <><B>ChatGPT: 38.</B> More than every other source combined.</>,
                  <><B>No referrer: 17.</B> Typed the address, a bookmark, or an app that hides where the click came from.</>,
                  <><B>Google search: 10.</B> After eight months and hundreds of pages.</>,
                ]} />
                <P>
                  One page did most of the work. <B>/for/tiktok-creators</B> landed 29 of the 67, and 23 of those
                  29 went on to connect a TikTok account. It is a plain page that answers one question: what is a
                  free way to schedule TikToks.
                </P>
                <Callout>
                  The page that brought in almost half our signups took an afternoon to write. The 700 blog posts
                  took months. Spend your first hours on the page a buyer&apos;s question lands on.
                </Callout>
              </Sec>

              <Sec id="ch2" title="Chapter 2: Why Google Is Slow for a New Site" sub="What Search Console showed after eight months.">
                <P>
                  On November 29, Google Search Console showed 698 of our pages indexed and 367 not. Of the 367,
                  147 were &quot;discovered, not crawled&quot; (Google knew they existed and never came to look) and
                  103 were &quot;crawled, not indexed&quot; (Google looked and passed).
                </P>
                <P>
                  The crawl stats explained why. Over 90 days Google made 953 requests to the whole site, about
                  10 a day, and most of those were for scripts and styles, not new pages. The server answered
                  fast and cleanly. Google simply did not want much from a new site with few links pointing at
                  it yet.
                </P>
                <P>
                  That is normal, not a failure. A new site earns crawl attention slowly. If you are three months
                  in and Google traffic is thin, you are on schedule. Keep publishing, but do not bet the month&apos;s
                  growth on it.
                </P>
              </Sec>

              <Sec id="ch3" title="Chapter 3: Why AI Answers Send Buyers" sub="A recommendation, not a list of ten links.">
                <P>
                  A Google result page is ten links and some ads. A ChatGPT answer is a short list of named
                  tools with a reason for each. The person asking has usually already described their exact
                  situation (&quot;free TikTok scheduler for a small creator&quot;), so whoever gets named is
                  getting a warm, specific visitor.
                </P>
                <P>
                  AI tools pick what to name partly from pages that answer that exact question plainly. A
                  homepage full of slogans does not. A page titled for one audience, with real prices, real
                  limits and direct answers to the questions that audience asks, does.
                </P>
              </Sec>

              <Sec id="ch4" title="Chapter 4: Building a Page AI Will Cite" sub="One audience, one question, real facts.">
                <UL items={[
                  <><B>One audience per page.</B> &quot;For TikTok creators&quot;, &quot;for churches&quot;, &quot;for agencies&quot;. Not one page for everyone.</>,
                  <><B>Answer the question in the first lines.</B> What it is, what it costs, who it is for.</>,
                  <><B>Real numbers.</B> Exact prices and exact limits. Vague claims get skipped, and wrong ones get repeated back to buyers, which is worse.</>,
                  <><B>A short FAQ.</B> The five questions that audience actually asks, answered in a sentence or two each.</>,
                  <><B>Honest about what you do not do.</B> It builds trust, and it stops AI from sending you people you cannot help.</>,
                ]} />
                <P>
                  We keep every audience page as one entry in a single list in our code, so a price change is one
                  edit and every page updates together. Copy that idea even on a simple site: keep your facts in
                  one place.
                </P>
                <Callout>
                  Twice our own pages drifted from the real prices after a change, and we had to correct dozens of
                  them. An AI answer built on your old price is a customer who feels lied to on arrival.
                </Callout>
              </Sec>

              <Sec id="ch5" title="Chapter 5: llms.txt, Structured Data, IndexNow" sub="Three free files that help machines read you.">
                <UL items={[
                  <><B>llms.txt</B> at your site&apos;s root: a plain-text summary of what you are, your prices and your key pages, written for AI tools to read.</>,
                  <><B>Structured data</B> (JSON-LD): tells search engines a page is an article with a date, or a list of questions and answers. We found every one of our 702 article pages missing its publish date, and 167 pages with no share image. Nothing errored. Nobody noticed until we checked.</>,
                  <><B>IndexNow</B>: a free ping that tells Bing and the engines that use it a page is new or changed, instead of waiting for a crawl.</>,
                ]} />
              </Sec>

              <Sec id="ch6" title="Chapter 6: Read Your Site the Way a Crawler Does" sub="A page that loads can still be broken.">
                <P>
                  For six months, 200 of our blog posts showed raw HTML tags as text to every reader and every
                  crawler. Later we found 371 of 702 blog pages printing their own formatting marks (asterisks,
                  pound signs, bracketed links). Every one of those pages loaded fine and passed every check we
                  had, because the checks looked at status codes, not at what the page said.
                </P>
                <P>
                  Open one page from each kind of content on your site, logged out, and read it like a stranger.
                  Then read what a crawler reads: the title, the description, the share preview. A page that
                  looks broken to a machine does not get cited.
                </P>
              </Sec>

              <Sec id="ch7" title="Chapter 7: Record Where Every Signup Came From" sub="Otherwise you cannot tell which page worked.">
                <P>
                  Save the first page a visitor landed on and the site they came from, at the moment they sign up.
                  Most people never land on the signup page itself; they land on an article or an audience page and
                  click through. That one record is how we learned ChatGPT and a single page were doing most of the
                  work, and it took six weeks of data to be sure.
                </P>
                <P>
                  Then check it against reality. We found that a third of our email signups had never been recorded
                  at all, because confirming an email in a different browser skipped the step that saved the record.
                  A daily check that compares accounts with signup records now catches that kind of gap.
                </P>
              </Sec>

              <Sec id="ch8" title="Chapter 8: What I Would Do in Week One" sub="If I started over tomorrow.">
                <UL items={[
                  <>Ask ChatGPT and Perplexity the five questions your buyers ask. Write down who they name today.</>,
                  <>Write one page per buyer type that answers that question, with real prices and a short FAQ.</>,
                  <>Add llms.txt and structured data, and submit your sitemap to Google Search Console and Bing.</>,
                  <>Record landing page and referrer on every signup.</>,
                  <>Show up where your buyers already talk (Reddit, communities) and answer questions without pitching.</>,
                  <>Give it two to three weeks before judging a page. That is roughly how long ours took to start bringing in signups.</>,
                ]} />
              </Sec>

              <Sec id="epilogue" title="Epilogue">
                <P>
                  None of this needs money. It needs plain pages, honest numbers and the patience to wait a few weeks
                  before deciding something failed. The tools changed. The rule did not: answer the question your buyer
                  is asking, better than anyone else.
                </P>
                <div className="rounded-2xl border border-amber-500/20 bg-amber-500/5 p-6">
                  <p className="mb-4 text-gray-200 leading-relaxed">
                    Once people find you, keep showing up where they are. SocialMate schedules your posts across
                    platforms from one place, free to start.
                  </p>
                  <Link href="/signup"
                    className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-6 py-3 text-sm font-bold text-black transition-colors hover:bg-amber-400">
                    Try SocialMate free →
                  </Link>
                </div>
              </Sec>

              <GuidePdfCard guide="getting-found-by-ai" />
              <GuideEmailCapture />

              <div className="border-t border-[#1f1f1f] pt-12 flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm text-gray-600 mb-1">Start from the beginning</p>
                  <Link href="/guides/starting-a-business" className="font-bold text-white hover:text-amber-400 transition-colors">
                    Vol. 1: Starting a Business From Scratch →
                  </Link>
                </div>
                <div className="flex flex-col gap-3 sm:items-end">
                  <Link href="/guides/reddit-marketing"
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#2a2a2a] bg-[#111111] px-6 py-3 font-bold text-white transition-colors hover:border-amber-500/30 text-sm">
                    ← Read Vol. 14: Reddit Marketing
                  </Link>
                  <Link href="/guides" className="text-sm text-gray-600 hover:text-amber-400 transition-colors text-center">
                    ← Back to All Guides
                  </Link>
                </div>
              </div>

              <p className="mt-12 text-center text-xs text-gray-800">
                © Gilgamesh Enterprise LLC — Written by Joshua Bostic. Free to share, always.
              </p>
            </article>
          </div>
        </div>
      </div>
    </PublicLayout>
  )
}

function Callout({ children }: { children: React.ReactNode }) {
  return (
    <blockquote className="my-8 rounded-2xl border-l-4 border-amber-500 bg-amber-500/5 px-6 py-5">
      <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-amber-500">
        Joshua&apos;s Take
      </p>
      <p className="leading-relaxed text-gray-200">{children}</p>
    </blockquote>
  )
}

function Sec({ id, title, sub, children }: { id: string; title: string; sub?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="mb-16 scroll-mt-8">
      <h2 className="mb-2 text-2xl font-black text-white border-b border-[#1f1f1f] pb-4">{title}</h2>
      {sub && <p className="mb-4 text-sm italic text-gray-600 border-b border-[#1f1f1f] pb-4">{sub}</p>}
      {children}
    </section>
  )
}

function P({ children }: { children: React.ReactNode }) {
  return <p className="mb-4 leading-relaxed text-gray-300">{children}</p>
}

function B({ children }: { children: React.ReactNode }) {
  return <strong className="text-white">{children}</strong>
}

function UL({ items }: { items: React.ReactNode[] }) {
  return (
    <ul className="mb-6 list-disc pl-6 space-y-3 text-gray-300">
      {items.map((it, i) => <li key={i} className="leading-relaxed">{it}</li>)}
    </ul>
  )
}
