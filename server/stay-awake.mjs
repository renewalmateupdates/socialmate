/**
 * Keeps a host from putting the server to sleep between visitors.
 *
 * Railway's free plan puts a server to sleep once it has sent nothing for 5 to 10 minutes.
 * The next visitor then waits for it to start, and a post that is due can meet an error. A
 * server that keeps sending stays up (https://docs.railway.com/deployments/serverless), and
 * pays for it out of the month's free amount. So this asks for the site by its public
 * address, which also puts it in the log when the outside can't reach us.
 */
export function stayAwake(url, { every = 4 * 60_000, log = console, ask = fetch } = {}) {
  let up = true
  const timer = setInterval(async () => {
    const answers = await ask(url, { signal: AbortSignal.timeout(20_000) }).then(r => r.ok, () => false)
    if (answers && !up) log.info(`[stay-awake] ${url} answers again`)
    if (!answers && up) log.error(`[stay-awake] ${url} did not answer`)
    up = answers
  }, every)
  timer.unref()
  return () => clearInterval(timer)
}
