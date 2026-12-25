import { setFlagsFromString } from 'node:v8'
import { runInNewContext } from 'node:vm'

/**
 * The most file data this process held at once while `work` ran, in MB. It clears the
 * garbage before each look: data that is done with but not cleared yet isn't held, and on
 * a quick machine that alone read as 105 MB (GitHub, Dec 25, 2026).
 */
export async function mostHeld(work) {
  setFlagsFromString('--expose-gc')
  const clear = runInNewContext('gc')
  clear()
  const before = process.memoryUsage().arrayBuffers
  let most = 0
  const look = setInterval(() => { clear(); most = Math.max(most, process.memoryUsage().arrayBuffers - before) }, 20)
  try { await work() } finally { clearInterval(look) }
  return Math.round(most / 1024 / 1024)
}
