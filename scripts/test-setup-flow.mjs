#!/usr/bin/env node
/**
 * Tests for setup (/onboarding) surviving a trip to a platform's consent screen.
 *
 * Setup used to open each consent screen in a new tab and keep its place in
 * React state. On Dec 3, 2026 a TikTok signup added a video, ended up back at
 * "Welcome", connected TikTok again and never posted. Now the consent screen
 * opens in the same tab, the place is saved, and proxy.ts brings the connect
 * callback back into setup.
 *
 *   node scripts/test-setup-flow.mjs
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
const read = p => readFileSync(join(root, p), 'utf8').replace(/\r\n/g, '\n')

function load(rel, stubs = {}) {
  const { outputText } = ts.transpileModule(read(rel), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  })
  const mod = { exports: {} }
  const localRequire = id => {
    if (stubs[id]) return stubs[id]
    if (id.startsWith('@/lib/')) return load(`lib/${id.slice('@/lib/'.length)}.ts`, stubs)
    return require(id)
  }
  new Function('module', 'exports', 'require', outputText)(mod, mod.exports, localRequire)
  return mod.exports
}

const setup = load('lib/setup-state.ts')
const errors = load('lib/connect-errors.ts')
const params = query => new URLSearchParams(query)

test('a connect setup started comes back to setup', () => {
  assert.equal(setup.setupReturnPath('/accounts', params('success=tiktok_connected'), 'tiktok'), '/onboarding?connected=tiktok')
  assert.equal(setup.setupReturnPath('/accounts', params('success=linkedin_connected'), 'linkedin'), '/onboarding?connected=linkedin')
  assert.equal(setup.setupReturnPath('/accounts', params('error=tiktok_denied'), 'tiktok'), '/onboarding?connect_error=tiktok_denied')
  assert.equal(
    setup.setupReturnPath('/accounts', params('error=twitter_plan_limit&limit=1&plan=free'), 'twitter'),
    '/onboarding?connect_error=twitter_plan_limit&limit=1&plan=free',
  )
  const until = setup.setupReturnPath('/accounts', params('error=mastodon_in_cooldown&until=2026-12-30T00%3A00%3A00Z'), 'mastodon')
  assert.equal(new URL(until, 'https://x.test').searchParams.get('until'), '2026-12-30T00:00:00Z')
})

test('every other landing stays where it was', () => {
  // Discord still needs a channel picked on /accounts.
  assert.equal(setup.setupReturnPath('/accounts', params('success=discord_connected'), 'discord'), null)
  // Another platform's result, or no connect from setup at all.
  assert.equal(setup.setupReturnPath('/accounts', params('success=tiktok_connected'), 'linkedin'), null)
  assert.equal(setup.setupReturnPath('/accounts', params('error=linkedin_denied'), 'tiktok'), null)
  assert.equal(setup.setupReturnPath('/accounts', params('success=tiktok_connected'), undefined), null)
  assert.equal(setup.setupReturnPath('/accounts', params(''), 'tiktok'), null)
  assert.equal(setup.setupReturnPath('/dashboard', params('success=tiktok_connected'), 'tiktok'), null)
  // The cookie is the visitor's to write: only a plain platform id counts.
  assert.equal(setup.setupReturnPath('/accounts', params('success=a%2Fb_connected'), 'a/b'), null)
})

test('the cookie is read back from a crowded cookie string', () => {
  assert.equal(setup.readSetupReturnCookie('a=1; sm_setup_return=discord; b=2'), 'discord')
  assert.equal(setup.readSetupReturnCookie('sm_setup_return=tiktok'), 'tiktok')
  assert.equal(setup.readSetupReturnCookie('xsm_setup_return=tiktok'), null)
  assert.equal(setup.readSetupReturnCookie('a=1'), null)
})

test('a connect started from a post goes back to the post, and only one page waits', () => {
  const back = (query, cookie) => setup.setupReturnPath('/accounts', params(query), cookie, '/compose')
  assert.equal(back('success=linkedin_connected', 'linkedin'), '/compose?connected=linkedin')
  assert.equal(back('error=linkedin_plan_limit&limit=1&plan=free', 'linkedin'), '/compose?connect_error=linkedin_plan_limit&limit=1&plan=free')
  assert.equal(back('success=discord_connected', 'discord'), null, 'a channel is still to be picked on /accounts')
  assert.equal(back('success=mastodon_connected', 'linkedin'), null)
  assert.equal(setup.waitingPage('discord', 'sm_compose_return=discord'), '/compose')
  assert.equal(setup.waitingPage('discord', 'sm_setup_return=discord'), '/onboarding')
  assert.equal(setup.waitingPage('discord', 'sm_compose_return=linkedin'), null)
  const src = read('lib/setup-state.ts')
  assert.match(src, /setSetupReturnCookie\(platform: string\): void \{\n  clearComposeReturnCookie\(\)/)
  assert.match(src, /setComposeReturnCookie\(platform: string\): void \{\n  clearSetupReturnCookie\(\)/)
  const proxy = read('proxy.ts')
  assert.match(proxy, /cameFrom\(COMPOSE_RETURN_COOKIE, '\/compose'\)/)
  assert.match(proxy, /cookies\.delete\(COMPOSE_RETURN_COOKIE\)/)
})

const snapshot = over => JSON.stringify({
  userId: 'u1', savedAt: 1_000_000, step: 3, name: 'Sam', goal: 'grow', irisOptIn: false,
  irisTouched: true, platform: 'tiktok', connected: false, quickMode: false, post: '', date: '', time: '', ...over,
})

test('a saved place is only given back to its owner, for a day', () => {
  const now = 1_000_000 + 60_000
  const saved = setup.parseSetupSnapshot(snapshot(), 'u1', now)
  assert.equal(saved.step, 3)
  assert.equal(saved.name, 'Sam')
  assert.equal(saved.platform, 'tiktok')
  assert.equal(saved.irisOptIn, false)
  assert.equal(saved.irisTouched, true)

  assert.equal(setup.parseSetupSnapshot(snapshot(), 'someone-else', now), null)
  assert.equal(setup.parseSetupSnapshot(snapshot(), 'u1', 1_000_000 + 25 * 60 * 60 * 1000), null)
  for (const step of [0, 5, 2.5, '3']) {
    assert.equal(setup.parseSetupSnapshot(snapshot({ step }), 'u1', now), null, `step ${step}`)
  }
  assert.equal(setup.parseSetupSnapshot('{not json', 'u1', now), null)
  assert.equal(setup.parseSetupSnapshot('null', 'u1', now), null)
  assert.equal(setup.parseSetupSnapshot(null, 'u1', now), null)
  // A field of the wrong type is dropped, not trusted.
  assert.equal(setup.parseSetupSnapshot(snapshot({ name: 7, goal: {} }), 'u1', now).name, '')
  assert.equal(setup.parseSetupSnapshot(snapshot({ name: 7, goal: {} }), 'u1', now).goal, null)
})

test('a refused connect says why', () => {
  assert.equal(errors.connectErrorMessage('twitter_denied'), 'X connection cancelled')
  assert.match(errors.connectErrorMessage('tiktok_state_missing'), /expired or was finished in a different browser/)
  assert.equal(
    errors.connectErrorMessage('linkedin_plan_limit', { limit: '1', plan: 'free' }),
    'Your free plan allows 1 LinkedIn account. Disconnect one first, or upgrade for more.',
  )
  assert.equal(errors.connectErrorMessage('mastodon_instance_unreachable'), 'Could not reach that Mastodon instance')
  assert.equal(errors.connectErrorMessage('tiktok_token_failed'), 'Could not connect TikTok. Please try again.')
  assert.equal(errors.connectErrorMessage('something_odd'), 'Could not connect. Please try again.')
})

// ── proxy.ts, run for real with a stubbed session ───────────────────────────

const { NextRequest } = require('next/server')

function proxyWith(user) {
  return load('proxy.ts', {
    '@supabase/ssr': { createServerClient: () => ({ auth: { getUser: async () => ({ data: { user } }) } }) },
  }).proxy
}

const request = (url, cookie) => new NextRequest(url, cookie ? { headers: { cookie } } : undefined)

test('proxy sends the callback landing back into setup, once', async () => {
  const proxy = proxyWith({ id: 'u1' })
  const res = await proxy(request('https://socialmate.studio/accounts?success=tiktok_connected', 'sm_setup_return=tiktok'))
  assert.equal(res.status, 307)
  assert.equal(res.headers.get('location'), 'https://socialmate.studio/onboarding?connected=tiktok')
  // The cookie is spent: the next visit to /accounts is just /accounts.
  assert.match(res.headers.get('set-cookie') ?? '', /sm_setup_return=;/)
})

test('proxy leaves an ordinary connect on /accounts', async () => {
  const proxy = proxyWith({ id: 'u1' })
  const plain = await proxy(request('https://socialmate.studio/accounts?success=tiktok_connected'))
  assert.equal(plain.headers.get('location'), null)
  const discord = await proxy(request('https://socialmate.studio/accounts?success=discord_connected', 'sm_setup_return=discord'))
  assert.equal(discord.headers.get('location'), null)
})

test('proxy still asks a signed-out visitor to sign in first', async () => {
  const proxy = proxyWith(null)
  const res = await proxy(request('https://socialmate.studio/accounts?success=tiktok_connected', 'sm_setup_return=tiktok'))
  const back = new URL(res.headers.get('location'))
  assert.equal(back.pathname, '/login')
  assert.equal(back.searchParams.get('redirect'), '/accounts?success=tiktok_connected')
})

test('signing in goes back to the same tab, and never carries Next\'s own marker', async () => {
  const proxy = proxyWith(null)
  const to = async url => new URL((await proxy(request(url))).headers.get('location')).searchParams.get('redirect')
  assert.equal(await to('https://socialmate.studio/settings?tab=Plan'), '/settings?tab=Plan')
  assert.equal(await to('https://socialmate.studio/settings?tab=Plan&_rsc=1abc'), '/settings?tab=Plan')
  assert.equal(await to('https://socialmate.studio/settings?_rsc=1abc'), '/settings')
  assert.equal(await to('https://socialmate.studio/settings'), '/settings')
  // Clips checks the sign-in itself, so it keeps its own tab.
  assert.match(readFileSync('app/clips/page.tsx', 'utf8'), /TABS\.includes\(tab\) \? `\/clips\?tab=\$\{tab\}` : '\/clips'/)
})

// ── the pieces are wired together ───────────────────────────────────────────

const client = read('app/onboarding/OnboardingClient.tsx')

test('setup connects in the same tab, after saying where to come back', () => {
  assert.ok(!client.includes('window.open('), 'a new tab is how the place was lost')
  const start = client.slice(client.indexOf('const startConnect'), client.indexOf('const onInlineConnected'))
  const cookie = start.indexOf('setSetupReturnCookie(')
  const leave = start.indexOf('window.location.assign(')
  assert.ok(cookie > -1 && leave > cookie, 'the cookie is set before leaving')
  assert.match(client, /onLeaving=\{\(\) => \{ setSetupReturnCookie\('mastodon'\)/)
  const modal = read('components/MastodonConnectModal.tsx')
  const says = modal.indexOf('onLeaving?.()')
  assert.ok(says > -1 && says < modal.indexOf('window.location.href'), 'Mastodon says so before leaving')
})

test('setup saves its place and restores it before anything overwrites it', () => {
  assert.match(client, /if \(!ready \|\| !user \|\| step > 4\) return\s+writeStoredSetup\(/)
  assert.match(client, /parseSetupSnapshot\(readStoredSetup\(\), authUser\.id, Date\.now\(\)\)/)
  const finish = client.slice(client.indexOf('const handleFinish'), client.indexOf('// Run the save when they reach the last step'))
  assert.match(finish, /clearStoredSetup\(\)\s+clearSetupReturnCookie\(\)/)
})

test('a connected TikTok goes to Video Studio, everyone else to their first post', () => {
  assert.equal(setup.nextAfterConnect('tiktok', false), 'studio')
  // A post written in a free tool is opened from the last step.
  assert.equal(setup.nextAfterConnect('tiktok', true), 4)
  // "Skip to connecting" still gets asked for a first post.
  assert.equal(setup.nextAfterConnect('linkedin', false), 4)
  assert.equal(setup.nextAfterConnect('telegram', false), 4)
})

test('setup is saved before it hands over to Video Studio, however the connect was noticed', () => {
  assert.match(client, /if \(toStudio && saveResult\) router\.replace\('\/tiktok\/studio\?from=onboarding&connected=1'\)/)
  assert.match(client, /setStep\(next === 'studio' \? 5 : next\)/, 'step 5 is what saves')
  assert.equal((client.match(/goOnFrom\(/g) ?? []).length, 3, 'the return, the poll and the forms')
  assert.doesNotMatch(client.slice(client.indexOf('const initStarted'), client.indexOf('const progress =')), /uickMode \? 5 : 4/)
  // A save that throws must still settle, or the hand-over never happens.
  assert.match(client, /handleFinish\(\)\.catch\(/)
})

test('coming back to a finished setup is not counted as starting it', () => {
  assert.match(client, /readStoredSetup\(\) \|\| readSetupDone\(\) \|\| \[/)
  const finish = client.slice(client.indexOf('const handleFinish'), client.indexOf('// Run the save when they reach the last step'))
  assert.match(finish, /markSetupDone\(\)/)
})

test('setup never schedules a first post the platform will refuse for its length', () => {
  assert.match(client, /const hardLimit = PLATFORM_TEXT_LIMITS\[selectedPlatform\] \?\? Infinity/)
  assert.match(client, /disabled=\{sendingFirst \|\| \(canScheduleText && tooLong\)\}/)
})

test('a "no" to the newsletter is never turned into a yes by setup', () => {
  const finish = client.slice(client.indexOf('const handleFinish'), client.indexOf('// Run the save when they reach the last step'))
  const payload = finish.slice(finish.indexOf('const upsertPayload'), finish.indexOf('}', finish.indexOf('const upsertPayload')))
  assert.ok(!payload.includes('iris_opt_in'), 'not part of the unconditional write')
  assert.match(finish, /if \(irisTouched\.current \|\| currentSettings\?\.iris_opt_in == null\) \{\s+upsertPayload\.iris_opt_in = irisOptIn/)
  assert.match(client, /newsletterBefore = meta\.newsletter_opted_in === true && settings\?\.iris_opt_in !== false/, 'the column defaults to yes, so it alone is nobody\'s answer')
  assert.match(client, /\[irisOptIn, setIrisOptIn\] = useState\(false\)/)
})

test('/accounts finishes a Discord connect that setup started, and shares the messages', () => {
  const accounts = read('app/accounts/page.tsx')
  assert.match(accounts, /const waiting = waitingPage\('discord', document\.cookie\)/)
  assert.match(accounts, /window\.location\.assign\(`\$\{waiting\}\?connected=discord`\)/)
  assert.match(accounts, /showToast\(connectErrorMessage\(error, \{/)
})

test('the X and TikTok marks show on white buttons and light cards', () => {
  const icon = read('components/landing/PlatformIcon.tsx')
  assert.ok(!icon.toLowerCase().includes('#e7e9ea'), 'near-white vanished on white')
  for (const name of ['x', 'tiktok', 'threads']) {
    assert.match(icon, new RegExp(`\\n  ${name}: \\{\\n    color: 'currentColor',`))
  }
})

test('the feedback bubble stays off setup on a phone', () => {
  assert.match(read('components/FeedbackWidget.tsx'), /onAuthPage = [^\n]*pathname === '\/onboarding'/)
})

test('Skip on the welcome step goes to connecting, not to an empty dashboard', () => {
  const src = read('app/onboarding/OnboardingClient.tsx')
  const skip = src.slice(src.indexOf("track('onboarding_skipped'") - 400, src.indexOf('Skip setup →') + 20)
  const stepOne = skip.indexOf('if (step === 1)')
  assert.ok(stepOne > -1, 'the skip button checks for step 1')
  assert.ok(skip.indexOf('setStep(2)', stepOne) < skip.indexOf("router.push('/dashboard')"), 'step 1 goes to the platform step before any dashboard push')
  assert.match(skip, /Skip to connecting/)
})

test("setup's first post is the person's own words, with nothing added", () => {
  assert.match(client, /What do you want to say\?/)
  assert.doesNotMatch(client, /StarterDraftBuilder|buildDraft/, 'no form before the box, and no frame around their line')
  const arrive = client.slice(client.indexOf('Step 4 asks what they want to say'), client.indexOf('The starter post is shown whole'))
  assert.doesNotMatch(arrive, /starterDraft\(/, 'the box opens empty, not with our words')
  assert.match(client, /const content = starterPost\.trim\(\)/)
  // An empty box answers a press instead of a dead button, and typing hides the starter button.
  assert.match(client, /setNeedsWords\(true\); starterRef\.current\?\.focus\(\)/)
  assert.match(client, /!ownWords && !toolDraftFrom && \(/)
})

test('a saved first post says whose words it holds, never the words', () => {
  const m = { exports: {} }
  new Function('module', 'exports', 'require', ts.transpileModule(read('lib/starter-post.ts'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText)(m, m.exports, require)
  const { starterSource, starterDraft, isStarterDraft } = m.exports
  assert.equal(isStarterDraft(starterDraft('grow', 1)), true)
  assert.equal(isStarterDraft('Eight new bowls on Friday'), false, 'their words survive a reload as theirs')
  assert.match(client, /isStarterDraft\(saved\.post\) \? saved\.post : ''/)
  assert.equal(starterSource('my line', '', false), 'own')
  assert.equal(starterSource('ours ', 'ours', false), 'starter')
  assert.equal(starterSource('ours, changed', 'ours', false), 'starter_edited')
  assert.equal(starterSource('from a tool', 'from a tool', true), 'tool')
})

test('someone who skipped connecting is offered it on the last screen, never told they are all set', () => {
  const last = client.slice(client.indexOf('{step === 5 && ('))
  assert.match(client, /const nothingConnected = !connectionDetected && foundNone !== false/, 'until the database says otherwise')
  assert.match(last, /\{nothingConnected \? `One thing left, [^`]*` : didSend \? `It's live, [^`]*` : `You're all set/)
  assert.match(last, /<ConnectHere [^>]*withTikTok first=\{selectedPlatform\}/)
  // The form leaves without a page load, so the draft travels in the address, and Compose keeps it there.
  assert.match(client, /router\.push\(`\/compose\?\$\{draftPostId \? `draft=\$\{draftPostId\}&` : ''\}connected=/)
  assert.match(read('app/compose/page.tsx'), /replaceState\(null, '', draftId \? `\/compose\?draft=/)
})

test('a saved Link in Bio page leads to a post with its link', () => {
  const bio = read('app/link-in-bio/page.tsx')
  assert.match(bio, /setJustSaved\(true\)/)
  assert.match(bio, /\/compose\?content=\$\{encodeURIComponent\(`[^`]*\$\{pageUrl\}`\)\}/)
  assert.ok(read('lib/analytics.ts').includes("'bio_post_started'"))
})
