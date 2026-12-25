/**
 * The size limit Vercel put on every request, kept on any other server.
 *
 * Vercel refuses a request body over 4.5 MB before our code runs, so no route
 * checks for itself. Without that limit one large upload would fill a small
 * server's memory and stop the site for everyone. Videos never come through here:
 * the browser sends them straight to storage.
 */
export const MAX_BODY_BYTES = 4.5 * 1024 * 1024

/**
 * Refuses the request when it says it is too large, and cuts it off when it turns
 * out to be. Returns true when it has already answered.
 */
export function refuseLargeBody(req, res, max = MAX_BODY_BYTES) {
  const said = Number(req.headers['content-length'])
  if (said > max) {
    res.writeHead(413, { 'content-type': 'application/json', connection: 'close' })
    res.end(JSON.stringify({ error: 'That is too large to send.' }))
    req.resume()
    return true
  }
  // No length given, so count what arrives. Node hands each piece to push().
  if (!Number.isFinite(said) && req.method !== 'GET' && req.method !== 'HEAD') {
    let got = 0
    const push = req.push
    req.push = function (piece, encoding) {
      got += piece ? piece.length : 0
      if (got > max) {
        req.destroy()
        return false
      }
      return push.call(this, piece, encoding)
    }
  }
  return false
}
