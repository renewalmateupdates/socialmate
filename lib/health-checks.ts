// The environment variables each feature needs, and how /api/admin/health reads
// them. No imports on purpose: scripts/test-health-checks.mjs runs this file on
// its own, and the route passes in what it needs (which variables are set, which
// platforms declined SocialMate).

export type Check = {
  feature: string
  vars: string[]
  /** true when any ONE of `vars` is enough (a fallback chain) */
  anyOf?: boolean
  /** what silently stops working when it is missing */
  breaks: string
}

export const CHECKS: Check[] = [
  // ── core: the app does not run at all without these ──────────────────────
  { feature: 'Supabase',        vars: ['NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY'], breaks: 'everything' },
  { feature: 'App URL',         vars: ['NEXT_PUBLIC_APP_URL'], breaks: 'every OAuth callback and email link' },
  { feature: 'Stripe',          vars: ['STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET'], breaks: 'checkout and every plan change' },
  { feature: 'Resend',          vars: ['RESEND_API_KEY'], breaks: 'all outbound email' },
  { feature: 'Cron auth',       vars: ['CRON_SECRET'], breaks: 'internal routes reject Inngest' },

  // ── the ones that fail silently, which is why this endpoint exists ───────
  { feature: 'AI (Gemini)',     vars: ['GEMINI_API_KEY', 'GOOGLE_AI_API_KEY', 'GOOGLE_GENERATIVE_AI_API_KEY'], anyOf: true, breaks: 'all 15+ AI tools, SOMA, and the agents' },
  { feature: 'Push notifications', vars: ['NEXT_PUBLIC_VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY'], breaks: 'the subscribe button silently does nothing' },
  { feature: 'Unsplash',        vars: ['UNSPLASH_ACCESS_KEY'], breaks: 'SOMA posts generate without images' },
  { feature: 'HERMES prospects', vars: ['HUNTER_API_KEY'], breaks: 'the email finder returns nothing' },
  { feature: 'Shop orders (Shopify)', vars: ['SHOPIFY_WEBHOOK_SECRET'], breaks: 'shop orders never reach /admin/hq, so 25% of merch profit can not be worked out' },
  { feature: 'Merch (Printify)', vars: ['PRINTIFY_API_KEY', 'PRINTIFY_SHOP_ID'], breaks: 'orders are never fulfilled' },

  // ── per-platform publishing: each one dies alone and quietly ─────────────
  { feature: 'X / Twitter',     vars: ['TWITTER_CLIENT_ID', 'TWITTER_CLIENT_SECRET'], breaks: 'X connect and posting' },
  { feature: 'TikTok',          vars: ['TIKTOK_CLIENT_KEY', 'TIKTOK_CLIENT_SECRET'], breaks: 'TikTok connect and posting' },
  { feature: 'LinkedIn',        vars: ['LINKEDIN_CLIENT_ID', 'LINKEDIN_CLIENT_SECRET'], breaks: 'LinkedIn connect and posting' },
  { feature: 'Discord',         vars: ['DISCORD_CLIENT_ID', 'DISCORD_CLIENT_SECRET', 'DISCORD_BOT_TOKEN'], breaks: 'Discord connect and posting' },
  { feature: 'Twitch clips',    vars: ['TWITCH_CLIENT_ID', 'TWITCH_CLIENT_SECRET'], breaks: 'Clips Studio Twitch tab' },
  { feature: 'YouTube',         vars: ['YOUTUBE_CLIENT_ID', 'YOUTUBE_CLIENT_SECRET'], breaks: 'YouTube connect' },
  { feature: 'Pinterest',       vars: ['PINTEREST_CLIENT_ID', 'PINTEREST_CLIENT_SECRET'], breaks: 'Pinterest connect' },

  { feature: 'Inngest',         vars: ['INNGEST_EVENT_KEY', 'INNGEST_SIGNING_KEY'], breaks: 'every scheduled post and cron' },
]

export type CheckResult = {
  feature: string
  ok: boolean
  /** the variables that are not set (empty for a fallback chain that has one) */
  missing: string[]
  /** what silently stops working; only when something is actually broken */
  breaks?: string
  /** why a missing variable is fine: the platform declined SocialMate's application */
  expected?: string
}

/**
 * Reads every check against `isSet`.
 *
 * `broken` is what to act on. A platform that declined SocialMate (Pinterest,
 * from `DECLINED_PLATFORM_NAMES` in lib/site-facts.ts) has nothing to configure,
 * so its missing keys are listed with an `expected` note and are not broken.
 * Until Dec 1, 2026 Pinterest's row made `ok` false and `brokenCount` 1 on
 * every call, which is how a real missing key would have gone unseen: a check
 * that is always red teaches people to read past it. The match is on the
 * feature's name, so a row that is renamed starts alarming again rather than
 * hiding. `features` lists what is broken first.
 */
export function evaluateChecks(
  isSet: (name: string) => boolean,
  declined: readonly string[],
  checks: readonly Check[] = CHECKS,
): { broken: CheckResult[]; features: CheckResult[] } {
  const results: CheckResult[] = checks.map(c => {
    const missing = c.vars.filter(v => !isSet(v))
    const ok = c.anyOf ? missing.length < c.vars.length : missing.length === 0
    const result: CheckResult = {
      feature: c.feature,
      ok,
      // On an anyOf chain a partially-missing set is fine, so do not alarm about it.
      missing: ok && c.anyOf ? [] : missing,
    }
    if (!ok) {
      if (declined.includes(c.feature)) result.expected = `${c.feature} declined SocialMate's application, so there is nothing to set`
      else result.breaks = c.breaks
    }
    return result
  })
  const broken = results.filter(r => !r.ok && !r.expected)
  return { broken, features: [...broken, ...results.filter(r => r.ok || r.expected)] }
}
