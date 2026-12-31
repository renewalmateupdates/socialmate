import type { NextConfig } from "next";
import { blogRedirectRules } from "./lib/blog/redirects";
import { pdfGateRules } from "./lib/account-first";

/**
 * Set to 1 when building and running anywhere but Vercel (server/start.mjs and
 * docs/RUN_ANYWHERE.md). Without it nothing here changes.
 */
const SELF_HOSTED = process.env.SELF_HOSTED === "1";

const nextConfig: NextConfig = {
  // One folder that runs by itself, without the 1 GB of packages a build needs,
  // and a smaller page cache in memory: the pages are on the disk beside it.
  ...(SELF_HOSTED ? { output: "standalone" as const, cacheMaxMemorySize: 10 * 1024 * 1024 } : {}),
  turbopack: {
    root: __dirname,
  },

  // This project prerenders 1000+ static pages (blog + vs/ + for/ + locales).
  // Next defaults to one worker per core, and on a 12-core machine that meant 11
  // parallel workers each trying to hold a full page-rendering heap. A cold build
  // died either way: a large per-worker heap exhausted system memory, and a small
  // one made every individual worker OOM (exit 134).
  //
  // Capping the worker count is the actual lever — 4 workers comfortably render
  // the same 1067 pages, just with less contention. Warm local builds hid this
  // because they reuse .next; CI and Vercel always build cold, so this protects
  // the deploy as much as it does the laptop.
  experimental: {
    cpus: 4,
  },
  // Sent with every page and API answer. Nobody else's site may put ours in a
  // frame, a file is only ever read as the type it was sent as, and the only
  // device a page can ask for is the microphone (voice-overs, lib/video/voice.ts).
  // HTTPS-only is already sent by Vercel; anywhere else we send the same line.
  async headers() {
    return [{
      source: '/:path*',
      headers: [
        ...(SELF_HOSTED ? [{ key: 'Strict-Transport-Security', value: 'max-age=63072000' }] : []),
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
        { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), geolocation=(), usb=(), microphone=(self)' },
      ],
    }]
  },
  async redirects() {
    return [
      // One host. www.socialmate.studio served the whole app instead of
      // redirecting, so anyone who arrived on www got their cookies there: an
      // OAuth connect started on www set its one-time state on www, every
      // platform returns to the bare domain, and the state check failed every
      // time. Sign-ins split across the two hosts the same way. API routes and
      // the auth callback stay reachable on www so a webhook or an in-flight
      // sign-in pointed at it keeps working.
      {
        source: '/:path((?!api/|auth/|_next/).*)',
        has: [{ type: 'host', value: 'www.socialmate.studio' }],
        destination: 'https://socialmate.studio/:path',
        permanent: true,
      },
      // The guide PDFs need a free account. Decided at the edge, so an old link
      // to a PDF costs no function run (lib/account-first.ts).
      ...pdfGateRules(process.env.NEXT_PUBLIC_SUPABASE_URL),
      // The merch page sold an old Printify catalog through its own checkout.
      // Merch lives in the Gilgamesh shop on Shopify now, so send it there.
      {
        source: '/merch',
        destination: 'https://shop.gilgameshenterprise.com/?utm_source=socialmate&utm_medium=merch_redirect',
        permanent: true,
      },
      // Legacy route redirects
      {
        source: '/listings',
        destination: '/studio-stax',
        permanent: true,
      },
      {
        source: '/listings/apply',
        destination: '/studio-stax/apply',
        permanent: true,
      },
      // Social Report is part of Sendible now, and socialreport.com goes there (Dec 31, 2026).
      {
        source: '/vs/social-report',
        destination: '/vs/sendible',
        permanent: true,
      },
      // Tweepsmap became Fedica.
      {
        source: '/vs/tweepsmap',
        destination: '/vs/fedica',
        permanent: true,
      },
      // Nothing shows that the LinkedIn scheduler this page described exists: the tools named
      // Keystroke do other things, and our page was the only one about it (Dec 31, 2026).
      {
        source: '/vs/keystroke',
        destination: '/for/linkedin-creators',
        permanent: true,
      },
      // Contact → Support
      {
        source: '/contact',
        destination: '/support',
        permanent: true,
      },
      {
        source: '/contact-us',
        destination: '/support',
        permanent: true,
      },
      // Partners admin → admin/partners
      {
        source: '/partners/admin',
        destination: '/admin/partners',
        permanent: true,
      },
      // Affiliate old route
      {
        source: '/affiliate',
        destination: '/partners',
        permanent: true,
      },
      // Settings plan → settings
      {
        source: '/settings/plan',
        destination: '/settings',
        permanent: false,
      },
      // Blog posts that shared a title with another post send readers and
      // search engines to the copy kept (lib/blog/redirects.ts).
      ...blogRedirectRules(),
    ]
  },
};

export default nextConfig;
