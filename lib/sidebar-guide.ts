/**
 * Where the sidebar's quick guide must not open by itself: the screens where
 * someone connects an account or makes something. It stays unseen there, and
 * opens on the next other screen with a sidebar. Link in Bio is one: of the people
 * who skipped setup in late 2026, most went straight to it.
 *
 * No imports, so scripts/test-sidebar-guide.mjs can load it on its own.
 */
const GUIDE_WAITS_ON = ['/tiktok/studio', '/compose', '/accounts', '/bulk-scheduler', '/link-in-bio', '/clips', '/create']

export function guideWaitsOn(pathname: string | null | undefined): boolean {
  // An unknown path waits: the next screen shows the guide instead.
  if (!pathname) return true
  return GUIDE_WAITS_ON.some(path => pathname === path || pathname.startsWith(path + '/'))
}
