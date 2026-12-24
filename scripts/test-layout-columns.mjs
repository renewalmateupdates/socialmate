#!/usr/bin/env node
/**
 * The main column beside the sidebar may shrink to the screen (Nov 19, 2026).
 *
 * Pages put their content in `md:ml-56 flex-1`, a flex item, and a flex item
 * will not shrink below its widest unbreakable line unless it has min-w-0 (or
 * scrolls). On a 375 px phone, opening the Queue's Scheduled card listed post
 * previews on one line each, and the whole page became 801 px wide. With
 * min-w-0 those lines truncate as written.
 *
 *   node scripts/test-layout-columns.mjs
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

function walk(dir, out = []) {
  for (const name of readdirSync(join(root, dir))) {
    const rel = join(dir, name)
    if (statSync(join(root, rel)).isDirectory()) walk(rel, out)
    else if (name.endsWith('.tsx')) out.push(rel.replace(/\\/g, '/'))
  }
  return out
}

test("the calendar's month navigator wraps instead of widening the page", () => {
  // On one line it needs about 430 px: at 400 px the page was 473 px wide and
  // the Today button sat past the right edge (an outside tester, Nov 28, 2026).
  const src = readFileSync(join(root, 'app/calendar/page.tsx'), 'utf8')
  const nav = src.slice(src.indexOf('{/* Month navigator'))
  const row = nav.match(/<div className="bg-surface[^"]*">\s*<div className="([^"]*)">/)
  assert.ok(row, 'month navigator row found')
  assert.match(row[1], /\bflex-wrap\b/)
})

test('every main column beside the sidebar can shrink to the screen', () => {
  const offenders = []
  for (const f of [...walk('app'), ...walk('components')]) {
    const src = readFileSync(join(root, f), 'utf8')
    for (const m of src.matchAll(/className="([^"]*md:ml-56 flex-1[^"]*)"/g)) {
      if (!/\bmin-w-0\b|\boverflow-(auto|hidden|y-auto|x-auto|scroll)\b/.test(m[1])) offenders.push(`${f}: ${m[1]}`)
    }
  }
  assert.deepEqual(offenders, [], 'add min-w-0 to these columns')
})

test('every page title clears the phone menu button', () => {
  // Ten pages had their title under it, because their column was padded with p-6
  // or by an inner box (Dec 24, 2026). app/globals.css makes the room for p-4 and
  // p-6 columns; any other shape adds phone-menu-room, or its own header (pl-16).
  const css = readFileSync(join(root, 'app/globals.css'), 'utf8')
  assert.match(css, /\.md\\:ml-56\.p-4,\s*\.md\\:ml-56\.p-6,\s*\.phone-menu-room \{\s*padding-top: calc\(/)
  const offenders = []
  for (const f of walk('app')) {
    const src = readFileSync(join(root, f), 'utf8')
    if (!src.includes('<Sidebar') || /phone-menu-room|\bpl-16\b/.test(src)) continue
    for (const m of src.matchAll(/className="([^"]*\bmd:ml-56\b[^"]*)"/g)) {
      if (!/\bp-[46]\b|items-center justify-center/.test(m[1])) offenders.push(`${f}: ${m[1]}`)
    }
  }
  assert.deepEqual(offenders, [], 'pad these with p-4 or p-6, or add phone-menu-room')
})

test('the Inbox is one column on a phone', () => {
  // As a row, its full-width filter strip left the messages no width at all.
  const src = readFileSync(join(root, 'app/inbox/page.tsx'), 'utf8')
  assert.match(src, /<div className="flex flex-col md:flex-row [^"]*">\s*\{\/\* ── LEFT: Platform tabs/)
})

test('the Queue keeps truncating its Next up previews', () => {
  const src = readFileSync(join(root, 'app/queue/page.tsx'), 'utf8')
  assert.match(src, /md:ml-56 flex-1 min-w-0/)
  assert.match(src, /<span className="truncate text-gray-700 dark:text-gray-300">\{item\.text \|\| 'No caption'\}<\/span>/)
})
