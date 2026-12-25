// Serves a made-up file of any size, and says how much was sent to it.
import http from 'node:http'
http.createServer((q, a) => {
  const u = new URL(q.url, 'http://x')
  if (u.pathname === '/up') { let got = 0; q.on('data', d => { got += d.length }); q.on('end', () => { a.writeHead(200, { 'content-type': 'application/json' }); a.end(JSON.stringify({ got })) }); return }
  const size = Number(u.searchParams.get('mb')) * 1048576, piece = Buffer.alloc(262144, 7); a.writeHead(200, { 'content-length': size })
  let left = size; const go = () => { while (left > 0) { const n = Math.min(left, piece.length); left -= n; if (!a.write(piece.subarray(0, n))) return a.once('drain', go) } a.end() }; go()
}).listen(8099)
