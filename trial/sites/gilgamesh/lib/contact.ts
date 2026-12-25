/** The website inquiry form: checks what was sent and emails it. Used by the page's own server, wherever that runs. */
const TO = 'gilgameshenterprisellc@gmail.com'
const FROM = 'Storefront Studio <onboarding@resend.dev>'

const text = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '')
const safe = (value: string) => value.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

export async function sendInquiry(body: unknown, apiKey: string | undefined): Promise<{ status: number; answer: object }> {
  const sent = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>
  const name = text(sent.name, 120), email = text(sent.email, 200), phone = text(sent.phone, 60), businessName = text(sent.businessName, 160)
  if (!name || !email || !phone || !businessName) return { status: 400, answer: { error: 'Missing required fields' } }
  const message = text(sent.message, 5000)
  const rows = [
    ['Name', safe(name)],
    ['Email', `<a href="mailto:${safe(email)}" style="color:#c9a84c;">${safe(email)}</a>`],
    ['Phone', `<a href="tel:${safe(phone)}" style="color:#c9a84c;">${safe(phone)}</a>`],
    ['Business', safe(businessName)],
    ['Vertical', safe(text(sent.businessType, 160)) || 'Not specified'],
    ['Current site', safe(text(sent.currentSite, 300)) || 'None'],
  ].map(([label, value]) => `<tr><td style="padding:8px 0;color:#888;font-size:13px;width:140px;">${label}</td><td style="padding:8px 0;font-weight:600;">${value}</td></tr>`).join('')

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${apiKey ?? ''}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      from: FROM,
      to: TO,
      reply_to: email,
      subject: `New Storefront Studio inquiry: ${businessName}`,
      html: `<div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:24px;"><h2 style="color:#c9a84c;margin-bottom:4px;">New Website Inquiry</h2><p style="color:#888;font-size:13px;margin-top:0;">via gilgameshenterprise.com/storefront-studio</p><table style="width:100%;border-collapse:collapse;">${rows}</table>${message ? `<p style="color:#888;font-size:13px;margin-bottom:6px;">Message</p><p style="white-space:pre-wrap;margin:0;">${safe(message)}</p>` : ''}</div>`,
    }),
    signal: AbortSignal.timeout(10_000),
  }).catch((err: unknown) => { console.error('[contact]', err instanceof Error ? err.message : err); return null })
  if (!res?.ok) {
    if (res) console.error('[contact] Resend answered', res.status)
    return { status: 500, answer: { error: 'Failed to send' } }
  }
  return { status: 200, answer: { success: true } }
}
