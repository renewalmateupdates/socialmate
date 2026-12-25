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

type Turn = { sending: boolean; over: boolean; starting?: () => Promise<void> }
const turns = new AsyncLocalStorage<Turn>()

const tooSlow = (platform: string) => new RetryablePublishError(`${platform} took too long to answer, so this was not sent.`)

/**
 * A form, as one body that is read only as fast as it is sent. Fetch reads the
 * files in a FormData as fast as the disk gives them, however slowly the other
 * side takes them, so a 50 MB video sat in memory whole. The layout is the
 * standard's (RFC 7578), line endings and quotes included.
 */
export function formBody(form: FormData): Blob {
  const boundary = `socialmate${crypto.randomUUID().replace(/-/g, '')}`
  const lines = (s: string) => s.replace(/\r\n|\r|\n/g, '\r\n')
  const quoted = (s: string) => s.replace(/\r/g, '%0D').replace(/\n/g, '%0A').replace(/"/g, '%22')
  const parts: BlobPart[] = []
  form.forEach((value, name) => {
    const head = `--${boundary}\r\nContent-Disposition: form-data; name="${quoted(lines(name))}"`
    if (typeof value === 'string') parts.push(`${head}\r\n\r\n${lines(value)}\r\n`)
    else parts.push(`${head}; filename="${quoted(value.name)}"\r\nContent-Type: ${value.type || 'application/octet-stream'}\r\n\r\n`, value, '\r\n')
  })
  return new Blob([...parts, `--${boundary}--\r\n`], { type: `multipart/form-data; boundary=${boundary}` })
}

/**
 * For a request that sends a file. Fetch also keeps a copy of all it sends in case
 * it is redirected and has to send it again. Its standard drops the copy for a
 * request that refuses redirects and has no window, and none of these services
 * answers an upload with a redirect.
 */
export const WITHOUT_A_COPY = { redirect: 'error', window: null } as const

/** The whole answer, read inside the limit: a body that stops halfway is no answer either. */
async function answerFrom(url: string, init: RequestInit, ms: number): Promise<Response> {
  const body = init.body instanceof FormData ? formBody(init.body) : init.body
  const res = await fetch(url, { ...init, body, ...(body instanceof Blob ? WITHOUT_A_COPY : {}), signal: AbortSignal.timeout(ms) })
  const answer = await res.arrayBuffer()
  return new Response(answer.byteLength ? answer : null, { status: res.status, headers: res.headers })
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
  // Written down before it leaves: if this server dies in the next second, whoever
  // picks the post up knows it may be out there already (lib/publish/claim.ts).
  if (turn && !turn.sending && !turn.over) await turn.starting?.()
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

/** Runs one platform's publish and answers for it when its time is up. `starting` runs right before the post itself leaves. */
export async function withinLimit<T>(platform: string, work: () => Promise<T>, ms = PLATFORM_LIMIT_MS, starting?: () => Promise<void>): Promise<T> {
  const turn: Turn = { sending: false, over: false, starting }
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
