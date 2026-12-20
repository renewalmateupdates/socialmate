import { Metadata } from 'next'
import Link from 'next/link'
import PublicLayout from '@/components/PublicLayout'
import { BUILT, LAUNCH_DATE, daysSince } from '@/lib/milestones'
import BuiltList from './BuiltList'

const TITLE = 'Everything we built: every SocialMate pull request'
const DESCRIPTION = 'Every merged change to SocialMate since launch, month by month, each linked to its public pull request on GitHub.'

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: { title: TITLE, description: DESCRIPTION, url: 'https://socialmate.studio/built', images: [{ url: '/built/share.png', width: 1200, height: 630, alt: 'Everything we built: every SocialMate pull request' }] },
  twitter: { card: 'summary_large_image', creator: '@socialmatehq', images: ['/built/share.png'] },
  alternates: { canonical: 'https://socialmate.studio/built' },
}

export default function BuiltPage() {
  const days = Math.max(1, daysSince(LAUNCH_DATE))
  const perWeek = (BUILT.length / (days / 7)).toFixed(1)
  return (
    <PublicLayout>
      <main className="max-w-3xl mx-auto px-4 sm:px-6 pt-16 pb-24">
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-amber-500 mb-3">Built in public</p>
        <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-gray-900 dark:text-white mb-4">
          Everything we built
        </h1>
        <p className="text-lg text-gray-600 dark:text-gray-400 mb-3 leading-relaxed">
          {BUILT.length.toLocaleString('en-US')} merged pull requests in {days} days, about {perWeek} a week, by one founder.
          Each links to its public pull request on GitHub.
        </p>
        <p className="text-sm text-gray-500 mb-10">
          The headline numbers are on <Link href="/milestones" className="underline hover:text-amber-500">the milestones page</Link>.
        </p>
        <BuiltList prs={BUILT} />
      </main>
    </PublicLayout>
  )
}
