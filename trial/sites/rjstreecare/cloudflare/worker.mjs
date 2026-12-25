import contact from '../api/contact.js'
import { vercelStyle } from './vercel-style.mjs'

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    if (url.pathname === '/api/contact') return vercelStyle(contact, request)
    if (url.pathname === '/') return env.ASSETS.fetch(new Request(new URL('/index.html', url), request))
    return env.ASSETS.fetch(request)
  },
}
