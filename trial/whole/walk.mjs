/**
 * Walks SocialMate the way people use it, in a real Chrome, through the whole copy that
 * .github/workflows/whole-copy.yml puts together: the container Fly.io would run, Supabase's own
 * software, Inngest's own server, and a pretend everything else (outside.mjs).
 */
import { readFileSync } from 'node:fs'
import {
  BASE, CRON_SECRET, INNGEST_EVENT_KEY, NEXT, SERVICE, SITE, asked, auth, change, check, closeBrowser, database, errorsOnPages, finish, linkIn, mailTo, must,
  openBrowser, outside, part, person, picture, rows, same, sh, sha, sixDigits, stripeSays, triedToLeave, until, wait,
} from './kit.mjs'

const PRO = 'price_1U3jSI7OMwDowUuUm0oMEpiT', AGENCY = 'price_1U3jSJ7OMwDowUuUjK3igDLr', WHITE_LABEL = 'price_1TFMHt7OMwDowUuU56Fzw4fE'
const text = r => r.json?.text ?? r.json?.message?.text ?? r.json?.record?.text ?? r.json?.status ?? r.json?.content ?? r.json?.specificContent?.['com.linkedin.ugc.ShareContent']?.shareCommentary?.text ?? r.form?.status ?? r.form?.text
/** Where each platform is asked to make a post public. */
const PUBLISH = {
  bluesky: ['bsky.social', 'createRecord'], mastodon: ['mastodon.example', '/api/v1/statuses'], telegram: ['api.telegram.org', '/send'], discord: ['discord.com', '/messages'],
  linkedin: ['api.linkedin.com', '/v2/ugcPosts'], twitter: ['api.twitter.com', '/2/tweets'],
}
/** How many times a platform was asked to publish exactly these words. */
const sent = async (platform, words) => (await asked(...PUBLISH[platform])).filter(r => JSON.stringify([r.json, r.form]).includes(words))
const post = id => rows(`SELECT status, published_at, scheduled_at, platform_post_ids, platform_errors FROM public.posts WHERE id = '${id}'`)[0]
const at = seconds => new Date(Date.now() + seconds * 1000).toISOString()
const memory = () => { try { return Math.round(Number(/^anon (\d+)/m.exec(sh('docker', 'exec', 'app', 'cat', '/sys/fs/cgroup/memory.stat'))[1]) / 1048576) } catch { return 0 } }
/** Runs something and says the most memory SocialMate held meanwhile. */
async function watched(run) { let most = 0, on = true; const watch = (async () => { while (on) { most = Math.max(most, memory()); await wait(300) } })(); try { return { got: await run(), get most() { return most } } } finally { on = false; await watch } }

await openBrowser()
const ana = await person('ana'), ben = await person('ben'), owner = await person('owner')
/** The owner of SocialMate. Our own records, like how many emails are left, belong to this account. */
owner.email = /SUPPORT_EMAIL\s*=\s*'([^']+)'/.exec(readFileSync('lib/contact.ts', 'utf8'))[1]
owner.id = (await auth('admin/users', { email: owner.email, password: owner.password, email_confirm: true }, SERVICE)).body.id
change(`INSERT INTO public.workspaces (owner_id, name, is_personal, plan) VALUES ('${owner.id}', 'Personal', true, 'free'); UPDATE public.user_settings SET is_admin = true, onboarding_completed = true WHERE user_id = '${owner.id}'`)
/** Signs someone in without the form, which has its own checks. */
async function signIn(who) {
  const session = (await auth('token?grant_type=password', { email: who.email, password: who.password })).body, parts = `base64-${Buffer.from(JSON.stringify(session)).toString('base64url')}`.match(/.{1,3180}/g)
  await who.ctx.addCookies(parts.map((value, i) => ({ name: `sb-pretend-auth-token${parts.length > 1 ? `.${i}` : ''}`, value, url: SITE })))
}

part('Accounts')
async function signUp(who) {
  await who.page.goto(`${SITE}/signup`); await who.clear()
  await who.page.fill('#email', who.email); await who.page.fill('#password', who.password); await who.page.fill('#confirm', who.password)
  await who.page.getByRole('checkbox').first().check()
  await who.page.getByRole('button', { name: 'Create account' }).click()
  await who.page.getByText('Confirm your email').first().waitFor()
}
async function made(who) {
  const [r] = await until(`${who.name}'s records`, 20, () => { const got = rows(`SELECT u.id, (SELECT count(*) FROM public.workspaces w WHERE w.owner_id = u.id)::int AS workspaces, (SELECT count(*) FROM public.user_settings s WHERE s.user_id = u.id)::int AS settings FROM auth.users u WHERE u.email = '${who.email}'`); return got[0]?.workspaces === 1 && got[0].settings === 1 && got })
  who.id = r.id
}
await check('Someone signs up, gets the email, and its link signs them in', async () => {
  const since = Date.now() - 1000
  await signUp(ana)
  const mail = await mailTo(ana.email, since)
  await ana.page.goto(linkIn(mail, 'ours')); await ana.page.waitForURL(/\/onboarding/)
  await made(ana)
})
await check('They are welcomed by email once', async () => {
  const mine = () => asked('api.resend.com', '/emails').then(all => all.filter(r => JSON.stringify(r.json?.to ?? '').includes(ana.email)))
  await until('the welcome', 20, async () => (await mine()).length); await wait(3000)
  const all = await mine(); same(all.length, 1, 'emails'); return all[0].json.subject
})
await check('They can skip setup and land on the dashboard', async () => {
  await ana.clear(); await ana.page.getByText(/Skip to connecting/).first().click(); await ana.page.getByText(/Skip setup/).first().click()
  await ana.page.waitForURL(/\/dashboard/)
})
await check('Signing out closes the app, a wrong password is refused, the right one opens it', async () => {
  await ana.page.getByRole('dialog').getByRole('button', { name: 'Got it' }).click(); await ana.page.locator('button[title="Sign out"], button:has-text("Sign out")').first().click()
  await ana.page.waitForURL(u => u.pathname === '/')
  await ana.page.goto(`${SITE}/dashboard`); await ana.page.waitForURL(/\/login\?redirect=%2Fdashboard/)
  same((await ana.call('GET', '/api/workspaces/posts?view=queue')).status, 401, 'signed out')
  await ana.page.fill('#email', ana.email); await ana.page.fill('#password', 'not-this-one-1'); await ana.page.keyboard.press('Enter')
  await ana.page.getByText(/invalid login|wrong|didn.t match|incorrect/i).first().waitFor()
  await ana.page.fill('#password', ana.password); await ana.page.keyboard.press('Enter'); await ana.page.waitForURL(/\/dashboard/)
})
for (const [device, options] of [['a phone', { viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }], ['a laptop', { viewport: { width: 1280, height: 720 } }]]) {
  await check(`The first dashboard on ${device}: one guide at a time, whole on the screen, and closing it is kept`, async () => {
    const eve = await person(`eve${options.viewport.width}`, options), { width, height } = options.viewport
    const { id } = (await auth('admin/users', { email: eve.email, password: eve.password, email_confirm: true }, SERVICE)).body
    change(`UPDATE public.user_settings SET onboarding_completed = true WHERE user_id = '${id}'; UPDATE public.profiles SET onboarding_completed = true WHERE id = '${id}'`)
    await eve.page.goto(`${SITE}/login?redirect=/dashboard`); await eve.clear(); await eve.page.fill('#email', eve.email); await eve.page.fill('#password', eve.password); await eve.page.keyboard.press('Enter')
    const got = eve.page.getByRole('dialog').getByRole('button', { name: 'Got it' }), card = () => eve.page.getByRole('button', { name: 'Skip tour' }).locator('xpath=../..')
    await got.waitFor(); await wait(2500); same(await card().count(), 0, 'tour cards under the quick guide'); await got.click()
    await eve.page.goto(`${SITE}/queue`); await eve.page.goto(`${SITE}/dashboard`); await card().waitFor(); const said = []
    for (let i = 0; i < 6; i++) {
      await wait(900); const b = await card().boundingBox(), wide = await eve.page.evaluate(() => document.documentElement.scrollWidth)
      must(b.x >= 0 && b.y >= 0 && b.x + b.width <= width && b.y + b.height <= height && wide <= width, `card ${i + 1} is at ${JSON.stringify(b)}, the page is ${wide} wide`)
      await eve.page.screenshot({ path: `shots/tour-${width}-${i + 1}.png` }); said.push((await card().locator('h3').innerText()))
      const next = eve.page.getByRole('button', { name: /^Next \(/ }); if (!await next.count()) break; await next.click()
    }
    await eve.page.getByRole('link', { name: /Go to queue/ }).click(); await eve.page.waitForURL(/\/queue/)
    same(rows(`SELECT first_tour_completed AS seen FROM public.user_settings WHERE user_id = '${id}'`), [{ seen: true }], 'saved'); return said.join(' / ')
  })
}
await check('A forgotten password: the email, the new password, and the old one no longer works', async () => {
  const since = Date.now() - 1000, cat = await person('cat')
  same((await auth('admin/users', { email: cat.email, password: cat.password, email_confirm: true }, SERVICE)).status, 200, 'making the account')
  await cat.page.goto(`${SITE}/forgot-password`); await cat.clear(); await cat.page.fill('#email', cat.email); await cat.page.keyboard.press('Enter')
  await cat.page.goto(linkIn(await mailTo(cat.email, since), 'ours')); await cat.page.waitForURL(/\/reset-password/)
  await cat.page.fill('#password', 'Another-made-up-2'); await cat.page.fill('#confirm', 'Another-made-up-2'); await cat.page.keyboard.press('Enter')
  await cat.page.waitForURL(/\/dashboard|\/onboarding/)
  same((await auth('token?grant_type=password', { email: cat.email, password: cat.password })).status, 400, 'the old password')
  same((await auth('token?grant_type=password', { email: cat.email, password: 'Another-made-up-2' })).status, 200, 'the new password')
})
await check("A link that comes back with a code, as Google's does, signs in and makes the records", async () => {
  const since = Date.now() - 1000
  await signUp(ben)
  await ben.page.goto(linkIn(await mailTo(ben.email, since), 'theirs')); await ben.page.waitForURL(/\/onboarding/)
  await made(ben)
})
await check('Someone signs up with Google, to its screen and back, and lands in setup', async () => {
  const gus = await person('gus'); await outside('/who', { google: 'gus' })
  await gus.page.goto(`${SITE}/login`); await gus.clear(); await gus.page.getByRole('button', { name: /Google/ }).first().click()
  await gus.page.waitForURL(/\/onboarding/); await made(gus)
  const ask = new URLSearchParams((await asked('accounts.google.com', '/o/oauth2')).at(-1).query); return `Google was asked for ${ask.get('client_id')}, to come back to ${ask.get('redirect_uri')}`
})
await check("Google's own button: its signed word signs in, and a forged one or a reused one does not", async () => {
  const gil = await person('gil'), nonce = 'ab'.repeat(16), say = async more => (await outside('/google', { who: 'gil', nonce: sha(nonce), ...more })).token
  const tell = (credential, raw = nonce) => gil.call('POST', '/api/auth/google', { credential, nonce: raw })
  same((await tell(await say({ forged: true }))).status, 401, 'one Google never signed'); same((await tell(await say({ client: 'someone-else' }))).status, 401, 'one meant for another site')
  same((await tell(await say(), 'cd'.repeat(16))).status, 401, "one from someone else's visit"); same(rows(`SELECT count(*)::int AS n FROM auth.users WHERE email = '${gil.email}'`), [{ n: 0 }], 'accounts made by those')
  const r = await tell(await say()); same(r.status, 200, r.text); await made(gil); same((await gil.call('GET', '/api/workspaces/posts?view=queue')).status, 200, 'the app'); return `goes on to ${r.json.next}`
})
await check('With two-factor on, the password alone opens nothing', async () => {
  const dee = await person('dee')
  await auth('admin/users', { email: dee.email, password: dee.password, email_confirm: true }, SERVICE)
  const first = (await auth('token?grant_type=password', { email: dee.email, password: dee.password })).body
  const factor = (await auth('factors', { friendly_name: 'phone', factor_type: 'totp' }, first.access_token)).body
  const asking = (await auth(`factors/${factor.id}/challenge`, {}, first.access_token)).body
  same((await auth(`factors/${factor.id}/verify`, { challenge_id: asking.id, code: sixDigits(factor.totp.secret) }, first.access_token)).status, 200, 'turning it on')
  await dee.page.goto(`${SITE}/login`); await dee.clear(); await dee.page.fill('#email', dee.email); await dee.page.fill('#password', dee.password); await dee.page.keyboard.press('Enter')
  await dee.page.locator('#mfa').waitFor()
  same((await dee.call('GET', '/api/workspaces/posts?view=queue')).status, 401, 'our own pages')
  const seen = await dee.rest('GET', `user_settings?select=user_id`); same(seen.body, [], 'the database')
  await dee.page.fill('#mfa', sixDigits(factor.totp.secret, 1)); await (NEXT ? dee.page.keyboard.press('Enter') : dee.page.getByRole('button', { name: 'Verify' }).click()); await dee.page.waitForURL(/\/dashboard|\/onboarding/)
  same((await dee.call('GET', '/api/workspaces/posts?view=queue')).status, 200, 'after the code')
})

part('Connecting accounts')
const connected = (who, platform) => rows(`SELECT count(*)::int AS n FROM public.connected_accounts WHERE user_id = '${who.id}' AND platform = '${platform}'`)[0].n
await check('Bluesky refuses a wrong app password and takes the right one', async () => {
  const wrong = await ana.call('POST', '/api/accounts/bluesky/connect', { handle: 'ana.bsky.social', appPassword: 'wrong-wron-wron-wron' })
  must(wrong.status >= 400, wrong.text)
  const right = await ana.call('POST', '/api/accounts/bluesky/connect', { handle: 'ana.bsky.social', appPassword: 'abcd-efgh-ijkl-mnop' }); same(right.status, 200, right.text)
  same(connected(ana, 'bluesky'), 1, 'saved'); return wrong.json?.error
})
await check('Telegram finds the channel', async () => {
  const r = await ana.call('POST', '/api/accounts/telegram/connect', { botToken: '123456789:AAgoodgoodgoodgoodgoodgoodgoodgood1', chat: '@studio' }); same(r.status, 200, r.text)
  same(rows(`SELECT platform FROM public.post_destinations WHERE user_id = '${ana.id}'`), [{ platform: 'telegram' }], 'the channel')
})
for (const [platform, path] of [['discord', '/api/accounts/discord/connect'], ['mastodon', '/api/accounts/mastodon/connect?instance=mastodon.example'], ['twitter', '/api/accounts/twitter/connect'], ['linkedin', '/api/accounts/linkedin/connect'], ['youtube', '/api/accounts/youtube/connect'], ['tiktok', '/api/tiktok/auth']]) {
  await check(`${platform}: to its own screen and back, connected`, async () => {
    const res = await ana.page.goto(SITE + path), way = []
    for (let q = res.request(); q; q = q.redirectedFrom()) way.unshift(new URL(q.url()))
    must(way.some(u => u.host !== 'socialmate.studio'), 'it never left for the platform')
    same(connected(ana, platform), 1, `${way.at(-1).href}`)
    return way.map(u => u.host).filter((h, i, all) => h !== all[i - 1]).join(' → ')
  })
}
await check('Someone else cannot connect the same account', async () => {
  const r = await ben.call('POST', '/api/accounts/bluesky/connect', { handle: 'ana.bsky.social', appPassword: 'abcd-efgh-ijkl-mnop' })
  must(r.status >= 400 && connected(ben, 'bluesky') === 0, r.text); return r.json?.error
})
await check('A Discord channel is saved by its owner, and nobody can save one for them', async () => {
  const mine = await ana.rest('POST', 'post_destinations', { user_id: ana.id, platform: 'discord', label: '#news', destination_id: '1234567890123456789' }); same(mine.status, 201, JSON.stringify(mine.body))
  const theirs = await ben.rest('POST', 'post_destinations', { user_id: ana.id, platform: 'discord', label: '#x', destination_id: '99' }); must(theirs.status >= 400, theirs)
})

part('Posting')
/** Bluesky ticked and YouTube not: it takes a video only, and Compose ticks whatever is connected. */
async function wordsOnly(page) {
  const chip = name => page.getByRole('button', { name }).first(), ticked = async b => /bg-black/.test(await b.getAttribute('class'))
  if (!await ticked(chip(/^Bluesky/))) await chip(/^Bluesky/).click()
  const tube = await ticked(chip(/^YouTube/)); if (tube) await chip(/^YouTube/).click()
  if (NEXT) same(tube, false, 'YouTube ticked for a post of words alone'); return tube
}
await check('Post now, from the Compose screen', async () => {
  const words = 'Twelve mugs out of the kiln this morning'
  await ana.page.goto(`${SITE}/compose`); await ana.clear()
  await ana.page.getByPlaceholder(/What do you want to post/).fill(words)
  await wordsOnly(ana.page)
  await ana.page.getByRole('button', { name: 'Post now' }).first().click()
  await until('Bluesky to be asked', 20, async () => (await sent('bluesky', words)).length); await wait(1500)
  const all = await sent('bluesky', words); same(all.length, 1, 'times sent'); same(all[0].json.record.text, words, 'the words')
  await until('it to be saved as published', 10, () => rows(`SELECT status FROM public.posts WHERE content = '${words}'`)[0]?.status === 'published')
})
await check('A draft: saved in Compose, opened again from Drafts as it was, posted once, and gone from Drafts', async () => {
  const words = 'A draft about the new glaze', page = ana.page, drafts = () => rows(`SELECT id, status, platforms FROM public.posts WHERE user_id = '${ana.id}' AND content = '${words}'`)
  await page.goto(`${SITE}/compose`); await page.getByPlaceholder(/What do you want to post/).fill(words); await wordsOnly(page)
  await page.getByRole('button', { name: 'Save draft' }).first().click(); const [draft] = await until('the draft', 15, () => { const all = drafts(); return all.length && all }); same(draft.status, 'draft', 'its status')
  await page.goto(`${SITE}/drafts`); await page.getByText(words).first().waitFor(); await page.goto(`${SITE}/compose?draft=${draft.id}`)
  await until('the words to be back', 20, async () => await page.getByPlaceholder(/What do you want to post/).inputValue() === words)
  must(/bg-black/.test(await page.getByRole('button', { name: /^Bluesky/ }).first().getAttribute('class')), 'Bluesky was not ticked again'); same((await sent('bluesky', words)).length, 0, 'sent before it was asked')
  await page.getByRole('button', { name: 'Post now' }).first().click(); await until('Bluesky to be asked', 20, async () => (await sent('bluesky', words)).length)
  await until('one published post and no draft', 15, () => { const all = drafts(); return all.length === 1 && all[0].status === 'published' }); await wait(1000); same((await sent('bluesky', words)).length, 1, 'times sent')
})
const FIVE = ['bluesky', 'mastodon', 'telegram', 'discord', 'linkedin']
await check('Post now to five platforms at once: each gets it once, word for word', async () => {
  const words = "Glaze day: it's teal & cream, 50% off seconds <ask me>"
  const r = await ana.call('POST', '/api/posts/create', { content: words, platforms: FIVE }); same([r.status, r.json?.status], [200, 'published'], r.text)
  for (const p of FIVE) { const all = (await asked(...PUBLISH[p])).filter(s => JSON.stringify([s.json, s.form]).includes('Glaze day')); same(all.length, 1, p); must(String(text(all[0])).includes('teal'), all[0]) }
  return `Telegram got: ${text((await sent('telegram', 'Glaze day'))[0])}`
})
await check('X is refused on Free, before anything is sent', async () => {
  const r = await ana.call('POST', '/api/posts/create', { content: 'Hello X', platforms: ['twitter'] })
  same([r.status, (await sent('twitter', 'Hello X')).length], [400, 0], r.text); return r.json.error
})
await check('One platform refuses: the post says which and why, and Retry sends only that one', async () => {
  const words = 'Seconds sale on Saturday'
  await outside('/rule', { host: 'mastodon.example', path: '/api/v1/statuses', status: 422, body: { error: 'Validation failed: Text is odd' } })
  const r = await ana.call('POST', '/api/posts/create', { content: words, platforms: ['bluesky', 'mastodon'] }); same(r.json?.status, 'partial', r.text)
  const why = post(r.json.postId).platform_errors
  const again = await ana.call('POST', `/api/posts/${r.json.postId}/retry`); same([again.status, again.json?.status], [200, 'published'], again.text)
  same([(await sent('bluesky', words)).length, (await sent('mastodon', words)).length], [1, 2], 'times asked'); return JSON.stringify(why)
})
await check('Every platform refuses: the post says failed, never published', async () => {
  await outside('/rule', { host: 'bsky.social', path: 'createRecord', status: 400, body: { error: 'InvalidRequest', message: 'Record is odd' } })
  const r = await ana.call('POST', '/api/posts/create', { content: 'This one is refused', platforms: ['bluesky'] }); same(r.json?.status, 'failed', r.text)
  same(post(r.json.postId).published_at, null, 'published at'); return JSON.stringify(post(r.json.postId).platform_errors)
})
await check('A picture goes from the browser to storage to the platform, byte for byte', async () => {
  const png = picture(12), slot = await ana.call('POST', '/api/media/upload-url', { name: 'mug.png', type: 'image/png', size: png.length }); same(slot.status, 200, slot.text)
  same((await fetch(slot.json.signedUrl, { method: 'PUT', headers: { 'content-type': 'image/png' }, body: png })).status, 200, 'storing it')
  const r = await ana.call('POST', '/api/posts/create', { content: 'The blue one', platforms: ['bluesky', 'telegram', 'mastodon'], mediaUrls: [slot.json.publicUrl] }); same(r.json?.status, 'published', r.text)
  same((await asked('bsky.social', 'uploadBlob')).at(-1).sha, sha(png), 'what Bluesky got')
  same((await asked('mastodon.example', '/media')).at(-1).files[0].sha, sha(png), 'what Mastodon got')
  ana.picture = slot.json
})
/** A real video made as big as a file may be, with bytes players skip. */
function bigVideo(megabytes) { const real = readFileSync('public/demo/hero.mp4'), pad = Buffer.alloc(megabytes * 1_000_000 - real.length, 7); pad.writeUInt32BE(pad.length, 0); pad.write('free', 4); return Buffer.concat([real, pad]) }
const video = bigVideo(49)
await check('A 49 MB video goes to YouTube, Bluesky and Telegram without filling the memory', async () => {
  const slot = await ana.call('POST', '/api/media/upload-url', { name: 'kiln.mp4', type: 'video/mp4', size: video.length }); same(slot.status, 200, slot.text)
  same((await fetch(slot.json.signedUrl, { method: 'PUT', headers: { 'content-type': 'video/mp4' }, body: video })).status, 200, 'storing it')
  ana.video = slot.json
  const before = memory()
  const run = await watched(() => ana.call('POST', '/api/posts/create', { content: 'Opening the kiln', platforms: ['youtube', 'bluesky', 'telegram'], mediaUrls: [slot.json.publicUrl], youtubePrivacy: 'public', youtubeTitle: 'Opening the kiln' }))
  const r = run.got; same([r.status, r.json?.status], [200, 'published'], r.text)
  const tube = (await asked('www.googleapis.com', '/upload/')).filter(x => x.method === 'PUT'); same(tube.reduce((n, x) => n + x.bytes, 0), video.length, 'bytes YouTube got')
  same((await asked('video.bsky.app', 'uploadPart')).reduce((n, x) => n + x.bytes, 0), video.length, 'bytes Bluesky got')
  same((await asked('api.telegram.org', '/sendVideo')).at(-1).files?.[0]?.sha, sha(video), 'what Telegram got')
  return `memory ${before} MB before, ${run.most} MB at most`
})

part('Scheduling')
const later = {}
await check('Scheduled from the Compose screen, in Los Angeles time', async () => {
  const words = 'Scheduled by hand from Los Angeles', due = new Date(Math.ceil((Date.now() + 45_000) / 60_000) * 60_000)
  const local = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(due).reduce((o, p) => ({ ...o, [p.type]: p.value }), {})
  await ana.page.goto(`${SITE}/compose`); await ana.clear(); await ana.page.getByPlaceholder(/What do you want to post/).fill(words)
  await wordsOnly(ana.page)
  await ana.page.locator('input[type=date]').first().fill(`${local.year}-${local.month}-${local.day}`); await ana.page.locator('input[type=time]').first().fill(`${local.hour}:${local.minute}`)
  await ana.page.getByRole('button', { name: 'Schedule', exact: true }).first().click()
  const saved = await until('the saved post', 15, () => rows(`SELECT id, status, scheduled_at FROM public.posts WHERE content = '${words}'`)[0])
  same(Date.parse(saved.scheduled_at), due.getTime(), 'the time saved'); later.hand = { id: saved.id, due: due.getTime(), words }
})
await check('The Queue and the Calendar show what is waiting', async () => {
  await ana.page.goto(`${SITE}/queue`); await ana.page.getByText(later.hand.words).first().waitFor()
  await ana.page.goto(`${SITE}/calendar`); await ana.page.getByText(/Scheduled by hand/).first().waitFor()
})
await check('Seven posts are scheduled for the next minute', async () => {
  const plan = async (key, body) => { const r = await ana.call('POST', '/api/posts/create', body); same([r.status, r.json?.status], [200, 'scheduled'], `${key}: ${r.text}`); later[key] = { id: r.json.postId, due: Date.parse(body.scheduledAt), words: body.content } }
  await plan('plain', { content: 'Scheduled: studio opens at nine', platforms: FIVE, scheduledAt: at(25) })
  await plan('twice', { content: 'Scheduled: sent to the job twice', platforms: ['bluesky'], scheduledAt: at(30) })
  await plan('raced', { content: 'Scheduled: the backup looks at the same second', platforms: ['bluesky', 'mastodon'], scheduledAt: at(35) })
  await plan('video', { content: 'Scheduled: the kiln again', platforms: ['bluesky', 'telegram'], mediaUrls: [ana.video.publicUrl], scheduledAt: at(45) })
  await plan('cancelled', { content: 'Scheduled: changed my mind', platforms: ['bluesky'], scheduledAt: at(50) })
  await plan('deleted', { content: 'Scheduled: deleted', platforms: ['bluesky'], scheduledAt: at(50) })
  await plan('refused', { content: 'Scheduled: the platform says no', platforms: ['linkedin'], scheduledAt: at(55) })
  const again = await fetch(`http://127.0.0.1:8288/e/${INNGEST_EVENT_KEY}`, { method: 'POST', body: JSON.stringify({ name: 'post/scheduled', data: { postId: later.twice.id, scheduledAt: new Date(later.twice.due).toISOString() } }) }); same(again.status, 200, 'the second event')
})
await check('One is cancelled and one is deleted before they are due', async () => {
  same((await ana.call('PATCH', '/api/workspaces/posts', { ids: [later.cancelled.id], action: 'unschedule' })).status, 200, 'cancelling')
  same((await ana.call('DELETE', '/api/workspaces/posts', { ids: [later.deleted.id] })).status, 200, 'deleting')
})
const lateness = []
/** Waits for a scheduled post, and says how long after its time the first platform had it. */
async function out(key, platforms = ['bluesky'], seconds = 90) {
  const { words, due } = later[key]
  const first = await until(`"${words}"`, seconds, async () => (await sent(platforms[0], words))[0]); lateness.push((first.at - due) / 1000)
  must(first.at >= due - 500, `it went out ${(due - first.at) / 1000} s early`)
  return `${((first.at - due) / 1000).toFixed(1)} s after its time`
}
const once = async (key, platforms) => { for (const p of platforms) same((await sent(p, later[key].words)).length, 1, `${p}, times sent`) }
await check('A scheduled post goes out by itself, on time, once on each of five platforms', async () => { const note = await out('plain', FIVE); await until('it to be marked', 20, () => post(later.plain.id).status === 'published'); await once('plain', FIVE)
  await outside('/rule', { host: 'api.linkedin.com', path: '/v2/ugcPosts', says: 'the platform says no', status: 422, body: { message: 'Content is a duplicate' } }); return note })
await check('The same post handed to the job twice goes out once', async () => { const note = await out('twice'); await wait(4000); await once('twice', ['bluesky']); return note })
await check('The backup sweep and the job at the same second send it once', async () => {
  while (Date.now() < later.raced.due - 300) await wait(50)
  const sweep = () => fetch(`${SITE}/api/cron/publish-scheduled`, { headers: { authorization: `Bearer ${CRON_SECRET}` } }).then(r => r.status)
  const statuses = []; for (let i = 0; i < 8; i++) { statuses.push(sweep()); await wait(250) }
  const note = await out('raced', ['bluesky', 'mastodon']); await wait(5000); await once('raced', ['bluesky', 'mastodon']); return `${note}; the sweep answered ${[...new Set(await Promise.all(statuses))]}`
})
await check('A scheduled 49 MB video goes out, whole', async () => { const note = await out('video', ['bluesky', 'telegram'], 120); same((await asked('api.telegram.org', '/sendVideo')).at(-1).files?.[0]?.sha, sha(video), 'what Telegram got'); return note })
await check('The one scheduled by hand goes out at its own minute', () => out('hand', ['bluesky'], 130))
await check('Cancelled and deleted posts are never sent', async () => { await wait(Math.max(0, later.cancelled.due + 8000 - Date.now())); for (const k of ['cancelled', 'deleted']) same((await sent('bluesky', later[k].words)).length, 0, k); same(post(later.cancelled.id).status, 'draft', 'the cancelled one is') })
await check('A scheduled post the platform refuses says so, with the reason, and is not called published', async () => {
  await until('it to be marked', 40, () => post(later.refused.id).status === 'failed')
  const told = rows(`SELECT type, title, message FROM public.notifications WHERE user_id = '${ana.id}' ORDER BY created_at DESC`)
  must(!told.some(n => n.type === 'post_published' && n.message.includes('LinkedIn') && !n.message.includes('Bluesky')), told); const it = told.find(n => /fail|not/i.test(n.title)); must(it, told); return `${it.title}: ${it.message}`
})
await check('Each "your post is live" email goes once', async () => {
  await wait(3000); const live = (await asked('api.resend.com', '/emails')).filter(r => /live/i.test(r.json?.subject ?? '') && JSON.stringify(r.json.to).includes(ana.email))
  must(live.length > 0, 'none went'); const twice = live.map(r => r.json.html).filter((h, i, all) => all.indexOf(h) !== i); same(twice.length, 0, 'the same email twice')
  return `${live.length} emails for ${rows(`SELECT count(*)::int AS n FROM public.posts WHERE user_id = '${ana.id}' AND status = 'published'`)[0].n} published posts`
})
await check('A TikTok video is scheduled, TikTok can fetch it, and it is marked once TikTok says so', async () => {
  const small = readFileSync('public/demo/hero.mp4'), slot = await ana.call('GET', '/api/tiktok/upload-url?size=' + small.length); same(slot.status, 200, slot.text)
  same((await fetch(slot.json.signedUrl, { method: 'PUT', headers: { 'content-type': 'video/mp4' }, body: small })).status, 200, 'storing it')
  const r = await ana.call('POST', '/api/tiktok/post', { video_url: slot.json.publicUrl, video_storage_path: slot.json.path, video_size_bytes: small.length, video_duration_seconds: 8, post_caption: 'Kiln, quickly', privacy_level: 'PUBLIC_TO_EVERYONE', scheduled_at: at(12) }); same(r.status, 200, r.text)
  const ask = await until('TikTok to be asked', 60, async () => (await asked('open.tiktokapis.com', '/publish/')).find(x => x.json?.source_info?.video_url))
  const got = Buffer.from(await (await fetch(ask.json.source_info.video_url)).arrayBuffer()); same(sha(got), sha(small), 'what TikTok would fetch')
  later.tiktok = rows(`SELECT id FROM public.tiktok_posts WHERE user_id = '${ana.id}'`)[0].id; return new URL(ask.json.source_info.video_url).host
})

part('Analytics')
await check('It counts every post that went out and fetches its likes, for its owner only', async () => {
  const [ws] = rows(`SELECT id FROM public.workspaces WHERE owner_id = '${ana.id}' AND is_personal`), path = `/api/analytics/stats?workspace=${ws.id}&range=7&tz=America/Los_Angeles&refresh=1`
  const r = await ana.call('GET', path); same(r.status, 200, r.text)
  const [had] = rows(`SELECT count(*)::int AS n, (count(*) FILTER (WHERE platform_post_ids->>'bluesky' LIKE 'at://%'))::int AS sky, (count(*) FILTER (WHERE platform_post_ids->>'mastodon' IS NOT NULL))::int AS masto FROM public.posts WHERE user_id = '${ana.id}' AND status IN ('published', 'partial')`)
  const likes = had.sky * 7 + had.masto * 5; same([r.json.total, r.json.days.reduce((n, d) => n + d.count, 0), r.json.engagement.likes], [had.n, had.n, likes], 'posts, posts by day, likes'); same((await ben.call('GET', path)).status, 403, 'someone else asking')
  await ana.page.goto(`${SITE}/analytics`); await until('the likes on the page', 20, async () => (await ana.page.locator('body').innerText()).includes(String(likes))); return `${had.n} posts, ${likes} likes`
})

part('Whose is it')
await check("One person can't read, change, send or delete another's posts", async () => {
  const id = later.plain.id, before = post(id)
  same((await ben.rest('GET', `posts?user_id=eq.${ana.id}`)).body, [], 'reading them')
  same((await ben.rest('PATCH', `posts?id=eq.${id}`, { content: 'mine now' })).body, [], 'changing one')
  same((await ben.rest('DELETE', `posts?id=eq.${id}`)).body, [], 'deleting one')
  must((await ben.rest('POST', 'posts', { user_id: ana.id, content: 'as her', platforms: ['bluesky'], status: 'scheduled' })).status >= 400, 'writing one as her')
  same((await ben.call('POST', `/api/posts/${id}/retry`)).status, 404, 'retrying it'); await ben.call('DELETE', '/api/workspaces/posts', { ids: [id] }); await ben.call('PATCH', '/api/workspaces/posts', { ids: [id], action: 'edit', content: 'mine now' })
  const [ws] = rows(`SELECT id FROM public.workspaces WHERE owner_id = '${ana.id}'`); same((await ben.call('GET', `/api/workspaces/posts?view=calendar&workspaceId=${ws.id}`)).status, 403, 'her workspace')
  same((await ben.call('POST', '/api/posts/create', { content: 'as her', platforms: ['bluesky'], workspaceId: ws.id })).status, 403, 'posting from her workspace'); same(post(id), before, 'the post')
})
await check("Nor another's keys, settings, files or drafts, and a stranger sees nothing", async () => {
  for (const table of ['connected_accounts', 'user_settings', 'post_destinations', 'notifications', 'workspaces', 'media', 'usage_events']) for (const token of [await ben.token(), process.env.ANON]) { const r = await database(token, 'GET', `${table}?select=*&limit=5`); must(!JSON.stringify(r.body).includes(ana.id), `${table} shows her row`) }
  const put = await fetch(`${BASE}/storage/v1/object/media/${ana.id}/evil.png`, { method: 'POST', headers: { authorization: `Bearer ${await ben.token()}`, apikey: process.env.ANON, 'content-type': 'image/png' }, body: picture(3) }); must(put.status >= 400, 'he wrote into her folder')
  const gone = await fetch(`${BASE}/storage/v1/object/media/${ana.picture.path}`, { method: 'DELETE', headers: { authorization: `Bearer ${await ben.token()}`, apikey: process.env.ANON } }); must(gone.status >= 400, 'he deleted her picture')
  same((await fetch(ana.picture.publicUrl)).status, 200, 'her picture')
  same((await ben.call('POST', '/api/tiktok/post', { video_url: ana.video.publicUrl, video_storage_path: ana.video.path })).status, 400, 'posting her video')
})
await check('The private folder for tax forms answers nobody', async () => {
  const token = await ben.token(); for (const [t, key] of [['a stranger', process.env.ANON], ['another person', token]]) { const r = await fetch(`${BASE}/storage/v1/object/list/affiliate-tax-docs`, { method: 'POST', headers: { authorization: `Bearer ${key}`, apikey: process.env.ANON, 'content-type': 'application/json' }, body: '{"prefix":""}' }); same(await r.json(), [], t) }
})
await check('Pages for the owner of SocialMate refuse everyone else', async () => {
  for (const path of ['/api/admin/pulse', '/api/admin/hq', '/api/admin/users', '/api/admin/rescue-scheduled']) must([401, 403, 404].includes((await ben.call('GET', path)).status), path)
  for (const path of ['/admin', '/admin/overview', '/admin/users', '/admin/iris']) { await ben.page.goto(SITE + path); await ben.page.waitForURL(u => !u.pathname.startsWith('/admin')) }
  // Asked for by themselves, without the frame that holds the gate, the pages with data in them still check.
  const page = (path, state) => ben.call('GET', path, undefined, { rsc: '1', 'next-router-state-tree': encodeURIComponent(JSON.stringify(state)) })
  for (const name of ['overview', 'iris']) { const r = await page(`/admin/${name}`, ['', { children: ['admin', { children: [name, { children: ['__PAGE__', {}, null, 'refetch'] }] }] }]); must(!r.text.includes(ana.email) && !r.text.includes(ana.id), `/admin/${name} answered ${r.status} with her in it`) }
})
await check('The keys our own jobs use are asked for', async () => {
  for (const path of ['/api/posts/publish', '/api/posts/fail']) same((await fetch(SITE + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ postId: later.plain.id }) })).status, 401, path)
  same((await fetch(`${SITE}/api/cron/publish-scheduled`)).status, 401, 'the sweep'); const r = await fetch(`${SITE}/api/inngest`, { method: 'POST', body: '{}' }); must(r.status >= 400, `the job door answered ${r.status}`)
})

part('AI')
const credits = who => rows(`SELECT monthly_credits_remaining AS month, earned_credits AS earned, paid_credits AS paid FROM public.user_settings WHERE user_id = '${who.id}'`)[0]
await check('A caption costs its five credits once', async () => {
  const before = credits(ana), r = await ana.call('POST', '/api/ai', { tool: 'caption', content: 'twelve mugs', platform: 'bluesky' }); same(r.status, 200, r.text)
  same(before.month - credits(ana).month, 5, 'credits taken'); return `${before.month} → ${credits(ana).month}: ${JSON.stringify(r.json).slice(0, 120)}`
})
await check('When every model fails, the credits come back', async () => {
  const before = credits(ana); await outside('/rule', { host: 'generativelanguage.googleapis.com', status: 503, times: 9, body: { error: { code: 503, message: 'high demand', status: 'UNAVAILABLE' } } })
  const r = await ana.call('POST', '/api/ai', { tool: 'caption', content: 'twelve mugs', platform: 'bluesky' }); await outside('/no-rules'); must(r.status >= 400, r.text)
  same(credits(ana), before, 'credits'); return `${r.status}: ${r.json?.message ?? r.json?.error}`
})
await check('Two models that say nothing cost seconds, and the next person does not wait for them', async () => {
  for (const path of ['gemini-3.8-flash', 'gemini-3.6-flash']) await outside('/rule', { host: 'generativelanguage.googleapis.com', path, ms: 25_000 })
  const time = async () => { const t = Date.now(), r = await ana.call('POST', '/api/ai', { tool: 'caption', content: 'twelve mugs', platform: 'bluesky' }); same(r.status, 200, r.text); return (Date.now() - t) / 1000 }
  const first = await time(), second = await time(); await outside('/no-rules')
  must(first > 7 && first < 14, `the first took ${first} s`); must(second < 3, `the second took ${second} s`); return `${first.toFixed(1)} s, then ${second.toFixed(1)} s`
})
await check('Someone with no credits left is refused before any AI runs', async () => {
  change(`UPDATE public.user_settings SET monthly_credits_remaining = 0, ai_credits_remaining = 0 WHERE user_id = '${ben.id}'`); const before = (await asked('generativelanguage.googleapis.com')).length
  const r = await ben.call('POST', '/api/ai', { tool: 'caption', content: 'x', platform: 'bluesky' }); same([r.status, (await asked('generativelanguage.googleapis.com')).length], [402, before], r.text); return r.json.error
})
if (NEXT) await check('Every AI call leaves a record with its tokens and whose it was', async () => { await wait(1500); const r = rows(`SELECT user_id, metadata FROM public.usage_events WHERE event_type = 'ai_call' ORDER BY created_at LIMIT 3`); must(r[0]?.user_id === ana.id && JSON.stringify(r[0].metadata).includes('120'), r); return JSON.stringify(r[0].metadata) })
if (NEXT) await check('Past the plan, a file is refused before it is stored', async () => {
  change(`INSERT INTO storage.objects (bucket_id, name, owner, metadata) VALUES ('media', '${ben.id}/huge.mp4', '${ben.id}', '{"size": 1073741000, "mimetype": "video/mp4"}')`)
  const r = await ben.call('POST', '/api/media/upload-url', { name: 'more.png', type: 'image/png', size: 900_000 }); same(r.status, 413, r.text); return r.json.error
})

if (NEXT) {
  part('What it costs us')
  const watch = async () => (await (await fetch(`${SITE}/api/cron/job-watch`, { headers: { authorization: `Bearer ${CRON_SECRET}` } })).json()).costs
  const uploads = n => change(`INSERT INTO public.usage_events (user_id, event_type) SELECT '${ben.id}', 'youtube_upload' FROM generate_series(1, ${n})`)
  const emails = async words => (await asked('api.resend.com', '/emails')).filter(r => words.test(r.json?.subject ?? '')).map(r => r.json.subject)
  await check("The owner's Costs page reads every allowance, and is closed to everyone else", async () => {
    same((await ben.call('GET', '/api/admin/costs')).status, 403, 'someone else asking'); await signIn(owner); await wait(1000)
    // The server reads its own counters once an hour. This is that hour.
    const hour = await (await fetch(`${SITE}/api/cron/host-use`, { headers: { authorization: `Bearer ${CRON_SECRET}` } })).json(); must(hour.dollars > 0 && hour.dollars < 0.05, `the server's own use: ${JSON.stringify(hour)}`)
    const r = await owner.call('GET', '/api/admin/costs'); same(r.status, 200, r.text); same(r.json.allowances.filter(a => a.used === null).map(a => a.id), [], 'not read')
    const by = Object.fromEntries(r.json.allowances.map(a => [a.id, a])), stored = Number(rows(`SELECT sum((metadata->>'size')::bigint) / 1048576.0 AS mb FROM storage.objects`)[0].mb)
    must(Math.abs(by.files.used - stored) < 1, `files: it says ${by.files.used}, the database ${stored}`); same(by['emails-day'].used, (await emails(/./)).length, 'emails'); must(r.json.ai.reduce((sum, a) => sum + a.calls, 0) >= 2, r.json.ai)
    await owner.page.goto(`${SITE}/admin/costs`); await owner.page.getByText('Stored files').first().waitFor(); await owner.page.screenshot({ path: 'costs.png', fullPage: true }); return r.json.allowances.map(a => `${a.name} ${a.text}`).join('; ')
  })
  await check('Crossing a line emails the owner once, and the next line again', async () => {
    const first = await watch(), again = await watch(); uploads(55); const half = await watch(), still = await watch(); uploads(38); const nearly = await watch()
    same([again, still], [[], []], 'told twice'); must(half.includes('youtube 50') && nearly.includes('youtube 90'), [first, half, nearly]); const all = await emails(/% used/); same(all.length, [first, half, nearly].filter(r => r.length).length, 'emails'); return all.join('; ')
  })
  await check('Past 80 emails in a day, "your post is live" is told in the app only', async () => {
    await outside('/mails', { n: 84 }); uploads(10); same(await watch(), ['youtube 100'], 'the email that says how many have gone'); await wait(1000)
    const told = () => rows(`SELECT count(*)::int AS n FROM public.notifications WHERE user_id = '${ana.id}' AND type = 'post_published'`)[0].n, before = [(await emails(/live/i)).length, told()]
    const r = await ana.call('POST', '/api/posts/create', { content: 'Quiet, on a busy day', platforms: ['bluesky'], scheduledAt: at(8) }); same(r.status, 200, r.text); await until('it to go out', 60, () => post(r.json.postId).status === 'published'); await wait(4000)
    same([(await emails(/live/i)).length, told()], [before[0], before[1] + 1], 'emails about posts, and notices in the app'); await outside('/mails', { n: 40 })
  })
  await check('After 500 AI calls in a day an account waits until tomorrow, and pays nothing for asking', async () => {
    change(`INSERT INTO public.usage_events (user_id, event_type, metadata) SELECT '${ana.id}', 'ai_call', '{"feature":"made up","model":null,"in":0,"out":0,"ms":1,"ok":true}' FROM generate_series(1, 500)`)
    const times = async () => (await asked('generativelanguage.googleapis.com')).length, before = [credits(ana), await times()], r = await ana.call('POST', '/api/ai', { tool: 'caption', content: 'twelve mugs', platform: 'bluesky' }); must(r.status >= 400, r.text)
    same([credits(ana), await times()], before, 'credits, and times the AI was asked'); change(`DELETE FROM public.usage_events WHERE metadata->>'feature' = 'made up'`); return r.json?.message ?? r.json?.error
  })
}

part('Money')
await check('Checkout asks Stripe for the right price, for the right person', async () => {
  const r = await ana.call('POST', '/api/stripe/checkout', { priceId: PRO }); same(r.status, 200, r.text); const s = await outside(`/session?id=${r.json.url.split('/').pop()}`)
  same([s['line_items[0][price]'], s['metadata[user_id]'], s.mode], [PRO, ana.id, 'subscription'], 'the session'); return r.json.url.replace(/_test_\d+$/, '_test_…')
})
await check('White Label cannot be bought', async () => { const r = await ana.call('POST', '/api/stripe/checkout', { priceId: WHITE_LABEL }); same(r.status, 400, r.text); return r.json.error })
const plan = who => rows(`SELECT s.plan, w.plan AS workspace FROM public.user_settings s JOIN public.workspaces w ON w.owner_id = s.user_id WHERE s.user_id = '${who.id}'`)[0]
const subscription = { id: 'sub_ana', object: 'subscription', status: 'active', customer: 'cus_ana', current_period_end: Math.floor(Date.now() / 1000) + 2_592_000, metadata: {}, items: { object: 'list', data: [{ id: 'si_1', price: { id: PRO, unit_amount: 800, recurring: { interval: 'month' } }, current_period_end: Math.floor(Date.now() / 1000) + 2_592_000 }] } }
await check('A payment nobody at Stripe signed is refused', async () => { same(await stripeSays('checkout.session.completed', { id: 'cs_x', metadata: { user_id: ana.id }, subscription: 'sub_ana' }, 'whsec_wrong'), 400, 'answer'); same([plan(ana).plan, plan(ana).workspace ?? 'free'], ['free', 'free'], 'the plan') })
await check('A paid session turns Pro on, everywhere the plan is kept', async () => {
  await outside('/sub', { ...subscription, metadata: { user_id: ana.id } })
  same(await stripeSays('checkout.session.completed', { id: 'cs_1', object: 'checkout.session', mode: 'subscription', payment_status: 'paid', amount_total: 800, customer: 'cus_ana', subscription: 'sub_ana', metadata: { user_id: ana.id } }), 200, 'answer')
  same(plan(ana), { plan: 'pro', workspace: 'pro' }, 'the plan'); return `credits now ${credits(ana).month}`
})
await check('On Pro, X takes the post', async () => { const r = await ana.call('POST', '/api/posts/create', { content: 'Hello again X', platforms: ['twitter'] }); same([r.json?.status, (await sent('twitter', 'Hello again X')).length], ['published', 1], r.text) })
await check('Nobody pays twice: Pro again is refused, and Agency opens the page where Stripe changes the plan', async () => {
  await outside('/customer', { id: 'cus_ana', email: ana.email }); const before = (await asked('api.stripe.com', '/v1/checkout/sessions')).filter(r => r.method === 'POST').length
  const again = await ana.call('POST', '/api/stripe/checkout', { priceId: PRO }); same(again.status, 409, again.text)
  await outside('/rule', { host: 'api.stripe.com', path: '/v1/billing_portal/sessions', status: 400, body: { error: { type: 'invalid_request_error', message: 'Switching plans is off' } } })
  const off = await ana.call('POST', '/api/stripe/checkout', { priceId: AGENCY }); same(off.status, 409, off.text); must(/without paying twice/.test(off.json.error), off.text)
  const on = await ana.call('POST', '/api/stripe/checkout', { priceId: AGENCY }); same(on.status, 200, on.text); must(on.json.url.startsWith('https://billing.stripe.com/'), on.text)
  const flow = (await asked('api.stripe.com', '/v1/billing_portal/sessions')).at(-1).form; same([flow['flow_data[subscription_update_confirm][subscription]'], flow['flow_data[subscription_update_confirm][items][0][price]']], ['sub_ana', AGENCY], 'what Stripe was asked to change')
  same((await asked('api.stripe.com', '/v1/checkout/sessions')).filter(r => r.method === 'POST').length, before, 'payment pages opened'); return again.json.error
})
await check('Agency, once Stripe says so, everywhere the plan is kept, and back to Pro', async () => {
  const to = async price => { const s = { ...subscription, metadata: { user_id: ana.id }, items: { object: 'list', data: [{ ...subscription.items.data[0], price: { ...subscription.items.data[0].price, id: price } }] } }; await outside('/sub', s); same(await stripeSays('customer.subscription.updated', s), 200, 'answer') }
  await to(AGENCY); same(plan(ana), { plan: 'agency', workspace: 'agency' }, 'the plan'); await to(PRO); same(plan(ana), { plan: 'pro', workspace: 'pro' }, 'the plan again')
})
await check('A client workspace: refused on Free, one on Pro, and its accounts and posts are its own', async () => {
  const no = await ben.call('POST', '/api/workspaces/create', { name: 'His client' }); same(no.status, 403, no.text)
  const yes = await ana.call('POST', '/api/workspaces/create', { name: 'Corner Bakery' }); same(yes.status, 200, yes.text); const id = yes.json.workspace.id
  same((await ana.call('POST', '/api/workspaces/create', { name: 'A second one' })).status, 403, 'a second one')
  const words = 'Fresh rye at eight', early = await ana.call('POST', '/api/posts/create', { content: words, platforms: ['bluesky'], workspaceId: id }); must(early.status >= 400, `it posted with nothing connected there: ${early.text}`)
  const link = await ana.call('POST', '/api/accounts/bluesky/connect', { handle: 'bakery.bsky.social', appPassword: 'abcd-efgh-ijkl-mnop', workspaceId: id }); same(link.status, 200, link.text)
  const r = await ana.call('POST', '/api/posts/create', { content: words, platforms: ['bluesky'], workspaceId: id }); same(r.json?.status, 'published', r.text); same((await sent('bluesky', words)).map(s => s.json.repo), ['did:plc:bakery'], 'whose account it went out from')
  // Her own workspace lists everything she wrote, this one too: that is how it was built. The client's lists only its own.
  const own = await ana.call('GET', `/api/workspaces/posts?view=calendar&workspaceId=${id}`); same(own.json.posts.map(p => p.content), [words], 'posts in the client workspace'); same((await ben.call('GET', `/api/workspaces/posts?view=calendar&workspaceId=${id}`)).status, 403, 'someone else looking'); return no.json.error
})
const edits = () => rows(`SELECT metadata->>'source' AS source FROM public.usage_events WHERE user_id = '${ana.id}' AND event_type = 'video_edit'`)
async function toEdit() {
  const slot = await ana.call('POST', '/api/media/upload-url', { name: 'edit me.mp4', type: 'video/mp4', size: video.length }); same(slot.status, 200, slot.text)
  same((await fetch(slot.json.signedUrl, { method: 'PUT', headers: { 'content-type': 'video/mp4' }, body: video })).status, 200, 'storing it'); return slot.json
}
await check('An AI video edit of 49 MB: a plan comes back, one edit is used, and every copy of the video is gone', async () => {
  const slot = await toEdit(), run = await watched(() => ana.call('POST', '/api/video-edit/analyze', { path: slot.path, duration: 8, type: 'video/mp4' })), r = run.got; same(r.status, 200, r.text)
  same(r.json.plan.cuts.length, 1, 'cuts'); same(r.json.plan.captions.length, 1, 'captions'); same(edits(), [{ source: 'plan' }], 'edits used')
  must((await asked('generativelanguage.googleapis.com', '/upload/')).at(-1).bytes > video.length, 'Gemini did not get all of it'); same(await outside('/videos'), {}, 'copies at Gemini'); must((await fetch(slot.publicUrl)).status >= 400, 'our copy is still there'); return `memory ${run.most} MB at most; hook: ${r.json.plan.hook}`
})
await check('When the AI cannot edit a video, the edit is given back and the copies are gone', async () => {
  const slot = await toEdit(); await outside('/rule', { host: 'generativelanguage.googleapis.com', path: 'generateContent', status: 503, times: 9, body: { error: { code: 503, message: 'high demand', status: 'UNAVAILABLE' } } })
  const r = await ana.call('POST', '/api/video-edit/analyze', { path: slot.path, duration: 8, type: 'video/mp4' }); await outside('/no-rules'); same(r.status, 502, r.text)
  same(edits().length, 1, 'edits used'); same(await outside('/videos'), {}, 'copies at Gemini'); must((await fetch(slot.publicUrl)).status >= 400, 'our copy is still there'); return r.json.error
})
await check('A partner earns 30% of a paid invoice once, however often Stripe sends it, and sees only their own', async () => {
  const profile = change(`INSERT INTO public.affiliates (user_id, status, commission_rate) VALUES ('${ben.id}', 'active', 0.3); INSERT INTO public.referral_conversions (affiliate_user_id, referred_user_id, referral_code) VALUES ('${ben.id}', '${ana.id}', 'ben'); INSERT INTO public.affiliate_profiles (user_id, email, status, tos_agreed, onboarding_completed) VALUES ('${ben.id}', '${ben.email}', 'active', true, true) RETURNING id`)
  const invoice = { id: 'in_1', object: 'invoice', customer: 'cus_ana', subscription: 'sub_ana', amount_paid: 800, total: 800, subtotal: 800, billing_reason: 'subscription_create' }
  for (let i = 0; i < 3; i++) same(await stripeSays('invoice.payment_succeeded', invoice), 200, 'answer'); await Promise.all([1, 2, 3].map(() => stripeSays('invoice.payment_succeeded', { ...invoice, id: 'in_2' })))
  same(rows(`SELECT commission_cents FROM public.affiliate_conversions WHERE affiliate_id = '${profile}'`), [{ commission_cents: 240 }, { commission_cents: 240 }], 'the ledger')
  const his = await ben.call('GET', '/api/partners/stats'), hers = await ana.call('GET', '/api/partners/stats'); must(his.json?.profile && !hers.json?.profile, hers.text)
  same((await ana.rest('GET', 'affiliate_conversions')).body, [], 'the ledger, to someone else'); same((await ben.call('POST', '/api/partners/payout')).status, 403, 'asking to be paid'); return `two invoices sent six times, 480 cents recorded; payouts closed`
})
await check('A cancelled subscription ends Pro', async () => { same(await stripeSays('customer.subscription.deleted', { ...subscription, status: 'canceled', metadata: { user_id: ana.id } }), 200, 'answer'); same(plan(ana), { plan: 'free', workspace: 'free' }, 'the plan') })

part('Nine languages')
const LANGUAGES = ['en', 'es', 'de', 'fr', 'pt', 'ru', 'zh', 'ja', 'ko'], strings = o => Object.values(o).flatMap(v => (typeof v === 'string' ? [v] : v && typeof v === 'object' ? strings(v) : []))
await check('In each: the public pages and the app say it in that language, with no name of a phrase showing', async () => {
  const reader = await person('reader', { storageState: await ana.ctx.storageState() }), odd = [], words = Object.fromEntries(LANGUAGES.map(c => [c, JSON.parse(readFileSync(`messages/${c}.json`, 'utf8'))])), english = new Set(strings(words.en)), before = errorsOnPages().length, said = []
  const text = () => reader.page.evaluate(() => document.body.innerText.replace(/\s+/g, ' ')), raw = t => t.match(/\b(?:landing|home|nav|footer|pricing|signup|faq|common|app_[a-z_]+)\.[a-z_]{3,}\b/g) ?? []
  for (const code of LANGUAGES) {
    for (const [path, part, least] of [[code === 'en' ? '/' : `/${code}`, 'landing', 10], ...(code === 'ja' || code === 'ko' ? [] : [[code === 'en' ? '/pricing' : `/${code}/pricing`, 'pricing', 4]])]) {
      const own = strings(words[code][part]).map(s => s.replace(/\s+/g, ' ')).filter(s => s.length > 8 && !s.includes('{') && (code === 'en' || !english.has(s)))
      await reader.page.goto(SITE + path); let seen = 0; await until(`${path} in ${code}`, 15, async () => { const t = (await text()).toLowerCase(); seen = own.filter(s => t.includes(s.toLowerCase())).length; return seen >= least }).catch(() => odd.push(`${path}: only ${seen} of ${own.length} phrases`))
      const names = raw(await text()); if (names.length) odd.push(`${path} shows ${names.slice(0, 3)}`)
    }
    await reader.page.evaluate(c => localStorage.setItem('sm_locale', c), code)
    for (const [path, title] of [['/compose', words[code].app_compose.title], ['/queue', words[code].app_queue.title], ['/dashboard', words[code].app_dashboard.title]]) {
      await reader.page.goto(SITE + path); await until(`${path} in ${code}`, 20, async () => (await text()).toLowerCase().includes(title.toLowerCase())).catch(() => odd.push(`${path} in ${code} never said “${title}”`))
      if (path === '/compose') await until('the draft button', 15, async () => (await text()).toLowerCase().includes(words[code].app_compose.save_draft.toLowerCase())).catch(() => odd.push(`${path} in ${code} never said “${words[code].app_compose.save_draft}”`))
      const names = raw(await text()); if (names.length) odd.push(`${path} in ${code} shows ${names.slice(0, 3)}`)
    }
    said.push(words[code].app_compose.title)
  }
  await reader.page.evaluate(() => localStorage.setItem('sm_locale', 'en')); await reader.page.goto(`${SITE}/dashboard`); await wait(1500)
  same(odd, [], 'what was wrong'); same(errorsOnPages().slice(before), [], 'errors'); return said.join(' · ')
})

part('A team, and a phone')
await check('A teammate joins with the invite meant for them, and nobody else can use it', async () => {
  const r = await ana.call('POST', '/api/team/invite', { email: ben.email, role: 'editor' }); same(r.status, 200, r.text)
  const mail = await until('the invite', 15, async () => (await asked('api.resend.com', '/emails')).find(x => JSON.stringify(x.json?.to ?? '').includes(ben.email) && /invite\?token=/.test(x.json.html ?? '')))
  const token = /invite\?token=([0-9a-f]+)/.exec(mail.json.html)[1]
  must((await ana.call('POST', '/api/team/accept', { token })).status >= 400, 'someone else used the invite'); same((await ben.call('POST', '/api/team/accept', { token })).status, 200, 'accepting')
  const [ws] = rows(`SELECT id FROM public.workspaces WHERE owner_id = '${ana.id}' AND is_personal`), read = await ben.call('GET', `/api/workspaces/posts?view=calendar&workspaceId=${ws.id}`); same(read.status, 200, read.text)
  return `${mail.json.subject}. He now sees her ${read.json.posts.length} posts`
})
await check('Every main screen fits a phone and throws no error', async () => {
  const phone = await person('phone', { viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, storageState: await ana.ctx.storageState() }), wide = [], before = errorsOnPages().length
  for (const path of ['/dashboard', '/compose', '/queue', '/calendar', '/drafts', '/accounts', '/media', '/analytics', '/settings', '/tiktok/studio', '/clips', '/notifications', '/team', '/link-in-bio', '/campaigns', '/affiliate', '/inbox', '/templates', '/best-times', '/hashtags']) {
    await phone.page.goto(SITE + path); await phone.page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {}); must(!/\/login/.test(phone.page.url()), `${path} asked to sign in`)
    const w = await phone.page.evaluate(() => document.documentElement.scrollWidth); if (w > 375) wide.push(`${path} is ${w}`)
  }
  same(wide, [], 'too wide'); same(errorsOnPages().slice(before), [], 'errors')
})
await check('TikTok saying "published" is what marks the video', async () => { await until('it to be marked', 240, () => rows(`SELECT status FROM public.tiktok_posts WHERE id = '${later.tiktok}'`)[0].status === 'published', 2000) })
await check('No page threw an error on the way', () => { same(errorsOnPages(), [], 'errors') })
await check('It never tried to reach a place outside this copy', async () => { const { tries, where } = triedToLeave(); same(where, [], `${tries} tries`); return `${tries} tries` })
console.log(`\nScheduled posts reached the first platform ${Math.min(...lateness).toFixed(1)} to ${Math.max(...lateness).toFixed(1)} seconds after their time.`)
await closeBrowser(); finish()
