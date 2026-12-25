/** The same copy with fifty people in it at once, then with its machine dying at the worst moments. */
import { NEXT, SERVICE, SITE, asked, auth, change, check, finish, must, outside, part, rows, same, sh, until, wait } from './kit.mjs'

const docker = (...args) => sh('docker', ...args), cgroup = file => docker('exec', 'app', 'cat', `/sys/fs/cgroup/${file}`)
const memory = () => { try { return Math.round(Number(/^anon (\d+)/m.exec(cgroup('memory.stat'))[1]) / 1048576) } catch { return 0 } }
const processor = () => Number(/^usage_usec (\d+)/m.exec(cgroup('cpu.stat'))[1]) / 1000
const up = () => fetch(`${SITE}/api/up`, { signal: AbortSignal.timeout(2000) }).then(r => r.ok, () => false)
const sent = async words => (await asked('bsky.social', 'createRecord')).filter(r => r.json.record.text === words)

const people = []
for (let i = 0; i < 50; i += 10) await Promise.all(Array.from({ length: 10 }, async (_, k) => {
  const n = i + k, email = `crowd${n}@wholecopy.com`, password = 'Made-up-crowd-1'
  const { id } = (await auth('admin/users', { email, password, email_confirm: true }, SERVICE)).body, session = (await auth('token?grant_type=password', { email, password })).body
  const value = `base64-${Buffer.from(JSON.stringify(session)).toString('base64url')}`, parts = value.match(/.{1,3180}/g)
  people.push({ n, id, cookie: parts.length === 1 ? `sb-pretend-auth-token=${value}` : parts.map((p, j) => `sb-pretend-auth-token.${j}=${p}`).join('; ') })
}))
change(people.map(p => `INSERT INTO public.workspaces (owner_id, name, is_personal, plan) VALUES ('${p.id}', 'Personal', true, 'free'); INSERT INTO public.user_settings (user_id, onboarding_completed) VALUES ('${p.id}', true) ON CONFLICT (user_id) DO UPDATE SET onboarding_completed = true;
  INSERT INTO public.connected_accounts (user_id, platform, account_name, platform_user_id, account_id, access_token, refresh_token) VALUES ('${p.id}', 'bluesky', 'crowd${p.n}.bsky.social', 'did:plc:crowd${p.n}', 'did:plc:crowd${p.n}', 'a', 'r');
  INSERT INTO public.posts (user_id, workspace_id, content, platforms, status, scheduled_at) SELECT '${p.id}', id, 'waiting ' || n, '{bluesky}', 'scheduled', now() + n * interval '1 day' FROM public.workspaces, generate_series(1, 20) n WHERE owner_id = '${p.id}';`).join('\n'))
const ask = (p, method, path, body) => fetch(SITE + path, { method, headers: { cookie: p.cookie, ...(body && { 'content-type': 'application/json' }) }, body: body && JSON.stringify(body), redirect: 'manual', signal: AbortSignal.timeout(60_000) })
const schedule = async (p, words, seconds) => { const due = Date.now() + seconds * 1000, r = await ask(p, 'POST', '/api/posts/create', { content: words, platforms: ['bluesky'], scheduledAt: new Date(due).toISOString() }), j = await r.json(); same([r.status, j.status], [200, 'scheduled'], JSON.stringify(j)); return { id: j.postId, words, due } }
const status = id => rows(`SELECT status, published_at, publish_claimed_at, platform_errors FROM public.posts WHERE id = '${id}'`)[0]

part('Fifty people at once')
const PAGES = ['/dashboard', '/queue', '/calendar', '/compose', '/accounts', '/api/workspaces/posts?view=queue', '/api/workspaces/posts?view=calendar', '/api/accounts/connected', '/api/notifications', '/api/notifications/count', '/api/streak', '/pricing', '/']
/** Each of them asks for something, looks at it for a moment, and asks for the next. */
async function crowd(who, seconds, pause) {
  const times = [], wrong = [], end = Date.now() + seconds * 1000, from = processor(); let most = 0
  const watch = (async () => { while (Date.now() < end) { most = Math.max(most, memory()); await wait(500) } })()
  await Promise.all(who.map(async (p, i) => {
    await wait(i * (pause / who.length))
    for (let k = i; Date.now() < end; k++) {
      const path = PAGES[k % PAGES.length], at = Date.now()
      try { const r = await ask(p, 'GET', path); await r.arrayBuffer(); if (r.status !== 200) wrong.push(`${r.status} ${path}`) } catch (err) { wrong.push(`${err.name} ${path}`) }
      times.push(Date.now() - at); await wait(pause * (0.5 + Math.random()))
    }
  })); await watch
  times.sort((a, b) => a - b); const spot = q => times[Math.min(times.length - 1, Math.floor(times.length * q))]
  return { asked: times.length, wrong, half: spot(0.5), slow: spot(0.95), worst: times.at(-1), most, each: (processor() - from) / times.length }
}
const say = r => `${r.asked} requests, half within ${r.half} ms, 95% within ${r.slow} ms, slowest ${r.worst} ms, ${r.each.toFixed(1)} ms of processor each, memory ${r.most} MB at most`
await check('Fifty signed-in people for thirty seconds, one whole processor, with twenty posts due in the middle', async () => {
  const due = await Promise.all(people.slice(0, 20).map(p => schedule(p, `busy moment ${p.n}`, 20)))
  const r = await crowd(people, 30, 1500); same(r.wrong, [], 'refused'); await until('all twenty', 60, async () => (await Promise.all(due.map(d => sent(d.words)))).every(s => s.length))
  await wait(4000); const late = []; for (const d of due) { const s = await sent(d.words); same(s.length, 1, `${d.words}, times sent`); late.push((s[0].at - d.due) / 1000) }
  return `${say(r)}. The posts went out ${Math.min(...late).toFixed(1)} to ${Math.max(...late).toFixed(1)} s after their time, once each`
})
await check('Five people on a sixteenth of a processor, what the small machine keeps once its savings are spent', async () => {
  docker('update', '--cpu-quota', '5000', 'app')
  try { const [d] = await Promise.all([schedule(people[30], 'slow moment', 15)]), r = await crowd(people.slice(0, 5), 30, 3000); same(r.wrong, [], 'refused'); const s = await until('the post', 60, async () => (await sent(d.words))[0]); return `${say(r)}. The post went out ${((s.at - d.due) / 1000).toFixed(1)} s after its time` } finally { docker('update', '--cpu-quota', '80000', 'app') }
})

part('When the machine dies')
await check('Killed while posts wait: it comes back by itself, and they go out once, on time', async () => {
  const d = await schedule(people[40], 'killed while waiting', 20), from = Date.now()
  docker('kill', '--signal', 'KILL', 'app'); await wait(300); if (docker('inspect', '-f', '{{.State.Running}}', 'app') !== 'true') docker('start', 'app') // a host starts it again; docker leaves one it was asked to kill
  await until('it to answer', 60, up); const back = ((Date.now() - from) / 1000).toFixed(1)
  const s = await until('the post', 60, async () => (await sent(d.words))[0]); await wait(4000); same((await sent(d.words)).length, 1, 'times sent'); return `answering again after ${back} s; the post went out ${((s.at - d.due) / 1000).toFixed(1)} s after its time`
})
await check('Down when a post is due: it goes out once, after the machine is back', async () => {
  const d = await schedule(people[41], 'down at its time', 8); docker('stop', '--timeout', '60', 'app'); await wait(Math.max(0, d.due + 12_000 - Date.now())); docker('start', 'app'); const back = Date.now(); await until('it to answer', 60, up)
  const s = await until('the post', 240, async () => (await sent(d.words))[0], 1000); await wait(5000); same((await sent(d.words)).length, 1, 'times sent'); await until('it to be marked', 20, () => status(d.id).status === 'published'); return `sent ${((s.at - d.due) / 1000).toFixed(0)} s after its time, ${((s.at - back) / 1000).toFixed(0)} s after the machine started`
})
await check('Updated in the middle of sending: the post finishes first, and is not sent again', async () => {
  await outside('/rule', { host: 'bsky.social', path: 'createRecord', ms: 6000 }); const d = await schedule(people[42], 'updated mid-post', 4)
  await until('it to be sending', 40, async () => (await sent(d.words)).length); const from = Date.now(); docker('stop', '--timeout', '110', 'app'); const took = ((Date.now() - from) / 1000).toFixed(1)
  same(docker('inspect', '-f', '{{.State.ExitCode}}', 'app'), '0', 'how it ended'); same(status(d.id).status, 'published', 'the post'); docker('start', 'app'); await until('it to answer', 60, up); await wait(20_000); same((await sent(d.words)).length, 1, 'times sent'); return `it waited ${took} s for the post before stopping`
})
const asks = async (host, path) => (await asked(host, path)).length, INIT = ['open.tiktokapis.com', '/v2/post/publish/video/init/']
/** A TikTok video for this person, due at `due`, and its job told to wake at `wake`. */
async function video(who, words, due, wake = due) {
  change(`INSERT INTO public.connected_accounts (user_id, platform, account_name, platform_user_id, account_id, access_token, refresh_token, expires_at) VALUES ('${who.id}', 'tiktok', 't-${who.id}', 't-${who.id}', 't-${who.id}', 'a', 'r', now() + interval '1 day');
    INSERT INTO public.tiktok_posts (user_id, video_url, post_caption, status, scheduled_at) VALUES ('${who.id}', 'https://socialmate.studio/demo/hero.mp4', '${words}', 'scheduled', '${new Date(due).toISOString()}')`)
  await fetch(`http://127.0.0.1:8288/e/${process.env.INNGEST_EVENT_KEY}`, { method: 'POST', body: JSON.stringify({ name: 'tiktok/scheduled', data: { scheduledAt: new Date(wake).toISOString() } }) })
}
await check('A TikTok job that wakes half a second early still sends its video', async () => {
  if (new Date().getMinutes() === 59) await wait(65_000) // the hourly sweep would hide it
  const due = Date.now() + 6000; await video(people[46], 'woken early', due, due - 500); await wait(Math.max(0, due + 15_000 - Date.now()))
  const mine = (await asked(...INIT)).filter(r => JSON.stringify(r.json ?? '').includes('woken early')); same(mine.length, 1, `times asked, with its row ${JSON.stringify(rows(`SELECT status, error_message FROM public.tiktok_posts WHERE user_id = '${people[46].id}'`)[0])}`)
  return `${((mine[0].at - due) / 1000).toFixed(1)} s after its time`
})
// The worst moment there is: one post on its way, one about to leave, and a TikTok video on its way.
change(`DELETE FROM public.tiktok_posts WHERE user_id = '${people[46].id}'`); const askedBefore = await asks(...INIT)
await outside('/rule', { host: 'bsky.social', path: 'createRecord', ms: 9000 }); await outside('/rule', { host: INIT[0], path: INIT[1], ms: 12_000 })
const onItsWay = await schedule(people[43], 'killed on its way', 5), notYet = await schedule(people[44], 'killed before it left', 8)
await video(people[45], 'killed on its way', Date.now() + 3000, Date.now() + 5000) // its job wakes well after its time, so today's code finds it too
await until('the first to be on its way', 40, async () => (await sent(onItsWay.words)).length); const signIns = await asks('bsky.social', 'refreshSession')
await outside('/rule', { host: 'bsky.social', path: 'refreshSession', ms: 9000 }); await until('the second to be signing in', 40, async () => await asks('bsky.social', 'refreshSession') > signIns)
const videoLeft = await asks(...INIT) - askedBefore
docker('kill', '--signal', 'KILL', 'app'); await wait(300); if (docker('inspect', '-f', '{{.State.Running}}', 'app') !== 'true') docker('start', 'app'); await until('it to answer', 60, up)
// The job looks again after four minutes. Today's code leaves it to the sweep GitHub sends every few hours: here, a minute later.
if (NEXT) await until('the job to look again', 480, () => [onItsWay, notYet].every(d => status(d.id).status !== 'scheduled'), 3000).catch(() => {})
else {
  await wait(60_000); change(`UPDATE public.posts SET scheduled_at = now() - interval '11 minutes', publish_claimed_at = now() - interval '4 minutes' WHERE id IN ('${onItsWay.id}', '${notYet.id}') AND status = 'scheduled'`)
  await fetch(`${SITE}/api/cron/publish-scheduled`, { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } })
}
await wait(3000)
await check('Killed with a post on its way: it is not sent again, and its author is asked to look', async () => {
  const now = status(onItsWay.id), told = rows(`SELECT message FROM public.notifications WHERE user_id = '${people[43].id}'`).map(n => n.message)
  same([(await sent(onItsWay.words)).length, now.status], [1, 'failed'], 'times sent, and its status'); must(/did not confirm.*Look at your Bluesky page first/.test(now.platform_errors?.bluesky), now); same(told.length, 1, 'notices'); return told[0]
})
await check('Killed with a post about to leave: it goes out, once', async () => { const all = await sent(notYet.words); same([all.length, status(notYet.id).status], [1, 'published'], 'times sent, and its status'); return `${((all[0].at - notYet.due) / 60_000).toFixed(1)} minutes after its time` })
await check('Killed with a TikTok video on its way: TikTok is asked once', async () => {
  const row = () => rows(`SELECT status, error_message FROM public.tiktok_posts WHERE user_id = '${people[45].id}'`)[0]; if (NEXT) await until('its row to say so', 120, () => row().status === 'failed'); else await wait(20_000)
  must(videoLeft, `TikTok had not been asked when the machine died: ${JSON.stringify(row())}`); same(await asks(...INIT) - askedBefore, 1, 'times asked'); return row().error_message
})
await check('Nothing was killed for memory, and nothing swapped out for good', () => { must(/oom_kill 0/.test(cgroup('memory.events')), cgroup('memory.events')); return `swap at most ${(Number(cgroup('memory.swap.peak')) / 1048576).toFixed(0)} MB since the last start` })
finish()
