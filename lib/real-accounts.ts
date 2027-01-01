import { BRAND } from '@/lib/site-facts'

/**
 * Our own accounts and addresses, for /real-accounts (Joshua, Jan 1, 2027: yes to a page that lists
 * them, and to saying everywhere that we never ask for a password). Every account the footer
 * links to has to be here (scripts/test-real-accounts.mjs).
 */
export const REAL_ACCOUNTS: { label: string; name: string; href: string }[] = [
  { label: 'X / Twitter', name: '@socialmatehq', href: BRAND.social.x },
  { label: 'Bluesky', name: '@socialmatehq.bsky.social', href: BRAND.social.bluesky },
  { label: 'Instagram', name: '@socialmatehq', href: 'https://instagram.com/socialmatehq' },
  { label: 'TikTok', name: '@socialmatehq', href: BRAND.social.tiktok },
  { label: 'YouTube', name: '@SocialMateHQ', href: BRAND.social.youtube },
  { label: 'LinkedIn', name: 'socialmatehq', href: 'https://www.linkedin.com/company/socialmatehq' },
  { label: 'Threads', name: '@socialmatehq', href: 'https://www.threads.com/@socialmatehq' },
  { label: 'Pinterest', name: 'socialmatehq', href: 'https://www.pinterest.com/socialmatehq/' },
  { label: 'Discord', name: 'Our server', href: BRAND.social.discord },
  { label: 'Tomo, our fox, on TikTok', name: '@tomo.official25', href: 'https://www.tiktok.com/@tomo.official25' },
  { label: 'Tomo, our fox, on YouTube', name: '@tomofoxofficial', href: 'https://www.youtube.com/@tomofoxofficial' },
]

/** The part after the @ of every email we send. */
export const EMAIL_DOMAIN = 'socialmate.studio'

export const NEVER_ASK = 'SocialMate never asks for your password in an email or a message.'
