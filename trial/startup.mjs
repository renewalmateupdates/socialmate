// Adds up a startup profile: Cloudflare gives a Worker one second to load its code.
import { readFileSync } from 'node:fs'
const p = JSON.parse(readFileSync(process.argv[2], 'utf8')), idle = new Set(p.nodes.filter(n => /^\((idle|program|root)\)$/.test(n.callFrame.functionName)).map(n => n.id))
let on = 0; p.samples.forEach((id, i) => { if (!idle.has(id)) on += p.timeDeltas[i] })
console.log(`startup: ${(on / 1000).toFixed(0)} ms of processor over ${((p.endTime - p.startTime) / 1000).toFixed(0)} ms`)
