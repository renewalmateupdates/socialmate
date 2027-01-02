/** The Instagram reminder as a platform (lib/reminder.ts). Here on its own so a page can import it. */
export const REMINDER = 'instagram_reminder'
export const REMINDER_NAME = 'Instagram reminder'
export const REMINDER_NEEDS_MEDIA = 'Instagram needs a picture or a video. Add one, or untick the Instagram reminder.'

/** The platforms SocialMate posts to, and whether this post has a reminder as well. */
export function splitReminder(platforms: string[] | null | undefined): { rest: string[]; reminder: boolean } {
  const all = platforms ?? []
  return { rest: all.filter(p => p !== REMINDER), reminder: all.includes(REMINDER) }
}

export const metaOf = (m: unknown) => (m && typeof m === 'object' && !Array.isArray(m) ? m as Record<string, unknown> : {})

/** When the person was told this post is ready, or null when it isn't waiting for them. */
export function readySince(post: { status?: string | null; platforms?: string[] | null; metadata?: unknown }): string | null {
  const at = (metaOf(post.metadata).reminder as { at?: unknown } | undefined)?.at
  return post.status === 'draft' && post.platforms?.includes(REMINDER) && typeof at === 'string' ? at : null
}

export const reminderPath = (id: string) => `/remind/${id}`
