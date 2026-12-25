export const dynamic = 'force-dynamic'

/**
 * Is the server up, and which version is it? A host asks this before it sends
 * visitors to a new version. It reads nothing, so asking every few seconds is free.
 */
export function GET() {
  const version = process.env.APP_VERSION || process.env.VERCEL_GIT_COMMIT_SHA || process.env.RAILWAY_GIT_COMMIT_SHA || ''
  return Response.json({ ok: true, version: version.slice(0, 7) || null }, { headers: { 'Cache-Control': 'no-store' } })
}
