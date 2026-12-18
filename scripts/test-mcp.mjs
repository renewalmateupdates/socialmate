#!/usr/bin/env node
/**
 * SocialMate's MCP server (Dec 18, 2026): app/api/mcp, lib/mcp/*.
 *
 * Claude and ChatGPT schedule posts through it with an OAuth token from
 * Supabase's OAuth 2.1 server. This holds the pure rules (auth challenge,
 * metadata, token check, rate limit, time check, what is shown) and that each
 * tool goes through the app's own routes, never a second copy of them.
 *
 *   node scripts/test-mcp.mjs
 */
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(join(root, 'package.json'))
const ts = require('typescript')
const read = p => readFileSync(join(root, p), 'utf8')
const code = src => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1')

const { outputText } = ts.transpileModule(read('lib/mcp/core.ts'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 },
})
const mod = { exports: {} }
new Function('module', 'exports', 'require', outputText)(mod, mod.exports, require)
const core = mod.exports

const jwt = claims => `x.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.sig`

test('the 401 challenge points at the protected resource metadata', () => {
  const h = core.wwwAuthenticate('https://socialmate.studio')
  assert.equal(h, 'Bearer resource_metadata="https://socialmate.studio/.well-known/oauth-protected-resource/api/mcp"')
  assert.match(core.wwwAuthenticate('https://socialmate.studio', 'invalid_token'), /^Bearer error="invalid_token", resource_metadata=/)
})

test('metadata names this server and Supabase as the authorization server', () => {
  const m = core.protectedResourceMetadata('https://socialmate.studio', 'https://abc.supabase.co/')
  assert.equal(m.resource, 'https://socialmate.studio/api/mcp')
  assert.deepEqual(m.authorization_servers, ['https://abc.supabase.co/auth/v1'])
  assert.deepEqual(m.bearer_methods_supported, ['header'])
})

test('only OAuth client tokens are taken, never a browser session token', () => {
  assert.equal(core.isOAuthClientToken(core.tokenClaims(jwt({ sub: 'u', client_id: 'c1' }))), true)
  assert.equal(core.isOAuthClientToken(core.tokenClaims(jwt({ sub: 'u', aal: 'aal1' }))), false)
  assert.equal(core.isOAuthClientToken(core.tokenClaims('not-a-jwt')), false)
  assert.equal(core.isOAuthClientToken(core.tokenClaims(jwt({ client_id: '' }))), false)
  assert.equal(core.tokenClaims(null), null)
})

test('session tokens are taken only on a dev server that asks for them', () => {
  assert.equal(core.devSessionTokensAllowed({ NODE_ENV: 'development', MCP_DEV_SESSION_TOKENS: '1' }), true)
  assert.equal(core.devSessionTokensAllowed({ NODE_ENV: 'production', MCP_DEV_SESSION_TOKENS: '1' }), false)
  assert.equal(core.devSessionTokensAllowed({ NODE_ENV: 'development' }), false)
})

test('the burst limit is per account and slides', () => {
  const allow = core.makeBurstLimiter(3, 1000)
  assert.ok(allow('a', 0) && allow('a', 1) && allow('a', 2))
  assert.equal(allow('a', 3), false)
  assert.equal(allow('b', 3), true)
  assert.equal(allow('a', 1001), true)
})

test('a scheduled time names its offset and is in the future', () => {
  const now = new Date('2026-12-18T12:00:00Z')
  assert.equal(core.scheduledAtProblem('2026-12-20T14:00:00Z', now), null)
  assert.equal(core.scheduledAtProblem('2026-12-20T09:00:00-05:00', now), null)
  assert.match(core.scheduledAtProblem('2026-12-20T09:00', now), /offset/)
  assert.match(core.scheduledAtProblem('tomorrow', now), /offset/)
  assert.match(core.scheduledAtProblem('2026-12-17T09:00:00Z', now), /future/)
})

test('route errors read as the app wrote them, with the upgrade link', () => {
  assert.equal(core.routeErrorText(400, { error: 'Too long for X' }), 'Too long for X')
  assert.equal(core.routeErrorText(403, { error: 'Limit', upgrade: 'Upgrade', upgradeHref: '/pricing' }),
    'Limit Upgrade. https://socialmate.studio/pricing')
  assert.equal(core.routeErrorText(500, null), 'SocialMate answered 500.')
})

test('accounts never show a token', () => {
  const a = core.publicAccount({ platform: 'bluesky', account_name: 'me.bsky', access_token: 'SECRET', refresh_token: 'R', workspace_id: null })
  assert.deepEqual(a, { platform: 'bluesky', name: 'me.bsky', workspace_id: null })
  assert.ok(!JSON.stringify(a).includes('SECRET'))
})

test('queued posts are trimmed', () => {
  const p = core.publicPost({ id: 'p', status: 'scheduled', scheduled_at: 't', platforms: ['x'], content: 'a'.repeat(400), access: 'no' })
  assert.equal(p.content.length, 280)
  assert.deepEqual(Object.keys(p).sort(), ['can_manage', 'content', 'id', 'platforms', 'scheduled_at', 'status', 'workspace_id'])
})

test('tools call the app routes, not copies of them', () => {
  const s = code(read('lib/mcp/server.ts'))
  assert.match(s, /from '@\/app\/api\/posts\/create\/route'/)
  assert.match(s, /from '@\/app\/api\/workspaces\/posts\/route'/)
  assert.match(s, /connectedPlatformsFor\(/)
  assert.ok(!/from\('posts'\)\.(insert|update|delete)/.test(s), 'no direct writes to posts')
  assert.ok(!/ai-credits|deductAiCredits|gemini/i.test(s), 'no AI spend in v1')
  for (const tool of ['list_connected_accounts', 'schedule_post', 'list_queue', 'cancel_scheduled_post', 'delete_post']) {
    assert.match(s, new RegExp(`registerTool\\('${tool}'`))
  }
})

test('the MCP route asks getSignedInUser, checks the token kind and rate limits', () => {
  const r = code(read('app/api/mcp/route.ts'))
  assert.match(r, /getSignedInUser\(supabase, token\)/)
  assert.match(r, /isOAuthClientToken\(/)
  assert.match(r, /www-authenticate/)
  assert.match(r, /burst\(user\.id\)/)
  assert.match(r, /callsLastHour\(user\.id\)/)
  assert.ok(!/body\.(user_?id|userId)/.test(r), 'never a user id from the request')
})

test('the routes the tools reuse accept a bearer and still ask getSignedInUser', () => {
  for (const f of ['app/api/posts/create/route.ts', 'app/api/workspaces/posts/route.ts']) {
    const src = code(read(f))
    assert.match(src, /supabaseForRequest\(request\)/, f)
    assert.match(src, /getSignedInUser\(supabase, bearer\)/, f)
  }
})

test('the metadata is served where clients look', () => {
  const src = read('app/.well-known/oauth-protected-resource/[[...path]]/route.ts')
  assert.match(src, /protectedResourceMetadata\(/)
})

// Dec 18: the page passed supabase.auth, so getSignedInUser read
// supabase.auth.auth.getUser() and threw; the page sat on "Checking the
// request" and nobody could connect.
test('the consent page hands getSignedInUser the client, not its auth', () => {
  const src = read('app/oauth/consent/page.tsx')
  assert.match(src, /getSignedInUser\(supabase\)/)
  assert.doesNotMatch(src, /getSignedInUser\(supabase\.auth/)
})

// Dec 18: list_queue spans client workspaces while list_connected_accounts
// reads one, so Claude called Mastodon missing for client-workspace posts.
test('queued posts name their workspace, and the tools say accounts are per workspace', () => {
  assert.match(read('lib/mcp/core.ts'), /workspace_id: typeof row\.workspace_id === 'string'/)
  const src = read('lib/mcp/server.ts')
  assert.match(src, /each post names its workspace_id\. Connected accounts belong to a workspace/)
  assert.match(src, /Client workspaces have their own accounts/)
})

// Dec 18: Claude's directory form asks for annotations.title on every tool.
test('every tool repeats its title in its annotations', () => {
  const src = read('lib/mcp/server.ts')
  assert.equal((src.match(/annotations: \{ title: '/g) || []).length, 5)
})
