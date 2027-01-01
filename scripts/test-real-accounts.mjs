/** /real-accounts says "if it isn't on this page, it isn't us", so nothing we link to may be missing. */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { loadTs, repoRoot as root } from './lib/load-ts.mjs'

const { REAL_ACCOUNTS, NEVER_ASK } = loadTs(`${root}/lib/real-accounts.ts`)
const { BRAND } = loadTs(`${root}/lib/site-facts.ts`)
const footer = readFileSync(`${root}/components/PublicFooter.tsx`, 'utf8')
const listed = new Set(REAL_ACCOUNTS.map(a => a.href))

test('every account the footer and the site facts link to is on the page', () => {
  const socials = footer.slice(footer.indexOf('const SOCIALS'), footer.indexOf('export default'))
  const links = [...socials.matchAll(/href: '([^']+)'/g)].map(m => m[1])
  assert.ok(links.length >= 8)
  for (const href of [...links, ...Object.values(BRAND.social)]) assert.ok(listed.has(href), href)
})

test('every page with the footer says we never ask for a password', () => {
  assert.match(NEVER_ASK, /never asks for your password/)
  assert.match(footer, /\{NEVER_ASK\}/)
  assert.match(footer, /'\/real-accounts'/)
})
