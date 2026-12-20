// When the pull request #1,000 notes stop showing (the Dashboard note and the
// homepage badge). Four weeks after it shipped; nothing to undo afterwards.
export const MILESTONE_1000_ENDS = '2027-01-19T05:00:00Z'

export function milestone1000Live(now = new Date()): boolean {
  return now.getTime() < Date.parse(MILESTONE_1000_ENDS)
}
