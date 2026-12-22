export const dynamic = 'force-dynamic'

import { redirect } from 'next/navigation'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import IrisClient from './IrisClient'
import { requireAdmin } from '@/lib/admin-auth'
import { irisRecipients } from '@/lib/email-optouts'

export default async function IrisPage() {
  if (!(await requireAdmin())) redirect('/dashboard')

  const admin = getSupabaseAdmin()

  // The count is the list the send itself uses (lib/email-optouts.ts).
  let recipientCount = 0
  try {
    recipientCount = (await irisRecipients(admin)).length
  } catch (e) {
    console.warn('[admin/iris] recipient count failed:', e instanceof Error ? e.message : e)
  }

  // Recent dispatches
  const { data: dispatches } = await admin
    .from('iris_dispatches')
    .select('id, edition, subject, recipient_count, sent_at')
    .order('sent_at', { ascending: false })
    .limit(10)

  const nextEdition = (dispatches?.length ? dispatches[0].edition + 1 : 1)

  return (
    <IrisClient
      recipientCount={recipientCount}
      dispatches={dispatches ?? []}
      nextEdition={nextEdition}
    />
  )
}
