// The first post goes out from setup, and a Telegram post is checked before it is scheduled.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { loadTs, repoRoot } from './lib/load-ts.mjs'

const read = p => readFileSync(join(repoRoot, p), 'utf8').replace(/\r\n/g, '\n')
const scope = { ownerId: 'u1', accountWorkspaceId: null }

/** A bot of its own each time, because a good answer is remembered for a minute. */
let made = 0
function ready({ bots = [{ id: `b${++made}`, access_token: 't', platform_user_id: '7' }], chats = [{ id: 'c1', destination_id: '@news' }], error = null, telegram }) {
  const asked = []
  globalThis.fetch = async url => {
    const method = /\/bott\w*\/(\w+)/.exec(String(url))[1]
    asked.push(`${method} ${new URL(url).searchParams.get('chat_id')}`)
    const answer = telegram(method)
    if (answer instanceof Error) throw answer
    return { json: async () => answer }
  }
  const db = { from: table => {
    const q = { select: () => q, eq: () => q, is: () => q, order: async () => ({ data: table === 'post_destinations' ? chats : bots, error }) }
    return q
  } }
  const { telegramNotReady } = loadTs(join(repoRoot, 'lib/telegram-ready.ts'))
  return { ask: (account, destination) => telegramNotReady(db, scope, account, destination), asked }
}
const channel = { ok: true, result: { id: -100, type: 'channel', title: 'News' } }
const admin = { ok: true, result: { status: 'administrator', can_post_messages: true } }

test('a channel the bot can post in is let through, and not asked about again right away', async () => {
  const r = ready({ telegram: m => (m === 'getChat' ? channel : admin) })
  assert.equal(await r.ask(), null)
  assert.equal(await r.ask(), null)
  assert.equal(r.asked.length, 2, 'one look, two questions')
})

test('each refusal people met is said before the post is saved', async () => {
  const noRights = { ok: true, result: { status: 'administrator', can_post_messages: false } }
  assert.match(await ready({ telegram: m => (m === 'getChat' ? channel : noRights) }).ask(), /can't post there yet/)
  assert.match(await ready({ telegram: () => ({ ok: false, error_code: 400, description: 'Bad Request: chat not found' }) }).ask(), /can't find that chat/)
  assert.match(await ready({ telegram: () => ({ ok: true, result: { id: 7, type: 'private' } }) }).ask(), /your bot, not a channel/)
  assert.match(await ready({ telegram: () => ({ ok: false, error_code: 401, description: 'Unauthorized' }) }).ask(), /no longer accepts this bot/)
})

test('trouble on Telegram\'s side or ours never holds a post back', async () => {
  for (const telegram of [() => new Error('timed out'), () => ({ ok: false, error_code: 429, description: 'Too Many Requests' }), () => ({ ok: false, error_code: 502, description: 'Bad Gateway' }), m => (m === 'getChat' ? channel : { ok: false, error_code: 429, description: 'Too Many Requests' })])
    assert.equal(await ready({ telegram }).ask(), null)
  assert.equal(await ready({ error: { message: 'down' }, telegram: () => { throw new Error('not asked') } }).ask(), null)
})

test('it asks about the bot and channel the publisher would use', async () => {
  const chats = [{ id: 'c1', destination_id: '@first' }, { id: 'c2', destination_id: '@second' }]
  const ok = m => (m === 'getChat' ? channel : admin)
  const named = ready({ chats, telegram: ok }); await named.ask(undefined, 'c2'); assert.match(named.asked[0], /@second/)
  const plain = ready({ chats, telegram: ok }); await plain.ask(); assert.match(plain.asked[0], /@first/)
})

test('the route asks only when scheduling, before anything is saved', () => {
  const src = read('app/api/posts/create/route.ts')
  const check = src.indexOf('await telegramNotReady(')
  assert.ok(check > 0 && check < src.indexOf('.insert({\n          user_id:              user.id'))
  assert.match(src, /if \(isScheduled && platforms\.includes\('telegram'\)\)/)
})

const setup = read('app/onboarding/OnboardingClient.tsx')
const send = setup.slice(setup.indexOf('const sendFirstPost = async'), setup.indexOf('const dropRefused'))

test('setup sends the first post through the one route that posts, and survives a dropped page', () => {
  assert.match(send, /fetch\('\/api\/posts\/create'/)
  assert.match(send, /keepalive: true/)
  assert.match(send, /if \(sendingFirst\) return/)
  // A page reloaded mid-way must not come back with the words, ready to send twice.
  assert.match(setup, /post: sendingFirst \? '' : starterPost/)
  assert.match(send, /the post may be there already/)
})

test('a post sent or refused from setup is never saved a second time', () => {
  const finish = setup.slice(setup.indexOf('const handleFinish'), setup.indexOf('// Run the save when they reach the last step'))
  assert.ok(finish.indexOf('if (content && firstPost)') > 0)
  assert.ok(finish.indexOf('if (content && firstPost)') < finish.indexOf("from('posts').insert("))
  assert.match(setup, /draftId: firstPost\?\.postId/, 'a second try replaces the refused one')
  assert.match(setup, /\.delete\(\)\.eq\('id', id\)\.eq\('status', 'failed'\)/, 'only a refused post can be dropped')
})

test('what we say a connect allows is what it asks for', () => {
  const { CONNECT_PROMISE } = loadTs(join(repoRoot, 'lib/connect-here.ts'))
  assert.match(read('app/api/tiktok/auth/route.ts'), /scope:\s+'user\.info\.basic,video\.publish,video\.upload'/)
  assert.match(read('app/api/accounts/linkedin/connect/route.ts'), /scope: 'openid profile email w_member_social'/)
  assert.match(CONNECT_PROMISE.linkedin, /email/)
  assert.deepEqual(Object.keys(CONNECT_PROMISE).sort(), ['linkedin', 'tiktok'], 'a new one needs its scopes read first')
})

/** post_destinations and connected_accounts as they are, with deletes really done. */
function saved(chats, bots = 1, fail = null) {
  const rows = { post_destinations: chats.map((destination_id, i) => ({ id: `c${i}`, destination_id })), connected_accounts: Array.from({ length: bots }, (_, i) => ({ id: `b${i}` })) }
  const from = table => {
    let remove = false, ids = null
    const q = { select: () => q, eq: () => q, is: () => q, delete: () => { remove = true; return q }, in: (_, v) => { ids = v; return q },
      then: (ok, bad) => {
        if (remove && !fail) rows[table] = rows[table].filter(r => !ids.includes(r.id))
        return Promise.resolve({ data: remove ? null : rows[table], error: remove ? fail : null }).then(ok, bad)
      } }
    return q
  }
  return { db: { from }, left: () => rows.post_destinations.map(r => r.destination_id) }
}
const { dropDeadChannels } = loadTs(join(repoRoot, 'lib/telegram-ready.ts'))
const sayAbout = answers => { globalThis.fetch = async url => {
  const chat = new URL(url).searchParams.get('chat_id'), a = answers[chat]
  if (a instanceof Error) throw a
  return { json: async () => (/getChatMember/.test(url) ? admin : a) }
} }
const itself = { ok: true, result: { id: 7, type: 'private' } }, gone = { ok: false, error_code: 400, description: 'Bad Request: chat not found' }
const drop = s => dropDeadChannels(s.db, 'u1', null, { token: 't', id: 7 }, '@works')

test('reconnecting clears the channels the bot can never reach, so the working one is first', async () => {
  sayAbout({ '@mybot': itself, '@typo': gone, '@also': channel })
  const s = saved(['@mybot', '@typo', '@also', '@works'])
  assert.equal(await drop(s), 2)
  assert.deepEqual(s.left(), ['@also', '@works'])
})

test('nothing goes on a guess: a silent Telegram, missing rights, or a second bot', async () => {
  sayAbout({ '@slow': new Error('timed out'), '@busy': { ok: false, error_code: 429, description: 'Too Many Requests' } })
  const quiet = saved(['@slow', '@busy', '@works'])
  assert.equal(await drop(quiet), 0)
  assert.equal(quiet.left().length, 3)
  sayAbout({ '@mybot': itself })
  const two = saved(['@mybot', '@works'], 2)
  assert.equal(await drop(two), 0)
  assert.equal(await drop(saved(['@mybot', '@works'], 1, { message: 'down' })), 0, 'a failed delete does not fail the connect')
})

test('the connect route clears them only after the new channel is saved', () => {
  const src = read('app/api/accounts/telegram/connect/route.ts')
  assert.match(src, /if \(channelSaved\) await dropDeadChannels\(/)
  assert.ok(src.indexOf('dropDeadChannels(supabase') > src.indexOf("from('post_destinations').insert("))
})
