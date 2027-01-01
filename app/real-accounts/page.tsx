import type { Metadata } from 'next'
import Link from 'next/link'
import PublicLayout from '@/components/PublicLayout'
import { SUPPORT_EMAIL, SUPPORT_MAILTO } from '@/lib/contact'
import { OG_IMAGES } from '@/lib/og-image'
import { EMAIL_DOMAIN, NEVER_ASK, REAL_ACCOUNTS } from '@/lib/real-accounts'
import { BRAND } from '@/lib/site-facts'

export const metadata: Metadata = {
  title: 'Our Real Accounts, and How to Spot a Fake',
  description: 'Every account and email address that belongs to SocialMate Studio, what we will never ask you for, and where to report someone who pretends to be us.',
  alternates: { canonical: `${BRAND.url}/real-accounts` },
  openGraph: {
    title: 'Our Real Accounts, and How to Spot a Fake',
    description: 'Every account and email address that belongs to SocialMate Studio, what we will never ask you for, and where to report someone who pretends to be us.',
    url: `${BRAND.url}/real-accounts`,
    images: OG_IMAGES,
  },
}

const NEVER = [
  'Your SocialMate password, or the password to any of your social accounts.',
  'A sign-in code, or the code from your two-step app.',
  'Your card number in an email, a message or a comment. You pay only on Stripe\'s page.',
  'Gift cards, crypto or a fee to keep your account open.',
]

export default function RealAccountsPage() {
  return (
    <PublicLayout>
      <div className="mx-auto max-w-2xl px-6 py-16 sm:py-20">
        <h1 className="text-3xl font-extrabold tracking-tight text-ink-high sm:text-4xl">Our real accounts</h1>
        <p className="mt-4 text-body text-ink-muted">
          These are our accounts. If one uses our name and isn&apos;t on this page, it isn&apos;t us.
        </p>

        <ul className="mt-8 divide-y divide-edge rounded-2xl border border-edge bg-panel">
          {REAL_ACCOUNTS.map(a => (
            <li key={a.label}>
              <a href={a.href} target="_blank" rel="noopener noreferrer"
                className="flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-3 transition-colors hover:bg-raised">
                <span className="text-small font-semibold text-ink-high">{a.label}</span>
                <span className="text-small text-ink-muted [overflow-wrap:anywhere]">{a.name}</span>
              </a>
            </li>
          ))}
        </ul>

        <h2 className="mt-12 text-xl font-bold text-ink-high">Our website and email</h2>
        <p className="mt-3 text-body text-ink-muted">
          You sign in at <strong className="text-ink-high">{BRAND.domain}</strong> and nowhere else. Our emails come from an address
          that ends in <strong className="text-ink-high">@{EMAIL_DOMAIN}</strong>, and we answer from{' '}
          <a href={SUPPORT_MAILTO} className="text-amber underline">{SUPPORT_EMAIL}</a>. Some customers send their own emails through
          SocialMate, so the address alone isn&apos;t proof. What an email asks you for tells you more.
        </p>

        <h2 className="mt-12 text-xl font-bold text-ink-high">What we never ask for</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-body text-ink-muted">
          {NEVER.map(n => <li key={n}>{n}</li>)}
        </ul>

        <h2 className="mt-12 text-xl font-bold text-ink-high">If someone pretends to be us</h2>
        <p className="mt-3 text-body text-ink-muted">
          Don&apos;t answer and don&apos;t open their link. Send a screenshot to{' '}
          <a href={SUPPORT_MAILTO} className="text-amber underline">{SUPPORT_EMAIL}</a> and we&apos;ll report them. If you already
          gave them your password, <Link href="/forgot-password" className="text-amber underline">change it now</Link>.
        </p>

        <h2 className="mt-12 text-xl font-bold text-ink-high">Another company with our name</h2>
        <p className="mt-3 text-body text-ink-muted">{BRAND.notThem} They aren&apos;t a fake, just a different business.</p>
      </div>
    </PublicLayout>
  )
}
