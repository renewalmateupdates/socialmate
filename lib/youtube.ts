/**
 * YouTube posting (Nov 2026): SocialMate uploads the video attached to a post
 * to the person's YouTube channel through the YouTube Data API (videos.insert).
 *
 * Google project "socialmate-youtube-engine" (owner socialmatehq@gmail.com).
 * Google verified the app's OAuth consent on Dec 4, 2026. Who may connect is
 * canConnectYouTube in lib/review-access.ts. YouTube no longer locks an
 * unaudited project's uploads to Private (revision history, Nov 2, 2026), so an
 * upload goes out with the visibility picked in Compose. YOUTUBE_SETUP.md
 * covers both reviews.
 *
 * Quota (Google's quota page, checked Dec 4, 2026): uploads have their own
 * bucket, 100 videos.insert calls a day by default for the whole app, reset at
 * midnight Pacific. Everything else (channels.list costs 1) shares 10,000 units
 * a day. Each account gets its own share of the 100 (lib/youtube-limits.ts).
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

// ── What a YouTube post needs (Dec 4, 2026) ─────────────────────────────────
// YouTube's rules for apps that upload: the person sets the title, description
// and visibility (Required Minimum Functionality), nothing they wrote is cut
// without their say (Developer Policies III.C.3), and they can mark a video as
// made for kids before it goes (API Services Terms 9.1).

export const YOUTUBE_NEEDS_VIDEO = 'YouTube needs a video. Add an MP4 or MOV (up to 50 MB, our limit), or untick YouTube.'

export const YOUTUBE_NO_REPEAT =
  "A repeating post can't include YouTube: sending the same video again and again looks like spam to YouTube. Untick YouTube or turn Repeat off."

export const YOUTUBE_NO_AB =
  "An A/B test can't include YouTube: it would upload the same video twice, which looks like spam to YouTube. Untick YouTube or turn the A/B test off."

/** What the person chose beyond visibility. Absent means "not chosen". */
export type YouTubeDetails = { title?: string; madeForKids?: boolean }

/** Why YouTube would refuse this custom title, or null. No title is fine. */
export function youtubeTitleProblem(platforms: unknown, title: unknown): string | null {
  if (!Array.isArray(platforms) || !platforms.includes('youtube')) return null
  if (title === undefined || title === null) return null
  if (typeof title !== 'string') return 'The YouTube title must be text.'
  const clean = title.trim()
  if (clean.length > MAX_TITLE) return `YouTube titles can be up to ${MAX_TITLE} characters.`
  if (/[<>]/.test(clean)) return "YouTube doesn't allow < or > in a title."
  return null
}

/** A post too long to be its video's description. It is refused, never cut quietly. */
export function youtubeDescriptionProblem(platforms: unknown, content: string): string | null {
  if (!Array.isArray(platforms) || !platforms.includes('youtube')) return null
  const bytes = new TextEncoder().encode(stripAngles(content).trim()).length
  if (bytes <= MAX_DESCRIPTION_BYTES) return null
  return `A YouTube description can be up to ${MAX_DESCRIPTION_BYTES.toLocaleString('en-US')} bytes and this post is ${bytes.toLocaleString('en-US')}. Shorten it, or untick YouTube.`
}

/** The title and made-for-kids answer saved with a post. */
export function youtubeDetailsOf(metadata: unknown): YouTubeDetails {
  const saved = metadata && typeof metadata === 'object' ? (metadata as Record<string, unknown>) : {}
  const out: YouTubeDetails = {}
  if (typeof saved.youtube_title === 'string' && saved.youtube_title.trim()) out.title = saved.youtube_title.trim()
  if (typeof saved.youtube_made_for_kids === 'boolean') out.madeForKids = saved.youtube_made_for_kids
  return out
}

/**
 * Adds a request's title and made-for-kids answer to the metadata being saved
 * (the result of metadataWithYouTubePrivacy). A field the request doesn't send
 * keeps what was saved; an empty title or a null answer removes it.
 */
export function youtubeDetailsInto(
  metadata: Record<string, unknown> | undefined,
  request: { youtubeTitle?: unknown; youtubeMadeForKids?: unknown },
): Record<string, unknown> | undefined {
  if (!metadata) return undefined
  const out = { ...metadata }
  const { youtubeTitle: title, youtubeMadeForKids: kids } = request
  if (title !== undefined) {
    if (typeof title === 'string' && title.trim()) out.youtube_title = title.trim()
    else delete out.youtube_title
  }
  if (kids !== undefined) {
    if (typeof kids === 'boolean') out.youtube_made_for_kids = kids
    else delete out.youtube_made_for_kids
  }
  return out
}

/**
 * The platforms Compose shows as ticked. Everything connected starts ticked, and
 * YouTube takes a video and nothing else, so a post of words alone was refused
 * until it was unticked by hand (Dec 25, 2026). Its tick now waits for a video,
 * until the person presses it themselves. With YouTube alone it stays, and the
 * note under it says to add one.
 */
export function tickedFor(picked: string[], hasVideo: boolean, youtubePressed: boolean): string[] {
  const others = picked.filter(p => p !== 'youtube')
  return hasVideo || youtubePressed || others.length === 0 ? picked : others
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
