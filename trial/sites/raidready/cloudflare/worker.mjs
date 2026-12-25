import site from '../.open-next/worker.js'

// Making a page takes 12 to 18 ms of processor time, and Cloudflare's free plan allows 10 a visit. So a finished page
// is kept and handed to the next visitor, and saving anything in the admin throws every kept page away.
const PAGES = /^\/($|about$|blog($|\/)|contact$|faq$|portfolio($|\/)|privacy$|products($|\/)|terms$|login$|sitemap\.xml$)/
const MONTH = 30 * 24 * 3600

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url)
    const signedIn = /(?:^|; )sb-[\w-]+-auth-token/.test(request.headers.get('cookie') ?? '')
    if (request.method === 'GET' && !signedIn && PAGES.test(url.pathname)) {
      const edition = (await env.KEPT.get('edition')) ?? 'first'
      // Next asks for part of a page when someone follows a link, and _rsc says which part.
      const part = request.headers.has('rsc') ? `part ${url.searchParams.get('_rsc')}` : 'page'
      const key = `${env.VERSION?.id ?? ''} ${edition} ${part} ${url.pathname}`
      const kept = await env.KEPT.getWithMetadata(key, 'stream')
      if (kept.value) return new Response(kept.value, { headers: { ...kept.metadata, 'x-kept': '1' } })
      const made = await site.fetch(request, env, ctx)
      if (made.status !== 200 || !made.body || made.headers.has('set-cookie')) return made
      const [now, later] = made.body.tee()
      const metadata = Object.fromEntries(['content-type', 'vary', 'cache-control'].flatMap(h => (made.headers.has(h) ? [[h, made.headers.get(h)]] : [])))
      ctx.waitUntil(new Response(later).arrayBuffer().then(body => env.KEPT.put(key, body, { expirationTtl: MONTH, metadata })))
      return new Response(now, made)
    }
    const answer = await site.fetch(request, env, ctx)
    if (url.pathname.startsWith('/api/admin/') && request.method !== 'GET' && answer.ok) ctx.waitUntil(env.KEPT.put('edition', crypto.randomUUID()))
    return answer
  },
}
