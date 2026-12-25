/**
 * Keeps whatever stands in front of the server from handing out old pages.
 *
 * Next.js sends a finished page with "s-maxage=31536000": keep this for a year. Vercel takes
 * that line for itself, forgets what it kept on every update, and tells visitors to ask again.
 * Another host's cache obeys it, and hands out pages of the last version whose scripts are
 * gone. So a page leaves here with the line Vercel sends.
 */
export const ASK_AGAIN = 'public, max-age=0, must-revalidate'

/** Only Next's own line starts this way. A route of ours that wants to be kept says "public" first. */
export function neverKeepPages(res) {
  const { writeHead } = res
  res.writeHead = function (...args) {
    if (String(res.getHeader('cache-control')).startsWith('s-maxage')) res.setHeader('cache-control', ASK_AGAIN)
    return writeHead.apply(this, args)
  }
}
