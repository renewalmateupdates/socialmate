import { AsyncLocalStorage } from 'node:async_hooks'
import { RetryablePublishError, UnconfirmedPublishError } from './retry'

/**
 * Every call a publish makes to a platform, with a time limit (Dec 24, 2026).
 *
 * None had one, so a platform that never answered held the publish until the
 * server stopped it at 60 seconds: after some platforms had the post, and before
 * anything was written down about any of them.
 *
 *   call()  a sign-in, an upload, a status check. Nobody can see anything yet,
 *           so no answer means "try again later".
 *   send()  the one call that makes the post public. No answer means we can't
 *           know whether it went out, so it is never repeated by itself.
 */

const CALL_MS = 25_000
/** Longer: a video goes up inside this call on some platforms, and waiting is how we find out. */
const SEND_MS = 45_000

/** One platform's share of a publish. The scheduled job waiting on the route stops at 60 seconds. */
export const PLATFORM_LIMIT_MS = 50_000

type Turn = { sending: boolean; over: boolean }
const turns = new AsyncLocalStorage<Turn>()

const tooSlow = (platform: string) => new RetryablePublishError(`${platform} took too long to answer, so this was not sent.`)

/** The whole answer, read inside the limit: a body that stops halfway is no answer either. */
async function answerFrom(url: string, init: RequestInit, ms: number): Promise<Response> {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(ms) })
  const body = await res.arrayBuffer()
  return new Response(body.byteLength ? body : null, { status: res.status, headers: res.headers })
}

const codeOf = (err: unknown) => (err as { cause?: { code?: string } } | null)?.cause?.code ?? ''
const nameOf = (err: unknown) => (err instanceof Error ? err.name : 'error')

export async function call(platform: string, url: string, init: RequestInit = {}, ms = CALL_MS): Promise<Response> {
  try {
    return await answerFrom(url, init, ms)
  } catch (err) {
    console.warn(`[publish] ${platform} did not answer (${nameOf(err)} ${codeOf(err)})`)
    throw tooSlow(platform)
  }
}

/** The connection was never made, so nothing can have arrived. */
const NEVER_LEFT = new Set(['ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN', 'UND_ERR_CONNECT_TIMEOUT'])

export async function send(platform: string, url: string, init: RequestInit = {}, ms = SEND_MS): Promise<Response> {
  const turn = turns.getStore()
  // Its time ran out while it was still uploading, and the person has been told
  // it was not sent. So it isn't.
  if (turn?.over) throw tooSlow(platform)
  if (turn) turn.sending = true
  let res: Response
  try {
    res = await answerFrom(url, init, ms)
  } catch (err) {
    console.warn(`[publish] ${platform} did not confirm a post (${nameOf(err)} ${codeOf(err)})`)
    throw NEVER_LEFT.has(codeOf(err)) ? tooSlow(platform) : new UnconfirmedPublishError(platform)
  }
  // The platform's own front door gave up waiting for the platform.
  if (res.status === 504) throw new UnconfirmedPublishError(platform)
  return res
}

/** Runs one platform's publish and answers for it when its time is up. */
export async function withinLimit<T>(platform: string, work: () => Promise<T>, ms = PLATFORM_LIMIT_MS): Promise<T> {
  const turn: Turn = { sending: false, over: false }
  let timer: ReturnType<typeof setTimeout> | undefined
  const limit = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      turn.over = true
      reject(turn.sending ? new UnconfirmedPublishError(platform) : tooSlow(platform))
    }, ms)
  })
  try {
    return await Promise.race([turns.run(turn, work), limit])
  } finally {
    clearTimeout(timer)
  }
}
