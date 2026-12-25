// Taking a snapshot makes the runtime throw away what nothing uses, so the second number is what is really held.
// How much memory the code itself holds inside one isolate. Cloudflare ends an isolate at 128 MB, on every plan.
const label = process.argv[2] ?? 'now', port = process.argv[3] ?? '9229'
setTimeout(() => { console.log(`${label}: the inspector gave no answer in 40 s`); process.exit(0) }, 40_000).unref()
const mb = b => (b / 1048576).toFixed(0)
const list = await (await fetch(`http://127.0.0.1:${port}/json`, { signal: AbortSignal.timeout(8000) })).json().catch(e => { console.log(label, String(e)); return [] })
for (const t of list) {
  const url = t.webSocketDebuggerUrl.replace(/^(?!ws)/, 'ws://')
  const ws = new WebSocket(url, { headers: { origin: 'http://localhost', 'user-agent': 'Chrome' } })
  const opened = await Promise.race([new Promise(r => { ws.onopen = () => r(true); ws.onerror = () => r(false) }), new Promise(r => setTimeout(() => r(false), 8000))])
  if (!opened) { console.log(`${label}: could not open ${url}`); continue }
  let n = 0
  const call = (method, wait = 8000) => new Promise(r => { const id = ++n; const on = e => { const m = JSON.parse(e.data); if (m.id === id) { ws.removeEventListener('message', on); r(m.result ?? { error: m.error }) } }; ws.addEventListener('message', on); ws.send(JSON.stringify({ id, method, params: {} })); setTimeout(() => r({ error: 'no answer' }), wait) })
  const before = await call('Runtime.getHeapUsage'), _ = await call('HeapProfiler.enable'), tidy = await call('HeapProfiler.takeHeapSnapshot', 25000), after = await call('Runtime.getHeapUsage')
  console.log(`${label}: ${t.title ?? t.id}: ${mb(before.usedSize)} MB used, ${mb(after.usedSize)} MB after tidying${tidy.error ? ' (could not tidy)' : ''}, ${mb(after.totalSize)} MB held, ${mb(after.embedderHeapUsedSize ?? 0)} + ${mb(after.backingStorageSize ?? 0)} MB outside`)
}
process.exit(0)
