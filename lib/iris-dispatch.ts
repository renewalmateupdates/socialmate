import type { SupabaseClient } from '@supabase/supabase-js'
import { CHANGELOG, type BadgeType, type ChangelogEntry } from '@/lib/changelog'
import { isoDateFromDisplay } from '@/lib/blog/dates'
import { SOON_PLATFORM_NAMES, DECLINED_PLATFORM_NAMES, listWords } from '@/lib/site-facts'
import { listAllAuthUsers } from '@/lib/admin-metrics'
import { isInternalEmail } from '@/lib/internal-accounts'

/**
 * What the IRIS Dispatch, the newsletter, may say, and who gets it.
 *
 * Until Dec 5, 2026 Gemini wrote "what shipped" and "what's next" from a list of
 * feature names typed into its prompt, so editions told a few hundred people
 * things that had not happened, one that was meant to stay quiet among them.
 * Code now takes "what shipped" from the changelog and the numbers from the
 * database. The model writes only the opener, a tip and the sign-off, and words
 * that carry a claim of their own are swapped for plain ones.
 */

export const CHANGELOG_URL = 'https://socialmate.studio/changelog'

const DAY_MS = 86_400_000

/** An edition every two weeks (Joshua, Jan 1, 2027). What changed and the numbers cover the same days. */
export const IRIS_DAYS = 14

/**
 * Whether the Sunday run sends one. The job still wakes up weekly; it goes by the last edition,
 * so a missed week can't shift or double one. Three days of slack for a send that started late.
 */
export function irisDue(lastSent: string | null | undefined, now: Date): boolean {
  return !lastSent || now.getTime() - Date.parse(lastSent) >= (IRIS_DAYS - 3) * DAY_MS
}

export interface Change {
  date: string
  type: BadgeType
  /** The entry's first sentence. */
  title: string
}

export function firstSentence(text: string): string {
  const t = text.trim()
  const end = t.search(/[.!?](?=\s+[A-Z"'])/)
  return end < 0 ? t : t.slice(0, end + 1)
}

const RANK: Record<BadgeType, number> = { New: 0, Improved: 1, Fixed: 2 }

/**
 * Changelog entries dated after (now - days), up to today, new things first.
 * By calendar day, so a run every two weeks covers each day exactly once.
 */
export function changesSince(now: Date, days = IRIS_DAYS, entries: ChangelogEntry[] = CHANGELOG): Change[] {
  const day = (ms: number) => new Date(ms).toISOString().slice(0, 10)
  const after = day(now.getTime() - days * DAY_MS)
  const upTo = day(now.getTime())
  const out: Change[] = []
  for (const entry of entries) {
    const date = isoDateFromDisplay(entry.date)
    if (!date || date <= after || date > upTo) continue
    for (const c of entry.changes) out.push({ date, type: c.type, title: firstSentence(c.text) })
  }
  return out.sort((a, b) => RANK[a.type] - RANK[b.type])
}

/** The "what shipped" box: empty when nothing is listed. */
export function shippedText(changes: Change[], max = 5): string {
  const lines = changes.slice(0, max).map(c => `• ${c.title}`)
  const more = changes.length - lines.length
  if (more > 0) lines.push(`• And ${more} more on the changelog.`)
  return lines.join('\n')
}

export interface IrisNumbers {
  newAccounts: number
  published: number
}

/** The last two weeks, not counting our own accounts. Throws on a failed read. */
export async function irisNumbers(db: SupabaseClient, now: Date): Promise<IrisNumbers> {
  const sinceMs = now.getTime() - IRIS_DAYS * DAY_MS
  const users = await listAllAuthUsers(db)
  const ours = users.filter(u => isInternalEmail(u.email)).map(u => u.id)
  const newAccounts = users.filter(u =>
    !isInternalEmail(u.email) && u.email_confirmed_at && Date.parse(u.created_at) >= sinceMs).length

  let query = db.from('posts').select('id', { count: 'exact', head: true })
    .in('status', ['published', 'partial'])
    .gte('published_at', new Date(sinceMs).toISOString())
  if (ours.length) query = query.not('user_id', 'in', `(${ours.join(',')})`)
  const { count, error } = await query
  if (error) throw new Error(`published posts: ${error.message}`)
  return { newAccounts, published: count ?? 0 }
}

export function numbersText(n: IrisNumbers): string {
  const lines: string[] = []
  if (n.newAccounts > 0) lines.push(`• ${n.newAccounts} new ${n.newAccounts === 1 ? 'account' : 'accounts'}`)
  if (n.published > 0) lines.push(`• ${n.published} ${n.published === 1 ? 'post' : 'posts'} published`)
  return lines.length ? `In the last ${IRIS_DAYS} days, not counting our own accounts:\n${lines.join('\n')}` : ''
}

export const NEXT_TEXT =
  `${listWords(SOON_PLATFORM_NAMES)} open once Meta approves SocialMate.\n` +
  'Something in your way? Reply to this email. I read every one.'

/** A link, a price, a percentage or a feature we don't announce. */
const BLOCKED = /https?:|www\.|\$\s?\d|\d\s?%|\bunlimited\b|monetization|creator hub|tip jar|fan sub|chrome extension|loyalty/i
/** A platform SocialMate can't post to has no place in the opener or sign-off. */
const NOT_OURS = new RegExp(`\\b(${SOON_PLATFORM_NAMES.concat(DECLINED_PLATFORM_NAMES).join('|')})\\b`, 'i')

export function irisPrompt(changes: Change[], numbers: string, avoidSubjects: string[] = []): string {
  const listed = changes.length
    ? changes.slice(0, 8).map(c => `- ${c.title}`).join('\n')
    : '- (nothing new is listed)'
  const avoid = avoidSubjects.length
    ? `\nDo not reuse these subject lines:\n${avoidSubjects.map(s => `- ${s}`).join('\n')}\n`
    : ''
  return `You are writing the opener, one tip and the sign-off of the IRIS Dispatch, SocialMate's newsletter, sent every two weeks, in the voice of Joshua, a solo founder who builds it nights and weekends. Plain, warm, short sentences. No corporate words. No em dashes.

The email lists these changes and numbers by itself, so do not list them again:
${listed}
${numbers || '(no numbers this time)'}

Rules:
- State no fact about SocialMate that is not in the lines above.
- Mention no plans, future features, prices, percentages or links.
- The creator tip is general advice that works with any tool. Do not mention SocialMate in it.
- Subject: under 60 characters, at most one emoji.
- Intro and closing: 1 to 3 sentences each.
${avoid}
Return ONLY valid JSON: {"subject":"...","intro":"...","creator_tip":"...","closing":"..."}`
}

export interface IrisWords {
  subject: string
  intro: string
  /** '' when the model gave none we can use. */
  tip: string
  closing: string
  /** True when plain words stood in for the model's. */
  fellBack: boolean
}

/** The model's words, each kept only if it carries no claim of its own. */
export function wordsFrom(raw: string | null | undefined, changes: Change[]): IrisWords {
  let parsed: Record<string, unknown> = {}
  const json = raw?.match(/\{[\s\S]*\}/)?.[0]
  if (json) {
    try { parsed = JSON.parse(json) } catch { parsed = {} }
  }
  const take = (key: string, extra?: RegExp): string => {
    const v = typeof parsed[key] === 'string' ? (parsed[key] as string).trim() : ''
    return v && !BLOCKED.test(v) && !extra?.test(v) ? v : ''
  }
  const subject = take('subject', NOT_OURS)
  const intro = take('intro', NOT_OURS)
  const closing = take('closing', NOT_OURS)
  const headline = changes[0]?.title.replace(/\.$/, '') ?? ''
  return {
    subject: subject || (headline && headline.length <= 70 ? headline : 'What is new at SocialMate'),
    intro: intro || (changes.length
      ? "It's Joshua. Here's what changed in SocialMate."
      : "It's Joshua with a short note."),
    tip: take('creator_tip'),
    closing: closing || 'Until next time,\nJoshua',
    fellBack: !subject || !intro || !closing,
  }
}

/**
 * Who gets it: accounts with a confirmed email whose newsletter box was ticked, and that haven't
 * said no anywhere since. Until Jan 1, 2027 it also went to everyone who was never asked, because
 * the column's own default is yes: 300 emails an edition, 60 a day, out of the 100 a day that
 * sign-up confirmations and password resets share. The answer itself is on the account
 * (`newsletter_opted_in`): the sign-up form, setup and Settings write it there.
 */
export function irisAudience(
  users: { id: string; email?: string | null; email_confirmed_at?: string | null; user_metadata?: Record<string, unknown> }[],
  optOutIds: Set<string>,
): string[] {
  const emails: string[] = []
  for (const u of users) {
    if (u.email && u.email_confirmed_at && u.user_metadata?.newsletter_opted_in === true && !optOutIds.has(u.id)) emails.push(u.email)
  }
  return emails
}
