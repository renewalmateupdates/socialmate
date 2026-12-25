export const dynamic = 'force-dynamic'
import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { geminiLongModel } from '@/lib/gemini'
import { getSignedInUser } from '@/lib/mfa'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { NEXT_TEXT, changesSince, irisNumbers, irisPrompt, numbersText, shippedText, wordsFrom } from '@/lib/iris-dispatch'

// A draft for the admin to edit before sending by hand. Same rules as the
// Sunday job: what shipped comes from the changelog, the numbers from the
// database, and the model only writes the words around them.
export async function POST(req: Request) {
  try {
    const cookieStore = await cookies()
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll: () => cookieStore.getAll(),
          setAll: (cs) => cs.forEach(({ name, value, options }) => cookieStore.set(name, value, options)),
        },
      }
    )

    const { data: { user } } = await getSignedInUser(supabase)
    if (!user || user.email !== 'socialmatehq@gmail.com') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const body = await req.json().catch(() => ({}))
    const prevSubjects: string[] = Array.isArray(body.prevSubjects) ? body.prevSubjects : []

    // A hand-sent edition can skip a week, so look back two.
    const now = new Date()
    const changes = changesSince(now, 14)
    const numbers = numbersText(await irisNumbers(getSupabaseAdmin(), now))

    let raw: string | null = null
    const apiKey = process.env.GEMINI_API_KEY
    if (apiKey) {
      try {
        const result = await geminiLongModel(apiKey, { feature: 'newsletter', userId: null }).generateContent(irisPrompt(changes, numbers, prevSubjects))
        raw = result.response.text()
      } catch (err) {
        console.error('[IRIS Generate] the model did not answer:', err)
      }
    }
    const words = wordsFrom(raw, changes)

    return NextResponse.json({
      subject: words.subject,
      intro: words.intro,
      whatShipped: shippedText(changes),
      realNumbers: numbers,
      whatsNext: NEXT_TEXT,
      closing: words.closing,
    })

  } catch (err) {
    console.error('[IRIS Generate] Error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
