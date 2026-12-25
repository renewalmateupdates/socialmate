/**
 * Makes a running server hang, to see it replaced (.github/workflows/runs-anywhere.yml).
 * It goes in through Node's debugger, which `kill -USR1` opens on that machine alone.
 */
const [{ webSocketDebuggerUrl }] = await (await fetch('http://127.0.0.1:9229/json/list')).json()
const socket = new WebSocket(webSocketDebuggerUrl)
await new Promise((ready, failed) => { socket.onopen = ready; socket.onerror = () => failed(new Error('the debugger did not answer')) })
socket.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: 'setTimeout(() => { for (;;); }, 100)' } }))
await new Promise(done => { socket.onmessage = done })
console.log('It hangs now.')
process.exit(0)
