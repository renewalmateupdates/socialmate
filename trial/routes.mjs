// Asks every API route the same thing on both servers and lists where the answers differ.
// node trial/routes.mjs http://localhost:3001 http://localhost:3000   (Node first, then Cloudflare's runtime)
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
const [node, worker] = process.argv.slice(2)
const files = []; const walk = d => { for (const n of readdirSync(d)) { const p = join(d, n); statSync(p).isDirectory() ? walk(p) : /^route\.tsx?$/.test(n) && files.push(p) } }; walk('app')
const id = '00000000-0000-4000-8000-000000000002'
const jobs = []
for (const f of files) {
  const src = readFileSync(f, 'utf8')
  const methods = new Set([...src.matchAll(/export\s+(?:async\s+)?(?:function|const)\s+(GET|POST|PUT|PATCH|DELETE)\b/g)].map(m => m[1]))
  for (const m of src.matchAll(/export\s+(?:const\s+)?\{([^}]+)\}/g)) for (const n of m[1].matchAll(/\b(GET|POST|PUT|PATCH|DELETE)\b/g)) methods.add(n[1])
  const path = '/' + f.split(/[\\/]/).slice(1, -1).filter(s => !/^\(.*\)$/.test(s)).map(s => s.startsWith('[') ? id : s).join('/')
  for (const method of methods) jobs.push({ path, method })
}
const session = 'base64-' + Buffer.from(JSON.stringify({ access_token: 'aaa.' + Buffer.from(JSON.stringify({ sub: '00000000-0000-4000-8000-000000000001', exp: 4102444800, role: 'authenticated', aal: 'aal1' })).toString('base64url') + '.trial', token_type: 'bearer', expires_in: 9e8, expires_at: 4102444800, refresh_token: 'x', user: { id: '00000000-0000-4000-8000-000000000001' } })).toString('base64url')
const who = { 'signed out': {}, 'signed in': { cookie: `sb-localhost-auth-token=${session}` }, 'with the job key': { authorization: 'Bearer stub', 'x-internal-key': 'stub' } }
async function ask(base, { path, method }, headers) {
  const t = performance.now()
  try {
    const r = await fetch(base + path, { method, redirect: 'manual', signal: AbortSignal.timeout(25000), headers: { ...headers, ...(method === 'GET' ? {} : { 'content-type': 'application/json' }) }, body: method === 'GET' ? undefined : '{}' })
    const text = await r.text(); let shape = text.slice(0, 80)
    try { const j = JSON.parse(text); shape = j && typeof j === 'object' ? Object.keys(j).sort().join(',') + (typeof j.error === 'string' ? ` "${j.error.slice(0, 90)}"` : '') : typeof j } catch {}
    return { status: r.status, type: (r.headers.get('content-type') ?? '').split(';')[0], to: (r.headers.get('location') ?? '').replace(/^https?:\/\/[^/]+/, ''), shape, ms: performance.now() - t }
  } catch (e) { return { status: 0, type: '', to: '', shape: String(e.cause ?? e).slice(0, 80), ms: performance.now() - t } }
}
let same = 0, words = 0; const different = [], all = []
const list = Object.entries(who).flatMap(([name, h]) => jobs.map(j => ({ ...j, name, h })))
let next = 0
await Promise.all(Array.from({ length: 6 }, async () => { while (next < list.length) { const j = list[next++]; const [a, b] = await Promise.all([ask(node, j, j.h), ask(worker, j, j.h)])
  all.push({ ...j, a, b })
  if (a.status === b.status && a.type === b.type && a.to === b.to) { same++; if (a.shape !== b.shape) words++ } else different.push(`${j.method} ${j.path} (${j.name})\n      Node ${a.status} ${a.type} ${a.to} ${a.shape}\n      Cloudflare ${b.status} ${b.type} ${b.to} ${b.shape}`) } }))
console.log(`${files.length} route files, ${jobs.length} method and address pairs, asked ${list.length} times on each`)
console.log(`${same} the same (${words} of those with different words inside), ${different.length} different`)
for (const d of different.sort()) console.log('  ' + d)
const code = {}; for (const r of all) code[r.b.status] = (code[r.b.status] ?? 0) + 1; console.log('Cloudflare answers by status', JSON.stringify(code)); const nodeCode = {}; for (const r of all) nodeCode[r.a.status] = (nodeCode[r.a.status] ?? 0) + 1; console.log('Node answers by status      ', JSON.stringify(nodeCode))
writeFileSync('routes-result.json', JSON.stringify(all.map(({ h, ...r }) => r)))
