import contact from '../api/contact.js'
import { vercelStyle } from './vercel-style.mjs'

/** An iPhone plays a video only when it can ask for part of it, and Cloudflare's own file server always sends the whole. */
async function partOf(request, env) {
  const whole = await env.ASSETS.fetch(request)
  const asked = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') ?? '')
  const headers = new Headers(whole.headers)
  headers.set('accept-ranges', 'bytes')
  if (whole.status !== 200 || !asked || (!asked[1] && !asked[2])) return new Response(whole.body, { status: whole.status, headers })
  const file = await whole.arrayBuffer(), size = file.byteLength
  const from = asked[1] ? Number(asked[1]) : Math.max(0, size - Number(asked[2]))
  const to = asked[1] && asked[2] ? Math.min(Number(asked[2]), size - 1) : size - 1
  if (from > to) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${size}` } })
  headers.set('content-range', `bytes ${from}-${to}/${size}`)
  headers.delete('content-length')
  return new Response(file.slice(from, to + 1), { status: 206, headers })
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    if (url.pathname === '/api/contact') return vercelStyle(contact, request)
    if (url.pathname.startsWith('/video/')) return partOf(request, env)
    if (url.pathname === '/') return env.ASSETS.fetch(new Request(new URL('/index.html', url), request))
    return env.ASSETS.fetch(request)
  },
}
