#!/usr/bin/env node
/**
 * Tests for server/: what SocialMate needs to run off Vercel. The daily jobs keep
 * their times, a large upload can't fill the server, nothing private gets into
 * the container, and the machine stays the size the free plan covers.
 *
 *   node scripts/test-runs-anywhere.mjs
 *
 * The running container is checked on GitHub (.github/workflows/runs-anywhere.yml).
 */
import { spawn } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { createServer, request } from 'node:http'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { dirname, join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'
import { dueBetween, readSchedule, startTimedJobs } from '../server/timed-jobs.mjs'
import { MAX_BODY_BYTES, refuseLargeBody } from '../server/body-limit.mjs'
import { ASK_AGAIN, neverKeepPages } from '../server/fresh-pages.mjs'
import { stayAwake } from '../server/stay-awake.mjs'
import { insideProject, readSettings, settingLine, splitSettings } from '../server/check/settings.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = p => readFileSync(join(root, p), 'utf8').replace(/\r\n/g, '\n')
const { crons } = JSON.parse(read('vercel.json'))
/** What Railway's Settings page has to say. It reads no file of ours, so the guide's table is the only list there is. */
const onRailway = new Map(/\| Setting \| Value \|.+\n.+\n((?: +\|.+\n)+)/.exec(read('docs/RUN_ANYWHERE.md'))[1].trim().split('\n')
  .map(row => row.split('|').map(cell => cell.trim().replace(/`/g, ''))).map(([, name, value]) => [name, value]))
/** Every setting the code reads, and a file that reads it. */
const settingsRead = new Map(['app', 'lib', 'components', 'contexts', 'hooks', 'server']
  .flatMap(dir => readdirSync(join(root, dir), { recursive: true }).filter(f => /\.(ts|tsx|mjs)$/.test(f)).map(f => join(dir, f)))
  .concat('proxy.ts', 'next.config.ts')
  .flatMap(file => [...read(file).matchAll(/process\.env\.([A-Z_][A-Z0-9_]*)/g)].map(([, name]) => [name, file])))
const jobs = crons.map(c => ({ path: c.path, falls: readSchedule(c.schedule) }))
const MINUTE = 60_000, DAY = 86_400_000
const at = iso => Date.parse(iso)

test('a schedule falls on the minutes it names, in UTC', () => {
  const daily = readSchedule('30 13 * * *')
  assert.equal(daily(at('2026-12-25T13:30:00Z')), true)
  assert.equal(daily(at('2026-12-25T13:30:59Z')), true, 'any second of that minute')
  assert.equal(daily(at('2026-12-25T13:31:00Z')), false)
  assert.equal(daily(at('2026-12-25T18:30:00Z')), false, 'not 13:30 in the machine’s own time zone')
  const yearly = readSchedule('0 0 1 1 *')
  assert.equal(yearly(at('2027-01-01T00:00:00Z')), true)
  assert.equal(yearly(at('2027-02-01T00:00:00Z')), false)
  const often = readSchedule('*/20 9-17 * * 1,3')
  assert.equal(often(at('2026-12-28T09:40:00Z')), true, 'a Monday')
  assert.equal(often(at('2026-12-29T09:40:00Z')), false, 'a Tuesday')
  assert.equal(often(at('2026-12-28T18:00:00Z')), false)
  const sunday = readSchedule('0 5 * * 7')
  assert.equal(sunday(at('2026-12-27T05:00:00Z')), true, '7 is Sunday too')
  const either = readSchedule('0 5 13 * 5')
  assert.equal(either(at('2026-12-13T05:00:00Z')), true, 'the 13th')
  assert.equal(either(at('2026-12-18T05:00:00Z')), true, 'or any Friday')
  assert.equal(either(at('2026-12-19T05:00:00Z')), false)
})

test('a schedule it cannot read stops the server at the start, not one night', () => {
  for (const wrong of ['', '* * * *', '60 * * * *', '* 24 * * *', '*/0 * * * *', 'a * * * *', '5-1 * * * *', '@daily', '* * * * * *']) {
    assert.throws(() => readSchedule(wrong), new RegExp('schedule'), wrong)
  }
})

test('every job in vercel.json has a route that refuses a stranger', () => {
  assert.ok(crons.length >= 7)
  for (const { path } of crons) {
    const file = `app${path}/route.ts`
    assert.ok(existsSync(join(root, file)), file)
    assert.match(read(file), /process\.env\.CRON_SECRET/, file)
  }
})

test('each job runs exactly as often as its schedule says, however late the clock ticks', () => {
  // A fixed sequence, so a failure repeats.
  let seed = 20261224
  const random = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648
  const from = at('2026-12-20T00:00:30Z'), to = from + 40 * DAY
  const ran = new Map(jobs.map(j => [j.path, 0]))
  let checked = from
  while (checked < to) {
    const now = Math.min(to, checked + 5_000 + random() * 9 * MINUTE)
    for (const job of dueBetween(jobs, checked, now)) ran.set(job.path, ran.get(job.path) + 1)
    checked = now
  }
  for (const { path, schedule } of crons) {
    assert.equal(ran.get(path), schedule === '0 0 1 1 *' ? 1 : 40, `${path} (${schedule})`)
  }
})

test('the same minute looked at twice runs a job once, and hours asleep are let go', () => {
  const daily = [{ path: '/a', falls: readSchedule('0 9 * * *') }]
  const nine = at('2026-12-25T09:00:00Z')
  assert.equal(dueBetween(daily, nine - 10_000, nine + 1_000).length, 1)
  assert.equal(dueBetween(daily, nine + 1_000, nine + 30_000).length, 0)
  assert.equal(dueBetween(daily, nine - MINUTE, nine + 30 * MINUTE).length, 1, 'half an hour late still runs')
  assert.equal(dueBetween(daily, nine - MINUTE, nine + 3 * 3_600_000).length, 0, 'three hours late does not')
  assert.equal(dueBetween(daily, nine + 5_000, nine - 5_000).length, 0, 'a clock set back')
})

test('the timer calls a job at its minute, reports a failure, and stops', async t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: at('2026-12-25T08:58:20Z') })
  const called = [], said = []
  const log = { info: m => said.push(m), error: m => said.push(`ERROR ${m}`) }
  const stop = startTimedJobs({
    crons: [{ path: '/fine', schedule: '0 9 * * *' }, { path: '/broken', schedule: '0 9 * * *' }],
    call: async path => { called.push(path); if (path === '/broken') throw new Error('refused'); return 200 },
    log,
  })
  const settle = () => new Promise(r => setImmediate(r))
  t.mock.timers.tick(MINUTE); await settle()
  assert.deepEqual(called, [], '08:59')
  t.mock.timers.tick(MINUTE); await settle()
  assert.deepEqual(called, ['/fine', '/broken'], '09:00')
  for (let i = 0; i < 5; i++) { t.mock.timers.tick(MINUTE); await settle() }
  assert.equal(called.length, 2, 'once')
  assert.ok(said.some(m => m.includes('/fine answered 200')))
  assert.ok(said.some(m => m.startsWith('ERROR') && m.includes('/broken') && m.includes('refused')))
  stop()
  t.mock.timers.tick(2 * DAY); await settle()
  assert.equal(called.length, 2, 'stopped')
})

test('a body over the limit is refused, whether or not it says so first', async () => {
  const max = 1000
  let read = 0
  const server = createServer((req, res) => {
    if (refuseLargeBody(req, res, max)) return
    let got = 0
    req.on('data', d => { got += d.length }); req.on('error', () => {})
    req.on('end', () => { read = got; res.end(String(got)) })
  })
  await new Promise(r => server.listen(0, '127.0.0.1', r))
  const send = (body, { chunked = false, method = 'POST' } = {}) => new Promise(resolve => {
    const headers = body && !chunked ? { 'content-length': body.length } : {}
    const req = request({ port: server.address().port, host: '127.0.0.1', method, headers }, res => { let t = ''; res.on('data', d => { t += d }); res.on('end', () => resolve([res.statusCode, t])); res.on('error', () => resolve([0, ''])) })
    req.on('error', () => resolve([0, '']))
    if (chunked) { for (let i = 0; i < body.length; i += 300) req.write(body.subarray(i, i + 300)); req.end() } else req.end(body)
  })
  assert.deepEqual(await send(Buffer.alloc(max)), [200, String(max)], 'exactly the limit')
  assert.equal((await send(Buffer.alloc(max + 1)))[0], 413)
  assert.deepEqual(await send(Buffer.alloc(max), { chunked: true }), [200, String(max)])
  read = 0
  assert.equal((await send(Buffer.alloc(5000), { chunked: true }))[0], 0, 'cut off')
  assert.equal(read, 0, 'and never handed over as if it were whole')
  assert.deepEqual(await send(undefined, { method: 'GET' }), [200, '0'], 'a plain visit')
  server.close(); server.closeAllConnections()
  assert.equal(MAX_BODY_BYTES, 4.5 * 1024 * 1024, 'the same limit Vercel has')
})

test("a page is never kept by what stands in front, and what says how long to keep it is left alone", async () => {
  const says = {
    '/page': ['s-maxage=31536000', ASK_AGAIN],
    '/hourly': ['s-maxage=3600, stale-while-revalidate=31532400', ASK_AGAIN],
    '/private': ['private, no-cache, no-store, max-age=0, must-revalidate'],
    '/script': ['public, max-age=31536000, immutable'],
    '/feed': ['public, max-age=3600, s-maxage=86400'],
    '/nothing': [undefined],
  }
  const server = createServer((req, res) => {
    neverKeepPages(res)
    const [line] = says[req.url]
    if (line) res.setHeader('Cache-Control', line)
    // Next sends some answers whole and others in pieces.
    if (req.url === '/hourly') { res.write('a'); res.end('b') } else res.end('ab')
  })
  await new Promise(r => server.listen(0, '127.0.0.1', r))
  for (const [path, [line, sent = line]] of Object.entries(says)) {
    const r = await fetch(`http://127.0.0.1:${server.address().port}${path}`)
    assert.equal(r.headers.get('cache-control'), sent ?? null, path)
    assert.equal(await r.text(), 'ab')
  }
  server.close(); server.closeAllConnections()
  assert.match(read('server/start.mjs'), /neverKeepPages\(res\)[\s\S]*answer\(req, res\)/, 'before the page is made')
  assert.match(read('node_modules/next/dist/server/lib/cache-control.js'), /return `s-maxage=/, 'Next still writes it the way we look for')
})

test('a server that hangs is ended so the host starts it again, and one that answers is left alone', async () => {
  const run = hang => new Promise(done => {
    const child = spawn(process.execPath, ['--input-type=module', '-e', `
      import { createServer } from 'node:http'
      import { watchMyself } from ${JSON.stringify(pathToFileURL(join(root, 'server/self-watch.mjs')).href)}
      const server = createServer((_, res) => { res.writeHead(500); res.end() }).listen(0, '127.0.0.1', () => {
        watchMyself('http://127.0.0.1:' + server.address().port, { every: 300, patience: 3 })
        setTimeout(() => { if (${hang}) for (;;); process.exit(0) }, 2500)
      })`], { timeout: 15_000, killSignal: 'SIGTERM' }) // so a watcher that doesn't work fails here, and nothing is left spinning
    let said = ''
    child.stderr.on('data', d => { said += d })
    child.on('exit', (code, signal) => done({ code, signal, said }))
  })
  const [fine, hung] = await Promise.all([run(false), run(true)])
  assert.deepEqual(fine, { code: 0, signal: null, said: '' })
  assert.match(hung.said, /has not answered itself 3 times in a row/)
  assert.ok(hung.signal === 'SIGKILL' || hung.code > 0, `an exit the host counts as a failure, not ${hung.signal ?? hung.code}`)
})

test('it asks for itself often enough to stay awake, and says once when the outside cannot reach it', async t => {
  t.mock.timers.enable({ apis: ['setInterval'] })
  const answers = [true, false, false, 'no', true, true], asked = [], said = []
  const stop = stayAwake('https://example.com/api/up', {
    ask: async url => { asked.push(url); const ok = answers[asked.length - 1]; if (ok === 'no') throw new Error('no answer'); return { ok } },
    log: { info: m => said.push(m), error: m => said.push(`ERROR ${m}`) },
  })
  // Railway lets a server sleep that has sent nothing for five minutes.
  for (let i = 0; i < answers.length; i++) { t.mock.timers.tick(4.5 * MINUTE); await new Promise(r => setImmediate(r)) }
  assert.deepEqual(asked, answers.map(() => 'https://example.com/api/up'))
  assert.deepEqual(said, ['ERROR [stay-awake] https://example.com/api/up did not answer', '[stay-awake] https://example.com/api/up answers again'])
  stop()
  t.mock.timers.tick(60 * MINUTE)
  assert.equal(asked.length, answers.length, 'stopped')
  assert.match(read('server/start.mjs'), /if \(onRailway\) stops\.push\(stayAwake\(`\$\{site\.origin\}\/api\/up`\)\)/)
})

test('nothing private can get into the container', () => {
  const rules = read('.dockerignore').split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#'))
  assert.equal(rules[0], '*', 'everything is left out unless it is named')
  const allowed = rules.filter(r => r.startsWith('!')).map(r => r.slice(1))
  for (const name of allowed) {
    assert.ok(existsSync(join(root, name)), `${name} exists`)
    assert.doesNotMatch(name, /\.env|private|contract|\.jks|docs|supabase/i, name)
  }
  const last = rules.slice(rules.lastIndexOf(rules.filter(r => r.startsWith('!')).at(-1)) + 1)
  assert.ok(last.includes('**/.env*') && last.includes('**/*.jks'), 'keys are ruled out last, so no line above can let one in')
  const docker = read('Dockerfile')
  assert.doesNotMatch(docker, /--mount/, "Railway's builder refuses a file handed over for one step")
  assert.doesNotMatch(docker, /^ENV .*(KEY|SECRET|TOKEN)/m, 'no secret is baked in')
  assert.match(docker, /^RUN SUPABASE_SERVICE_ROLE_KEY="\$NEXT_PUBLIC_SUPABASE_ANON_KEY" npm run build$/m, 'a build never sees our key')
  const given = [...docker.replace(/\\\n/g, '').matchAll(/^ARG (.+)$/gm)].flatMap(([, names]) => names.trim().split(/\s+/)).filter(name => name !== 'APP_VERSION=""')
  assert.deepEqual(given.sort(), [...settingsRead.keys()].filter(name => name.startsWith('NEXT_PUBLIC_')).sort(), 'every setting that ends up in the pages, and no other')
  assert.match(docker, /^USER node$/m, 'it does not run as root')
})

test('Railway builds the same container, sends visitors once it answers, and gives the old one time to finish', () => {
  assert.ok(!existsSync(join(root, 'railway.json')), 'Railway never read it: it said 20 seconds of overlap and ran with the 10 on its own page')
  assert.equal(onRailway.get('Website type'), 'Server')
  assert.match(read('Dockerfile'), /^CMD \["sh", "server\/keep-running\.sh"\]$/m, 'its free plan starts a server that ended ten times and no more')
  assert.ok(existsSync(join(root, `app${onRailway.get('Healthcheck path')}/route.ts`)))
  assert.ok(parseInt(onRailway.get('Overlap')) > 0)
  assert.ok(parseInt(onRailway.get('Draining')) * 1000 > Number(/FINISH_MS = ([\d_]+)/.exec(read('server/start.mjs'))[1].replace(/_/g, '')))
  // A change that isn't part of the site deploys on neither host.
  const vercel = [...JSON.parse(read('vercel.json')).ignoreCommand.matchAll(/':!([^']+)'/g)].map(m => m[1])
  const theirs = onRailway.get('Watch paths').split(' ').map(p => p.replace(/^!\/?(\*\*\/)?/, '').replace(/\/\*\*$/, ''))
  assert.deepEqual(theirs, ['**', ...vercel])
})

test('every finished page a visitor\u2019s key can\u2019t fill in is made again when the server starts', () => {
  const pages = /const PAGES = \[(.+)\]/.exec(read('app/api/cron/refresh-pages/route.ts'))[1].split(', ').map(p => p.slice(1, -1))
  const forwarded = [...read('next.config.ts').matchAll(/source: '([^']+)'/g)].map(m => m[1])
  const needOurKey = readdirSync(join(root, 'app'), { recursive: true }).map(f => f.replace(/\\/g, '/')).filter(f => /(^|\/)(page|route|sitemap)\.tsx?$/.test(f) && !/^api\/|\[/.test(f)).filter(f => {
    const code = read(`app/${f}`)
    if (!/^export const revalidate/m.test(code) || !/getSupabaseAdmin|SUPABASE_SERVICE_ROLE_KEY/.test(code)) return false
    const tables = [...code.matchAll(/\.from\('(\w+)'\)/g)].map(m => m[1])
    return tables.length === 0 || tables.some(t => t !== 'blog_posts') // the one table anyone may read
  }).map(f => `/${f}`.replace(/\/(page|route|sitemap)\.tsx?$/, '').replace(/\/\([^)]+\)/g, '')).filter(p => !forwarded.includes(p))
  assert.deepEqual(pages, needOurKey.sort())
  assert.match(read('server/start.mjs'), /run\('\/api\/cron\/refresh-pages'\)/)
})

test('the machine is the size the free plan covers', () => {
  const fly = read('fly.toml')
  assert.match(fly, /size = "shared-cpu-1x"/)
  assert.match(fly, /memory = "512mb"/)
  assert.match(fly, /min_machines_running = 1/)
  assert.match(fly, /RUN_TIMED_JOBS = "[01]"/)
  // The slowest route a person waits on has to fit inside the proxy's patience.
  const idle = Number(/idle_timeout = (\d+)/.exec(fly)[1])
  for (const file of ['app/api/video-edit/analyze/route.ts', 'app/api/clips/picks/route.ts']) {
    assert.ok(idle > Number(/maxDuration = (\d+)/.exec(read(file))[1]), file)
  }
  // A publish may take 90 seconds, and an update must not cut one off.
  const finish = Number(/kill_timeout = (\d+)/.exec(fly)[1])
  assert.ok(finish > Number(/maxDuration = (\d+)/.exec(read('app/api/posts/publish/route.ts'))[1]))
  assert.ok(finish * 1000 > Number(/FINISH_MS = ([\d_]+)/.exec(read('server/start.mjs'))[1].replace(/_/g, '')))
})

test('nobody waits longer for an answer than what stands in front does', () => {
  // Cloudflare hangs up after 125 seconds: https://developers.cloudflare.com/fundamentals/reference/connection-limits/
  const slow = readdirSync(join(root, 'app'), { recursive: true }).filter(f => /route\.ts$/.test(f)).map(f => f.replace(/\\/g, '/'))
    .filter(f => Number(/maxDuration = (\d+)/.exec(read(`app/${f}`))?.[1]) > 120)
  assert.deepEqual(slow, ['api/admin/rescue-partial/route.ts'], 'only the admin, and that work goes on without them')
  assert.match(read('app/api/tiktok/video/[...path]/route.ts'), /'Cache-Control': +'private/, 'a deleted video is not kept in front')
})

test('the settings come across whole, and the ones Vercel keeps back are named', () => {
  const settings = readSettings('\uFEFF# exported\r\nVERCEL="1"\r\nVERCEL_ENV="production"\r\nNX_DAEMON=""\r\nCRON_SECRET="abc123\\n"\r\nNEXT_PUBLIC_APP_URL="https://socialmate.studio"\r\nLOCKED=""\r\nWITH_HASH="a#b c"\r\nexport QUOTE="it\'s"\r\nSUPABASE_SERVICE_ROLE_KEY=ey.a-b_c\r\nBOTH="x\'\\"y"\r\nLINES="one\\ntwo"\r\n')
  assert.equal(settings.has('VERCEL') || settings.has('VERCEL_ENV') || settings.has('NX_DAEMON'), false, "the old host's own")
  assert.equal(settings.get('CRON_SECRET'), 'abc123', 'without the stray line break')
  const { run, build, empty, byHand } = splitSettings(settings)
  assert.deepEqual(run, ['CRON_SECRET=abc123', 'NEXT_PUBLIC_APP_URL=https://socialmate.studio', "WITH_HASH='a#b c'", 'QUOTE="it\'s"', 'SUPABASE_SERVICE_ROLE_KEY=ey.a-b_c'])
  assert.deepEqual(build, ['NEXT_PUBLIC_APP_URL=https://socialmate.studio'], 'no key of ours goes to a build')
  assert.deepEqual(empty, ['LOCKED'])
  assert.deepEqual(byHand, ['BOTH', 'LINES'])
  // Vercel exports a stand-in for a Secret. Its text isn't documented, so none is trusted.
  const exported = new Map([['A_SECRET', 'some stand-in text'], ['B_KEY', 'some stand-in text'], ['C_KEY', '<secret>'], ['D_KEY', 'real-value-1'], ['X_OPEN', 'true'], ['Y_OPEN', 'true']])
  const first = splitSettings(exported, new Map([['A_SECRET', '']]))
  assert.deepEqual([first.run, first.empty, first.odd], [['B_KEY=some stand-in text'.replace(/=(.*)/, "='$1'"), 'D_KEY=real-value-1', 'X_OPEN=true', 'Y_OPEN=true'], ['A_SECRET'], ['C_KEY']], 'the file filled in by hand wins, empty or not')
  assert.deepEqual(splitSettings(exported).odd, ['A_SECRET', 'B_KEY', 'C_KEY'], 'the same long text twice is nobody\'s key')
  const done = splitSettings(exported, new Map([['A_SECRET', 'mine-a'], ['B_KEY', 'mine-b'], ['C_KEY', 'mine-c']]))
  assert.deepEqual([done.run.length, done.empty, done.odd], [6, [], []])
  // Whatever it writes, reading it back gives the same value.
  for (const value of ['plain', 'a=b==', '$HOME', 'has space', 'q?x=1&y=2', '#start', '`tick`', "it's", 'back\\slash', '"quoted"']) assert.equal(readSettings(settingLine('A', value)).get('A'), value, value)
  assert.equal(insideProject(join(root, 'vercel.env')), true)
  assert.equal(insideProject(join(root, '..', 'elsewhere', 'vercel.env')), false)
})

test('the example file names every setting the code reads, so none is left behind in a move', () => {
  // Set by the host, by a build or by fly.toml, never by a person.
  const theirs = /^(NODE_ENV|NEXT_PHASE|PORT|APP_VERSION|SELF_HOSTED|RUN_TIMED_JOBS|STUB_PORT|VERCEL_\w+|RAILWAY_\w+|__NEXT_\w+)$/
  const named = new Set([...read('.env.example').matchAll(/^#? ?([A-Z][A-Z0-9_]+)=/gm)].map(m => m[1]))
  assert.deepEqual([...settingsRead].filter(([name]) => !theirs.test(name) && !named.has(name)), [])
  assert.ok(named.has('INNGEST_EVENT_KEY') && named.has('INNGEST_SIGNING_KEY'), 'read by a library, so no search finds them')
  assert.doesNotMatch(read('.env.example'), /^[A-Z][A-Z0-9_]*=.{25,}/m, 'names, never a value')
})

test('the deploy step is off until it is switched on, and starts one machine', () => {
  const deploy = read('.github/workflows/deploy-off-vercel.yml')
  assert.match(deploy, /^    if: vars\.DEPLOY_TO_FLY == '1'$/m)
  assert.match(deploy, /branches: \[main\]/)
  assert.doesNotMatch(deploy, /pull_request/, 'a branch from a stranger must never see the token')
  assert.match(deploy, /flyctl deploy --image "\$IMAGE" --ha=false/, "two machines go past what the free plan covers")
  assert.match(deploy, /registry\.fly\.io\/socialmate-studio:\$\{\{ github\.sha \}\}/)
  // Somebody else's step is pinned to the exact copy that was read.
  for (const [, who, ref] of deploy.matchAll(/uses: ([^@\s]+)@(\S+)/g)) if (!who.startsWith('actions/')) assert.match(ref, /^[0-9a-f]{40}$/, who)
  assert.doesNotMatch(deploy, /echo[^\n]*(secrets\.|FLY_API_TOKEN)/)
  assert.deepEqual([...deploy.matchAll(/secrets\.(\w+)/g)].map(m => m[1]), ['FLY_API_TOKEN'], 'the one secret it needs')
  assert.match(read('fly.toml'), /^app = "socialmate-studio"$/m)
})

test('on Vercel nothing changes', () => {
  assert.match(read('next.config.ts'), /const SELF_HOSTED = process\.env\.SELF_HOSTED === "1"/)
  assert.match(read('next.config.ts'), /\.\.\.\(SELF_HOSTED \? \{ output: "standalone"/)
  assert.match(read('next.config.ts'), /\.\.\.\(SELF_HOSTED \? \[\{ key: 'Strict-Transport-Security'/)
  assert.match(read('app/layout.tsx'), /process\.env\.SELF_HOSTED !== '1' && <VercelInsights \/>/)
})
