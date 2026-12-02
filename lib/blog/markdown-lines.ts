/**
 * The line format most blog posts are written in, read into blocks the post
 * page draws itself.
 *
 * 450 of the 650 rows in `blog_posts` (and every post kept in code) are written
 * as lines: `## ` headings, `**bold**`, `- ` bullets. The page only understood a
 * heading, a line that is bold from end to end, and a bullet, so everything
 * else printed its markup as text. On Dec 2, 2026 a logged-out crawl of the
 * sitemap found 371 of 702 blog pages showing `**Label.** text`, `### Step 1`,
 * `[label](/path)` or a table drawn in pipes to every reader and crawler:
 *
 *   - 248 posts open a line with a bold label and carry on in the same line
 *   - 106 put bold inside a bullet, 82 inside a numbered line
 *   - 51 use `### ` headings, 17 write a table, 20 use `code`, 18 use *italics*
 *   - the call to action at the end of many is `**[Start free](/signup)**`,
 *     a line bold from end to end that held a link, which printed as text
 *
 * Nothing here produces HTML. Each line becomes a block of the same shapes
 * html-blocks.ts uses for the 200 posts stored as HTML, and the page draws them
 * with its own elements. A link must be a site path, an http(s) URL or an email
 * address; anything else stays as the text it was.
 */

import { safeHref, type Inline } from './html-blocks'

export type LineBlock =
  | { kind: 'spacer' }
  | { kind: 'rule' }
  /** A line that is bold from end to end: a sub-heading, or a call to action. */
  | { kind: 'label' | 'h2' | 'h3' | 'p' | 'quote' | 'li'; children: Inline[] }
  | { kind: 'table'; head: Inline[][]; rows: Inline[][][] }

const text = (t: string): Inline => ({ kind: 'text', text: t })

// A site path or an http(s) URL, and an email address: the recruiting post's
// call to action is `**[Interested? Reach out](mailto:socialmatehq@gmail.com)**`.
// Any other scheme (javascript:, data:) stays as the text it was.
function linkTarget(raw: string): string | null {
  return safeHref(raw) ?? (/^mailto:[^\s@/?#]+@[^\s@/?#]+\.[A-Za-z]{2,}$/i.test(raw) ? raw : null)
}

const LINK = /^\[([^\]]+)\]\(([^)\s]+)\)/
// `*like this*`: not `* ` (a bullet), not `**`, and not a star inside a word or a sum.
const ITALIC = /^\*(?![\s*])([^*]+?)(?<!\s)\*(?![*\w])/

/** `**bold**`, `*italic*`, `` `code` `` and `[label](url)` inside one line. */
export function parseInline(src: string): Inline[] {
  const out: Inline[] = []
  let run = ''
  const flush = () => {
    if (run) {
      out.push(text(run))
      run = ''
    }
  }
  let i = 0
  while (i < src.length) {
    const c = src[i]
    if (c === '`') {
      const end = src.indexOf('`', i + 1)
      if (end > i + 1) {
        flush()
        out.push({ kind: 'code', children: [text(src.slice(i + 1, end))] })
        i = end + 1
        continue
      }
    } else if (c === '*' && src[i + 1] === '*') {
      const end = src.indexOf('**', i + 2)
      // Needs something between the stars, and no run of three: `***` is left alone.
      if (end > i + 2 && src[end + 2] !== '*') {
        flush()
        out.push({ kind: 'strong', children: parseInline(src.slice(i + 2, end)) })
        i = end + 2
        continue
      }
    } else if (c === '*' && !/\w/.test(src[i - 1] ?? ' ')) {
      const m = ITALIC.exec(src.slice(i))
      if (m) {
        flush()
        out.push({ kind: 'em', children: parseInline(m[1]) })
        i += m[0].length
        continue
      }
    } else if (c === '[') {
      const m = LINK.exec(src.slice(i))
      const href = m ? linkTarget(m[2]) : null
      if (m && href) {
        flush()
        out.push({ kind: 'link', href, children: parseInline(m[1]) })
        i += m[0].length
        continue
      }
    }
    run += c
    i += 1
  }
  flush()
  return out
}

const TABLE_ROW = /^\|.*\|$/
const TABLE_RULE = /^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?$/

function cells(row: string): string[] {
  return row.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => c.trim())
}

function normalizeTitle(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
}

/**
 * Reads a post body line by line. A blank line is a spacer, as before. A `# `
 * heading on the first line repeats the title the page already prints, so it is
 * dropped when `title` says the same thing; anywhere else it is a section heading.
 */
export function linesToBlocks(content: string, title?: string): LineBlock[] {
  const lines = content.replace(/\r\n?/g, '\n').trim().split('\n')
  const blocks: LineBlock[] = []
  let seen = false
  let i = 0
  while (i < lines.length) {
    const t = lines[i].trim()
    if (!t) {
      blocks.push({ kind: 'spacer' })
      i += 1
      continue
    }
    const first = !seen
    seen = true

    if (/^# \S/.test(t)) {
      const heading = t.slice(2).trim()
      if (!(first && title && normalizeTitle(heading) === normalizeTitle(title))) {
        blocks.push({ kind: 'h2', children: parseInline(heading) })
      }
      i += 1
    } else if (/^#{3,4} \S/.test(t)) {
      blocks.push({ kind: 'h3', children: parseInline(t.replace(/^#+\s+/, '')) })
      i += 1
    } else if (/^## \S/.test(t)) {
      blocks.push({ kind: 'h2', children: parseInline(t.slice(3)) })
      i += 1
    } else if (TABLE_ROW.test(t)) {
      const rows: string[][] = []
      let head: string[] = []
      while (i < lines.length && TABLE_ROW.test(lines[i].trim())) {
        const row = lines[i].trim()
        if (TABLE_RULE.test(row)) {
          // The rule under the first row marks it as the header.
          if (rows.length === 1 && head.length === 0) head = rows.pop() as string[]
        } else {
          rows.push(cells(row))
        }
        i += 1
      }
      blocks.push({
        kind: 'table',
        head: head.map(parseInline),
        rows: rows.map(r => r.map(parseInline)),
      })
    } else if (/^> ?\S/.test(t)) {
      blocks.push({ kind: 'quote', children: parseInline(t.replace(/^> ?/, '')) })
      i += 1
    } else if (/^(-{3,}|\*{3,}|_{3,})$/.test(t)) {
      blocks.push({ kind: 'rule' })
      i += 1
    } else if (/^\*\*[^*]+\*\*$/.test(t)) {
      blocks.push({ kind: 'label', children: parseInline(t.slice(2, -2)) })
      i += 1
    } else if (/^[-*] \S/.test(t)) {
      blocks.push({ kind: 'li', children: parseInline(t.slice(2)) })
      i += 1
    } else {
      blocks.push({ kind: 'p', children: parseInline(t) })
      i += 1
    }
  }
  return blocks
}
