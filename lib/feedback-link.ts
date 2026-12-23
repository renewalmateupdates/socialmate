/**
 * Lets a page put feedback in its own layout instead of floating it.
 *
 * The round feedback button floats over the bottom right corner. In Video Studio
 * it sat on "Next: caption and post" (Nov 19, 2026), was lifted above it, and
 * then covered the end of the trim strip and the edge of "Post to TikTok" on a
 * phone, and "Schedule" on a laptop (Dec 22, 2026). No corner there is free.
 *
 * The button hides only while a <FeedbackLink /> is on the page, so it can't
 * disappear without the link there to replace it.
 */
const subscribers = new Set<() => void>()
let links = 0
let opener: (() => void) | null = null
let waiting = false

const changed = () => subscribers.forEach(fn => fn())

export function subscribeFeedbackLinks(fn: () => void): () => void {
  subscribers.add(fn)
  return () => { subscribers.delete(fn) }
}

export const hasFeedbackLink = () => links > 0

/** Called by the link while it is on the page; returns its cleanup. */
export function addFeedbackLink(): () => void {
  links++
  changed()
  let removed = false
  return () => {
    if (removed) return
    removed = true
    links--
    changed()
  }
}

/** The widget says how to open its box. A press that came before it loaded opens it now. */
export function onOpenFeedback(open: () => void): () => void {
  opener = open
  if (waiting) {
    waiting = false
    open()
  }
  return () => { if (opener === open) opener = null }
}

export function openFeedback() {
  if (opener) opener()
  else waiting = true
}
