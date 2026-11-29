/**
 * YouTube posting (Nov 2026): SocialMate uploads the video attached to a post
 * to the person's YouTube channel through the YouTube Data API (videos.insert).
 *
 * Google project "socialmate-youtube-engine" (owner socialmatehq@gmail.com).
 * Until Google verifies the app (submitted Nov 29, 2026), the connect button
 * is limited the same way as Meta's (see canConnectYouTube in
 * lib/review-access.ts). YouTube's docs say an unaudited API project's uploads
 * are locked to Private; this project's aren't (checked Nov 29, 2026), so an
 * upload goes out with the visibility picked in Compose. YOUTUBE_SETUP.md
 * covers both reviews.
 *
 * Quota (Google's quota page, checked Nov 28, 2026): since June 2026 uploads
 * have their own bucket, 100 videos.insert calls a day by default for the whole
 * app. Everything else (channels.list costs 1) shares 10,000 units a day. An
 * upload used to cost 1,600 of those units, about 6 a day.
 *
 * Env:
 *   YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET   the OAuth client in that project
 *   YOUTUBE_CONNECT_OPEN=true                  let everyone connect (after Google verification)
 *   NEXT_PUBLIC_YOUTUBE_CONNECT_OPEN=true      show YouTube to everyone in /accounts and Compose
 *   YOUTUBE_REVIEWER_EMAILS                    optional, comma-separated SocialMate logins that
 *                                              may connect before verification (reviewer test logins)
 */

/**
 * What SocialMate asks Google for, and must match the project's Data Access
 * page: read the channel's ID, title and thumbnail to show which channel is
 * connected, and upload videos. Nothing that reads or changes existing videos.
 */
export const YOUTUBE_SCOPES = [
  'https://www.googleapis.com/auth/youtube.readonly',
  'https://www.googleapis.com/auth/youtube.upload',
]

export function youtubeConnectOpen(): boolean {
  return process.env.YOUTUBE_CONNECT_OPEN === 'true'
}

export function isYouTubeReviewerEmail(email: string | null | undefined): boolean {
  if (!email) return false
  const reviewers = (process.env.YOUTUBE_REVIEWER_EMAILS || '')
    .split(',')
    .map(e => e.trim().toLowerCase())
    .filter(Boolean)
  return reviewers.includes(email.trim().toLowerCase())
}

/**
 * Who can watch an upload. YouTube's Developer Policies (III.E.4): "If an API
 * Client supports video uploads, the Client must clearly display an option for
 * the user to choose" public, private or unlisted. Until Nov 28, 2026 every
 * upload went out Public with no choice, which fails the API Services audit.
 * Compose shows the three; the choice is saved in posts.metadata.youtube_privacy.
 */
export const YOUTUBE_PRIVACY = ['public', 'unlisted', 'private'] as const
export type YouTubePrivacy = (typeof YOUTUBE_PRIVACY)[number]
export const DEFAULT_YOUTUBE_PRIVACY: YouTubePrivacy = 'public'

export const YOUTUBE_PRIVACY_LABELS: Record<YouTubePrivacy, { label: string; hint: string }> = {
  public:   { label: 'Public',   hint: 'Anyone can find and watch it' },
  unlisted: { label: 'Unlisted', hint: 'Only people with the link' },
  private:  { label: 'Private',  hint: 'Only you' },
}

/** A privacy value from a request, or null when it isn't one YouTube accepts. */
export function parseYouTubePrivacy(value: unknown): YouTubePrivacy | null {
  return typeof value === 'string' && (YOUTUBE_PRIVACY as readonly string[]).includes(value)
    ? (value as YouTubePrivacy)
    : null
}

/** The privacy saved with a post, or Public for posts saved before the choice existed. */
export function youtubePrivacyOf(metadata: unknown): YouTubePrivacy {
  const saved = metadata && typeof metadata === 'object'
    ? (metadata as Record<string, unknown>).youtube_privacy
    : undefined
  return parseYouTubePrivacy(saved) ?? DEFAULT_YOUTUBE_PRIVACY
}

/**
 * What a save route says when YouTube is ticked and the request carries a
 * privacy value YouTube doesn't accept. No value at all means Public: that is
 * what Compose shows selected, and what older clients and other tools sent.
 */
export function youtubePrivacyProblem(platforms: unknown, privacy: unknown): string | null {
  if (!Array.isArray(platforms) || !platforms.includes('youtube')) return null
  if (privacy === undefined || privacy === null) return null
  return parseYouTubePrivacy(privacy) ? null : 'Pick who can watch the YouTube video: Public, Unlisted or Private.'
}

/**
 * The metadata to write with a post: its existing keys plus the YouTube
 * choice. Undefined when YouTube isn't one of its platforms, so the caller
 * leaves the column out of the write entirely.
 */
export function metadataWithYouTubePrivacy(
  existing: unknown,
  platforms: unknown,
  privacy: unknown,
): Record<string, unknown> | undefined {
  if (!Array.isArray(platforms) || !platforms.includes('youtube')) return undefined
  const base = existing && typeof existing === 'object' && !Array.isArray(existing)
    ? (existing as Record<string, unknown>)
    : {}
  return { ...base, youtube_privacy: parseYouTubePrivacy(privacy) ?? youtubePrivacyOf(base) }
}

/**
 * Shown before someone disconnects YouTube. The policies ask that deleting what
 * an app stores makes clear it doesn't touch anything on YouTube.
 */
export const YOUTUBE_DISCONNECT_NOTE =
  "SocialMate deletes the channel details and sign-in it keeps and, unless another SocialMate account uses this channel, removes its access in your Google Account. Nothing changes on YouTube: your videos stay there. To delete a video, use YouTube."

/** YouTube rejects titles over 100 characters and any title containing < or >. */
export const MAX_TITLE = 100
/** Descriptions are capped at 5,000 bytes and also refuse < and >. */
export const MAX_DESCRIPTION_BYTES = 5000

function stripAngles(s: string): string {
  return s.replace(/[<>]/g, '')
}

/** The post's first non-empty line becomes the title. */
export function youtubeTitle(content: string): string {
  const first = content.split('\n').map(l => l.trim()).find(Boolean) ?? ''
  const clean = stripAngles(first).replace(/\s+/g, ' ').trim()
  if (!clean) return 'New video'
  if (clean.length <= MAX_TITLE) return clean
  return clean.slice(0, MAX_TITLE - 1).trimEnd() + '…'
}

/** The whole post becomes the description, cut at a character boundary under the byte cap. */
export function youtubeDescription(content: string): string {
  const clean = stripAngles(content).trim()
  const enc = new TextEncoder()
  if (enc.encode(clean).length <= MAX_DESCRIPTION_BYTES) return clean
  let out = ''
  for (const ch of clean) {
    if (enc.encode(out + ch + '…').length > MAX_DESCRIPTION_BYTES) break
    out += ch
  }
  return out.trimEnd() + '…'
}
