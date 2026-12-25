/** What the walk is made of: people with a browser each, the database, the mailbox and the pretend outside. */
import { chromium } from 'playwright-core'
import { execFileSync } from 'node:child_process'
import { createHash, createHmac } from 'node:crypto'
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { crc32, deflateSync } from 'node:zlib'

export const SITE = 'https://socialmate.studio', BASE = 'https://pretend.supabase.co'
const OUT = 'http://127.0.0.1:9999', MAIL = 'http://127.0.0.1:54324/api/v1'
export const { ANON, SERVICE, DB, CRON_SECRET, STRIPE_WEBHOOK_SECRET, INNGEST_EVENT_KEY } = process.env
/** Set when the copy also holds the open pull requests, whose own checks then run too. */
export const NEXT = process.env.VARIANT === 'next'

export const wait = ms => new Promise(ok => setTimeout(ok, ms))
export const sh = (cmd, ...args) => execFileSync(cmd, args, { encoding: 'utf8', maxBuffer: 1 << 26 }).trim()
export const change = text => sh('psql', DB, '-qAt', '-v', 'ON_ERROR_STOP=1', '-c', text)
export const rows = text => JSON.parse(change(`SELECT coalesce(json_agg(t), '[]') FROM (${text}) t`))
export const sha = b => createHash('sha256').update(b).digest('hex')
export async function until(what, seconds, ask, every = 250) {
  for (const end = Date.now() + seconds * 1000; Date.now() < end; await wait(every)) { const got = await ask(); if (got) return got }
  throw new Error(`waited ${seconds} seconds for ${what}`)
}
export const outside = async (path, body) => (await fetch(OUT + path, body && { method: 'POST', body: JSON.stringify(body) })).json()
export const asked = (host, path = '', since = 0) => outside(`/seen?host=${host}&path=${encodeURIComponent(path)}&since=${since}`)
export function must(ok, why) { if (!ok) throw new Error(typeof why === 'string' ? why : JSON.stringify(why)?.slice(0, 600)) }
export const same = (got, want, what) => must(JSON.stringify(got) === JSON.stringify(want), `${what}: got ${JSON.stringify(got)?.slice(0, 400)}, wanted ${JSON.stringify(want)}`)

const results = [], people = [], pageErrors = []
let group = ''
export const part = name => { group = name; console.log(`\n── ${name}`) }
export async function check(name, run) {
  const from = Date.now()
  try {
    const note = await run()
    results.push({ group, name, ok: true, note, ms: Date.now() - from })
    console.log(`✓ ${name}${note ? `: ${note}` : ''}`)
  } catch (err) {
    results.push({ group, name, ok: false, note: String(err.message), ms: Date.now() - from })
    console.log(`✗ ${name}\n    ${String(err.message).split('\n').slice(0, 6).join('\n    ')}`)
    mkdirSync('shots', { recursive: true })
    for (const p of people) await p.page.screenshot({ path: `shots/${results.length}-${p.name}.png` }).catch(() => {})
  }
}
export function finish() {
  const bad = results.filter(r => !r.ok)
  writeFileSync('results.json', JSON.stringify({ results, pageErrors }, null, 1))
  console.log(`\n${results.length - bad.length} of ${results.length} checks passed.`)
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### ${process.env.VARIANT}: ${results.length - bad.length} of ${results.length}\n\n| | Check | What it saw |\n|---|---|---|\n${results.map(r => `| ${r.ok ? '✓' : '✗'} | ${r.name} | ${String(r.note ?? '').split('\n')[0].replaceAll('|', '/').slice(0, 300)} |`).join('\n')}\n\n`)
  process.exitCode = bad.length ? 1 : 0
}
export const errorsOnPages = () => pageErrors
/** How often SocialMate's container tried to reach a place outside this machine, and where. The firewall refused each one. */
export function triedToLeave() {
  const tries = ['iptables', 'ip6tables'].map(t => sh('sudo', t, '-nvxL', 'OUTPUT').split('\n').filter(l => /REJECT/.test(l)).reduce((n, l) => n + Number(l.trim().split(/\s+/)[0]), 0)).reduce((a, b) => a + b)
  return { tries, where: tries ? [...new Set([...sh('sudo', 'dmesg').matchAll(/left: .*? DST=(\S+) .*?DPT=(\d+)/g)].map(m => `${m[1]}:${m[2]}`))].slice(0, 8) : [] }
}

let browser
export async function openBrowser() { browser = await chromium.launch({ channel: 'chrome', args: ['--host-resolver-rules=MAP * 127.0.0.1'] }) }
export const closeBrowser = () => browser.close()

/** Someone with a browser of their own. Los Angeles, so a wrong time zone shows. */
export async function person(name, options = {}) {
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1280, height: 900 }, timezoneId: 'America/Los_Angeles', locale: 'en-US', ...options })
  const page = await ctx.newPage()
  page.setDefaultTimeout(20_000)
  page.on('pageerror', err => pageErrors.push(`${name} at ${new URL(page.url()).pathname}: ${err.message.slice(0, 300)}`))
  page.on('dialog', d => d.accept())
  const who = {
    name, ctx, page, email: `${name}@wholecopy.com`, password: `Made-up-${name}-1`,
    /** Asks SocialMate the way the page would, signed in as them. */
    async call(method, path, data, headers) {
      const res = await ctx.request.fetch(SITE + path, { method, ...(headers && { headers }), ...(data !== undefined && { data }), failOnStatusCode: false, timeout: 170_000, maxRedirects: 0 })
      const text = await res.text()
      let json = null; try { json = JSON.parse(text) } catch { /* a page, not data */ }
      return { status: res.status(), json, text, headers: res.headers() }
    },
    async token() {
      const parts = (await ctx.cookies(SITE)).filter(c => /^sb-pretend-auth-token(\.\d+)?$/.test(c.name)).sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }))
      return JSON.parse(Buffer.from(parts.map(c => decodeURIComponent(c.value)).join('').replace(/^base64-/, ''), 'base64url').toString()).access_token
    },
    /** Asks the database straight, past our own pages, as a curious visitor could. */
    rest: async (method, path, body) => database(await who.token(), method, path, body),
    /** Puts away what covers a first visit. */
    async clear() {
      for (const words of [/^Decline$/, /^Got it/, /^Skip tour$/i, /^Not now$/i]) { const b = page.getByRole('button', { name: words }).first(); if (await b.isVisible().catch(() => false)) await b.click().catch(() => {}) }
    },
  }
  people.push(who)
  return who
}
export async function database(token, method, path, body) {
  const res = await fetch(`${BASE}/rest/v1/${path}`, { method, headers: { apikey: ANON, authorization: `Bearer ${token}`, 'content-type': 'application/json', prefer: 'return=representation' }, body: body && JSON.stringify(body) })
  return { status: res.status, body: await res.json().catch(() => null) }
}
export async function auth(path, body, token = ANON, method = 'POST') {
  const res = await fetch(`${BASE}/auth/v1/${path}`, { method, headers: { apikey: ANON, authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: body && JSON.stringify(body) })
  return { status: res.status, body: await res.json().catch(() => null) }
}
/** The newest email to an address since a moment. */
export async function mailTo(address, since) {
  return until(`an email to ${address}`, 20, async () => {
    const { messages } = await (await fetch(`${MAIL}/search?query=${encodeURIComponent(`to:"${address}"`)}`)).json()
    const newest = messages?.find(m => Date.parse(m.Created) >= since)
    return newest && (await fetch(`${MAIL}/message/${newest.ID}`)).json()
  })
}
export const linkIn = (mail, id) => new RegExp(`id="${id}" href="([^"]+)"`).exec(mail.HTML)[1].replaceAll('&amp;', '&')

/** The six digits an authenticator app would show, `steps` half minutes from now. */
export function sixDigits(secret, steps = 0) {
  const bits = [...secret.replace(/=+$/, '')].map(c => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5, '0')).join('')
  const key = Buffer.from(bits.match(/.{8}/g).map(b => parseInt(b, 2)))
  const count = Buffer.alloc(8); count.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000) + steps))
  const h = createHmac('sha1', key).update(count).digest(), at = h[19] & 15
  return String((h.readUInt32BE(at) & 0x7fffffff) % 1e6).padStart(6, '0')
}
/** What Stripe would send, signed as Stripe signs it. */
export async function stripeSays(type, object, secret = STRIPE_WEBHOOK_SECRET) {
  const body = JSON.stringify({ id: `evt_${Math.random().toString(36).slice(2)}`, object: 'event', type, data: { object } }), t = Math.floor(Date.now() / 1000)
  const res = await fetch(`${SITE}/api/stripe/webhook`, { method: 'POST', headers: { 'content-type': 'application/json', 'stripe-signature': `t=${t},v1=${createHmac('sha256', secret).update(`${t}.${body}`).digest('hex')}` }, body })
  return res.status
}
/** A small picture, each seed its own colour, so its bytes say which one arrived. */
export function picture(seed) {
  const chunk = (type, data) => { const head = Buffer.concat([Buffer.from(type), data]), size = Buffer.alloc(4), sum = Buffer.alloc(4); size.writeUInt32BE(data.length); sum.writeUInt32BE(crc32(head)); return Buffer.concat([size, head, sum]) }
  const about = Buffer.alloc(13); about.writeUInt32BE(64, 0); about.writeUInt32BE(64, 4); about.set([8, 2, 0, 0, 0], 8)
  const line = Buffer.concat([Buffer.from([0]), ...Array(64).fill(Buffer.from([seed % 256, (seed * 7) % 256, 90]))])
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', about), chunk('IDAT', deflateSync(Buffer.concat(Array(64).fill(line)))), chunk('IEND', Buffer.alloc(0))])
}
