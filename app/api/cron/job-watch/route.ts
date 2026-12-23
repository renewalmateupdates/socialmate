export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { lateJobs, lateJobsEmail } from '@/lib/job-heartbeat'
import { sendMailOrThrow } from '@/lib/mail'
import { SUPPORT_EMAIL } from '@/lib/contact'

/**
 * Daily, from vercel.json: emails the admin when a watched job missed its run.
 *
 * On Vercel's scheduler and not Inngest's on purpose, so Inngest being down
 * can't silence the warning about it. A check that can't read the heartbeats
 * emails too: not knowing is not "all fine". Timed 3h15m after the signup
 * check, just past the 3 hours isLate() allows.
 */
export async function GET(req: NextRequest) {
  if (!process.env.CRON_SECRET || req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://socialmate.studio'
  let late: Awaited<ReturnType<typeof lateJobs>> = []
  let problem: string | null = null
  try {
    late = await lateJobs(getSupabaseAdmin())
  } catch (err) {
    problem = err instanceof Error ? err.message : String(err)
    console.error('[job-watch] could not read the heartbeats:', problem)
  }

  const mail = problem
    ? { subject: 'Could not check the daily jobs', html: `<p>The daily check could not read when the jobs last ran, so one may have been missed. See <a href="${appUrl}/admin">the admin page</a> and the Vercel logs for /api/cron/job-watch.</p>` }
    : lateJobsEmail(late, appUrl)
  if (mail) {
    try {
      await sendMailOrThrow({ to: SUPPORT_EMAIL, ...mail })
    } catch (err) {
      console.error('[job-watch] warning email not sent:', err instanceof Error ? err.message : err)
      return NextResponse.json({ error: 'warning email not sent', late: late.length }, { status: 500 })
    }
  }
  return NextResponse.json({ late: late.map(j => j.label), checked: !problem, emailed: Boolean(mail) }, { status: problem ? 500 : 200 })
}
