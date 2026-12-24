'use client'
import type { ReactNode } from 'react'
import { track } from '@/lib/analytics'
import { signUpFor } from '@/lib/account-first'
import { useSignedIn } from '@/hooks/useSignedIn'

/**
 * A guide PDF: a download for anyone with an account, sign-up for anyone
 * without (reading the guides needs neither). Never `download` on the sign-up
 * link: the browser would save the page under the PDF's name.
 */
export default function PdfLink({ file, pdf, from, guide, className, children }: {
  file: string
  pdf: string
  from: 'hub' | 'guide'
  guide?: string
  className?: string
  children: ReactNode
}) {
  const open = useSignedIn()
  if (!open) return <a href={signUpFor(guide ? `/guides/${guide}` : '/guides#downloads')} onClick={() => track('tool_account_asked', { tool: `pdf-${pdf}`, to: 'signup' })} className={className}>{children}</a>
  return <a href={file} download onClick={() => track('guide_pdf_downloaded', { from, pdf, ...(guide && { guide }) })} className={className}>{children}</a>
}
