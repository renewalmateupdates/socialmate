// Is the Cloudflare copy the same site? Asks the live site and the copy for every address it can find and compares what a
// visitor and a search engine get: status, where it forwards, type, title, canonical, words, and size of files.
// node trial/same-site.mjs https://live.example http://localhost:3000 [extra,paths]
const [live, copy, extra = ''] = process.argv.slice(2), site = new URL(live)
const words = h => h.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim()
const ask = async (base, path) => { const started = performance.now(); try { const r = await fetch(new URL(path, base), { redirect: 'manual', signal: AbortSignal.timeout(20000), headers: { 'user-agent': 'site-move-check', 'accept-encoding': 'gzip' } }); const b = Buffer.from(await r.arrayBuffer()); const type = (r.headers.get('content-type') ?? '').split(';')[0], h = type === 'text/html' ? b.toString() : ''
  return { status: r.status, to: (r.headers.get('location') ?? '').replace(/^https?:\/\/[^/]+/, ''), type, title: /<title[^>]*>([^<]*)/i.exec(h)?.[1] ?? '', canonical: /rel="canonical" href="([^"]+)/.exec(h)?.[1] ?? '', words: words(h), size: b.length, cache: r.headers.get('cache-control') ?? '', hsts: r.headers.get('strict-transport-security') ?? '', html: h, ms: performance.now() - started } } catch (e) { return { status: 0, type: String(e.cause ?? e).slice(0, 60), to: '', title: '', canonical: '', words: '', size: 0, html: '' } } }
const map = await (await fetch(new URL('/sitemap.xml', live))).text()
const todo = new Set(['/', '/robots.txt', '/sitemap.xml', '/llms.txt', '/this-page-does-not-exist', ...extra.split(',').filter(Boolean), ...[...map.matchAll(/<loc>([^<]+)/g)].map(m => new URL(m[1]).pathname)])
const seen = new Set(), bad = [], notes = {}, n = { same: 0, pages: 0, files: 0 }
const work = async () => { for (;;) { const path = [...todo].find(p => !seen.has(p)); if (!path) return; if (seen.size > 900) return; seen.add(path)
  const [a, b] = await Promise.all([ask(live, path), ask(copy, path)])
  for (const m of a.html.matchAll(/(?:href|src|poster)="(\/[^"#]*|https?:\/\/[^"#]+)"/g)) { try { const u = new URL(m[1].replace(/&amp;/g, '&'), live); if (u.host.replace(/^www\./, '') === site.host.replace(/^www\./, '') && !/^\/(_next\/(static|image)|_vercel)/.test(u.pathname) && !u.search) todo.add(u.pathname) } catch {} }
  const why = []
  if (a.status !== b.status && !(a.status >= 300 && a.status < 400 && b.status >= 300 && b.status < 400)) why.push(`status ${a.status} -> ${b.status}`)
  if (a.to !== b.to) why.push(`forwards to ${a.to || '-'} -> ${b.to || '-'}`)
  if (a.status === 200) { if (a.type !== b.type) why.push(`type ${a.type} -> ${b.type}`); if (a.title !== b.title) why.push(`title "${a.title}" -> "${b.title}"`); if (a.canonical !== b.canonical) why.push(`canonical ${a.canonical} -> ${b.canonical}`); if (a.type === 'text/html' && a.words !== b.words) { let i = 0; while (a.words[i] === b.words[i]) i++; why.push(`words differ at ${i}: "${a.words.slice(i, i + 50)}" -> "${b.words.slice(i, i + 50)}"`) } if (a.type !== 'text/html' && !/\.(xml|txt)$/.test(path) && a.size !== b.size) why.push(`size ${a.size} -> ${b.size}`) }
  a.type === 'text/html' ? n.pages++ : n.files++
  if (b.hsts !== a.hsts) notes[`https-only header "${a.hsts}" -> "${b.hsts}"`] = (notes[`https-only header "${a.hsts}" -> "${b.hsts}"`] ?? 0) + 1
  why.length ? bad.push(`${path}: ${why.join('; ')}`) : n.same++ } }
await Promise.all(Array.from({ length: 6 }, async (_, i) => { await new Promise(r => setTimeout(r, i * 400)); for (let k = 0; k < 4; k++) { await work(); await new Promise(r => setTimeout(r, 300)) } }))
console.log(`${site.host}: ${seen.size} addresses (${n.pages} pages, ${n.files} files): ${n.same} the same, ${bad.length} different`)
for (const l of bad.slice(0, 40)) console.log('  ' + l.slice(0, 260)); for (const [k, v] of Object.entries(notes)) console.log(`  note: ${k} on ${v}`)
