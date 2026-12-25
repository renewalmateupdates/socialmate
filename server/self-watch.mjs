/**
 * Ends the server when it stops answering itself, so the host starts it again.
 *
 * A host restarts a server that crashed. One that hangs keeps running and answers
 * nobody: Fly.io only stops sending it visitors, and with one machine that is the
 * whole site. This asks from a thread of its own, because the usual reason for no
 * answer is that the main one is stuck.
 *
 * Linux ignores a kill that process 1 sends itself, which is what a plain container
 * makes of the server. Fly.io starts it under a process of its own; docker needs --init.
 */
import { Worker } from 'node:worker_threads'

const watcher = `
  const { writeSync } = require('node:fs')
  const { url, every, patience } = require('node:worker_threads').workerData
  let missed = 0
  async function ask() {
    // Any answer will do, an error page included: something is still answering.
    try { await (await fetch(url, { signal: AbortSignal.timeout(Math.min(every, 10000)) })).arrayBuffer(); missed = 0 } catch { missed++ }
    if (missed < patience) return void setTimeout(ask, every)
    // Written straight out: console would wait for the thread that is stuck.
    writeSync(2, '[server] has not answered itself ' + missed + ' times in a row. Ending it, so the host starts it again.\\n')
    process.kill(process.pid, 'SIGKILL')
  }
  setTimeout(ask, every)`

/** Asks `url` twice a minute and gives up after four without an answer, which takes under three minutes. Returns a function that stops watching. */
export function watchMyself(url, { every = 30_000, patience = 4 } = {}) {
  if (process.pid === 1) console.warn('[server] is process 1, so it cannot end itself if it hangs. Start the container with --init.')
  // No flags of the server's: one that says how to read code would stop this from starting.
  const worker = new Worker(watcher, { eval: true, execArgv: [], workerData: { url, every, patience } })
  worker.on('error', err => console.error('[server] is not watching itself any more:', err.message))
  worker.unref()
  return () => worker.terminate()
}
