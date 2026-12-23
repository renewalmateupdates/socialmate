'use client'
import { useEffect, useSyncExternalStore } from 'react'
import Script from 'next/script'
import { analyticsAllowedHere, onConsentChange, switchAnalytics } from '@/lib/cookie-consent'

export default function GoogleAnalytics() {
  // Two names on purpose. This component has always read
  // NEXT_PUBLIC_GA_MEASUREMENT_ID, but CLAUDE.md has documented the variable as
  // NEXT_PUBLIC_GA4_ID since May — so if Vercel was set from the docs, GA has
  // been returning null and sending nothing for three months. Accepting either
  // spelling removes the guess; both are inlined at build time.
  const GA_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? process.env.NEXT_PUBLIC_GA4_ID
  const allowed = useSyncExternalStore(onConsentChange, analyticsAllowedHere, () => false)

  // Asked again here, because `allowed` is false for the first render of every
  // page (the server's answer) and that must not delete anyone's cookies.
  useEffect(() => {
    if (GA_ID) switchAnalytics(GA_ID, analyticsAllowedHere())
  }, [GA_ID, allowed])

  if (!GA_ID || !allowed) return null
  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`}
        strategy="afterInteractive"
      />
      <Script id="google-analytics" strategy="afterInteractive">
        {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${GA_ID}');`}
      </Script>
    </>
  )
}
