#!/usr/bin/env node
/**
 * Catch live: does a chat's reaction get caught, and does an ordinary chat stay
 * quiet? Replays made-up chats from a seed, so it never depends on Twitch.
 *
 *   node scripts/test-clip-live.mjs
 */
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const ts = createRequire(join(root, 'package.json'))('typescript')
const read = rel => readFileSync(join(root, rel), 'utf8')
const mod = { exports: {} }
new Function('module', 'exports', ts.transpileModule(read('lib/clips/live.ts'), { compilerOptions: { module: 1, target: 9 } }).outputText)(mod, mod.exports)
const L = mod.exports

function random(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
const TALK = ['what game is this', 'hi chat', 'he said tuesday', 'gg', 'that song again', 'lol', 'where is the dog', 'first time here', 'nice', 'Pog', 'is he on day 3', 'no']

/** A chat of `perMin` messages a minute for `minutes`, with bursts. Returns when it fired, in seconds. */
function replay({ perMin, minutes, seed, viewers = 200, level = 'normal', bursts = [], drift = 0 }) {
  const rnd = random(seed), meter = new L.ChatMeter(0), fired = []
  for (let ms = 0; ms < minutes * 60_000; ms += 100) {
    const rate = perMin * (1 + drift * (ms / (minutes * 60_000)))
    const say = (user, text) => { meter.hear(user, text, ms); const r = meter.fire(ms, level); if (r) fired.push({ at: ms / 1000, reasons: r.reasons, heat: r.heat }) }
    if (rnd() < rate / 600) say(`v${Math.floor(rnd() * viewers)}`, TALK[Math.floor(rnd() * TALK.length)])
    for (const b of bursts) {
      const t = ms / 1000 - b.at
      if (t >= 0 && t < (b.for ?? 8) && rnd() < b.perMin / 600) say(b.one ? 'v1' : `v${Math.floor(rnd() * viewers)}`, b.text[Math.floor(rnd() * b.text.length)])
    }
  }
  return fired
}

test('an ordinary chat stays quiet, slow or fast', () => {
  for (const perMin of [6, 40, 150, 500]) {
    const hours = [1, 2, 3, 4].map(seed => replay({ perMin, minutes: 60, seed, viewers: perMin * 4 }).length)
    assert.ok(hours.reduce((a, b) => a + b) <= 3, `${perMin} a minute: ${hours} false alarms in four hours`)
  }
})

test('a chat that slowly grows is not one long moment', () => {
  assert.ok(replay({ perMin: 60, minutes: 60, seed: 9, drift: 5 }).length <= 1)
})

test('a real reaction is caught within seconds, in a small chat and a big one', () => {
  for (const [perMin, burst, viewers] of [[8, 90, 25], [60, 400, 300], [400, 580, 4000]]) {
    let caught = 0
    for (let seed = 1; seed <= 10; seed++) {
      const at = 400, fired = replay({ perMin, minutes: 9, seed, viewers, bursts: [{ at, perMin: burst, for: 10, text: ['LMAO', 'KEKW', 'hahaha', 'he fell'] }] })
      const hit = fired.find(f => f.at >= at && f.at < at + 11)
      if (hit) { caught++; assert.ok(hit.reasons.includes('laugh') || hit.reasons.includes('speed')) }
    }
    assert.ok(caught >= 9, `${perMin} a minute: caught ${caught} of 10`)
  }
})

test('two people asking for a clip counts, and one shouting alone does not', () => {
  const ask = { at: 300, perMin: 60, for: 9, text: ['clip that', 'someone clip it', 'CLIP IT'] }
  const hit = replay({ perMin: 30, minutes: 7, seed: 5, bursts: [ask] })
  assert.ok(hit.some(f => f.at >= 300 && f.at < 312 && f.reasons[0] === 'clip'), JSON.stringify(hit))
  assert.equal(replay({ perMin: 30, minutes: 7, seed: 5, bursts: [{ ...ask, perMin: 300, one: true }] }).length, 0)
})

test('raffles, raids and bots are not moments', () => {
  const burst = text => replay({ perMin: 30, minutes: 7, seed: 3, bursts: [{ at: 300, perMin: 580, text }] }).length
  assert.equal(burst(['!join', '!play 500']), 0)
  assert.equal(burst(['LIRIK RAID', 'raid', 'RAID <3']), 0)
  const m = new L.ChatMeter(0)
  for (let i = 0; i < 300; i++) m.hear('nightbot', 'LMAO', 70_000 + i)
  assert.equal(m.read(71_000).people, 0)
})

test('one moment, one clip, and nothing while it is still learning', () => {
  const long = replay({ perMin: 30, minutes: 8, seed: 2, bursts: [{ at: 300, perMin: 500, for: 40, text: ['LMAO', 'OMEGALUL'] }] })
  assert.equal(long.filter(f => f.at >= 300 && f.at < 375).length, 1)
  assert.equal(replay({ perMin: 30, minutes: 1, seed: 2, bursts: [{ at: 20, perMin: 500, for: 20, text: ['LMAO'] }] }).length, 0)
})

test('the setting changes how picky it is', () => {
  const at = level => [1, 2, 3, 4, 5, 6].reduce((n, seed) => n + replay({ perMin: 60, minutes: 30, seed, level, bursts: [200, 500, 800, 1100, 1400].map(s => ({ at: s, perMin: 150, for: 8, text: ['LMAO', 'nice', 'he did it'] })) }).length, 0)
  const [few, normal, more] = ['few', 'normal', 'more'].map(at)
  assert.ok(few < normal && normal < more, `${few} ${normal} ${more}`)
})

test('chat lines and channel names are read safely', () => {
  assert.deepEqual(L.parseChatLine(':sam!sam@sam.tmi.twitch.tv PRIVMSG #xqc :hello :) there'), { user: 'sam', channel: 'xqc', text: 'hello :) there' })
  assert.deepEqual(L.parseChatLine('@badge-info=;color=#FFF :sam!sam@x PRIVMSG #xqc :\u0001ACTION waves\u0001'), { user: 'sam', channel: 'xqc', text: 'waves' })
  assert.equal(L.parseChatLine(':sam!sam@x JOIN #xqc'), null)
  assert.equal(L.channelName(' https://www.twitch.tv/Lirik/videos?x=1 '), 'lirik')
  assert.equal(L.channelName('@Lirik'), 'lirik')
  for (const bad of ['', 'a', 'has space!', '#x\r\nJOIN #y', 'https://evil.example/x', 'é'.repeat(5)]) assert.equal(L.channelName(bad).match(/[^a-z0-9_]/), null)
})

test('what is kept in the browser is checked when it is read back', () => {
  const ok = { id: 'a', at: 5, login: 'x', name: 'X', reasons: ['laugh', 'nope'], state: 'ready', url: 'https://clips.twitch.tv/a' }
  assert.deepEqual(L.readCaught(JSON.stringify([ok]))[0].reasons, ['laugh'])
  assert.equal(L.readCaught(JSON.stringify([{ ...ok, url: 'javascript:alert(1)' }, null, 5, { id: 1 }])).length, 0)
  for (const junk of [null, '', '{', '{}']) assert.deepEqual(L.readCaught(junk), [])
})

test('chat’s moments land in the right place of a recording', () => {
  const end = 1_800_000_000_000, c = s => ({ id: String(s), at: end - s * 1000, login: 'x', name: 'X', reasons: [], state: 'marked' })
  assert.deepEqual(L.marksInRecording([c(600), c(4000), c(-50), c(3000)], end, 3600).map(m => m.at), [592, 2992])
})

/** Runs a route file with everything it imports replaced. */
function route(rel, fakes) {
  const m = { exports: {} }
  new Function('module', 'exports', 'require', 'fetch', 'process', ts.transpileModule(read(rel), { compilerOptions: { module: 1, target: 9, esModuleInterop: true } }).outputText)(m, m.exports, n => fakes[n] ?? {}, fakes.fetch, { env: { NEXT_PUBLIC_APP_URL: 'https://x.test', TWITCH_CLIENT_ID: 'id', TWITCH_CLIENT_SECRET: 's' } })
  return m.exports
}

test('connecting Twitch saves it, replaces an older account, and returns to Catch live', async () => {
  const jar = new Map(), rows = [{ user_id: 'u1', platform: 'twitch', channel_id: '1' }]
  const next = { NextResponse: { redirect: url => ({ url }) } }, cookie = { cookies: async () => ({ get: n => (jar.has(n) ? { value: jar.get(n) } : undefined), set: (n, v) => jar.set(n, v), delete: n => jar.delete(n), getAll: () => [] }) }
  const go = async (from, answers) => {
    const connect = route('app/api/clips/twitch/connect/route.ts', { 'next/server': next, 'next/headers': cookie, crypto: createRequire(import.meta.url)('node:crypto') })
    const out = new URL((await connect.GET({ nextUrl: new URL(`https://x.test/c${from}`) })).url)
    assert.match(out.searchParams.get('scope'), /clips:edit/, 'or Twitch refuses every clip')
    const callback = route('app/api/clips/twitch/callback/route.ts', {
      'next/server': next, 'next/headers': cookie, '@/lib/mfa': { getSignedInUser: async () => ({ data: { user: { id: 'u1' } } }) },
      // The live table is unique on (user_id, platform); any other target there is a refused save.
      '@supabase/ssr': { createServerClient: () => ({ from: () => ({ upsert: async (row, { onConflict }) => {
        const keys = onConflict.split(','), i = rows.findIndex(r => keys.every(k => r[k] === row[k]))
        if (i >= 0) { rows[i] = row; return { error: null } }
        if (rows.some(r => r.user_id === row.user_id && r.platform === row.platform)) return { error: { code: '23505' } }
        rows.push(row); return { error: null }
      } }) }) },
      fetch: async url => answers(String(url)),
    })
    return (await callback.GET({ url: `https://x.test/cb?code=c&state=${out.searchParams.get('state')}` })).url
  }
  const twitch = url => ({ ok: true, json: async () => (url.includes('token') ? { access_token: 'a', refresh_token: 'r', expires_in: 9 } : { data: [{ id: '2', login: 'new', display_name: 'New' }] }) })
  assert.equal(await go('?from=live', twitch), 'https://x.test/clips?success=twitch_connected&tab=live')
  assert.deepEqual(rows.map(r => [r.channel_id, r.channel_name]), [['2', 'New']])
  assert.equal(await go('', twitch), 'https://x.test/clips?success=twitch_connected')
  const quiet = console.error; console.error = () => {}
  try { assert.equal(await go('', () => { throw new Error('no answer') }), 'https://x.test/clips?error=twitch_token_failed') } finally { console.error = quiet }
})

test('a clip is made through Twitch, as the person, within a daily limit', () => {
  const route = read('app/api/clips/twitch/capture/route.ts')
  assert.match(route, /getSignedInUser/)
  assert.match(route, /LIVE_CLIPS_A_DAY/)
  assert.ok(route.indexOf('today.length >= LIVE_CLIPS_A_DAY') < route.indexOf("{ method: 'POST' }"), 'the limit is checked before Twitch is asked')
  assert.doesNotMatch(route, /access_token|refresh_token/, 'no token leaves the server')
})
