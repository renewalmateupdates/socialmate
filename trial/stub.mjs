/**
 * A pretend Supabase, so the container can be built and run with no key at all.
 *
 * It holds as many blog posts as the real table and nothing else: every other
 * table is empty and nobody is signed in. Used by the "Runs anywhere" check on
 * GitHub (.github/workflows/runs-anywhere.yml), never by the site.
 */
import { createServer } from 'node:http'

const POSTS = 690
const words = 'schedule a post once and it goes out everywhere while you get on with your day because the queue does the rest '.split(' ')
const posts = Array.from({ length: POSTS }, (_, i) => ({
  slug: `stub-post-${i}`,
  title: `Stub post number ${i}`,
  excerpt: `What stub post ${i} is about, in one line that is long enough to be a description.`,
  category: ['Guides', 'Tips', 'Comparisons', 'Growth'][i % 4],
  author: 'SocialMate',
  published_at: new Date(Date.UTC(2026, 0, 1) + i * 3_600_000 * 8).toISOString(),
  updated_at: null,
  content: `## A heading\n\n${Array.from({ length: 12 }, (_, p) => Array.from({ length: 30 }, (_, w) => words[(i + p * 7 + w) % words.length]).join(' ') + '.').join('\n\n')}`,
}))

createServer((req, res) => {
  const url = new URL(req.url, 'http://stub')
  const send = (status, body, headers = {}) => {
    res.writeHead(status, { 'content-type': 'application/json', ...headers })
    res.end(req.method === 'HEAD' ? undefined : JSON.stringify(body))
  }
  if (url.pathname.startsWith('/auth/v1/admin/')) return send(200, { users: [], aud: 'authenticated' })
  if (url.pathname === '/auth/v1/user' && /trial/.test(req.headers.authorization ?? '')) return send(200, { id: '00000000-0000-4000-8000-000000000001', email: 'sam@example.com', aud: 'authenticated', app_metadata: {}, user_metadata: {}, factors: [], created_at: '2026-01-01T00:00:00Z' })
  if (url.pathname.startsWith('/auth/v1/')) return send(401, { code: 401, msg: 'nobody is signed in' })
  if (!url.pathname.startsWith('/rest/v1/')) return send(404, { message: 'the stub has no such address' })

  let rows = url.pathname === '/rest/v1/blog_posts' ? posts : []
  const slug = url.searchParams.get('slug')
  if (slug?.startsWith('eq.')) rows = rows.filter(p => p.slug === slug.slice(3))
  if (slug?.startsWith('in.')) { const wanted = new Set(slug.slice(4, -1).split(',').map(s => s.replace(/"/g, ''))); rows = rows.filter(p => wanted.has(p.slug)) }
  if (url.searchParams.get('order')?.includes('published_at.desc')) rows = [...rows].reverse()
  const total = rows.length
  const from = Number(url.searchParams.get('offset') ?? 0)
  rows = rows.slice(from, from + Number(url.searchParams.get('limit') ?? 1000))
  const range = { 'content-range': `${rows.length ? `${from}-${from + rows.length - 1}` : '*'}/${total}` }
  if (String(req.headers.accept).includes('vnd.pgrst.object')) {
    return rows.length === 1 ? send(200, rows[0], range) : send(406, { code: 'PGRST116', message: 'not one row', details: `The result contains ${rows.length} rows`, hint: null })
  }
  send(200, rows, range)
}).listen(Number(process.env.STUB_PORT) || 54321, () => console.info('[stub] ready'))
