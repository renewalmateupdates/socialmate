import { NextResponse } from 'next/server'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { listAllAuthUsers } from '@/lib/admin-metrics'

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const email = searchParams.get('email')

  if (!email) {
    return NextResponse.redirect(new URL('/unsubscribe/iris?error=1', req.url))
  }

  const admin = getSupabaseAdmin()

  // Look up user by email
  // Every account: an unsubscribe must find the person even past the first 1,000.
  const users = await listAllAuthUsers(admin)
  const user = users.find(u => u.email?.toLowerCase() === email.toLowerCase())

  if (user) {
    // Upsert, so someone with no settings row yet is still recorded as no.
    const { error } = await admin
      .from('user_settings')
      .upsert({ user_id: user.id, iris_opt_in: false }, { onConflict: 'user_id' })
    if (error) {
      // Saying "unsubscribed" here and mailing them next Sunday would be worse.
      console.error('[iris unsubscribe] could not save:', error.message)
      return NextResponse.redirect(new URL('/unsubscribe/iris?error=1', req.url))
    }
  }

  return NextResponse.redirect(new URL(`/unsubscribe/iris?success=1&email=${encodeURIComponent(email)}`, req.url))
}
