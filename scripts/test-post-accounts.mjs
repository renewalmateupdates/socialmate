#!/usr/bin/env node
/**
 * A post goes out from the account picked for it, whenever it goes out
 * (lib/post-accounts.ts, Dec 24, 2026).
 *
 * Compose asked which account to use and Post now honored it. A scheduled post
 * dropped the answer and went out from the newest account, and connecting a
 * second account moved every post already scheduled onto it.
 *
 *   node scripts/test-post-accounts.mjs
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const ts = createRequire(join(root, 'package.json'))('typescript')
const read = rel => readFileSync(join(root, rel), 'utf8').replace(/\r\n/g, '\n')

// Loads a lib file with stubs for what touches a database or a platform.
function load(rel, stubs = {}) {
  const { outputText } = ts.transpileModule(read(rel), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } })
  const mod = { exports: {} }
  const req = id => {
    if (stubs[id]) return stubs[id]
    if (id.startsWith('@/')) return load(`${id.slice(2)}.ts`, stubs)
    if (id.startsWith('./')) return load(`${dirname(rel).replace(/\\/g, '/')}/${id.slice(2)}.ts`, stubs)
    return createRequire(join(root, 'package.json'))(id)
  }
  new Function('module', 'exports', 'require', outputText)(mod, mod.exports, req)
  return mod.exports
}
const lib = load('lib/post-accounts.ts')

const A = { id: 'row-a', platform: 'bluesky', platform_user_id: 'did:a' }
const B = { id: 'row-b', platform: 'bluesky', platform_user_id: 'did:b' }
const LI = { id: 'row-li', platform: 'linkedin', platform_user_id: 'li-1' }
const SCOPE = { ownerId: 'owner', accountWorkspaceId: null }

/** A stand-in for the two reads: connected_accounts by scope, posts by id. */
function fakeDb({ accounts = [], posts = {}, fail = false } = {}) {
  const calls = []
  return {
    calls,
    from(table) {
      const q = { table, eq: {}, is: {}, in: {} }
      calls.push(q)
      const api = {
        select: () => api,
        eq: (k, v) => { q.eq[k] = v; return api },
        is: (k, v) => { q.is[k] = v; return api },
        in: (k, v) => { q.in[k] = v; return api },
        order: async (k, o) => { q.order = [k, o]; return fail ? { data: null, error: { message: 'down' } } : { data: accounts.filter(a => q.in.platform.includes(a.platform)), error: null } },
        maybeSingle: async () => ({ data: posts[q.eq.id] ?? null, error: null }),
      }
      return api
    },
  }
}

test('the picked account is kept, and the first connected one when nothing was picked', () => {
  const { picks, stale } = lib.chooseAccounts(['bluesky', 'linkedin'], { bluesky: 'row-b' }, [A, B, LI])
  assert.deepEqual(picks, { bluesky: { id: 'row-b', who: 'did:b' }, linkedin: { id: 'row-li', who: 'li-1', only: true } })
  assert.deepEqual(stale, [])
  assert.equal(lib.chooseAccounts(['bluesky'], undefined, [A, B]).picks.bluesky.id, 'row-a')
})

test('a pick that is not in the workspace is reported, never swapped for another account', () => {
  const { picks, stale } = lib.chooseAccounts(['bluesky'], { bluesky: 'row-gone' }, [A, B])
  assert.deepEqual(picks, {})
  assert.deepEqual(stale, ['bluesky'])
  assert.match(lib.staleAccountMessage(stale), /Bluesky account you picked/)
  // Nothing connected at all is another message's job (lib/connected-platforms.ts).
  assert.deepEqual(lib.chooseAccounts(['bluesky'], { bluesky: 'row-gone' }, []), { picks: {}, stale: [] })
})

test('Discord goes by its channel, so no account is pinned for it', () => {
  const row = { id: 'row-d', platform: 'discord', platform_user_id: 'guild' }
  assert.deepEqual(lib.chooseAccounts(['discord'], { discord: 'row-d' }, [row]), { picks: {}, stale: [] })
})

test('adding an account does not move a post, and reconnecting one still finds it', () => {
  const pinned = lib.chooseAccounts(['bluesky'], {}, [A]).picks
  assert.deepEqual(lib.matchPicks(pinned, [A, B]), { ids: { bluesky: 'row-a' }, gone: [] })
  const reconnected = { ...A, id: 'row-a2' }
  assert.deepEqual(lib.matchPicks(pinned, [B, reconnected]), { ids: { bluesky: 'row-a2' }, gone: [] })
})

test('a removed account fails its posts rather than sending them from another brand', () => {
  const chosen = lib.chooseAccounts(['bluesky'], { bluesky: 'row-a' }, [A, B]).picks
  assert.deepEqual(lib.matchPicks(chosen, [B]), { ids: {}, gone: ['bluesky'] })
  assert.match(lib.accountGoneMessage('bluesky'), /isn't connected any more/)
  // Someone with one account who swaps it for another means the post to follow.
  const only = lib.chooseAccounts(['bluesky'], {}, [A]).picks
  assert.deepEqual(lib.matchPicks(only, [B]), { ids: { bluesky: 'row-b' }, gone: [] })
  // With two to choose from there is no telling which.
  assert.deepEqual(lib.matchPicks(only, [B, { ...B, id: 'row-c', platform_user_id: 'did:c' }]).gone, ['bluesky'])
  // None left: neither list, and the publisher says nothing is connected.
  assert.deepEqual(lib.matchPicks(chosen, []), { ids: {}, gone: [] })
})

test('metadata keeps everything else it held, and odd values are dropped', () => {
  const picks = { bluesky: { id: 'row-a', who: 'did:a' } }
  assert.deepEqual(lib.withAccountPicks({ campaign_id: 'c1' }, picks), { campaign_id: 'c1', accounts: picks })
  assert.equal(lib.withAccountPicks(null, {}), null)
  assert.deepEqual(lib.withAccountPicks({ campaign_id: 'c1', accounts: picks }, {}), { campaign_id: 'c1' })
  for (const bad of [null, [], 'x', { accounts: [] }, { accounts: { bluesky: 'row-a' } }, { accounts: { bluesky: { id: 5 } } }]) {
    assert.deepEqual(lib.accountPicksOf(bad), {})
  }
  assert.deepEqual(lib.accountPicksOf({ accounts: picks }), picks)
})

test('accounts are read for the post\'s own workspace, first connected first', async () => {
  const db = fakeDb({ accounts: [A, B] })
  await lib.pickAccounts(db, SCOPE, ['bluesky'], {})
  await lib.pickAccounts(db, { ownerId: 'owner', accountWorkspaceId: 'client' }, ['bluesky'], {})
  assert.deepEqual(db.calls[0].is, { workspace_id: null })
  assert.equal(db.calls[1].eq.workspace_id, 'client')
  assert.deepEqual(db.calls[0].order, ['created_at', { ascending: true }])
})

test('a failed read never falls back to a different account', async () => {
  const db = fakeDb({ fail: true })
  assert.equal(await lib.pickAccounts(db, SCOPE, ['bluesky'], {}), null)
  assert.deepEqual(await lib.accountIdsFor(db, SCOPE, { bluesky: { id: 'row-b', who: null } }), { ids: { bluesky: 'row-b' }, gone: [] })
})

const inputs = load('lib/publish/post-inputs.ts')
test('a saved post hands its account to the publisher, and a repeat reads the first in its series', async () => {
  const accounts = { bluesky: { id: 'row-b', who: 'did:b' }, linkedin: { id: 'row-li', who: 'li-1', only: true } }
  const db = fakeDb({ accounts: [A, B, LI], posts: { root: { metadata: { accounts, youtube_privacy: 'private' } } } })
  assert.deepEqual(await inputs.publishOptionsFor(db, { platforms: ['bluesky'], metadata: { accounts } }, SCOPE), { accountIds: { bluesky: 'row-b' } })
  assert.deepEqual(
    await inputs.publishOptionsFor(db, { platforms: ['bluesky', 'linkedin'], metadata: null, recurrence_parent_id: 'root' }, SCOPE),
    { accountIds: { bluesky: 'row-b', linkedin: 'row-li' } },
  )
  const gone = fakeDb({ accounts: [A] })
  assert.deepEqual(await inputs.publishOptionsFor(gone, { platforms: ['bluesky'], metadata: { accounts } }, SCOPE), { accountsGone: ['bluesky'] })
  // A post from before this: no account named, the publisher's default.
  assert.deepEqual(await inputs.publishOptionsFor(db, { platforms: ['bluesky'], metadata: null }, SCOPE), {})
})

test('publishToAll uses the saved account for every platform that has one, and sends nothing from a wrong one', async () => {
  const sent = []
  // Where each publisher takes its account id.
  const at = { bluesky: 3, telegram: 4, mastodon: 3, youtube: 3, linkedin: 3, twitter: 3, instagram: 3, facebook: 3, threads: 3 }
  const name = { youtube: 'YouTube', linkedin: 'LinkedIn' }
  const stubs = { './discord': { publishToDiscord: async () => 'd' }, './pinterest': { publishToPinterest: async () => 'p' } }
  for (const [p, i] of Object.entries(at)) {
    stubs[`./${p}`] = { [`publishTo${name[p] ?? p[0].toUpperCase() + p.slice(1)}`]: async (...args) => { sent.push([p, args[i]]); return p === 'bluesky' ? { uri: 'u' } : 'id' } }
  }
  const { publishToAll } = load('lib/publish/index.ts', stubs)
  const platforms = Object.keys(at)
  const ids = Object.fromEntries(platforms.map(p => [p, `acct-${p}`]))
  const ok = await publishToAll('owner', platforms, 'hi', {}, null, {}, [], { accountIds: ids })
  assert.ok(ok.every(r => r.success), JSON.stringify(ok))
  assert.deepEqual(sent, platforms.map(p => [p, `acct-${p}`]))
  sent.length = 0
  const res = await publishToAll('owner', ['bluesky', 'mastodon'], 'hi', {}, null, {}, [], { accountIds: { mastodon: 'm' }, accountsGone: ['bluesky'] })
  assert.deepEqual(sent, [['mastodon', 'm']])
  assert.equal(res[0].success, false)
  assert.match(res[0].userError, /Bluesky account this post was for/)
  assert.ok(!res[0].retryable)
})

test('every publisher falls back to the first connected account', () => {
  for (const f of ['bluesky', 'mastodon', 'linkedin', 'twitter', 'youtube', 'instagram', 'facebook', 'threads', 'telegram']) {
    const src = read(`lib/publish/${f}.ts`)
    const q = src.slice(src.indexOf("from('connected_accounts')"))
    assert.match(q, /\.order\('created_at', \{ ascending: true \}\)/, f)
    assert.doesNotMatch(q.slice(0, 1200), /ascending: false/, f)
  }
  // Compose lists them the same way, so the one shown first is the one used.
  assert.match(read('app/api/workspaces/accounts/route.ts'), /from\('connected_accounts'\)[\s\S]{0,400}\.order\('created_at', \{ ascending: true \}\)/)
})

function files(dir, out = []) {
  for (const n of readdirSync(join(root, dir))) {
    const rel = `${dir}/${n}`
    if (statSync(join(root, rel)).isDirectory()) files(rel, out)
    else if (/\.tsx?$/.test(n)) out.push(rel)
  }
  return out
}

test('every sender of a saved post says whose accounts it uses', () => {
  const callers = [...files('app/api'), ...files('lib')].filter(f => f !== 'lib/publish/post-inputs.ts' && /publishOptionsFor\(/.test(read(f)))
  assert.deepEqual(callers.sort(), ['app/api/posts/publish/route.ts', 'lib/publish/retry-failed.ts'])
  for (const f of callers) {
    for (const call of read(f).match(/publishOptionsFor\([^\n]*/g)) assert.match(call, /accountWorkspaceId \}\)/, `${f}: ${call}`)
  }
})

test('saving a post, a draft or an approval keeps the account and the channel', () => {
  const create = read('app/api/posts/create/route.ts')
  assert.equal(create.match(/\.\.\.\(postMetadata && \{ metadata: postMetadata \}\)/g)?.length, 2, 'both the scheduled and the Post now insert')
  assert.match(create, /accounts\?\.stale\.length/)
  const thread = read('app/api/posts/create-thread/route.ts')
  assert.match(thread, /\.\.\.\(accountMetadata && \{ metadata: accountMetadata \}\)/, 'Retry of a thread part needs it')
  assert.doesNotMatch(thread, /selectedAccountIds\?\.\['/)
  const draft = read('app/api/posts/draft/route.ts')
  assert.match(draft, /updateData\.metadata = withAccountPicks\(youtubeMetadata \?\? existing\.metadata, accounts\.picks\)/)
  assert.match(draft, /insertPayload\.metadata = metadata/)
  assert.match(draft, /updateData\.destinations = channels/)
  assert.match(draft, /insertPayload\.destinations = channels/)
  const compose = read('app/compose/page.tsx')
  const bodies = compose.split("fetch('/api/posts/draft'").slice(1).map(s => s.slice(0, 1200))
  assert.equal(bodies.length, 2)
  for (const b of bodies) { assert.match(b, /destinations: selectedDestinations/); assert.match(b, /selectedAccountIds,/) }
  assert.match(compose, /matchPicks\(accountPicksOf\(draft\.metadata\), scope\.accounts \?\? \[\]\)/)
})

test('an evergreen copy keeps the picture and the account', () => {
  const src = read('lib/inngest.ts')
  const job = src.slice(src.indexOf('Create the recycled post'), src.indexOf('Create the recycled post') + 900)
  assert.match(job, /media_urls: post\.media_urls/)
  assert.match(job, /withAccountPicks\(null, accountPicksOf\(post\.metadata\)\)/)
})
