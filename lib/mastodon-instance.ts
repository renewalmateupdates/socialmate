/**
 * The server name from whatever someone typed: "mastodon.social", a profile
 * link ("https://mastodon.social/@joe") or a full handle ("@joe@mastodon.social").
 * The connect window says to find it in your profile URL, so people paste one.
 *
 * Pure, no imports: the connect window and the connect route both use it.
 */
export function cleanMastodonInstance(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/[/?#].*$/, '')
    .replace(/^.*@/, '')
}
