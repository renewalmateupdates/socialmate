/**
 * Where the sidebar's quick guide must not open by itself: the screens where
 * someone connects an account or makes a post. It stays unseen there, and opens
 * on the next other screen with a sidebar.
 *
 * No imports, so scripts/test-sidebar-guide.mjs can load it on its own.
 */
const GUIDE_WAITS_ON = ['/tiktok/studio', '/compose', '/accounts', '/bulk-scheduler']

export function guideWaitsOn(pathname: string | null | undefined): boolean {
  // An unknown path waits: the next screen shows the guide instead.
  if (!pathname) return true
  return GUIDE_WAITS_ON.some(path => pathname === path || pathname.startsWith(path + '/'))
}
