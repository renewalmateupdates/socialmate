// How much processor time each kind of request takes inside workerd, Cloudflare's own runtime.
// Cloudflare's free plan allows 10 ms a request; the $5 plan includes 30,000,000 ms a month.
import { readFileSync, readdirSync } from 'node:fs'
const base = process.argv[2] ?? 'http://localhost:3000'
const pids = () => readdirSync('/proc').filter(p => /^\d+$/.test(p)).filter(p => { try { return readFileSync(`/proc/${p}/comm`, 'utf8').trim() === 'workerd' } catch { return false } })
const ticks = () => pids().reduce((s, p) => { const f = readFileSync(`/proc/${p}/stat`, 'utf8').split(') ').pop().split(' '); return s + Number(f[11]) + Number(f[12]) }, 0) * 10
const memory = key => Math.max(0, ...pids().map(p => Number(readFileSync(`/proc/${p}/status`, 'utf8').match(new RegExp(`${key}:\\s+(\\d+)`))?.[1] ?? 0))) / 1024
const session = 'base64-' + Buffer.from(JSON.stringify({ access_token: 'aaa.' + Buffer.from(JSON.stringify({ sub: '00000000-0000-4000-8000-000000000001', exp: 4102444800, role: 'authenticated', aal: 'aal1' })).toString('base64url') + '.trial', token_type: 'bearer', expires_in: 9e8, expires_at: 4102444800, refresh_token: 'x', user: { id: '00000000-0000-4000-8000-000000000001' } })).toString('base64url')
const cookie = `sb-localhost-auth-token=${session}`
const list = [['a picture (no code runs)', '/icon-512.png'], ['health check', '/api/up'], ['home page', '/'], ['pricing', '/pricing'], ['a blog post', '/blog/stub-post-5'], ['a comparison page', '/vs/buffer'], ['sign-up page', '/signup'],
  ['dashboard, signed in', '/dashboard', cookie], ['compose, signed in', '/compose', cookie], ['settings, signed in', '/settings', cookie], ['unread count, signed in', '/api/notifications/count', cookie], ['streak, signed in', '/api/streak', cookie]]
console.log(`${pids().length} workerd running`)
for (const [what, path, c] of list) {
  const ask = async () => { const r = await fetch(base + path, { redirect: 'manual', headers: { ...(c ? { cookie: c } : {}), 'accept-encoding': 'gzip' } }); await r.arrayBuffer(); return r.status }
  let status; for (let i = 0; i < 6; i++) status = await ask()
  const a = ticks(), t = performance.now(), n = 60
  for (let i = 0; i < n; i++) await ask()
  console.log(`${((ticks() - a) / n).toFixed(1).padStart(7)} ms processor  ${((performance.now() - t) / n).toFixed(1).padStart(7)} ms wait  ${status}  ${what}`)
}
console.log(`memory now ${memory('VmRSS').toFixed(0)} MB, at most ${memory('VmHWM').toFixed(0)} MB`)
