export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'

/**
 * The finished pages that show something only our own key can read. A build off Vercel may
 * have only the key every visitor has (Dockerfile), so it leaves these without their numbers.
 */
const PAGES = ['/milestones', '/milestones/share.png', '/studio-stax']

/** Once, when a server starts off Vercel (server/start.mjs): each is made again at its next visit. */
export async function GET(req: NextRequest) {
  if (!process.env.CRON_SECRET || req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  for (const page of PAGES) revalidatePath(page)
  return NextResponse.json({ refreshed: PAGES.length })
}
