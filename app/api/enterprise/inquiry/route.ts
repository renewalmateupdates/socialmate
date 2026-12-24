export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { sendMail } from '@/lib/mail'
import { escapeHtml } from '@/lib/iris-email'
import { FORM_FULL, formRoom, typed, typedEmail, typedLine } from '@/lib/open-forms'

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    const name      = typedLine(body.name)
    const company   = typedLine(body.company)
    const team_size = typedLine(body.team_size, 60)
    const message   = typed(body.message, 5000)
    const email     = typedEmail(body.email)

    if (!name || !body.email) {
      return NextResponse.json({ error: 'Name and email are required' }, { status: 400 })
    }
    if (!email) {
      return NextResponse.json({ error: 'Invalid email address' }, { status: 400 })
    }

    // Save to database
    const supabase = getSupabaseAdmin()
    const room = await formRoom(supabase, 'enterprise_inquiries')
    if (!room.save) return NextResponse.json({ error: FORM_FULL }, { status: 429 })
    const { error: dbError } = await supabase
      .from('enterprise_inquiries')
      .insert({ name, email, company: company || null, team_size: team_size || null, message: message || null })

    if (dbError) {
      console.error('Failed to save enterprise inquiry:', dbError)
      return NextResponse.json({ error: 'Failed to save inquiry' }, { status: 500 })
    }

    // Send notification email to Joshua. Saved either way, and counted on /admin/hq.
    if (room.email) try {
      const { error: mailError } = await sendMail({
        from: 'SocialMate <noreply@socialmate.studio>',
        to: 'socialmatehq@gmail.com',
        subject: `Enterprise Inquiry — ${company || name}`,
        html: `
          <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 24px;">
            <h2 style="color: #111; margin-bottom: 4px;">New Enterprise Inquiry</h2>
            <p style="color: #666; margin-top: 0; margin-bottom: 24px;">Someone wants to talk Enterprise.</p>

            <table style="width: 100%; border-collapse: collapse; margin-bottom: 24px;">
              <tr>
                <td style="padding: 10px 0; border-bottom: 1px solid #eee; color: #666; font-size: 13px; width: 120px;">Name</td>
                <td style="padding: 10px 0; border-bottom: 1px solid #eee; font-weight: 600;">${escapeHtml(name)}</td>
              </tr>
              <tr>
                <td style="padding: 10px 0; border-bottom: 1px solid #eee; color: #666; font-size: 13px;">Email</td>
                <td style="padding: 10px 0; border-bottom: 1px solid #eee;">
                  <a href="mailto:${escapeHtml(email)}" style="color: #f59e0b;">${escapeHtml(email)}</a>
                </td>
              </tr>
              ${company ? `<tr>
                <td style="padding: 10px 0; border-bottom: 1px solid #eee; color: #666; font-size: 13px;">Company</td>
                <td style="padding: 10px 0; border-bottom: 1px solid #eee; font-weight: 600;">${escapeHtml(company)}</td>
              </tr>` : ''}
              ${team_size ? `<tr>
                <td style="padding: 10px 0; border-bottom: 1px solid #eee; color: #666; font-size: 13px;">Team size</td>
                <td style="padding: 10px 0; border-bottom: 1px solid #eee;">${escapeHtml(team_size)}</td>
              </tr>` : ''}
              ${message ? `<tr>
                <td style="padding: 10px 0; color: #666; font-size: 13px; vertical-align: top;">Message</td>
                <td style="padding: 10px 0; line-height: 1.6;">${escapeHtml(message).replace(/\n/g, '<br>')}</td>
              </tr>` : ''}
            </table>

            <a href="mailto:${escapeHtml(email)}?subject=Re: Enterprise Plan — SocialMate"
              style="display: inline-block; background: #f59e0b; color: #000; font-weight: 700; padding: 12px 24px; border-radius: 12px; text-decoration: none; font-size: 14px;">
              Reply to ${escapeHtml(name)} →
            </a>
          </div>
        `,
      })
      if (mailError) console.error('Failed to send enterprise inquiry email:', mailError)
    } catch (emailErr) {
      // Non-fatal — inquiry is saved to DB regardless
      console.error('Failed to send enterprise inquiry email:', emailErr)
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('Enterprise inquiry error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
