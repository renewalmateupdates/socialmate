/**
 * Machine-readable publish dates for the blog.
 *
 * A post carries the date a reader sees ("Mar 1, 2026" for a post kept in code,
 * "March 1, 2026" from the database reader) and, for a database row, the ISO
 * `published_at` that date was made from. The Article schema and Open Graph want
 * the ISO form. On Dec 2, 2026 a read of the structured data on all 904 sitemap
 * pages found `datePublished` missing from every one of the 702 Article blocks, so
 * a search or answer engine had to guess how old a post was from its page text.
 *
 * There is no `dateModified` on purpose. `blog_posts.updated_at` is not kept by a
 * trigger: the Oct 15 accuracy sweep edited 126 rows and left no trace in it, so a
 * value taken from it would be wrong for the very posts that were corrected. Leave
 * it out until something records real edits.
 */

const MONTHS = [
  'january', 'february', 'march', 'april', 'may', 'june',
  'july', 'august', 'september', 'october', 'november', 'december',
]

/** "Mar 1, 2026" or "March 1, 2026" as "2026-03-01"; undefined for anything else. */
export function isoDateFromDisplay(display: string | null | undefined): string | undefined {
  const m = /^([A-Za-z]{3,9})\.?\s+(\d{1,2}),\s+(\d{4})$/.exec((display || '').trim())
  if (!m) return undefined
  const word = m[1].toLowerCase()
  const month = MONTHS.findIndex(name => name.startsWith(word))
  if (month < 0) return undefined
  const day = Number(m[2])
  const year = Number(m[3])
  const d = new Date(Date.UTC(year, month, day))
  // "Feb 30" rolls over into March. Refuse it rather than publish the wrong day.
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month || d.getUTCDate() !== day) return undefined
  return d.toISOString().slice(0, 10)
}

/**
 * The ISO date a post was first published: the database timestamp when there is
 * one that parses, else the date a reader sees; undefined when neither reads.
 */
export function postPublishedISO(post: { published?: string | null; date?: string | null }): string | undefined {
  const own = (post.published || '').trim()
  if (own) {
    const t = Date.parse(own)
    if (!Number.isNaN(t)) return new Date(t).toISOString()
  }
  return isoDateFromDisplay(post.date)
}
