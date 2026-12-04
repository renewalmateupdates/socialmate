/**
 * Who may post to X. Safe to import in the browser.
 *
 * X bills SocialMate for every post made through its API, so the free plan has
 * no monthly X allowance. A Free account can still post there with an X Booster
 * pack, which /pricing sells without a subscription. Until Dec 4, 2026 the
 * publisher spent a pack but Compose, campaigns and go-live alerts never let
 * Free choose X, so a pack bought on Free could not be used.
 */
export function canPostToX(plan: string, boosterBalance: number | null | undefined): boolean {
  return plan !== 'free' || (boosterBalance ?? 0) > 0
}

export const X_NEEDS_PRO_OR_BOOSTER = 'Posting to X needs Pro or an X Booster pack.'

/** Where a refusal sends someone to get a pack. */
export const X_BOOSTER_HREF = '/settings?tab=Plan#x-booster'
