// How much memory the code itself holds inside one isolate. Cloudflare ends an isolate at 128 MB, on every plan.
const label = process.argv[2] ?? 'now'
const list = await (await fetch('http://127.0.0.1:9229/json')).json()
for (const t of list) {
  const url = t.webSocketDebuggerUrl; const ws = new WebSocket(url.startsWith('ws') ? url : `ws://${url}`, { headers: { origin: 'http://localhost', 'user-agent': 'Chrome' } })
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('no inspector at ' + url)) })
  let n = 0; const call = (method, params = {}) => new Promise((r, j) => { const id = ++n; const on = e => { const m = JSON.parse(e.data); if (m.id === id) { ws.removeEventListener('message', on); r(m.result ?? m.error) } }; ws.addEventListener('message', on); ws.send(JSON.stringify({ id, method, params })); setTimeout(() => j(new Error(method + ' gave no answer')), 20000) })
  const before = await call('Runtime.getHeapUsage'); await call('HeapProfiler.collectGarbage').catch(() => {}); const after = await call('Runtime.getHeapUsage')
  const mb = b => (b / 1048576).toFixed(0)
  console.log(`${label}: ${t.title ?? t.id}: ${mb(before.usedSize)} MB used, ${mb(after.usedSize)} MB after tidying, ${mb(after.totalSize)} MB held, ${mb(after.embedderHeapUsedSize ?? 0)} + ${mb(after.backingStorageSize ?? 0)} MB outside`); ws.close()
}
