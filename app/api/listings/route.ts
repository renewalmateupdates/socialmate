import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { Resend } from 'resend'
import { REPLY_TO, logIfRejected } from '@/lib/mail'
import { escapeHtml } from '@/lib/iris-email'
import { FORM_FULL, formRoom, typed, typedEmail, typedLine, typedUrl } from '@/lib/open-forms'
import { LISTING_QUERY_STATUSES, isPublicListing } from '@/lib/studio-stax'
import { listAllAuthUsers } from '@/lib/admin-metrics'

function getAdminSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

// POST — submit a listing application
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    const applicant_name    = typedLine(body.applicant_name)
    const name              = typedLine(body.name)
    const tagline           = typedLine(body.tagline, 300)
    const category          = typedLine(body.category, 80)
    const description       = typed(body.description, 5000)
    const mission_statement = typed(body.mission_statement, 5000)
    const why_apply         = typed(body.why_apply, 5000)

    if (!applicant_name || !body.applicant_email || !name || !tagline || !description || !body.url || !category) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }
    const applicant_email = typedEmail(body.applicant_email)
    if (!applicant_email) return NextResponse.json({ error: 'That email address does not look right.' }, { status: 400 })
    const url = typedUrl(body.url)
    if (!url) return NextResponse.json({ error: 'The link must be a full web address, starting with https://' }, { status: 400 })
    const logo_url = body.logo_url ? typedUrl(body.logo_url) : null
    if (body.logo_url && !logo_url) return NextResponse.json({ error: 'The logo link must be a full web address, starting with https://' }, { status: 400 })

    const db = getAdminSupabase()
    const room = await formRoom(db, 'curated_listings')
    if (!room.save) return NextResponse.json({ error: FORM_FULL }, { status: 429 })
    const { data: newListing, error } = await db.from('curated_listings').insert({
      applicant_name,
      applicant_email,
      name,
      tagline,
      description,
      url,
      logo_url,
      category,
      mission_statement: mission_statement || null,
      why_apply: why_apply || null,
      status: 'pending',
    }).select('id').single()

    if (error) {
      console.error('Listings insert error:', error)
      return NextResponse.json({ error: 'Failed to save application' }, { status: 500 })
    }

    // ── In-app notification for admin ────────────────────────────────────────
    // Look up Joshua's user_id by ADMIN_EMAIL so the bell icon shows the new application.
    // This is fire-and-forget — we never fail the request if this doesn't work.
    const adminEmail = process.env.ADMIN_EMAIL || 'socialmatehq@gmail.com'
    ;(async () => {
      try {
        // auth.users is only accessible via service-role listUsers
        const users = await listAllAuthUsers(db)
        const admin = users.find((u: { email?: string }) => u.email === adminEmail)

        if (admin?.id) {
          await db.from('notifications').insert({
            user_id:    admin.id,
            type:       'studio_stax_application',
            title:      'New Studio Stax Application',
            message:    `${name} (${applicant_name}) applied for a listing.`,
            is_read:    false,
            data:       { href: '/admin/studio-stax', listing_id: newListing?.id },
          })
        }
      } catch (notifErr) {
        // Non-fatal — log and continue
        console.error('[StaxApply] Failed to send admin notification:', notifErr)
      }
    })()

    // Notify Joshua via email — fire and forget
    const resend = new Resend(process.env.RESEND_API_KEY)
    const excerpt = (text: string) => text ? escapeHtml(text.slice(0, 200)) + (text.length > 200 ? '…' : '') : null
    const missionExcerpt = excerpt(mission_statement)
    const whyExcerpt = excerpt(why_apply)
    if (room.email) logIfRejected('api/listings:75', resend.emails.send({
      from: 'SocialMate <noreply@socialmate.studio>',
      replyTo: REPLY_TO,
      to: adminEmail,
      subject: `🏪 New Studio Stax Application — ${name}`,
      html: `<!DOCTYPE html>
<html>
<body style="margin:0;padding:0;background:#0f0f0f;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <div style="max-width:560px;margin:0 auto;padding:32px 16px;">
    <div style="background:#1a1a1a;border-radius:16px;overflow:hidden;border:1px solid #333;">
      <div style="background:#111;padding:20px 28px;border-bottom:1px solid #333;">
        <p style="margin:0;font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#9ca3af;">Studio Stax</p>
        <h1 style="margin:4px 0 0;font-size:20px;font-weight:800;color:#fff;">New Listing Application</h1>
      </div>
      <div style="padding:28px;">
        <table style="width:100%;border-collapse:collapse;font-size:14px;">
          <tr>
            <td style="padding:8px 12px 8px 0;color:#9ca3af;font-weight:600;white-space:nowrap;vertical-align:top;">Tool</td>
            <td style="padding:8px 0;color:#f3f4f6;font-weight:700;">${escapeHtml(name)}</td>
          </tr>
          <tr>
            <td style="padding:8px 12px 8px 0;color:#9ca3af;font-weight:600;vertical-align:top;">Tagline</td>
            <td style="padding:8px 0;color:#d1d5db;">${escapeHtml(tagline)}</td>
          </tr>
          <tr>
            <td style="padding:8px 12px 8px 0;color:#9ca3af;font-weight:600;vertical-align:top;">URL</td>
            <td style="padding:8px 0;"><a href="${escapeHtml(url)}" style="color:#60a5fa;">${escapeHtml(url)}</a></td>
          </tr>
          <tr>
            <td style="padding:8px 12px 8px 0;color:#9ca3af;font-weight:600;vertical-align:top;">Applicant</td>
            <td style="padding:8px 0;color:#d1d5db;">${escapeHtml(applicant_name)} &lt;${escapeHtml(applicant_email)}&gt;</td>
          </tr>
          <tr>
            <td style="padding:8px 12px 8px 0;color:#9ca3af;font-weight:600;vertical-align:top;">Category</td>
            <td style="padding:8px 0;color:#d1d5db;">${escapeHtml(category)}</td>
          </tr>
          ${missionExcerpt ? `<tr>
            <td style="padding:8px 12px 8px 0;color:#9ca3af;font-weight:600;vertical-align:top;">Mission</td>
            <td style="padding:8px 0;color:#d1d5db;line-height:1.5;">${missionExcerpt}</td>
          </tr>` : ''}
          ${whyExcerpt ? `<tr>
            <td style="padding:8px 12px 8px 0;color:#9ca3af;font-weight:600;vertical-align:top;">Why apply</td>
            <td style="padding:8px 0;color:#d1d5db;line-height:1.5;">${whyExcerpt}</td>
          </tr>` : ''}
        </table>
        <div style="margin-top:24px;padding-top:20px;border-top:1px solid #333;text-align:center;">
          <a href="https://socialmate.studio/admin/studio-stax" style="display:inline-block;background:#fff;color:#111;font-weight:700;font-size:13px;padding:12px 24px;border-radius:10px;text-decoration:none;">
            Review in Admin →
          </a>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`,
    })).catch(() => {})

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('Listings POST error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// GET — fetch public listings. Which ones are public: lib/studio-stax.ts.
export async function GET() {
  const db = getAdminSupabase()
  const { data, error } = await db
    .from('curated_listings')
    .select('id, name, tagline, description, url, logo_url, category, smgive_donated_cents, consecutive_featured_months, created_at, status, checkout_token')
    .in('status', [...LISTING_QUERY_STATUSES])
    .order('smgive_donated_cents', { ascending: false })

  if (error) {
    console.warn('[Listings] GET failed:', error.message)
    return NextResponse.json({ listings: [] })
  }
  // status and checkout_token are only for the filter; never send the token out.
  const listings = (data ?? []).filter(isPublicListing).map(({ status: _s, checkout_token: _t, ...l }) => l)
  return NextResponse.json({ listings })
}
