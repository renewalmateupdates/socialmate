#!/usr/bin/env node
/**
 * Tests for the database backup (scripts/backup-database.mjs), against a pretend
 * database that answers the way Supabase does: every row comes back exactly as it
 * was, nothing half made is kept, and putting rows back never touches a live one.
 *
 *   node scripts/test-backup-database.mjs
 */
import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { spawn } from 'node:child_process'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { PassThrough } from 'node:stream'
import test from 'node:test'
import assert from 'node:assert/strict'
import { missingRows, putBack, readEverything, seal, unseal, verify } from './backup-database.mjs'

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
async function database(tables, { before = () => {}, users = [] } = {}) {
  const inserts = []
  const server = createServer((req, res) => {
    const url = new URL(req.url, 'http://x'), send = (body, status = 200, headers = {}) => { res.writeHead(status, { 'content-type': 'application/json', ...headers }); res.end(typeof body === 'string' ? body : JSON.stringify(body)) }
    let sent = ''
    req.on('data', d => { sent += d })
    req.on('end', () => {
      if (req.headers.apikey !== 'service') return send({ message: 'no' }, 401)
      const refused = before(req, url)
      if (refused) return send({ message: 'broken' }, refused)
      if (url.pathname === '/auth/v1/admin/users') return send({ users: users.slice((url.searchParams.get('page') - 1) * 1000, url.searchParams.get('page') * 1000) })
      if (url.pathname === '/rest/v1/') {
        return send({ definitions: Object.fromEntries(Object.entries(tables).map(([name, { key, rows, columns }]) => [name, { required: key, properties: Object.fromEntries((columns ?? Object.keys(rows[0] ?? { id: 1 })).map(c => [c, { format: 'text', description: key.includes(c) ? 'Note:\nThis is a Primary Key.<pk/>' : undefined }])) }])) })
      }
      const table = tables[url.pathname.slice('/rest/v1/'.length)]
      if (!table) return send({ message: 'not found' }, 404)
      if (req.method === 'POST') { inserts.push({ prefer: req.headers.prefer, rows: JSON.parse(sent) }); return send('', 201) }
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
const run = (db, args, env = {}) => new Promise(done => {
  const child = spawn(process.execPath, [script, ...args], { env: { ...process.env, NEXT_PUBLIC_SUPABASE_URL: db.url, SUPABASE_SERVICE_ROLE_KEY: db.key, ...env } })
  let said = ''
  child.stdout.on('data', d => { said += d }); child.stderr.on('data', d => { said += d })
  child.on('close', code => done({ code, said }))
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
  assert.equal(failed.code, 1); assert.match(failed.said, /No backup was made or changed: .*notes answered 400/)
  assert.deepEqual(readdirSync(folder).sort(), ['my own notes.txt', made].sort())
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
