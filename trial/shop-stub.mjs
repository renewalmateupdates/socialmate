// Raid Ready's pretend database. A visitor's reads are answered with what the live database gives any visitor's browser
// (the public key in the site's own JavaScript, reads only), so the pages can be compared word for word. Everything
// sent stays here: no message, sign-up or edit in this trial ever reaches the real one.
import { createServer } from 'node:http'
const base = 'https://www.raidreadylabs.com', html = await (await fetch(base + '/login')).text()
let url, key
for (const c of new Set([...html.matchAll(/\/_next\/static\/[^"\\ ]+\.js/g)].map(m => m[0]))) { const js = await (await fetch(base + c)).text(); url ??= js.match(/https:\/\/[a-z0-9]{20}\.supabase\.co/)?.[0]; key ??= js.match(/eyJ[\w-]+\.eyJ[\w-]+\.[\w-]+|sb_publishable_[\w-]+/)?.[0]; if (url && key) break }
const products = await (await fetch(`${url}/rest/v1/products?select=*`, { headers: { apikey: key, authorization: `Bearer ${key}` } })).json()
const me = '00000000-0000-4000-8000-000000000001'
createServer((req, res) => {
  let sent = ''
  req.on('data', d => { sent += d }).on('end', async () => {
    const u = new URL(req.url, 'http://stub'), table = u.pathname.split('/')[3], known = /trial|stub-server/.test(req.headers.authorization ?? '')
    const send = (status, body, headers = {}) => { res.writeHead(status, { 'content-type': 'application/json', ...headers }); res.end(req.method === 'HEAD' ? undefined : JSON.stringify(body)) }
    if (u.pathname === '/auth/v1/user') return known ? send(200, { id: me, email: 'sam@example.com', aud: 'authenticated', app_metadata: {}, user_metadata: {}, factors: [], created_at: '2026-01-01T00:00:00Z' }) : send(401, { code: 401, msg: 'nobody is signed in' })
    if (!u.pathname.startsWith('/rest/v1/')) return send(404, { message: 'the stub has no such address' })
    const body = sent ? JSON.parse(sent) : null
    if (req.method === 'PATCH' && table === 'products') { Object.assign(products[0], body); return send(200, String(req.headers.accept).includes('object') ? products[0] : [products[0]]) }
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(201, String(req.headers.accept).includes('object') ? body : [body])
    let rows = table === 'products' ? products : table === 'profiles' && known ? [{ id: me, email: 'sam@example.com', full_name: 'Sam', role: 'admin', created_at: '2026-01-01T00:00:00Z' }] : null
    if (!rows && !known) { const r = await fetch(url + req.url, { method: req.method, headers: { apikey: key, authorization: `Bearer ${key}`, accept: req.headers.accept ?? '*/*' } }); return send(r.status, await r.json().catch(() => null)) }
    rows ??= []
    for (const [k, v] of u.searchParams) if (v.startsWith('eq.') && k !== 'select') rows = rows.filter(r => String(r[k]) === v.slice(3))
    if (String(req.headers.accept).includes('vnd.pgrst.object')) return rows.length === 1 ? send(200, rows[0]) : send(406, { code: 'PGRST116', message: 'not one row' })
    send(200, rows, { 'content-range': `${rows.length ? `0-${rows.length - 1}` : '*'}/${rows.length}` })
  })
}).listen(54321, () => console.info(`[stub] ready, ${products.length} product`))
