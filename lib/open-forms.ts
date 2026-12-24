import type { SupabaseClient } from '@supabase/supabase-js'
import { isPublicUrl } from '@/lib/public-host'

/**
 * Forms anyone on the internet can send, signed in or not: the beta list, the
 * guide list, enterprise inquiries, Studio Stax applications and feedback.
 *
 * Until Dec 24, 2026 two of them emailed whatever address was typed, every time,
 * so a script could have used up the day's email (Resend's 100 a day also
 * carries sign-up confirmations and password resets), and three put what was
 * typed into the email as markup.
 *
 * The count comes from the table each form already saves to, so nothing about the
 * visitor is kept to enforce it.
 */

/** Emails one form may cause in a day. The busiest of them had 1 on its best day (Dec 2026). */
export const FORM_EMAILS_PER_DAY = 15
/** Rows one form may save in a day before it asks people to email instead. */
export const FORM_ROWS_PER_DAY = 300

export type FormTable = 'beta_testers' | 'gils_guide_subscribers' | 'enterprise_inquiries' | 'curated_listings' | 'feedback'

/** Asked before the row is saved. An unread count saves the row and skips the email. */
export async function formRoom(db: SupabaseClient, table: FormTable): Promise<{ save: boolean; email: boolean }> {
  const { count, error } = await db
    .from(table)
    .select('created_at', { count: 'exact', head: true })
    .gte('created_at', new Date(Date.now() - 86_400_000).toISOString())
  if (error) {
    console.warn(`[open-forms] could not count today's ${table}:`, error.message)
    return { save: true, email: false }
  }
  const today = count ?? 0
  if (today >= FORM_EMAILS_PER_DAY) console.warn(`[open-forms] ${table} has ${today} today, so no more email goes out for it`)
  return { save: today < FORM_ROWS_PER_DAY, email: today < FORM_EMAILS_PER_DAY }
}

export const FORM_FULL = 'This form has had too many messages today. Please email us at socialmatehq@gmail.com instead.'

/** What someone typed: text only, trimmed, cut to a length. */
export function typed(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

/** One line of it, for a name or a subject. */
export function typedLine(value: unknown, max = 200): string {
  return typed(typeof value === 'string' ? value.replace(/\s+/g, ' ') : value, max)
}

/** The address, lowercased, or null when it isn't one. */
export function typedEmail(value: unknown): string | null {
  const email = typed(value, 255).toLowerCase()
  return email.length <= 254 && /^[^\s@<>"(),;:\\]+@[^\s@<>"'(),;:\\]+\.[^\s@<>"'(),;:\\]{2,}$/.test(email) ? email : null
}

/** A web address someone typed, or null when it isn't one we would link to. */
export function typedUrl(value: unknown): string | null {
  const raw = typed(value, 500)
  return isPublicUrl(raw) ? raw : null
}
