/**
 * The day 1 nudge, sent about 20 hours after signup to anyone who has not
 * scheduled or published anything (onboardingSequence in lib/inngest.ts).
 *
 * Until Dec 14, 2026 it said "write your first post" and linked to Compose for
 * everyone. Most people it reached had connected nothing, and Compose can't
 * post anywhere until something is connected. Now it names the step each
 * person is actually on:
 *
 *   - nothing connected: connect one account, on the platform they came for
 *     (Video Studio for a TikTok lead, which shows TikTok's connect screen)
 *   - connected, nothing posted: the first post, in Studio for TikTok-only
 *     accounts and in Compose for everyone else
 *   - their post was refused: what the platform said, and where to fix it. Until
 *     Dec 29, 2026 they were told their first post was waiting to be written
 *
 * Pure, so scripts/test-day1-nudge.mjs can hold it.
 */

export type Day1Facts = {
  /** Platforms the account has connected (connected_accounts.platform). */
  connected: string[]
  /** The platform of their latest connect_clicked, if any. */
  clickedPlatform?: string | null
  /** Whether they first landed on a TikTok page. */
  tiktokLead?: boolean
  /** Their latest post that failed, when nothing has gone out: the platform and what it said. */
  refused?: { platform: string; reason?: string | null } | null
}

export type Day1Nudge = {
  step: 'connect' | 'post' | 'fix'
  path: string
  title: string
  message: string
  subject: string
  headline: string
  body: string
  cta: string
}

const NAMES: Record<string, string> = {
  tiktok: 'TikTok', youtube: 'YouTube', bluesky: 'Bluesky', mastodon: 'Mastodon', discord: 'Discord',
  telegram: 'Telegram', linkedin: 'LinkedIn', twitter: 'X',
}

export function platformName(p: string | null | undefined): string | null {
  return p ? NAMES[p] ?? null : null
}

export function day1Nudge(f: Day1Facts): Day1Nudge {
  if (f.connected.length === 0) {
    const wanted = f.clickedPlatform && NAMES[f.clickedPlatform] ? f.clickedPlatform : f.tiktokLead ? 'tiktok' : null
    const name = platformName(wanted)
    const path = wanted === 'tiktok' ? '/tiktok/studio?from=day1' : '/accounts?from=day1'
    return {
      step: 'connect',
      path,
      title: name ? `Connect ${name} to start posting` : 'Connect your first account',
      message: name
        ? `Nothing can go out until ${name} is connected. It takes about a minute.`
        : 'Nothing can go out until an account is connected. Pick one; it takes about a minute.',
      subject: name ? `One step left: connect ${name}` : 'One step left: connect an account',
      headline: name ? `Connect ${name} and you are ready to post.` : 'Connect one account and you are ready to post.',
      body: name
        ? `You signed up yesterday, but ${name} is not connected yet, so nothing can go out. Connecting takes about a minute, and then you can post or schedule right away.`
        : 'You signed up yesterday, but no account is connected yet, so nothing can go out. Pick the one platform you use most. Connecting takes about a minute, and then you can post or schedule right away.',
      cta: name ? `Connect ${name} →` : 'Connect an account →',
    }
  }
  if (f.refused) {
    const name = platformName(f.refused.platform)
    const path = f.refused.platform === 'tiktok' ? '/tiktok/studio?from=day1' : '/queue?from=day1'
    const reason = f.refused.reason?.trim()
    return {
      step: 'fix',
      path,
      title: name ? `${name} didn't take your first post` : 'Your first post did not go out',
      message: `${reason || 'The post is saved with the reason it was refused.'} Fix that, then ${f.refused.platform === 'tiktok' ? 'post it again' : 'press Retry on the post'}.`,
      subject: name ? `${name} didn't take your first post` : 'Your first post did not go out',
      headline: 'Your first post is written. One thing stopped it.',
      body: f.refused.platform === 'tiktok'
        ? 'TikTok refused the video. The reason is in your SocialMate notifications. Fix that, then post it again from Video Studio. If you get stuck, reply to this email and I will help.'
        : `${name ?? 'The platform'} refused the post, and the reason is next to it in your Queue. Fix that, then press Retry. You don't have to write it again. If you get stuck, reply to this email and I will help.`,
      cta: f.refused.platform === 'tiktok' ? 'Open Video Studio →' : 'See what stopped it →',
    }
  }
  const tiktokOnly = f.connected.every(p => p === 'tiktok')
  return {
    step: 'post',
    path: tiktokOnly ? '/tiktok/studio?from=day1' : '/compose?from=day1',
    title: 'Your first post is waiting',
    message: tiktokOnly
      ? 'TikTok is connected. Pick a video and post it, or plan the caption and time now and add the video later.'
      : 'Your account is connected. Write one post and schedule it; it takes less than a minute.',
    subject: tiktokOnly ? 'Your TikTok is connected. Post the first one.' : 'One post. That\'s all it takes.',
    headline: tiktokOnly ? 'TikTok is connected. Your first video is one step away.' : 'Your first post is one click away.',
    body: tiktokOnly
      ? 'Pick a video and post it now, schedule it, or send it to your TikTok drafts. No video ready? Plan the caption and the time now and add the video later.'
      : 'Your account is connected, so the hard part is done. Write one post and schedule it. It doesn\'t have to be perfect; it just has to be out there.',
    cta: tiktokOnly ? 'Open Video Studio →' : 'Write my first post →',
  }
}
