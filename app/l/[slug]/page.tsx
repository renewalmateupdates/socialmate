import { createClient } from '@supabase/supabase-js'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import React, { cache } from 'react'
import { resolveWorkspacePlan } from '@/lib/plan'
import BioLinkButton from './BioLinkButton'
import { Link2, User } from 'lucide-react'
import PlatformIcon, { hasPlatformIcon } from '@/components/landing/PlatformIcon'
import { openableUrl, type BioLink } from '@/lib/bio-page'
import { OG_IMAGES } from '@/lib/og-image'

function getSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

const THEMES: Record<string, { bg: string; text: string; btn: string; subtext: string; btnText: string }> = {
  white:    { bg: '#ffffff', text: '#111827', btn: '#111827', subtext: '#6b7280', btnText: '#ffffff' },
  black:    { bg: '#030712', text: '#ffffff', btn: '#ffffff', subtext: '#9ca3af', btnText: '#111827' },
  gray:     { bg: '#f3f4f6', text: '#1f2937', btn: '#1f2937', subtext: '#6b7280', btnText: '#ffffff' },
  blue:     { bg: '#2563eb', text: '#ffffff', btn: '#ffffff', subtext: '#bfdbfe', btnText: '#2563eb' },
  purple:   { bg: '#7e22ce', text: '#ffffff', btn: '#ffffff', subtext: '#e9d5ff', btnText: '#7e22ce' },
  green:    { bg: '#065f46', text: '#ffffff', btn: '#ffffff', subtext: '#a7f3d0', btnText: '#065f46' },
  sunset:   { bg: '#f97316', text: '#ffffff', btn: '#ffffff', subtext: '#fed7aa', btnText: '#f97316' },
  rose:     { bg: '#ffe4e6', text: '#881337', btn: '#9f1239', subtext: '#be123c', btnText: '#ffffff' },
  slate:    { bg: '#334155', text: '#f1f5f9', btn: '#f1f5f9', subtext: '#94a3b8', btnText: '#0f172a' },
  amber:    { bg: '#fbbf24', text: '#451a03', btn: '#451a03', subtext: '#78350f', btnText: '#fef3c7' },
  neon:     { bg: '#000000', text: '#4ade80', btn: '#4ade80', subtext: '#16a34a', btnText: '#000000' },
  lavender: { bg: '#ede9fe', text: '#4c1d95', btn: '#7c3aed', subtext: '#6d28d9', btnText: '#ffffff' },
  sand:     { bg: '#fefce8', text: '#713f12', btn: '#92400e', subtext: '#a16207', btnText: '#fefce8' },
  crimson:  { bg: '#b91c1c', text: '#ffffff', btn: '#ffffff', subtext: '#fca5a5', btnText: '#b91c1c' },
}

const BTN_RADIUS: Record<string, string> = {
  rounded: '12px',
  pill: '9999px',
  square: '0px',
}

// `slug` is the page URL, or a person's own domain when proxy.ts sent the visit
// here from one (a slug never has a dot in it). Their plan is checked again on a
// domain visit, so a domain stops working when the plan that includes it ends.
const loadPage = cache(async (slug: string): Promise<PageData | null> => {
  const db = getSupabase()
  const byDomain = slug.includes('.')
  const { data, error } = await db
    .from('bio_pages').select('*').eq(byDomain ? 'custom_domain' : 'slug', slug.toLowerCase()).limit(1)
  if (error) throw new Error(`bio page read failed: ${error.message}`)
  const page = (data?.[0] ?? null) as PageData | null
  // Taken down: only we set this to false, and saving can't set it back (api/bio/page).
  if (page?.is_published === false) return null
  if (!page || !byDomain || (await resolveWorkspacePlan(db, page.user_id, null)) !== 'free') return page
  const { data: settings } = await db.from('user_settings').select('custom_domain_unlocked').eq('user_id', page.user_id).maybeSingle()
  return settings?.custom_domain_unlocked ? page : null
})

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const page = await loadPage(slug)
  if (!page) return { title: 'Not Found' }
  const title = page.display_name || page.slug
  const description = page.bio || `${title}'s links`
  const url = slug.includes('.') ? `https://${slug}` : `https://socialmate.studio/l/${page.slug}`
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    // A share shows the person's own name and picture. With nothing here it
    // showed SocialMate's home page.
    openGraph: { title, description, url, type: 'profile', images: page.avatar_url ? [page.avatar_url] : OG_IMAGES },
    // Anyone can make a page and fill it with links, so search engines don't
    // list these and the links pass on no ranking (rel in BioLinkButton).
    robots: { index: false },
  }
}

interface PageData {
  user_id: string
  display_name: string
  bio: string
  slug: string
  avatar_url: string
  theme: string
  btn_style: string
  links: BioLink[]
  socials: Record<string, string>
  is_published?: boolean | null
}

export default async function BioPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const p = await loadPage(slug)
  if (!p) notFound()

  const theme = THEMES[p.theme] || THEMES.white
  const btnTextColor = theme.btnText ?? theme.bg
  const btnRadius = BTN_RADIUS[p.btn_style] || BTN_RADIUS.rounded
  const activeLinks = (p.links || []).filter((l) => l.active && l.title && openableUrl(l.url))
  const activeSocials = Object.entries(p.socials || {}).filter(([, v]) => openableUrl(v))

  // resolveWorkspacePlan(), not a raw user_settings.plan read — SIGIL is a
  // personal (not workspace-scoped) feature, so workspaceId is null, but a
  // raw read here is the exact "one fact, one place" bug class (PR #579)
  // that cost the first paying customer their first hour: it would silently
  // keep showing "Powered by SocialMate" to a paying user whose plan lives
  // on their workspace row instead of user_settings.
  const bioPlan = await resolveWorkspacePlan(getSupabase(), p.user_id, null)
  const isPaid = bioPlan !== 'free'

  return React.createElement(
    'div',
    {
      style: {
        backgroundColor: theme.bg,
        minHeight: '100vh',
        margin: 0,
        padding: 0,
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
      }
    },
    React.createElement(
      'div',
      {
        style: {
          maxWidth: '480px',
          margin: '0 auto',
          padding: '48px 24px',
          display: 'flex',
          flexDirection: 'column' as const,
          alignItems: 'center',
        }
      },
      p.avatar_url
        ? React.createElement('img', {
            src: p.avatar_url,
            alt: p.display_name,
            style: { width: '80px', height: '80px', borderRadius: '50%', objectFit: 'cover' as const, marginBottom: '16px' }
          })
        : React.createElement(
            'div',
            { style: { width: '80px', height: '80px', borderRadius: '50%', backgroundColor: `${theme.text}20`, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '16px', fontSize: '32px', color: theme.text } },
            p.display_name?.[0]?.toUpperCase() || React.createElement(User, { size: 32, strokeWidth: 1.75 })
          ),
      React.createElement('h1', { style: { color: theme.text, fontSize: '22px', fontWeight: '800', margin: '0 0 8px', textAlign: 'center' as const } }, p.display_name),
      p.bio
        ? React.createElement('p', { style: { color: theme.subtext, fontSize: '14px', textAlign: 'center' as const, lineHeight: '1.6', margin: '0 0 20px', maxWidth: '320px' } }, p.bio)
        : null,
      activeSocials.length > 0
        ? React.createElement(
            'div',
            { style: { display: 'flex', gap: '12px', marginBottom: '24px', flexWrap: 'wrap' as const, justifyContent: 'center' } },
            ...activeSocials.map(([platform, url]) =>
              React.createElement('a', { key: platform, href: url, target: '_blank', rel: 'noopener noreferrer nofollow ugc', 'aria-label': platform, style: { textDecoration: 'none', color: theme.text, display: 'inline-flex' } },
                hasPlatformIcon(platform)
                  ? React.createElement(PlatformIcon, { name: platform, size: 22 })
                  : React.createElement(Link2, { size: 22, strokeWidth: 1.75 })
              )
            )
          )
        : null,
      React.createElement(
        'div',
        { style: { width: '100%', display: 'flex', flexDirection: 'column' as const, gap: '12px' } },
        ...activeLinks.map((link) =>
          React.createElement(BioLinkButton, {
            key: link.id,
            linkId: link.id,
            userId: p.user_id,
            href: openableUrl(link.url)!,
            title: link.title,
            style: {
              display: 'block',
              width: '100%',
              padding: '14px 24px',
              backgroundColor: theme.btn,
              color: btnTextColor,
              textAlign: 'center' as const,
              textDecoration: 'none',
              fontWeight: '700',
              fontSize: '14px',
              borderRadius: btnRadius,
              boxSizing: 'border-box' as const,
            },
          })
        )
      ),
      !isPaid
        ? React.createElement(
            'p',
            { style: { color: theme.subtext, fontSize: '11px', marginTop: '40px', opacity: 0.6 } },
            'Made with ',
            React.createElement('a', { href: 'https://socialmate.studio', target: '_blank', rel: 'noopener noreferrer', style: { color: theme.subtext, fontWeight: '700' } }, 'SocialMate')
          )
        : null
    )
  )
}
