'use client'
import type { ReactNode } from 'react'
import { track } from '@/lib/analytics'
import { afterSignUp, signInFor, signUpFor } from '@/lib/account-first'
import { useSignedIn } from '@/hooks/useSignedIn'

/**
 * A free tool, for people with an account. Without one it shows dimmed behind a
 * card, so a visitor sees what it does before they sign up (lib/account-first.ts).
 */
export default function ToolGate({ href, title = 'Make a free account to use this', note, children }: {
  /** The tool's own page. */
  href: string
  title?: string
  note?: string
  children: ReactNode
}) {
  const open = useSignedIn()
  const back = afterSignUp(href)
  const went = (to: 'signup' | 'login') => () => track('tool_account_asked', { tool: href.replace('/tools/', ''), to })
  return (
    <div className="grid">
      <div inert={!open} aria-hidden={open ? undefined : true} className={`min-w-0 [grid-area:1/1] ${open ? '' : 'select-none opacity-25'}`}>{children}</div>
      {!open && (
        <div className="z-10 flex items-start justify-center px-2 py-6 [grid-area:1/1] sm:px-4 sm:py-10">
          <div className="w-full max-w-md rounded-2xl border border-edge-lit bg-panel p-6 text-center shadow-2xl shadow-black/40">
            <p className="text-body-lg font-medium text-ink-high">{title}</p>
            <p className="mt-2 text-body text-ink-body">{note ?? 'It takes about a minute, there’s no card, and you come straight back here.'}</p>
            {/* Plain links: they work before the page's JavaScript has loaded. */}
            <a href={signUpFor(back)} onClick={went('signup')} className="tap mt-5 flex min-h-[48px] items-center justify-center rounded-xl bg-amber px-5 text-body font-medium text-void transition-opacity hover:opacity-90">Make a free account</a>
            <a href={signInFor(back)} onClick={went('login')} className="mt-2 inline-flex min-h-[44px] items-center text-small text-ink-muted transition-colors hover:text-ink-high">I already have one, sign in</a>
          </div>
        </div>
      )}
    </div>
  )
}
