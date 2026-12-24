import { platformDisplayName } from '@/lib/connected-platforms'

/** One line for each platform that said no, naming it once. Used by the notices, the emails and the Queue. */
export function reasonLines(errors: Record<string, string>): string[] {
  return Object.entries(errors).map(([platform, reason]) => {
    const name = platformDisplayName(platform)
    return new RegExp(`\\b${name}\\b`).test(reason) ? reason : `${name}: ${reason}`
  })
}
