export const dynamic = 'force-dynamic'
export const maxDuration = 60
import { NextRequest, NextResponse } from 'next/server'
import { checkAllowances } from '@/lib/allowances'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { lateJobs, lateJobsEmail } from '@/lib/job-heartbeat'
import { sendMailOrThrow } from '@/lib/mail'
import { SUPPORT_EMAIL } from '@/lib/contact'
import { payingTwice, payingTwiceEmail } from '@/lib/one-plan'
import { checkPaidCosts } from '@/lib/paid-costs'
import { checkMoney, moneyCheckEmail, type MoneyCheck } from '@/lib/money-check'
import { getStripe, stripe } from '@/lib/stripe'

/**
 * Daily, from vercel.json: emails the admin when a watched job missed its run, when
 * a free allowance passed 50, 75, 90 or 100% (lib/allowances.ts), a week before something
 * we pay for changes its price or is charged for a year (lib/paid-costs.ts), and while
 * anyone is being billed for two of the same plan (lib/one-plan.ts). It also compares
 * Stripe with our own books (lib/money-check.ts).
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

  // Each on its own, so no check can keep another from being told.
  let costs: string[] | null = null
  try {
    const check = await checkAllowances(getSupabaseAdmin(), appUrl)
    if (check.unread.length) console.error('[job-watch] allowances not read:', check.unread.join(', '))
    if (check.mail) {
      await sendMailOrThrow({ to: SUPPORT_EMAIL, ...check.mail })
      await check.remember()
    }
    costs = check.reached
  } catch (err) {
    console.error('[job-watch] allowance check failed:', err instanceof Error ? err.message : err)
  }

  let paid: string[] | null = null
  try {
    const check = await checkPaidCosts(getSupabaseAdmin(), appUrl)
    if (check.mail) {
      await sendMailOrThrow({ to: SUPPORT_EMAIL, ...check.mail })
      await check.remember()
    }
    paid = check.due
  } catch (err) {
    console.error('[job-watch] paid costs check failed:', err instanceof Error ? err.message : err)
  }

  let twice: number | null = null
  try {
    const people = await payingTwice(stripe)
    if (people.length) await sendMailOrThrow({ to: SUPPORT_EMAIL, ...payingTwiceEmail(people) })
    twice = people.length
  } catch (err) {
    console.error('[job-watch] double billing check failed:', err instanceof Error ? err.message : err)
  }

  let money: MoneyCheck | null = null
  try {
    money = await checkMoney(getSupabaseAdmin(), getStripe(), appUrl)
    const found = moneyCheckEmail(money)
    if (found) await sendMailOrThrow({ to: SUPPORT_EMAIL, ...found })
  } catch (err) {
    money = null
    console.error('[job-watch] money check failed:', err instanceof Error ? err.message : err)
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
  return NextResponse.json({ late: late.map(j => j.label), checked: !problem, emailed: Boolean(mail), costs, paid, twice, money }, { status: problem || costs === null || paid === null || twice === null || money === null ? 500 : 200 })
}
