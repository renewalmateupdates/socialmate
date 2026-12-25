import { sendInquiry } from '../lib/contact'

type Env = { ASSETS: { fetch(request: Request): Promise<Response> }; RESEND_API_KEY?: string }
const EXAMPLES = /^\/examples(\/(home-services|auto|salon))?\/?$/

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    if (url.pathname === '/api/contact') {
      if (request.method !== 'POST') return Response.json({ error: 'POST only' }, { status: 405, headers: { allow: 'POST' } })
      if (Number(request.headers.get('content-length') ?? 0) > 50_000) return Response.json({ error: 'Too large' }, { status: 413 })
      const { status, answer } = await sendInquiry(await request.json().catch(() => null), env.RESEND_API_KEY)
      return Response.json(answer, { status })
    }
    // The example sites keep the addresses already sent to people, with no slash at the end.
    if (EXAMPLES.test(url.pathname)) return env.ASSETS.fetch(new Request(new URL(`${url.pathname.replace(/\/$/, '')}/index.html`, url), request))
    return env.ASSETS.fetch(request)
  },
}
