/**
 * Starts SocialMate on a server that isn't Vercel (docs/RUN_ANYWHERE.md).
 *
 * Vercel does four things for us that a plain server doesn't, so this does them:
 *   1. It tells the code its real address. Next's own start script would say
 *      http://0.0.0.0:3000, and every sign-in link and account connection that
 *      sends someone back to "this site" would send them there.
 *   2. It runs the daily jobs in vercel.json (timed-jobs.mjs).
 *   3. It refuses bodies over 4.5 MB (body-limit.mjs).
 *   4. It lets work in progress finish before an old version stops, so a post
 *      being published during an update still goes out.
 *   5. It replaces a server that has stopped answering (self-watch.mjs).
 */
import { createServer } from 'node:http'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { refuseLargeBody } from './body-limit.mjs'
import { watchMyself } from './self-watch.mjs'
import { startTimedJobs } from './timed-jobs.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(root)
process.env.NODE_ENV = 'production'
const require = createRequire(join(root, 'package.json'))

/** How long an old version may keep working once it is told to stop. Longer than any publish. */
const FINISH_MS = 110_000

const port = Number(process.env.PORT) || 3000
const site = new URL(process.env.NEXT_PUBLIC_APP_URL || 'https://socialmate.studio')

// The trimmed build has no next.config.ts beside it. Next looks for its settings here instead.
const built = join(root, '.next', 'required-server-files.json')
if (existsSync(built)) process.env.__NEXT_PRIVATE_STANDALONE_CONFIG = JSON.stringify(JSON.parse(readFileSync(built, 'utf8')).config)

const next = require('next')
const app = next({
  dev: false,
  dir: root,
  hostname: site.hostname,
  port: Number(site.port) || (site.protocol === 'https:' ? 443 : 80),
})
await app.prepare()
const answer = app.getRequestHandler()

const server = createServer((req, res) => {
  if (refuseLargeBody(req, res)) return
  // The proxy in front speaks https to the visitor. Without its note, assume the site's own.
  req.headers['x-forwarded-proto'] ??= site.protocol.slice(0, -1)
  answer(req, res).catch(err => {
    console.error('[server] a request failed:', err)
    if (!res.headersSent) res.writeHead(500)
    res.end()
  })
})
// Longer than the proxy in front keeps a connection, so it is never the one hung up on.
server.keepAliveTimeout = 75_000
server.requestTimeout = 0

let stopTimer = () => {}, stopWatching = () => {}
server.listen(port, '0.0.0.0', () => {
  console.info(`[server] ${site.origin} is running on port ${port}`)
  stopWatching = watchMyself(`http://127.0.0.1:${port}/api/up`)
  if (process.env.RUN_TIMED_JOBS !== '1') return
  if (!process.env.CRON_SECRET) {
    console.error('[timed-jobs] CRON_SECRET is not set, so the daily jobs are off')
    return
  }
  const { crons } = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8'))
  stopTimer = startTimedJobs({
    crons,
    call: async path => (await fetch(`http://127.0.0.1:${port}${path}`, { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } })).status,
  })
})

let stopping = false
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => {
    if (stopping) return
    stopping = true
    stopTimer()
    stopWatching()
    console.info('[server] stopping: finishing what is in progress')
    setTimeout(() => process.exit(0), FINISH_MS).unref()
    server.close(async () => {
      await app.close().catch(err => console.error('[server] did not close cleanly:', err))
      process.exit(0)
    })
    server.closeIdleConnections()
  })
}
