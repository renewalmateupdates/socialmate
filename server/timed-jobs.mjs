/**
 * The daily jobs, on a server that isn't Vercel.
 *
 * Vercel calls the routes listed in vercel.json on a timer. Anywhere else nobody
 * does, so the server calls itself. The list stays in vercel.json, so both hosts
 * read the same one. Off until RUN_TIMED_JOBS=1: a trial copy running beside the
 * live site must not run every job a second time.
 *
 * Times are UTC, as Vercel's are.
 */
const LIMITS = [[0, 59], [0, 23], [1, 31], [1, 12], [0, 7]]
const MINUTE = 60_000
/** After a stall longer than this, the missed minutes are let go: a daily job hours late is worse than skipped. */
const CATCH_UP_MINUTES = 60

/** One part of a schedule (a number, a list, a range, a star, or any of those with a step) as the numbers it stands for. */
function numbers(field, [low, high]) {
  const out = new Set()
  for (const part of field.split(',')) {
    const found = /^(?:\*|(\d+)(?:-(\d+))?)(?:\/(\d+))?$/.exec(part)
    if (!found) throw new Error(`Can't read "${field}" in a schedule`)
    const step = found[3] === undefined ? 1 : Number(found[3])
    const from = found[1] === undefined ? low : Number(found[1])
    const to = found[2] !== undefined ? Number(found[2]) : found[1] === undefined || found[3] !== undefined ? high : from
    if (step < 1 || from < low || to > high || from > to) throw new Error(`"${field}" is out of range in a schedule`)
    for (let n = from; n <= to; n += step) out.add(n)
  }
  return out
}

/** Reads a schedule once, and answers whether it falls on a given minute. */
export function readSchedule(expression) {
  const fields = expression.trim().split(/\s+/)
  if (fields.length !== 5) throw new Error(`"${expression}" is not a five-part schedule`)
  const [minute, hour, day, month, weekday] = fields.map((field, i) => numbers(field, LIMITS[i]))
  if (weekday.has(7)) weekday.add(0) // 0 and 7 are both Sunday
  // The usual rule: with both a day of the month and a weekday named, either one counts.
  const either = fields[2] !== '*' && fields[4] !== '*'
  return at => {
    const d = new Date(at)
    if (!minute.has(d.getUTCMinutes()) || !hour.has(d.getUTCHours()) || !month.has(d.getUTCMonth() + 1)) return false
    const byDay = day.has(d.getUTCDate()), byWeekday = weekday.has(d.getUTCDay())
    return either ? byDay || byWeekday : byDay && byWeekday
  }
}

/** The jobs due in the minutes after `from`, up to and including `to`. Each at most once. */
export function dueBetween(jobs, from, to) {
  const last = Math.floor(to / MINUTE)
  const first = Math.max(Math.floor(from / MINUTE) + 1, last - CATCH_UP_MINUTES + 1)
  const due = []
  for (const job of jobs) {
    for (let m = first; m <= last; m++) if (job.falls(m * MINUTE)) { due.push(job); break }
  }
  return due
}

/**
 * Starts the timer. `call` runs one job and may take as long as it likes: the
 * clock doesn't wait for it. Returns a function that stops the timer.
 */
export function startTimedJobs({ crons, call, now = Date.now, log = console }) {
  const jobs = crons.map(({ path, schedule }) => ({ path, falls: readSchedule(schedule) }))
  let checked = now()
  let timer
  const tick = () => {
    const at = now()
    for (const job of dueBetween(jobs, checked, at)) {
      Promise.resolve().then(() => call(job.path)).then(
        status => log.info(`[timed-jobs] ${job.path} answered ${status}`),
        err => log.error(`[timed-jobs] ${job.path} did not run: ${err instanceof Error ? err.message : err}`),
      )
    }
    checked = Math.max(checked, at)
    schedule()
  }
  const schedule = () => { timer = setTimeout(tick, MINUTE - (now() % MINUTE) + 250) }
  schedule()
  log.info(`[timed-jobs] ${jobs.length} jobs on the timer`)
  return () => clearTimeout(timer)
}
