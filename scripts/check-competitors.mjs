#!/usr/bin/env node
/**
 * Reads each competitor's own site again and says where competitor-platforms.json or competitor-prices.json
 * (in scripts) no longer agrees with it. Read-only, a few seconds.
 *
 *   node scripts/check-competitors.mjs
 *
 * On Dec 31, 2026, 24 of our comparison pages said a competitor had no Bluesky when it did,
 * most of them for a year. A name found is a lead, not a fact: read the page before changing
 * the list (Hootsuite's plans page names Bluesky for listening; its publishing page is the proof).
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const NAMES = ['Bluesky', 'Mastodon', 'Telegram', 'Discord']
const list = JSON.parse(readFileSync(fileURLToPath(new URL('./competitor-platforms.json', import.meta.url)), 'utf8'))
const headers = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0 Safari/537.36', 'accept-language': 'en-US' }
const read = async url => {
  try { const r = await fetch(url, { headers, signal: AbortSignal.timeout(14_000) }); return r.ok ? await r.text() : '' } catch { return '' }
}
const words = html => html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/alt="([^"]*)"/g, '>$1<').replace(/<[^>]+>/g, ' ')

const jobs = Object.entries(list.competitors)
let off = 0, unread = 0
await Promise.all(Array.from({ length: 10 }, async () => {
  for (let job; (job = jobs.shift());) {
    const [slug, { site, has, alsoNames = {} }] = job
    const text = (await Promise.all([`https://${site}`, `https://${site.split('/')[0]}`].map(read))).map(words).join(' ')
    if (text.length < 2000) { unread++; console.log(`${slug}: could not read ${site}`); continue }
    const found = NAMES.filter(n => new RegExp(`\\b${n}\\b`, 'i').test(text))
    const gone = has.filter(n => !found.includes(n)), extra = found.filter(n => !has.includes(n) && !alsoNames[n])
    if (gone.length || extra.length) { off++; console.log(`${slug}: ${gone.length ? `no longer names ${gone.join(', ')}. ` : ''}${extra.length ? `also names ${extra.join(', ')}. ` : ''}Read https://${site}`) }
  }
}))
console.log(`\n${Object.keys(list.competitors).length} read, list from ${list.checked}. ${off} to look at, ${unread} not readable.`)

// Prices: is each number our page quotes still on theirs? A number that stays can still have moved
// to another plan, so a clean run means "nothing vanished", not "every price is right".
const money = JSON.parse(readFileSync(fileURLToPath(new URL('./competitor-prices.json', import.meta.url)), 'utf8'))
const priceJobs = Object.entries(money.prices)
let moved = 0, blank = 0
await Promise.all(Array.from({ length: 12 }, async () => {
  for (let job; (job = priceJobs.shift());) {
    const [slug, { page, shows }] = job
    const text = words(await read(`https://${page}`)).replace(/&#36;|&dollar;/g, '$').replace(/&pound;/g, '£').replace(/&nbsp;|&#160;/g, ' ').replace(/\s+/g, ' ')
    if (!/[$£€] ?\d/.test(text)) { blank++; console.log(`${slug}: no prices to read on https://${page}`); continue }
    const lost = shows.filter(p => !new RegExp(`\\${p[0]} ?${p.slice(1).replace(/[.,]/g, '\\$&')}(?!\\d|,\\d)`).test(text))
    if (lost.length) { moved++; console.log(`${slug}: ${lost.join(', ')} no longer shown. Read https://${page}`) }
  }
}))
console.log(`${Object.keys(money.prices).length} pricing pages, list from ${money.checked}. ${moved} to look at, ${blank} not readable.`)
