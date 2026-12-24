/**
 * A pair of clock times a person set, like "09:00" to "21:00", read in their
 * own time zone. Smart Queue posts inside one; Do Not Disturb holds push
 * notifications back inside another. An end before the start runs past
 * midnight. Pure, so scripts/test-smart-queue.mjs loads it on its own.
 */

/** Minutes past midnight for 'HH:MM', or the fallback when it isn't a time. */
export function minutesOf(time: unknown, fallback: number): number {
  const m = typeof time === 'string' ? /^(\d{1,2}):(\d{2})/.exec(time.trim()) : null
  if (!m) return fallback
  const minutes = Number(m[1]) * 60 + Number(m[2])
  return Number(m[2]) < 60 && minutes < 1440 ? minutes : fallback
}

/** Is this minute of the day inside the window, both ends included? */
export function inWindow(minute: number, start: number, end: number): boolean {
  return start <= end ? minute >= start && minute <= end : minute >= start || minute <= end
}

/** The minute of the day it is at this instant in this time zone. */
export function localMinute(at: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', hour: '2-digit', minute: '2-digit' }).formatToParts(at)
  const get = (type: string) => Number(parts.find(p => p.type === type)?.value)
  return (get('hour') % 24) * 60 + get('minute')
}

export type QuietHours = {
  dnd_enabled?: boolean | null
  dnd_start?:   string | null
  dnd_end?:     string | null
  timezone?:    string | null
}

/**
 * Is it Do Not Disturb time for this person? The end is when notifications
 * start again, so 22:00 to 08:00 lets 08:00 through. Settings had saved these
 * hours since May 2026 and nothing read them.
 */
export function inQuietHours(at: Date, settings: QuietHours | null | undefined): boolean {
  if (!settings?.dnd_enabled) return false
  const start = minutesOf(settings.dnd_start, 22 * 60)
  const end   = minutesOf(settings.dnd_end, 8 * 60)
  if (start === end) return false
  let minute: number
  try {
    minute = localMinute(at, settings.timezone || 'UTC')
  } catch {
    return false // a zone this server doesn't know: send it rather than lose it
  }
  return start < end ? minute >= start && minute < end : minute >= start || minute < end
}
