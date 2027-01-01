import { NextRequest, NextResponse } from 'next/server'
import { escapeHtml } from '@/lib/iris-email'
import { sendMail } from '@/lib/mail'
import { FORM_FULL, formRoom, typedEmail, typedLine } from '@/lib/open-forms'
import { getSupabaseAdmin } from '@/lib/supabase-admin'

function generateGuideEmail(name: string | null): string {
  const greeting = name ? `Hey ${escapeHtml(name.split(' ')[0])}` : 'Hey there'
  return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#0a0a0a;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <div style="max-width:600px;margin:0 auto;padding:40px 24px;">

    <!-- Logo -->
    <div style="margin-bottom:32px;">
      <div style="display:inline-flex;align-items:center;gap:8px;">
        <div style="width:32px;height:32px;background:white;border-radius:8px;display:flex;align-items:center;justify-content:center;">
          <span style="color:black;font-weight:900;font-size:16px;">S</span>
        </div>
        <span style="color:white;font-weight:700;font-size:16px;">SocialMate Studio</span>
      </div>
    </div>

    <!-- Hero -->
    <div style="background:#111;border:2px solid rgba(245,158,11,0.4);border-radius:16px;padding:32px;margin-bottom:24px;">
      <div style="font-size:40px;margin-bottom:16px;">📖</div>
      <h1 style="margin:0 0 12px;color:white;font-size:24px;font-weight:800;line-height:1.3;">${greeting}, your copy of Gilgamesh's Guide is here.</h1>
      <p style="margin:0 0 20px;color:#9ca3af;font-size:15px;line-height:1.6;">
        Everything they don't teach you about starting a business, building a brand, and becoming the person who pulls it off.
      </p>
      <!-- /gils-guide/download has never existed. It 404s in production, and it
           was the only call to action in this email, so every subscriber who
           ever clicked through hit a dead page. /guides is the real hub: all
           fourteen volumes, each with its own PDF download. -->
      <a href="https://socialmate.studio/guides"
        style="display:inline-block;background:#F59E0B;color:#000;font-weight:800;font-size:15px;text-decoration:none;padding:14px 28px;border-radius:12px;">
        Read the Guides →
      </a>
    </div>

    <!-- What's inside -->
    <div style="background:#111;border:1px solid #222;border-radius:16px;padding:24px;margin-bottom:24px;">
      <p style="margin:0 0 16px;color:#9ca3af;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:1px;">What's inside</p>
      ${[
        'How to start a business with $0',
        'Content strategy that actually builds an audience',
        'Mindset and habits for the unglamorous daily work',
        'Free tools to run a real operation on a tight budget',
        'The money chapter — pricing, taxes, what matters',
      ].map(item => `<div style="display:flex;align-items:flex-start;gap:10px;margin-bottom:10px;">
        <span style="color:#F59E0B;font-weight:800;font-size:14px;margin-top:1px;">→</span>
        <span style="color:#d1d5db;font-size:14px;line-height:1.5;">${item}</span>
      </div>`).join('')}
    </div>

    <!-- SM-Give -->
    <div style="background:#0d1f0d;border:1px solid #1a3d1a;border-radius:16px;padding:20px;margin-bottom:24px;">
      <p style="margin:0 0 6px;color:#4ade80;font-size:13px;font-weight:700;">❤️ Support the Guide</p>
      <p style="margin:0;color:#86efac;font-size:13px;line-height:1.6;">
        The guide is free forever. If it helps you, consider <a href="https://socialmate.studio/give" style="color:#4ade80;">paying it forward</a> —
        100% of donations go to SM-Give, our community fund for creators in need.
      </p>
    </div>

    <!-- CTA -->
    <div style="text-align:center;margin-bottom:32px;">
      <p style="color:#6b7280;font-size:13px;margin-bottom:16px;">While you're here — SocialMate is free to start:</p>
      <a href="https://socialmate.studio/signup"
        style="display:inline-block;background:white;color:black;font-weight:700;font-size:14px;text-decoration:none;padding:12px 28px;border-radius:10px;">
        Try SocialMate Free →
      </a>
    </div>

    <!-- Footer -->
    <div style="border-top:1px solid #222;padding-top:24px;text-align:center;">
      <p style="margin:0 0 8px;color:#555;font-size:12px;">— Joshua Bostic, Founder · Gilgamesh Enterprise LLC / SocialMate</p>
      <p style="margin:0;color:#444;font-size:11px;">socialmate.studio · You received this because you requested Gilgamesh's Guide.</p>
    </div>

  </div>
</body>
</html>
  `
}

/** One email per address, and only a few a day in all (lib/open-forms.ts). */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null)
  const email = typedEmail(body?.email)
  const name = typedLine(body?.name, 80) || null
  if (!email) return NextResponse.json({ error: 'Valid email required' }, { status: 400 })

  const db = getSupabaseAdmin()
  const room = await formRoom(db, 'gils_guide_subscribers')
  if (!room.save) return NextResponse.json({ error: FORM_FULL }, { status: 429 })

  // Only a new row comes back, so an address already here is not mailed again.
  const { data: added, error } = await db
    .from('gils_guide_subscribers')
    .upsert({ email, name, download_sent: room.email }, { onConflict: 'email', ignoreDuplicates: true })
    .select('email')
  if (error) {
    console.error('[gils-guide] save failed:', error.message)
    return NextResponse.json({ error: 'Failed to save subscriber' }, { status: 500 })
  }

  if (added?.length && room.email) {
    try {
      const { error: mailError } = await sendMail({
        from: 'Joshua @ SocialMate <hello@socialmate.studio>',
        to: email,
        subject: "Your copy of Gilgamesh's Guide is here 📖",
        html: generateGuideEmail(name),
      })
      if (mailError) console.error('[gils-guide] email rejected:', mailError.message)
    } catch (err) {
      console.error('[gils-guide] email failed:', err instanceof Error ? err.message : err)
    }
  }

  return NextResponse.json({ success: true })
}
