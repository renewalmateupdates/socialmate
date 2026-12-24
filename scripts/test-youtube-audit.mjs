#!/usr/bin/env node
/**
 * What YouTube's API Services audit checks, held in place (Nov 28, 2026).
 *
 * Read against YouTube's Developer Policies (III.E.4) before the audit:
 *   - every upload went out Public, with no choice of Public, Unlisted or
 *     Private, which the policies require any uploading app to show;
 *   - the channel details stored at connect were never refreshed, and the
 *     policies allow 30 days before they must be refreshed or deleted;
 *   - Disconnect deleted the row from the browser, ignoring errors, and never
 *     revoked SocialMate's access at Google; lib/disconnect-account.ts
 *     was never called.
 * Also found on the way: Retry and the admin rescue passed no media, so a
 * retried post went out without its picture or video.
 *
 *   node scripts/test-youtube-audit.mjs
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'
import { loadTs, repoRoot as root } from './lib/load-ts.mjs'

const read = p => readFileSync(join(root, p), 'utf8').replace(/\r\n/g, '\n')
const yt = loadTs(join(root, 'lib/youtube.ts'))
const inputs = loadTs(join(root, 'lib/publish/post-inputs.ts'))
const channel = loadTs(join(root, 'lib/youtube-channel.ts'))
const DAY = 86_400_000

// ── The visibility choice ────────────────────────────────────────────────────

test('YouTube offers exactly public, unlisted and private, Public by default', () => {
  assert.deepEqual([...yt.YOUTUBE_PRIVACY], ['public', 'unlisted', 'private'])
  assert.equal(yt.DEFAULT_YOUTUBE_PRIVACY, 'public')
  for (const p of yt.YOUTUBE_PRIVACY) assert.ok(yt.YOUTUBE_PRIVACY_LABELS[p]?.label, `${p} has a label`)
})

test('only the three values YouTube accepts get through', () => {
  for (const ok of ['public', 'unlisted', 'private']) assert.equal(yt.parseYouTubePrivacy(ok), ok)
  for (const bad of ['PUBLIC', 'friends', '', null, undefined, 1, {}]) assert.equal(yt.parseYouTubePrivacy(bad), null)
})

test("a post's saved choice is read back, and older posts read as Public", () => {
  assert.equal(yt.youtubePrivacyOf({ youtube_privacy: 'unlisted' }), 'unlisted')
  assert.equal(yt.youtubePrivacyOf({ youtube_privacy: 'friends' }), 'public')
  assert.equal(yt.youtubePrivacyOf({}), 'public')
  assert.equal(yt.youtubePrivacyOf(null), 'public')
})

test('the choice is saved only with YouTube posts, merged into what the row holds', () => {
  assert.equal(yt.metadataWithYouTubePrivacy(null, ['bluesky'], 'private'), undefined)
  assert.equal(yt.metadataWithYouTubePrivacy(null, null, 'private'), undefined)
  assert.deepEqual(yt.metadataWithYouTubePrivacy(null, ['youtube'], 'private'), { youtube_privacy: 'private' })
  assert.deepEqual(yt.metadataWithYouTubePrivacy(null, ['youtube'], undefined), { youtube_privacy: 'public' })
  assert.deepEqual(
    yt.metadataWithYouTubePrivacy({ publish_attempts: 2, youtube_privacy: 'unlisted' }, ['x', 'youtube'], undefined),
    { publish_attempts: 2, youtube_privacy: 'unlisted' },
  )
  assert.deepEqual(
    yt.metadataWithYouTubePrivacy({ publish_attempts: 2 }, ['youtube'], 'private'),
    { publish_attempts: 2, youtube_privacy: 'private' },
  )
})

test('a save with YouTube ticked refuses a value YouTube would reject', () => {
  assert.equal(yt.youtubePrivacyProblem(['bluesky'], 'friends'), null)
  assert.equal(yt.youtubePrivacyProblem(['youtube'], undefined), null)
  assert.equal(yt.youtubePrivacyProblem(['youtube'], 'unlisted'), null)
  assert.match(yt.youtubePrivacyProblem(['youtube'], 'friends'), /Public, Unlisted or Private/)
})

// ── From a saved post to the upload ──────────────────────────────────────────

function postsDb(rows) {
  const reads = []
  return {
    reads,
    from(table) {
      return {
        select() {
          return {
            eq(col, val) {
              return { maybeSingle: async () => { reads.push({ table, col, val }); return { data: rows[val] ?? null, error: null } } }
            },
          }
        },
      }
    },
  }
}

test("publishOptionsFor reads the post's choice, and a recurring copy reads its series'", async () => {
  const db = postsDb({ root1: { metadata: { youtube_privacy: 'private' } } })
  assert.deepEqual(await inputs.publishOptionsFor(db, { platforms: ['bluesky'], metadata: { youtube_privacy: 'private' } }), {})
  assert.deepEqual(await inputs.publishOptionsFor(db, { platforms: ['youtube'], metadata: { youtube_privacy: 'unlisted' } }), { youtubePrivacy: 'unlisted' })
  assert.equal(db.reads.length, 0, 'a post with its own choice needs no lookup')
  // The publish job copies a recurring post without its metadata.
  assert.deepEqual(await inputs.publishOptionsFor(db, { platforms: ['youtube'], metadata: null, recurrence_parent_id: 'root1' }), { youtubePrivacy: 'private' })
  assert.deepEqual(await inputs.publishOptionsFor(db, { platforms: ['youtube'], metadata: {} }), { youtubePrivacy: 'public' })
})

test('postMediaUrls keeps links and drops credit lines', () => {
  assert.deepEqual(inputs.postMediaUrls(['https://a/v.mp4', 'Photo by Someone on Unsplash', 3, 'ftp://x']), ['https://a/v.mp4'])
  assert.deepEqual(inputs.postMediaUrls(null), [])
})

test('the upload sends the chosen visibility, never a fixed Public', () => {
  const src = read('lib/publish/youtube.ts')
  assert.match(src, /privacyStatus: privacy\b/)
  assert.doesNotMatch(src, /privacyStatus:\s*'public'/)
  assert.match(read('lib/publish/index.ts'), /publishToYouTube\([^\n]*options\.youtubePrivacy, options\.youtubeDetails\)/)
})

/** The text of each publishToAll(...) call under app/ and lib/, found by walking the tree. */
function publishCalls() {
  const calls = []
  const walk = dir => {
    for (const name of readdirSync(join(root, dir))) {
      const rel = `${dir}/${name}`
      if (statSync(join(root, rel)).isDirectory()) { walk(rel); continue }
      if (!/\.tsx?$/.test(name)) continue
      const src = read(rel)
      let i = -1
      while ((i = src.indexOf('publishToAll(', i + 1)) !== -1) {
        if (/export async function\s*$/.test(src.slice(Math.max(0, i - 30), i))) continue
        let depth = 0, j = i + 'publishToAll'.length
        for (; j < src.length; j++) {
          if (src[j] === '(') depth++
          else if (src[j] === ')' && --depth === 0) break
        }
        calls.push({ file: rel, text: src.slice(i, j + 1) })
      }
    }
  }
  walk('app'); walk('lib')
  return calls
}

test('every publishToAll call passes the post\'s choices, and saved posts pass their media', () => {
  const calls = publishCalls()
  // Post now, the scheduled publish, and the one retry everything else goes through.
  assert.deepEqual(calls.map(c => c.file).sort(), ['app/api/posts/create/route.ts', 'app/api/posts/publish/route.ts', 'lib/publish/retry-failed.ts'])
  for (const { file, text } of calls) {
    assert.match(text, /publishOptions|youtubePrivacy/, `${file} calls publishToAll without the post's choices`)
    if (/publishOptions\d?\)\s*$/.test(text)) {
      assert.match(read(file), /= await publishOptionsFor\(/, `${file} passes options it didn't build with publishOptionsFor`)
    }
    if (file !== 'app/api/posts/create/route.ts') {
      assert.match(text, /postMediaUrls\(|imageMediaUrls/, `${file} publishes a saved post without its media`)
    }
  }
})

// ── Compose and the save routes ──────────────────────────────────────────────

test('Compose shows the choice with YouTube and sends it with every save', () => {
  const src = read('app/compose/page.tsx')
  assert.match(src, /selectedPlatforms\.includes\('youtube'\) && \(\s*<YouTubeVisibility/)
  // Each save's request, up to the end of its JSON body.
  const all = src.match(/fetch\('\/api\/posts\/(create|draft)'[\s\S]*?\}\),/g) ?? []
  assert.ok(all.length >= 5, `found ${all.length} saves`)
  for (const call of all) assert.match(call, /youtubePrivacy/, `a save leaves out youtubePrivacy:\n${call.slice(0, 80)}`)
  assert.match(src, /setYoutubePrivacy\(youtubePrivacyOf\(/, 'a reopened draft keeps its choice')
})

test('the picker is a labelled radio group with phone-sized targets', () => {
  const src = read('components/YouTubeVisibility.tsx')
  assert.match(src, /role="radiogroup"/)
  assert.match(src, /role="radio"/)
  assert.match(src, /aria-checked=\{selected\}/)
  assert.match(src, /min-h-\[44px\]/)
  assert.match(src, /YOUTUBE_PRIVACY\.map/)
})

test('the create and draft routes validate the choice and save it as metadata', () => {
  const create = read('app/api/posts/create/route.ts')
  assert.match(create, /youtubePrivacyProblem\(platforms, youtubePrivacy\)/)
  assert.match(create, /const postMetadata = withAccountPicks\(youtubeMetadata, accountPicks\)/)
  assert.equal((create.match(/\.\.\.\(postMetadata && \{ metadata: postMetadata \}\)/g) ?? []).length, 2, 'scheduled and Post now inserts')
  const draft = read('app/api/posts/draft/route.ts')
  assert.match(draft, /youtubePrivacyProblem\(platforms, body\.youtubePrivacy\)/)
  assert.match(draft, /metadataWithYouTubePrivacy\(existing\.metadata, platforms, body\.youtubePrivacy\)/, 'an edit merges into the saved metadata')
  assert.match(draft, /metadataWithYouTubePrivacy\(null, platforms, body\.youtubePrivacy\)/)
})

// ── Channel details within 30 days ───────────────────────────────────────────

function accountsDb({ failDelete = false } = {}) {
  const ops = []
  return {
    ops,
    from(table) {
      return {
        delete: () => ({ eq: async (col, val) => { ops.push({ op: 'delete', table, val }); return { error: failDelete ? { message: 'nope' } : null } } }),
        update: values => ({ eq: async (col, val) => { ops.push({ op: 'update', table, values, val }); return { error: null } } }),
      }
    },
  }
}

function fakeFetch(answers) {
  const calls = []
  const fn = async (url, init = {}) => {
    calls.push({ url: String(url), init })
    const a = answers.find(x => String(url).includes(x.match))
    if (!a) throw new Error(`unexpected fetch ${url}`)
    if (a.throws) throw new Error(a.throws)
    return { ok: a.status >= 200 && a.status < 300, status: a.status, json: async () => a.body ?? {} }
  }
  fn.calls = calls
  return fn
}

const NOW = Date.parse('2026-11-28T12:00:00Z')
const row = (over = {}) => ({
  id: 'acc1', user_id: 'u1', account_name: 'Old', platform_user_id: 'UC1', refresh_token: 'r1',
  created_at: new Date(NOW - 25 * DAY).toISOString(), metadata: { keep: 1 }, ...over,
})

test('refresh is due at 20 days, measured from the last refresh or the connect', () => {
  assert.ok(channel.CHANNEL_REFRESH_DAYS < channel.CHANNEL_DELETE_DAYS && channel.CHANNEL_DELETE_DAYS < 30)
  assert.equal(channel.channelRefreshDue({ created_at: new Date(NOW - 19 * DAY).toISOString() }, NOW), false)
  assert.equal(channel.channelRefreshDue({ created_at: new Date(NOW - 21 * DAY).toISOString() }, NOW), true)
  assert.equal(channel.channelRefreshDue({
    created_at: new Date(NOW - 100 * DAY).toISOString(),
    metadata: { channel_refreshed_at: new Date(NOW - 5 * DAY).toISOString() },
  }, NOW), false)
})

test('a refresh saves what YouTube says now and stamps the time', async () => {
  const db = accountsDb()
  const f = fakeFetch([
    { match: 'oauth2.googleapis.com/token', status: 200, body: { access_token: 'a2', expires_in: 3600 } },
    { match: 'youtube/v3/channels', status: 200, body: { items: [{ id: 'UC1', snippet: { title: 'New name', thumbnails: { default: { url: 'https://img/1' } } } }] } },
  ])
  assert.deepEqual(await channel.refreshYouTubeChannel(db, row(), { fetchImpl: f, now: NOW }), { result: 'refreshed' })
  const [op] = db.ops
  assert.equal(op.op, 'update')
  assert.equal(op.values.account_name, 'New name')
  assert.equal(op.values.profile_image_url, 'https://img/1')
  assert.equal(op.values.access_token, 'a2')
  assert.deepEqual(op.values.metadata, { keep: 1, channel_refreshed_at: new Date(NOW).toISOString() })
  assert.match(String(f.calls[0].init.body), /grant_type=refresh_token/)
})

test('access removed at Google deletes the connection', async () => {
  const db = accountsDb()
  const f = fakeFetch([{ match: 'oauth2.googleapis.com/token', status: 400, body: { error: 'invalid_grant' } }])
  assert.deepEqual(await channel.refreshYouTubeChannel(db, row(), { fetchImpl: f, now: NOW }), { result: 'removed', reason: 'revoked' })
  assert.deepEqual(db.ops.map(o => o.op), ['delete'])
})

test('a passing outage is retried, until the details would be too old to keep', async () => {
  const outage = fakeFetch([{ match: 'oauth2.googleapis.com/token', status: 503 }])
  const db1 = accountsDb()
  const res1 = await channel.refreshYouTubeChannel(db1, row(), { fetchImpl: outage, now: NOW })
  assert.equal(res1.result, 'failed')
  assert.equal(db1.ops.length, 0, 'nothing deleted or changed on a failure')

  const offline = fakeFetch([{ match: 'oauth2.googleapis.com/token', throws: 'network down' }])
  assert.equal((await channel.refreshYouTubeChannel(accountsDb(), row(), { fetchImpl: offline, now: NOW })).result, 'failed')

  const db2 = accountsDb()
  const old = row({ created_at: new Date(NOW - 29 * DAY).toISOString(), metadata: null })
  assert.deepEqual(await channel.refreshYouTubeChannel(db2, old, { fetchImpl: outage, now: NOW }), { result: 'removed', reason: 'stale' })
  assert.deepEqual(db2.ops.map(o => o.op), ['delete'])
})

test('a channel that no longer exists, or no refresh token, deletes the connection', async () => {
  const gone = fakeFetch([
    { match: 'oauth2.googleapis.com/token', status: 200, body: { access_token: 'a2' } },
    { match: 'youtube/v3/channels', status: 200, body: { items: [] } },
  ])
  assert.deepEqual(await channel.refreshYouTubeChannel(accountsDb(), row(), { fetchImpl: gone, now: NOW }), { result: 'removed', reason: 'no_channel' })

  const never = fakeFetch([])
  assert.deepEqual(await channel.refreshYouTubeChannel(accountsDb(), row({ refresh_token: null }), { fetchImpl: never, now: NOW }), { result: 'removed', reason: 'no_refresh_token' })
  assert.equal(never.calls.length, 0)
})

test('a failed delete is reported, not counted as removed', async () => {
  const f = fakeFetch([{ match: 'oauth2.googleapis.com/token', status: 400, body: { error: 'invalid_grant' } }])
  const res = await channel.refreshYouTubeChannel(accountsDb({ failDelete: true }), row(), { fetchImpl: f, now: NOW })
  assert.equal(res.result, 'failed')
})

test('the daily job is registered, keeps tokens out of step output, and connect stamps the time', () => {
  const route = read('app/api/inngest/route.ts')
  assert.match(route, /import \{ refreshYouTubeChannels \} from '@\/lib\/inngest-youtube'/)
  assert.match(route, /functions: \[[\s\S]*\brefreshYouTubeChannels,[\s\S]*\]/)
  const job = read('lib/inngest-youtube.ts')
  const lookup = job.slice(job.indexOf("step.run('find-due'"), job.indexOf('let failed'))
  assert.doesNotMatch(lookup, /token/, 'the lookup step must not return tokens')
  assert.match(job, /cron: '\d+ \d+ \* \* \*'/, 'daily, not sub-hourly')
  const callback = read('app/api/accounts/youtube/callback/route.ts')
  assert.match(callback, /metadata: \{ \.\.\.priorMeta, channel_refreshed_at \}/)
  assert.match(callback, /metadata: \{ channel_refreshed_at \}/)
})

// ── Disconnect ───────────────────────────────────────────────────────────────

test('revoking at Google treats an already-dead token as done', async () => {
  assert.equal(await channel.revokeGoogleToken('t', fakeFetch([{ match: 'oauth2.googleapis.com/revoke', status: 200 }])), true)
  assert.equal(await channel.revokeGoogleToken('t', fakeFetch([{ match: 'oauth2.googleapis.com/revoke', status: 400 }])), true)
  assert.equal(await channel.revokeGoogleToken('t', fakeFetch([{ match: 'oauth2.googleapis.com/revoke', status: 503 }])), false)
  assert.equal(await channel.revokeGoogleToken('t', fakeFetch([{ match: 'oauth2.googleapis.com/revoke', throws: 'down' }])), false)
  const unused = fakeFetch([])
  assert.equal(await channel.revokeGoogleToken(null, unused), false)
  assert.equal(unused.calls.length, 0)
})

test('Disconnect goes through the route, which revokes, and says YouTube is untouched', () => {
  const page = read('app/accounts/page.tsx')
  assert.match(page, /fetch\('\/api\/accounts\/disconnect'/)
  assert.match(page, /\{YOUTUBE_DISCONNECT_NOTE\}/)
  assert.doesNotMatch(page, /from\('connected_accounts'\)\.delete\(\)/, 'the page never deletes a connection itself')
  assert.match(yt.YOUTUBE_DISCONNECT_NOTE, /Nothing changes on YouTube/)

  // The revoking itself is exercised in scripts/test-one-social-account.mjs.
  assert.match(read('lib/disconnect-account.ts'), /endPlatformAccess\(getSupabaseAdmin\(\), account\)/)
  assert.match(read('lib/platform-access.ts'), /revokeGoogleToken\(account\.refresh_token \|\| account\.access_token\)/)
})

test('the privacy policy says what the app now does', () => {
  const page = read('app/privacy/page.tsx')
  assert.match(page, /\(Public, Unlisted or Private\)/)
  assert.match(page, /at least every 30 days/)
  assert.match(page, /doesn&apos;t change or delete anything on YouTube/)
  // Google's verification checklist asks for Data Transfer by name: to whom YouTube data goes, and why.
  assert.match(page, /We do not transfer YouTube data to anyone else/)
  assert.match(page, /only to read your channel details and upload the videos you schedule/)
})
