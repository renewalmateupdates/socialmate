/**
 * What Compose can connect without sending someone to the Accounts page.
 * Quickest first. The hint says what it takes before they press it, the same
 * promise setup makes (app/onboarding/OnboardingClient.tsx).
 */
export const TEXT_PLATFORMS: { id: string; name: string; hint: string }[] = [
  { id: 'linkedin', name: 'LinkedIn', hint: 'Your personal profile. Two clicks.' },
  { id: 'twitter',  name: 'X',        hint: 'Two clicks.' },
  { id: 'discord',  name: 'Discord',  hint: 'A server you manage. Then pick a channel.' },
  { id: 'mastodon', name: 'Mastodon', hint: 'Type your server, then say yes there.' },
  { id: 'bluesky',  name: 'Bluesky',  hint: 'Needs an app password. About a minute.' },
  { id: 'telegram', name: 'Telegram', hint: 'A channel or group. Needs a free bot.' },
]

/** The ones that leave for a consent screen. The others open a form over the post. */
export const CONNECT_ROUTES: Record<string, string> = {
  linkedin: '/api/accounts/linkedin/connect',
  twitter:  '/api/accounts/twitter/connect',
  discord:  '/api/accounts/discord/bot-connect',
}

/** TikTok takes a video, so it lands in Video Studio and not back on a post. Setup offers it; Compose links the Studio. */
export const TIKTOK = { id: 'tiktok', name: 'TikTok', hint: 'For videos. Two clicks.', route: '/api/tiktok/auth' }

export const connectsHere = (platform: string) => TEXT_PLATFORMS.some(p => p.id === platform)
