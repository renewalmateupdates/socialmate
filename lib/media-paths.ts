/**
 * Whose file is it? Everything a person uploads lands in one of these folders of
 * the `media` bucket.
 *
 * Several places delete or read a stored file by a path that came from a request,
 * or from a row the browser may write, and they do it with the server key, which
 * storage rules don't limit. Each one asks here first (Dec 24, 2026): cancelling
 * a scheduled TikTok removed whatever path it had been sent.
 */
export const mediaFolders = (userId: string): string[] =>
  [userId, `tiktok/${userId}`, `create-exports/${userId}`, `white-label/${userId}`]

export function ownsMediaPath(userId: string | null | undefined, path: unknown): path is string {
  if (!userId || typeof path !== 'string' || path.split('/').includes('..')) return false
  return mediaFolders(userId).some(folder => path.startsWith(`${folder}/`) && path.length > folder.length + 1)
}
