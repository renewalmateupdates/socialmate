import { createWriteStream, openAsBlob } from 'node:fs'
import { stat, rm } from 'node:fs/promises'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
const from = mb => fetch(`http://127.0.0.1:8099/file?mb=${mb}`)
export default { async fetch(req) {
  const u = new URL(req.url), mb = Number(u.searchParams.get('mb') ?? 50)
  try {
    const r = await from(mb)
    if (u.pathname === '/stream') { const up = await fetch('http://127.0.0.1:8099/up', { method: 'POST', body: r.body, headers: { 'content-length': r.headers.get('content-length') } }); return Response.json({ way: 'passed straight through', ...(await up.json()) }) }
    const path = `/tmp/${crypto.randomUUID()}`
    await pipeline(Readable.fromWeb(r.body), createWriteStream(path))
    const size = (await stat(path)).size, blob = await openAsBlob(path, { type: 'video/mp4' })
    const up = await fetch('http://127.0.0.1:8099/up', { method: 'POST', body: blob }); const got = await up.json(); await rm(path)
    return Response.json({ way: 'saved to /tmp first', size, ...got })
  } catch (e) { return Response.json({ error: String(e), where: String(e.stack).split('\n').slice(0, 4) }, { status: 500 }) }
} }
