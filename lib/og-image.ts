/**
 * The share card every page points Open Graph at: public/og-image.png, drawn by
 * scripts/make-og-image.mjs. The root layout uses it, and so must every page that
 * sets its own `openGraph`.
 *
 * Next.js replaces a page's whole `openGraph` object instead of merging it into
 * the layout's, so a page that sets its own title and description loses the root
 * layout's image unless it names one again. On Dec 2, 2026 that was 167 pages: all
 * 100 /vs comparisons, 31 /for pages, 14 guides and the free tools. Shared on
 * LinkedIn, Facebook, Discord, Slack or iMessage, each was a bare link with no
 * picture. (X reads the layout's separate `twitter` image, so it was spared.)
 * scripts/test-og-images.mjs holds every `openGraph` under app/ to naming one.
 */
export const OG_IMAGES = [
  { url: '/og-image.png', width: 1270, height: 760, alt: 'SocialMate Studio. Post everywhere. All at once.' },
]
