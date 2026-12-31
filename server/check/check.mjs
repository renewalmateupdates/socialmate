/**
 * Does a copy of SocialMate that isn't on Vercel do what the live site does?
 *
 *   node server/check/check.mjs http://localhost:3000 [pages]
 *   node server/check/check.mjs https://socialmate-studio.fly.dev [pages]
 *
 * Asks a running copy the questions that go wrong on a move, then reads a few
 * hundred pages from its sitemap. Reads only; exits 1 when an answer is wrong.
 * To a copy on this machine it talks the way the proxy in front does: https
 * outside, plain http inside. To a hosted one it is an ordinary visitor.
 */
import http from 'node:http'
import https from 'node:https'

const base = new URL(process.argv[2] ?? 'http://localhost:3000')
/** Behind a host's own proxy, which finds the app by its name: no other name gets through. */
const hosted = base.protocol === 'https:'
const pages = Number(process.argv[3] ?? 300)
const SITE = new URL(process.env.NEXT_PUBLIC_APP_URL || 'https://socialmate.studio')
const problems = []

/** fetch() won't send a Host header of our choosing, and the host is half of what is checked. */
function ask(path, { method = 'GET', host = hosted ? base.host : SITE.host, headers = {}, body, chunked = false, agent } = {}) {
  return new Promise(resolve => {
    const length = body && !chunked ? { 'content-length': body.length } : {}
    const forwarded = hosted ? {} : { 'x-forwarded-proto': 'https' }
    const req = (hosted ? https : http).request({ hostname: base.hostname, port: base.port, path, method, agent, headers: { host, ...forwarded, ...length, ...headers } }, res => {
      const got = []
      res.on('data', d => got.push(d))
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, text: Buffer.concat(got).toString('utf8') }))
      res.on('error', () => resolve({ status: 0, headers: {}, text: '' }))
    })
    req.on('error', () => resolve({ status: 0, headers: {}, text: '' }))
    req.setTimeout(20_000, () => req.destroy())
    req.end(body)
  })
}

const expect = (what, right, got) => {
  console.log(`${right ? 'ok  ' : 'FAIL'}  ${what}${right ? '' : `  (got ${got})`}`)
  if (!right) problems.push(what)
}

// Up to a minute to start.
let up
for (let i = 0; i < 60; i++) {
  up = await ask('/api/up')
  if (up.status === 200) break
  await new Promise(r => setTimeout(r, 1000))
}
expect('it starts and answers', up.status === 200 && JSON.parse(up.text).ok === true, up.status)
if (problems.length) process.exit(1)

const home = await ask('/')
expect('the home page loads', home.status === 200 && home.text.includes('SocialMate'), home.status)
expect('browsers are told to use https only', home.headers['strict-transport-security'] === 'max-age=63072000', home.headers['strict-transport-security'])
expect('no page may be framed by another site', home.headers['x-frame-options'] === 'SAMEORIGIN', home.headers['x-frame-options'])
for (const path of ['/', '/pricing', '/blog', '/llms.txt']) {
  const says = (await ask(path)).headers['cache-control']
  expect(`what stands in front may not keep ${path}, or it hands out the old one after an update`, says === 'public, max-age=0, must-revalidate', says)
}
expect("it doesn't ask for Vercel's own scripts", !home.text.includes('/_vercel/'), 'a /_vercel/ script')

// Every one of these sends a person back to the site, by its real address.
const goesTo = async (what, path, right, options) => {
  const r = await ask(path, options)
  const to = r.headers.location ? new URL(r.headers.location, SITE).href : null
  expect(what, r.status >= 300 && r.status < 400 && to !== null && right(new URL(to)), `${r.status} ${r.headers.location}`)
}
const onSite = path => url => url.origin === SITE.origin && url.pathname === path
await goesTo('a sign-in that failed goes back to sign in', '/auth/callback?error=access_denied', url => url.origin === SITE.origin)
await goesTo('an email link that expired goes back to sign in', '/auth/confirm?token_hash=old&type=signup', url => url.origin === SITE.origin)
await goesTo('a private page asks for a sign-in', '/dashboard', onSite('/login'))
await goesTo('the unsubscribe link lands on the site', '/api/unsubscribe/iris', onSite('/unsubscribe/iris'))
if (!hosted) await goesTo('www goes to the bare address', '/pricing', onSite('/pricing'), { host: `www.${SITE.host}` })
await goesTo('an old address still forwards', '/contact', onSite('/support'))

const picture = await ask('/_next/image?url=%2Ficon-512.png&w=96&q=75')
expect('a picture can be made smaller, which needs a library of its own', picture.status === 200 && /^image\//.test(picture.headers['content-type']) && Number(picture.headers['content-length'] ?? 1) > 0, `${picture.status} ${picture.headers['content-type']}`)

if (!hosted) {
  const theirs = await ask('/', { host: 'links.example.com' })
  expect("somebody else's domain never shows our home page", theirs.status === 404 && !theirs.text.includes('Create free account'), theirs.status)
}

const locked = await ask('/api/cron/job-watch')
expect('the daily jobs refuse a caller without the key', locked.status === 401, locked.status)
const large = await ask('/api/track', { method: 'POST', body: Buffer.alloc(5 * 1024 * 1024, 32), headers: { 'content-type': 'application/json' } })
expect('a body over the limit is refused', large.status === 413 || large.status === 0 || (hosted && large.status >= 400), large.status)
const pieces = await ask('/api/track', { method: 'POST', body: Buffer.alloc(6 * 1024 * 1024, 32), chunked: true, headers: { 'content-type': 'application/json', 'transfer-encoding': 'chunked' } })
expect('so is one that never says how large it is', pieces.status === 0 || pieces.status >= 400, pieces.status)
// On a connection of its own: what stands in front may hang up on whoever sent too much.
expect('and it is still up after both', (await ask('/api/up', { agent: false })).status === 200, 'no answer')

// Then the pages, eight at a time.
const map = await ask('/sitemap.xml')
const all = [...map.text.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => new URL(m[1]).pathname)
const step = Math.max(1, Math.ceil(all.length / pages))
const list = all.filter((_, i) => i % step === 0)
const wrong = []
let next = 0
const began = performance.now()
await Promise.all(Array.from({ length: 8 }, async () => {
  while (next < list.length) {
    const path = list[next++]
    const r = await ask(path, { headers: { 'accept-encoding': 'gzip' } })
    if (r.status !== 200) wrong.push(`${path} ${r.status}`)
  }
}))
const seconds = (performance.now() - began) / 1000
expect(`${list.length} of the ${all.length} pages in the sitemap answer (${(list.length / seconds).toFixed(0)} a second)`, list.length > 100 && wrong.length === 0, wrong.slice(0, 5).join(', ') || `${list.length} pages`)

console.log(problems.length ? `\n${problems.length} wrong` : '\nAll right')
process.exit(problems.length ? 1 : 0)
