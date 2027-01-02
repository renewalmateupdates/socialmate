/**
 * What to say when a platform connect comes back refused. Every callback lands
 * with `?error=<platform>_<reason>`; /accounts and setup (/onboarding) read it
 * with this one function.
 *
 * One line per platform and reason used to be written by hand, and TikTok had
 * none: twelve refused TikTok connects, eight of them a failed state check,
 * arrived with no message at all.
 */

const LABELS: Record<string, string> = {
  discord:   'Discord',
  bluesky:   'Bluesky',
  telegram:  'Telegram',
  mastodon:  'Mastodon',
  linkedin:  'LinkedIn',
  youtube:   'YouTube',
  pinterest: 'Pinterest',
  reddit:    'Reddit',
  instagram: 'Instagram',
  facebook:  'Facebook',
  tiktok:    'TikTok',
  threads:   'Threads',
  twitter:   'X',
}

// Wording a failure needs beyond what its reason says, keyed by the exact
// `?error=` value a callback sends.
const CONNECT_ERROR_COPY: Record<string, string> = {
  mastodon_no_instance:          'No instance provided',
  mastodon_instance_unreachable: 'Could not reach that Mastodon instance',
  mastodon_register_failed:      'Failed to register with that instance',
  twitter_user_failed:           'Could not fetch your X profile. Please try again.',
  twitter_db_error:              'X connected but failed to save. Please try again.',
  youtube_no_channel:            'No YouTube channel found on this account',
  youtube_not_open:              'YouTube connections are not open yet.',
  youtube_not_configured:        'YouTube is not set up on this server yet.',
  instagram_not_professional:    'Instagram only lets Business and Creator accounts post through apps. Switch your account to Professional in the Instagram app (Settings → Account type and tools), then connect again.',
  instagram_not_open:            'Instagram connections open once Meta finishes reviewing SocialMate.',
  instagram_no_accounts:         'No Instagram account was shared. Connect again and choose your Instagram Business or Creator account when Meta asks.',
  facebook_not_open:             'Facebook Page connections open once Meta finishes reviewing SocialMate.',
  instagram_not_configured:      'Instagram is not set up on this server yet.',
  facebook_not_configured:       'Facebook is not set up on this server yet.',
  facebook_no_pages:             'No Facebook Page found that you can post to. SocialMate posts to Pages you manage, not personal profiles.',
  threads_not_open:              'Threads connections open once Meta finishes reviewing SocialMate.',
  threads_not_configured:        'Threads is not set up on this server yet.',
}

export interface ConnectErrorExtras {
  until?: string | null
  limit?: string | null
  plan?: string | null
}

/** The same refusals said to a client on their own page, who has no plan, workspace or account here. */
export function clientConnectErrorMessage(error: string, from: string, extras: ConnectErrorExtras = {}): string {
  const [platform, ...rest] = error.split('_')
  const label = LABELS[platform]
  if (label) {
    switch (rest.join('_')) {
      case 'plan_limit':
        return `There is no room for another ${label} account here. Ask ${from} to make some.`
      case 'elsewhere':
        return `${from} already has this ${label} account, in another workspace. Nothing else to do here; let them know.`
      case 'already_connected':
        return `This ${label} account is already connected somewhere else on SocialMate Studio. It has to be disconnected there first.`
    }
  }
  return connectErrorMessage(error, extras)
}

export function connectErrorMessage(error: string, extras: ConnectErrorExtras = {}): string {
  const specific = CONNECT_ERROR_COPY[error]
  if (specific) return specific
  const [platform, ...rest] = error.split('_')
  // The bare forms (`invalid_state`, `token_failed`, `db_error`) name no platform.
  const label = LABELS[platform]
  switch (label ? rest.join('_') : error) {
    case 'denied':
    case 'bot_denied':
      return label ? `${label} connection cancelled` : 'Connection cancelled'
    case 'came_back':
      // Pressed Back on the platform's page (lib/connect-left.ts).
      return label ? `${label} didn't finish connecting.` : "That didn't finish connecting."
    case 'invalid_state':
    case 'state_missing':
    case 'state_mismatch':
      // The state cookie lasts 30 minutes and lives in the browser that started
      // the connect, so this is an expired attempt or one finished elsewhere.
      // TikTok reports the two cases apart (lib/oauth-state.ts) so the funnel
      // can tell them apart; to the person they mean the same thing.
      return 'That connection expired or was finished in a different browser. Please start again from this page.'
    case 'db_error':
      return 'Something went wrong saving your account. Please try again.'
    case 'already_connected':
      return `This ${label} account is already connected to another SocialMate account. Each one can only be on one at a time.`
    case 'in_cooldown': {
      const date = extras.until
        ? new Date(extras.until).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
        : 'a later date'
      return `This ${label} account was recently disconnected from another SocialMate account. It can be connected to a new one on ${date}.`
    }
    case 'plan_limit': {
      const limit = Number(extras.limit || 0)
      return `Your ${extras.plan || 'current'} plan allows ${limit} ${label} account${limit === 1 ? '' : 's'}. Disconnect one first, or upgrade for more.`
    }
    case 'elsewhere':
      return `This ${label} account is already in another workspace. Disconnect it there first.`
    default:
      return label ? `Could not connect ${label}. Please try again.` : 'Could not connect. Please try again.'
  }
}
