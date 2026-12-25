/**
 * Where the dashboard tour's card goes: by what it points at, and always whole
 * on the screen. It used to start at the button's own left edge, so on a phone
 * it hung 72 px off the side and on a laptop "Next" was cut off (Dec 25, 2026).
 *
 * No imports, so scripts/test-dashboard-tour.mjs can load it on its own.
 */
export type Box = { top: number; left: number; width: number; height: number }

/** The card is this wide, and never taller. */
export const TOUR_CARD = { width: 288, height: 290 }
export const TOUR_EDGE = 16
const GAP = 12

export function placeTourCard(at: Box, screen: { width: number; height: number }): { left: number; top?: number; bottom?: number } {
  const left = Math.max(TOUR_EDGE, Math.min(at.left, screen.width - TOUR_CARD.width - TOUR_EDGE))
  const under = Math.max(TOUR_EDGE, at.top + at.height + GAP)
  if (under + TOUR_CARD.height + TOUR_EDGE <= screen.height) return { left, top: under }
  // No room under it: over it, or at the bottom of the screen when there is no room there either.
  const over = Math.max(TOUR_EDGE, screen.height - at.top + GAP)
  return { left, bottom: over + TOUR_CARD.height + TOUR_EDGE <= screen.height ? over : TOUR_EDGE }
}
