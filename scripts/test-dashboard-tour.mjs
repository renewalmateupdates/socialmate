#!/usr/bin/env node
/**
 * The dashboard's tour card is whole on every screen, and never opens under the
 * quick guide (Dec 25, 2026). It started at the Compose button's left edge, so on
 * a phone the page was 447 px wide on a 375 px screen, and a new person's first
 * dashboard had both guides open at once.
 *
 *   node scripts/test-dashboard-tour.mjs
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { loadTs } from './lib/load-ts.mjs'

const { placeTourCard, TOUR_CARD } = loadTs('lib/tour-card.ts')

/** The card's own edges on a screen, from where it is told to go. */
function edges(at, screen) {
  const p = placeTourCard(at, screen), top = p.top ?? screen.height - p.bottom - TOUR_CARD.height
  return { left: p.left, right: p.left + TOUR_CARD.width, top, bottom: top + TOUR_CARD.height }
}
const whole = (c, s) => c.left >= 16 && c.right <= s.width - 16 && c.top >= 0 && c.bottom <= s.height

test('the card is whole on the screen wherever it points, from a small phone to a wide screen', () => {
  let seed = 7
  const any = n => (seed = (seed * 16807) % 2147483647) % n
  for (let i = 0; i < 20_000; i++) {
    const screen = { width: 320 + any(2300), height: 480 + any(1200) }
    const at = { left: any(screen.width + 200) - 100, top: any(screen.height + 400) - 200, width: 20 + any(600), height: 20 + any(500) }
    assert.ok(whole(edges(at, screen), screen), JSON.stringify({ at, screen, card: edges(at, screen) }))
  }
})

test('it sits under a button with room below, and does not cover it', () => {
  const button = { left: 159, top: 90, width: 120, height: 38 }, phone = { width: 375, height: 812 }
  assert.deepEqual(placeTourCard(button, phone), { left: 71, top: 140 })
  assert.deepEqual(placeTourCard({ ...button, top: 700 }, phone), { left: 71, bottom: 124 }, 'over one near the bottom')
})

test('it waits for the quick guide, points only at what is on the screen, and types no count', () => {
  const src = readFileSync('components/DashboardTour.tsx', 'utf8')
  assert.match(src, /if \(!localStorage\.getItem\(GUIDE_SEEN_KEY\)\) return/)
  assert.match(src, /TOUR_STEPS\.filter\(s => !s\.anchor \|\| onScreen\(s\.anchor\)\)/)
  assert.doesNotMatch(src, /\d+\+? (AI )?(tools|color themes)|\d+ credits to start/i)
  const pages = ['app/dashboard/page.tsx', 'components/Sidebar.tsx'].map(f => readFileSync(f, 'utf8')).join('\n')
  for (const [, id] of src.matchAll(/anchor: '([^']+)'/g)) assert.ok(pages.includes(`id="${id}"`), `${id} is not on the page`)
})
