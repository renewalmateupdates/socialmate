/**
 * The longest text each publisher sends. Past it the publisher refuses the
 * post, so the post routes check it before anything is saved: a post saved as
 * Scheduled with text a platform will refuse can only fail at its time
 * (Dec 10, 2026: a 4,839-character Telegram post did exactly that).
 *
 * X and Bluesky are not here: their publishers handle long text themselves.
 */
export const PLATFORM_TEXT_LIMITS: Record<string, number> = {
  telegram:  4096,
  discord:   2000,
  linkedin:  3000,
  mastodon:  500,
  threads:   500,
  instagram: 2200,
  facebook:  63206,
  pinterest: 500,
  instagram_reminder: 2200,
}

const NAMES: Record<string, string> = {
  telegram: 'Telegram', discord: 'Discord', linkedin: 'LinkedIn', mastodon: 'Mastodon',
  threads: 'Threads', instagram: 'Instagram', facebook: 'Facebook', pinterest: 'Pinterest',
  twitter: 'X', bluesky: 'Bluesky', instagram_reminder: 'Instagram',
}

/** Images each publisher sends with one post (lib/publish/*). It leaves out any past that. */
export const PLATFORM_IMAGE_LIMITS: Record<string, number> = {
  twitter: 4, bluesky: 4, mastodon: 4, linkedin: 9, discord: 10, telegram: 10, instagram: 10, instagram_reminder: 10, facebook: 10, threads: 20,
}

/** The most files Compose puts on one post. */
export const MAX_POST_FILES = 10

/** Says which platforms will not get every image, before the post goes out, or null. */
export function imagesLeftOutMessage(images: number, platforms: string[]): string | null {
  const short = platforms.filter(p => PLATFORM_IMAGE_LIMITS[p] !== undefined && images > PLATFORM_IMAGE_LIMITS[p])
  if (short.length === 0) return null
  return short.map(p => `${NAMES[p]} takes ${PLATFORM_IMAGE_LIMITS[p]} images, so it gets the first ${PLATFORM_IMAGE_LIMITS[p]}.`).join(' ')
}

/** What to tell someone whose text is too long for a platform they picked, or null. */
export function textTooLongMessage(content: string, platforms: string[]): string | null {
  const over = platforms.filter(p => PLATFORM_TEXT_LIMITS[p] !== undefined && content.length > PLATFORM_TEXT_LIMITS[p])
  if (over.length === 0) return null
  const parts = over.map(p => `${NAMES[p]} takes ${PLATFORM_TEXT_LIMITS[p].toLocaleString('en-US')}`)
  return `This post is ${content.length.toLocaleString('en-US')} characters. ${parts.join(', ')}. Shorten it, or untick ${over.map(p => NAMES[p]).join(' and ')}.`
}
