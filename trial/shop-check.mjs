// Raid Ready's forms, admin, an edit showing on the site, and the processor time of each kind of page.
import { readFileSync, readdirSync } from 'node:fs'
const base = 'http://localhost:3000', wait = ms => new Promise(r => setTimeout(r, ms))
const session = 'base64-' + Buffer.from(JSON.stringify({ access_token: 'aaa.' + Buffer.from(JSON.stringify({ sub: '00000000-0000-4000-8000-000000000001', exp: 4102444800, role: 'authenticated', aal: 'aal1' })).toString('base64url') + '.trial', token_type: 'bearer', expires_in: 9e8, expires_at: 4102444800, refresh_token: 'x', user: { id: '00000000-0000-4000-8000-000000000001' } })).toString('base64url')
const cookie = `sb-localhost-auth-token=${session}`
const ask = async (path, init = {}) => { const r = await fetch(base + path, { redirect: 'manual', signal: AbortSignal.timeout(40000), ...init, headers: { ...(init.body ? { 'content-type': 'application/json' } : {}), ...init.headers } }); return { status: r.status, to: r.headers.get('location'), kept: r.headers.get('x-kept'), text: await r.text() } }
const say = (what, r) => console.log(`  ${String(r.status).padEnd(4)} ${what}${r.to ? ` -> ${r.to}` : ''}  ${r.text.startsWith('{') || r.text.startsWith('[') ? r.text.slice(0, 90) : ''}`)
console.log('Forms and doors')
say('contact form', await ask('/api/contact', { method: 'POST', body: '{"name":"T","email":"t@example.com","message":"x"}' }))
say('contact form, empty', await ask('/api/contact', { method: 'POST', body: '{}' }))
say('newsletter', await ask('/api/newsletter', { method: 'POST', body: '{"email":"t@example.com"}' }))
for (const p of ['products', 'blog', 'media', 'users', 'settings']) say(`admin ${p}, signed out`, await ask(`/api/admin/${p}`))
say('admin page, signed out', await ask('/admin'))
for (const p of ['', '/products', '/blog', '/media', '/users', '/settings', '/faq', '/homepage']) say(`admin page${p}, signed in`, await ask(`/admin${p}`, { headers: { cookie } }))
console.log('An edit in the admin')
for (let i = 0; i < 3; i++) await ask('/products')
const before = await ask('/products'), list = JSON.parse((await ask('/api/admin/products', { headers: { cookie } })).text), id = (list.data ?? list)[0]?.id
const edit = await ask(`/api/admin/products/${id}`, { method: 'PATCH', headers: { cookie }, body: JSON.stringify({ name: 'Changed in the trial' }) }); await wait(1500)
const after = await ask('/products')
console.log(`  before: ${/Ember Line/.test(before.text) ? 'the old name' : '?'}${before.kept ? ' (kept copy)' : ''}; edit ${edit.status}; after: ${/Changed in the trial/.test(after.text) ? 'the new name' : 'STILL THE OLD NAME'}`)
const pids = () => readdirSync('/proc').filter(p => /^\d+$/.test(p)).filter(p => { try { return readFileSync(`/proc/${p}/comm`, 'utf8').trim() === 'workerd' } catch { return false } })
const ticks = () => pids().reduce((s, p) => { const f = readFileSync(`/proc/${p}/stat`, 'utf8').split(') ').pop().split(' '); return s + Number(f[11]) + Number(f[12]) }, 0) * 10
if (pids().length) {
  console.log('Processor time in Cloudflare\'s runtime (10 ms a request is the free limit; a plain file here costs what the first line says)')
  for (const [what, path, c] of [['a plain file', '/robots.txt'], ['home', '/'], ['products', '/products'], ['a product', '/products/ember-line-desk-rail'], ['blog', '/blog'], ['about', '/about'], ['contact', '/contact'], ['a page that isn\'t there', '/products/nothing'], ['admin home', '/admin', cookie], ['admin products', '/admin/products', cookie], ['admin blog', '/admin/blog', cookie], ['admin list, as data', '/api/admin/products', cookie]]) {
    let r; for (let i = 0; i < 6; i++) r = await ask(path, c ? { headers: { cookie: c } } : {})
    const a = ticks(), n = 60; for (let i = 0; i < n; i++) await ask(path, c ? { headers: { cookie: c } } : {})
    console.log(`  ${((ticks() - a) / n).toFixed(1).padStart(6)} ms  ${r.status}  ${what}${r.kept ? ' (kept copy)' : ''}`)
  }
}
