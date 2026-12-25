#!/usr/bin/env node
/**
 * Tests for the database backup (scripts/backup-database.mjs), against a pretend
 * database that answers the way Supabase does: every row comes back exactly as it
 * was, nothing half made is kept, and putting rows back never touches a live one.
 * scripts/check-restore.mjs does it once more with Supabase's own software, on GitHub.
 *
 *   node scripts/test-backup-database.mjs
 */
import { pbkdf2, randomBytes } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { spawn } from 'node:child_process'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { PassThrough } from 'node:stream'
import test from 'node:test'
import assert from 'node:assert/strict'
import { buildSql, compare, fill, missingRows, putBack, readEverything, seal, tooOld, unseal, verify } from './backup-database.mjs'

const script = join(dirname(fileURLToPath(import.meta.url)), 'backup-database.mjs')
const own = mkdtempSync(join(tmpdir(), 'backup-test-'))
process.on('exit', () => rmSync(own, { recursive: true, force: true }))

const less = (a, b) => (typeof a === 'number' ? a - b : a < b ? -1 : a > b ? 1 : 0)
/** Reads the filter the script sends, `(and(a.gt."1"),and(a.eq."1",b.gt."2"))`, and applies it as written. */
function passes(filter, row) {
  if (!filter) return true
  return [...filter.matchAll(/and\(((?:"(?:\\.|[^"\\])*"|[^()"])*)\)/g)].some(([, group]) => [...group.matchAll(/(\w+)\.(eq|gt)\."((?:\\.|[^"\\])*)"/g)].every(([, column, op, raw]) => {
    const text = raw.replace(/\\(.)/g, '$1'), want = typeof row[column] === 'number' ? Number(text) : text
    return op === 'eq' ? row[column] === want : less(row[column], want) > 0
  }))
}

/** `tables` maps a name to { key: [...], rows: [...] }. `before(req)` runs ahead of each answer. */
async function database(tables, { before = () => {}, users = [], definitions } = {}) {
  const inserts = []
  const server = createServer((req, res) => {
    const url = new URL(req.url, 'http://x'), send = (body, status = 200, headers = {}) => { res.writeHead(status, { 'content-type': 'application/json', ...headers }); res.end(typeof body === 'string' ? body : JSON.stringify(body)) }
    let sent = ''
    req.setEncoding('utf8').on('data', d => { sent += d })
    req.on('end', () => {
      if (req.headers.apikey !== 'service') return send({ message: 'no' }, 401)
      const refused = before(req, url)
      if (refused) return send({ message: 'broken' }, refused)
      if (url.pathname === '/auth/v1/admin/users' && req.method === 'POST') { const { email_confirm, ...u } = JSON.parse(sent); users.push({ ...u, email_confirmed_at: email_confirm ? 'now' : undefined }); return send(u) }
      if (url.pathname === '/rest/v1/rpc/backup_definitions') return definitions ? send(definitions) : send({ message: 'no such function' }, 404)
      if (url.pathname === '/auth/v1/admin/users') return send({ users: users.slice((url.searchParams.get('page') - 1) * 1000, url.searchParams.get('page') * 1000) })
      if (url.pathname === '/rest/v1/') {
        return send({ definitions: Object.fromEntries(Object.entries(tables).map(([name, { key, rows, columns }]) => [name, { required: key, properties: Object.fromEntries((columns ?? Object.keys(rows[0] ?? { id: 1 })).map(c => [c, { format: 'text', description: key.includes(c) ? 'Note:\nThis is a Primary Key.<pk/>' : undefined }])) }])) })
      }
      const table = tables[url.pathname.slice('/rest/v1/'.length)]
      if (!table) return send({ message: 'not found' }, 404)
      if (req.method === 'POST') { const rows = [JSON.parse(sent)].flat(); inserts.push({ prefer: req.headers.prefer, rows }); table.rows.push(...rows); return send('', 201) }
      if (req.method === 'HEAD') { res.writeHead(206, { 'content-range': `0-0/${table.rows.length}` }); return res.end() }
      const by = url.searchParams.get('order').split(',').map(o => o.split('.')[0])
      const sorted = [...table.rows].sort((a, b) => by.reduce((r, c) => r || less(a[c], b[c]), 0)).filter(r => passes(url.searchParams.get('or'), r))
      const [from, to] = req.headers.range ? req.headers.range.split('-').map(Number) : [0, Number(url.searchParams.get('limit')) - 1]
      const page = sorted.slice(from, Math.min(to, from + 999) + 1)
      send(table.raw ? `[${page.map(r => table.raw(r)).join(',')}]` : page)
    })
  })
  await new Promise(r => server.listen(0, r))
  return { url: `http://localhost:${server.address().port}`, key: 'service', inserts, close: () => { server.close(); server.closeAllConnections() } }
}

let files = 0
async function backUp(db, key = randomBytes(32)) {
  const path = join(own, `${++files}.backup`), out = new PassThrough()
  const [read] = await Promise.all([readEverything(db, out), seal(out, path, key)])
  return { ...read, path, key }
}
async function rowsIn({ path, key }) {
  const out = {}
  for await (const line of unseal(path, key)) if (Array.isArray(line)) (out[line[0]] ??= []).push(line[1])
  return out
}
const many = (n, make) => Array.from({ length: n }, (_, i) => make(i))
const id = i => String(i).padStart(6, '0')

test('every row comes back exactly as it was, whatever is in it', async t => {
  const odd = ['one\ntwo\r\nthree', '"quoted" \\ back', '\u2028 \u2029 \u0000 \u{1F98A}', '', '[]', '{"a":1}\n["posts",{}]', 'secret-token-abc']
  const tables = {
    empty: { key: ['id'], rows: [], columns: ['id'] },
    one: { key: ['id'], rows: [{ id: 'a', nested: { list: [1, 2.5, null, true, { deep: 'x' }] }, nothing: null }] },
    exactly: { key: ['id'], rows: many(1000, i => ({ id: id(i), text: odd[i % odd.length] })) },
    more: { key: ['id'], rows: many(2501, i => ({ id: i, text: odd[i % odd.length] })) },
    // The first half of its key repeats right across the end of a page.
    pairs: { key: ['who', 'what'], rows: many(2300, i => ({ who: `p"${Math.floor(i / 700)}`, what: id(i), n: i })) },
    keyless: { key: [], rows: many(1500, i => ({ created_at: id(i), n: i })) },
  }
  const db = await database(tables, { users: many(1200, i => ({ id: id(i), email: `p${i}@example.com` })) })
  t.after(db.close)
  const made = await backUp(db)
  assert.deepEqual(made.wrong, [])
  assert.deepEqual(await verify(made.path, made.key), made.counts)
  const got = await rowsIn(made)
  for (const [name, { rows }] of Object.entries(tables)) assert.deepEqual(got[name] ?? [], rows, name)
  assert.equal(got['auth.users'].length, 1200)
  assert.equal(readFileSync(made.path).includes('secret-token-abc'), false, 'nothing readable without the key')
})

test('a number too long for JavaScript keeps every digit', async t => {
  const db = await database({ big: { key: ['id'], rows: [{ id: 1 }], columns: ['id', 'n', 'cost'], raw: () => '{"id":1,"n":9223372036854775807,"cost":0.12345678901234567890}' } })
  t.after(db.close)
  const [row] = (await rowsIn(await backUp(db))).big
  assert.equal(JSON.stringify(row), '{"id":1,"n":9223372036854775807,"cost":0.12345678901234567890}')
})

test('rows deleted while it reads never hide one that stayed', async t => {
  const rows = many(3000, i => ({ id: id(i) }))
  const table = { key: ['id'], rows: [...rows] }
  let pages = 0
  const db = await database({ busy: table }, { before: (req, url) => { if (req.method === 'GET' && url.pathname.endsWith('/busy') && ++pages === 2) table.rows = table.rows.slice(300) } })
  t.after(db.close)
  const got = new Set((await rowsIn(await backUp(db))).busy.map(r => r.id))
  assert.ok(rows.slice(300).every(r => got.has(r.id)))
})

test('the wrong key, a changed byte or a file cut short never opens', async t => {
  const db = await database({ posts: { key: ['id'], rows: many(50, i => ({ id: id(i), text: randomBytes(200).toString('hex') })) } })
  t.after(db.close)
  const { path, key } = await backUp(db)
  await assert.rejects(verify(path, randomBytes(32)), /can't be opened/)
  const whole = readFileSync(path)
  for (const at of [25, Math.floor(whole.length / 2), whole.length - 17, whole.length - 1]) {
    const bent = Buffer.from(whole); bent[at] ^= 1
    writeFileSync(join(own, 'bent'), bent)
    await assert.rejects(verify(join(own, 'bent'), key), /can't be opened/, `byte ${at}`)
  }
  for (const n of [whole.length - 1, whole.length - 200, 40, 5]) {
    writeFileSync(join(own, `cut-${n}`), whole.subarray(0, n))
    await assert.rejects(verify(join(own, `cut-${n}`), key), /can't be opened|not a whole/)
  }
})

test('putting back adds only the rows that are gone, in the columns the table has now', async t => {
  const table = { key: ['id'], rows: many(450, i => ({ id: id(i), text: `old ${i}`, dropped: 1 })) }
  const db = await database({ posts: table })
  t.after(db.close)
  const { path, key } = await backUp(db)
  // Two hundred and fifty lost, one edited since, one new, one column dropped.
  table.rows = [...table.rows.slice(0, 200).map(({ id, text }) => ({ id, text })), { id: 'new', text: 'mine' }]
  table.rows[3].text = 'edited'
  const missing = await missingRows(db, path, key, 'posts')
  assert.equal(missing.length, 250)
  assert.deepEqual(missing[0], { id: '000200', text: 'old 200' })
  assert.equal(db.inserts.length, 0, 'looking changes nothing')
  await putBack(db, 'posts', missing)
  assert.deepEqual(db.inserts.map(i => i.rows.length), [200, 50])
  for (const { prefer } of db.inserts) assert.match(prefer, /resolution=ignore-duplicates/, 'a row that is there is left alone')
  await assert.rejects(missingRows(db, path, key, 'nope'), /no table called nope/)
})

/** The script as it is really run. */
const run = (db, args, env = {}, file = script) => new Promise(done => {
  const child = spawn(process.execPath, [file, ...args], { env: { ...process.env, NEXT_PUBLIC_SUPABASE_URL: db.url, SUPABASE_SERVICE_ROLE_KEY: db.key, ...env } })
  let said = ''
  child.stdout.on('data', d => { said += d }); child.stderr.on('data', d => { said += d })
  child.on('close', code => done({ code, said }))
})

test('a backup that stops early has let go of its file by the time it says so', async () => {
  // Node opens files on four threads. With those busy, as on a busy computer, the file is still to be opened when it stops.
  const busy = Promise.all(Array.from({ length: 8 }, () => new Promise(done => pbkdf2('x', 'y', 100_000, 64, 'sha512', done))))
  const path = join(own, 'early.partial'), source = new PassThrough(), sealing = seal(source, path, randomBytes(32))
  source.destroy()
  await assert.rejects(sealing)
  rmSync(path, { force: true })
  await busy
  await new Promise(done => setTimeout(done, 100))
  assert.equal(existsSync(path), false, 'it turned up after it was removed')
})

test('run for real: makes a key once, keeps fourteen, and leaves nothing half made', async t => {
  let broken = false, stumbles = 1
  const db = await database({ posts: { key: ['id'], rows: many(10, i => ({ id: id(i) })) }, notes: { key: ['id'], rows: [{ id: 'a' }] } }, {
    before: (req, url) => (url.pathname.endsWith('/notes') && broken ? 400 : req.method === 'GET' && url.pathname.endsWith('/posts') && stumbles-- > 0 ? 503 : 0),
  })
  t.after(db.close)
  const folder = join(own, 'backups'), key = join(own, 'the.key'), env = { BACKUP_FOLDER: folder, BACKUP_KEY: key }
  mkdirSync(folder)
  for (let day = 1; day <= 15; day++) writeFileSync(join(folder, `socialmate-2025-01-${String(day).padStart(2, '0')}-0900.backup`), 'x')
  writeFileSync(join(folder, 'my own notes.txt'), 'x')
  const refused = await run(db, [], env)
  assert.equal(refused.code, 1); assert.match(refused.said, /key isn't at/, 'a second key would shut the earlier ones for good')
  assert.equal(existsSync(key), false)

  for (const f of readdirSync(folder).slice(1)) if (f.endsWith('.backup')) rmSync(join(folder, f))
  rmSync(join(folder, 'socialmate-2025-01-01-0900.backup'), { force: true })
  const first = await run(db, [], env)
  assert.equal(first.code, 0, first.said)
  assert.match(first.said, /Made a key at/); assert.match(first.said, /2 tables, 0 accounts, 11 rows.*all there/)
  assert.equal(first.said.includes(readFileSync(key, 'utf8').trim()), false, 'the key is never printed')
  const made = readdirSync(folder).find(f => f.endsWith('.backup'))

  // A table that can't be read means no backup at all, and yesterday's is still there.
  broken = true
  const failed = await run(db, [], env)
  assert.equal(failed.code, 1); assert.match(failed.said, /No backup was made: .*notes answered 400/)
  assert.deepEqual(readdirSync(folder).sort(), ['last-run.txt', 'my own notes.txt', made].sort())
  assert.match(readFileSync(join(folder, 'last-run.txt'), 'utf8'), /No backup was made: /)
  broken = false

  for (let day = 1; day <= 15; day++) writeFileSync(join(folder, `socialmate-2025-01-${String(day).padStart(2, '0')}-0900.backup`), 'x')
  rmSync(join(folder, made))
  assert.equal((await run(db, [], env)).code, 0)
  const kept = readdirSync(folder)
  assert.equal(kept.filter(f => f.endsWith('.backup')).length, 14)
  assert.ok(kept.includes('my own notes.txt') && !kept.includes('socialmate-2025-01-01-0900.backup') && kept.includes('socialmate-2025-01-15-0900.backup'))

  const newest = join(folder, kept.filter(f => f.endsWith('.backup')).sort().at(-1)), opened = join(own, 'opened')
  assert.equal((await run(db, ['--open', newest, opened], env)).code, 0)
  assert.equal(JSON.parse(readFileSync(join(opened, 'posts.json'), 'utf8')).length, 10)
  assert.match((await run(db, ['--put-back', newest, 'posts'], env)).said, /^0 rows of posts/)
  for (const [args, inside] of [[['--open', newest, join(dirname(script), 'x')], {}], [[], { BACKUP_FOLDER: join(dirname(script), 'x') }]]) {
    const r = await run(db, args, { ...env, ...inside })
    assert.equal(r.code, 1); assert.match(r.said, /The project is public/)
  }
})

test('an empty database gets every account and row back, and any other is left alone', async t => {
  const definitions = { before: ['one;'], after: ['two;'], views: ['totals'], worked_out: [['posts', 'length']] }
  const users = [{ id: 'u1', email: 'a@example.com', email_confirmed_at: '2026-01-02T03:04:05Z', user_metadata: { name: "O'Neil" } }, { id: 'u2', phone: '15550100' }, { id: 'u3' }]
  const source = await database({
    posts: { key: ['id'], rows: many(1250, i => ({ id: id(i), text: `post ${i}`, tags: ['a', null], length: 6 })) },
    pairs: { key: ['who', 'what'], rows: [{ who: 'a', what: 'b', n: 1 }] },
    totals: { key: [], rows: [{ id: 1, posts: 1250 }] },
  }, { users, definitions })
  t.after(source.close)
  const { path, key, tables: saved } = await backUp(source)
  assert.equal(saved, 2)
  assert.deepEqual(Object.keys(await rowsIn({ path, key })).sort(), ['auth.users', 'pairs', 'posts'], 'a view is not saved: its rows are in its tables')

  const empty = () => ({ posts: { key: ['id'], rows: [], columns: ['id', 'text', 'tags', 'length'] }, pairs: { key: ['who', 'what'], rows: [], columns: ['who', 'what', 'n'] }, totals: { key: [], rows: [], columns: ['id', 'posts'] } })
  const tables = empty(), made = [], fresh = await database(tables, { users: made, definitions })
  t.after(fresh.close)
  assert.deepEqual(await fill(fresh, path, key), { skipped: 1 }, 'an account with no email or phone can\'t be made again')
  assert.equal(tables.posts.rows.length, 1250)
  assert.ok(tables.posts.rows.every(r => !('length' in r)), 'a column the database works out is not put in')
  assert.equal(tables.totals.rows.length, 0, 'nor is anything put in a view')
  assert.deepEqual(made.map(u => [u.id, u.email, u.phone, u.user_metadata]).sort(), [['u1', 'a@example.com', undefined, { name: "O'Neil" }], ['u2', undefined, '15550100', undefined]])

  for (const row of tables.posts.rows) row.length = 6
  assert.deepEqual(await compare(fresh, path, key), { same: 1253, differ: ['auth.users: 1 missing'] })
  tables.posts.rows.splice(0, 2); tables.posts.rows[0].text = 'edited'; tables.posts.rows.push({ id: 'new' })
  assert.deepEqual((await compare(fresh, path, key)).differ, ['auth.users: 1 missing', 'posts: 2 missing, 1 changed, 1 extra'])

  const before = fresh.inserts.length
  await assert.rejects(fill(fresh, path, key), /isn't empty/)
  const onlyAccounts = await database(empty(), { users: [{ id: 'x', email: 'x@example.com' }], definitions })
  t.after(onlyAccounts.close)
  await assert.rejects(fill(onlyAccounts, path, key), /isn't empty \(an account/)
  assert.equal(fresh.inserts.length + onlyAccounts.inserts.length, before)
  const without = empty(); delete without.pairs
  const early = await database(without, { definitions })
  t.after(early.close)
  await assert.rejects(fill(early, path, key), /no table called pairs yet/)
})

test('without the rules, the tables still come out as SQL that runs', () => {
  const preset = { a: 'gen_random_uuid()', b: 'extensions.uuid_generate_v4()', c: "(now() + '7 days'::interval)", d: "encode(extensions.gen_random_bytes(32), 'hex'::text)", e: 'CURRENT_DATE', f: 0, g: false, h: "It's (new)", i: 'Welcome, {{name}}!', j: '' }
  const want = ['DEFAULT gen_random_uuid() NOT NULL', 'DEFAULT extensions.uuid_generate_v4()', "DEFAULT (now() + '7 days'::interval)", "DEFAULT encode(extensions.gen_random_bytes(32), 'hex'::text)", 'DEFAULT CURRENT_DATE', 'DEFAULT 0', 'DEFAULT false', "DEFAULT 'It''s (new)'::text", "DEFAULT 'Welcome, {{name}}!'::text", "DEFAULT ''::text"]
  const layout = { 'Odd "name"': { key: ['a'], required: ['a'], columns: Object.fromEntries(Object.entries(preset).map(([c, d]) => [c, { type: 'text', preset: d }])) } }
  const { before, after, exact } = buildSql({ layout }, [{ id: 'u1', created_at: '2026-01-02T03:04:05Z' }])
  assert.equal(before.find(s => s.startsWith('CREATE TABLE')), `CREATE TABLE public."Odd ""name""" (\n${Object.keys(preset).map((c, i) => `  "${c}" text ${want[i]},\n`).join('')}  PRIMARY KEY ("a")\n);`)
  assert.equal(exact, false)
  assert.match(after.join(), /UPDATE auth\.users .*\('u1', '2026-01-02T03:04:05Z', NULL\)/s, 'accounts keep the day they were made')
})

test('two weeks of backups stay, however many there are', () => {
  const now = Date.parse('2026-12-24T18:00:00Z')
  const named = (day, time = '0900') => `socialmate-${new Date(now - day * 86_400_000).toISOString().slice(0, 10)}-${time}.backup`
  const days = n => Array.from({ length: n }, (_, i) => i)
  assert.deepEqual(tooOld(days(20).map(d => named(d)), now), [14, 15, 16, 17, 18, 19].map(d => named(d)))
  assert.deepEqual(tooOld(days(14).flatMap(d => [named(d, '0900'), named(d, '1200'), named(d, '1900')]), now), [], 'three a day')
  assert.deepEqual(tooOld(days(14).map(d => named(d + 300)), now), [], 'a PC that was off for a year keeps its last fourteen')
  assert.deepEqual(tooOld([...days(14).map(d => named(d)), 'taxes.backup', 'last-run.txt', named(90) + '.txt'], now), [])
})

test('the daily run: a second copy, a note that it ran, and a word on how it went', async t => {
  const db = await database({ usage_events: { key: ['id'], rows: [], columns: ['id'] }, posts: { key: ['id'], rows: many(3, i => ({ id: id(i) })) } }, { users: [{ id: 'me', email: 'admin@example.com' }] })
  t.after(db.close)
  // As it is set up: a copy of the script outside the project, so a changed checkout can't break it.
  const home = join(own, 'daily'), copy = join(home, 'backup-database.mjs'), folder = join(home, 'backups'), away = join(home, 'cloud'), key = join(home, 'the.key')
  mkdirSync(home); copyFileSync(script, copy)
  const project = join(dirname(script), '..'), env = { BACKUP_FOLDER: folder, BACKUP_KEY: key, ADMIN_EMAIL: 'admin@example.com' }
  const daily = (to, more = {}) => run(db, ['--project', project, '--copy-to', to], { ...env, ...more }, copy)

  const good = await daily(away)
  assert.equal(good.code, 0, good.said)
  const [made] = readdirSync(folder).filter(f => f.endsWith('.backup'))
  assert.deepEqual(readdirSync(away), [made])
  assert.ok(readFileSync(join(away, made)).equals(readFileSync(join(folder, made))))
  assert.deepEqual(db.inserts.map(i => i.rows), [[{ user_id: 'me', event_type: 'job_ran', metadata: { job: 'database-backup', rows: 4 } }]])
  assert.match(readFileSync(join(folder, 'last-run.txt'), 'utf8'), /Done: 2 tables, 1 accounts, 4 rows[\s\S]*A second copy, the same byte for byte/)

  // The key beside the copy would open it for whoever has the cloud folder.
  const beside = await daily(home)
  assert.equal(beside.code, 1); assert.match(beside.said, /Done: [\s\S]*second copy was not: The key is in/)
  assert.equal(db.inserts.length, 1, 'no note that it ran when only half of it did')
  const open = await daily(join(project, 'x'))
  assert.equal(open.code, 1); assert.match(open.said, /second copy was not: .*The project is public/)
  const inProject = await daily(away, { BACKUP_FOLDER: join(project, 'x') })
  assert.equal(inProject.code, 1); assert.match(inProject.said, /The project is public/)
  assert.equal(existsSync(join(project, 'x')), false)

  // A table nobody may read is said out loud, and counts as a backup that didn't work.
  const closed = await database({ posts: { key: ['id'], rows: [{ id: 'a' }] } }, { definitions: { before: [], after: [], tables: ['posts', 'diary'], left_out: ['type shape'] } })
  t.after(closed.close)
  const partly = await run(closed, ['--project', project, '--copy-to', away], env, copy)
  assert.equal(partly.code, 1); assert.match(partly.said, /Done: [\s\S]*by hand: type shape\.[\s\S]*may not read these tables.*: diary\./)

  const offline = await daily(away, { NEXT_PUBLIC_SUPABASE_URL: 'http://localhost:9', BACKUP_TRIES: '1' })
  assert.equal(offline.code, 1); assert.match(readFileSync(join(folder, 'last-run.txt'), 'utf8'), /No backup was made: nothing answers at localhost:9/)
})
