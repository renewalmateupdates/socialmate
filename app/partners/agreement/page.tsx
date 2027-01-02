import type { Metadata } from 'next'
import Link from 'next/link'
import { SUPPORT_EMAIL } from '@/lib/contact'
import { PARTNER_AGREEMENT } from '@/lib/partner-agreement'

export const metadata: Metadata = {
  title: 'Partner Agreement',
  description: 'The SocialMate Studio partner agreement in full: commission rates, promo codes, how payouts work and what partners agree to. Read it before you join.',
  alternates: { canonical: 'https://socialmate.studio/partners/agreement' },
}

/** The same text a partner agrees to at sign-up, open to anyone, so it can be reviewed first. */
export default function Page() {
  const [title, effective, ...rest] = PARTNER_AGREEMENT.trim().split('\n')
  return (
    <main className="min-h-dvh bg-theme text-primary px-5 py-12">
      <article className="max-w-2xl mx-auto">
        <h1 className="text-2xl font-extrabold tracking-tight">{title.replace(/\w\S*/g, w => w[0] + w.slice(1).toLowerCase()).replace('Socialmate', 'SocialMate')}</h1>
        <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">{effective}</p>
        {rest.join('\n').trim().split('\n\n').map(part => {
          const [first, ...lines] = part.split('\n')
          const heading = /^\d+\. /.test(first)
          const body = heading ? lines : [first, ...lines]
          const points = body.filter(l => l.startsWith('• '))
          return (
            <section key={first} className="mt-7">
              {heading && <h2 className="text-base font-bold mb-2">{first}</h2>}
              {body.filter(l => !l.startsWith('• ')).map(l => <p key={l} className="text-base leading-relaxed">{l}</p>)}
              {points.length > 0 && <ul className="list-disc pl-5 space-y-1.5 text-base leading-relaxed">{points.map(l => <li key={l}>{l.slice(2)}</li>)}</ul>}
            </section>
          )
        })}
        <p className="mt-10 pt-6 border-t border-theme text-sm text-gray-600 dark:text-gray-300 print:hidden">
          Questions? Email <a href={`mailto:${SUPPORT_EMAIL}`} className="font-bold underline underline-offset-2">{SUPPORT_EMAIL}</a>. New here? See <Link href="/affiliates" className="font-bold underline underline-offset-2">how the program works</Link>.
        </p>
      </article>
    </main>
  )
}
