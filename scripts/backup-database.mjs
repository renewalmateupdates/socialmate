#!/usr/bin/env node
/**
 * A backup of the database, kept on this computer. Supabase's free plan makes none.
 *
 *   node scripts/backup-database.mjs                       makes one
 *   node scripts/backup-database.mjs --copy-to FOLDER      makes one, and a second copy there
 *   node scripts/backup-database.mjs --check               reads everything, writes nothing
 *   node scripts/backup-database.mjs --open FILE FOLDER    opens one, a JSON file per table
 *   node scripts/backup-database.mjs --put-back FILE TABLE says which rows are missing from the live table
 *   node scripts/backup-database.mjs --put-back FILE TABLE --yes   and puts them back
 *
 * After losing everything, in this order, with BACKUP_ENV naming the new project's settings:
 *
 *   --sql FILE FOLDER    writes 1-before.sql (the tables) and 2-after.sql (the rules)
 *   --fill FILE [--yes]  between the two: every account and row into the empty database
 *   --compare FILE       says how a database differs from the backup, row by row
 *
 * Every row of every table, how the tables are built, who may read what, and the list
 * of accounts. Not in it: passwords (Supabase never gives them out, so after a total
 * loss people reset theirs) and stored pictures and videos.
 *
 * A backup holds people's accounts and the keys to their socials, so it is
 * encrypted, with a key made on the first run and kept outside this project. It is
 * read back and counted before it is called done. How to use it: docs/BACKUPS.md.
 */
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import { closeSync, copyFileSync, createReadStream, createWriteStream, existsSync, mkdirSync, openSync, readFileSync, readSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { PassThrough } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createGunzip, createGzip } from 'node:zlib'

/** The daily run uses a copy of this file, so it says where the project is with --project FOLDER. */
let project = join(dirname(fileURLToPath(import.meta.url)), '..')
/** PostgREST never gives more than this at once, whatever is asked. */
const PAGE = 1000
const AT_ONCE = 6
const TRIES_OFFLINE = Number(process.env.BACKUP_TRIES || 20)
/** Two weeks of backups stay, and never fewer than this many, however old they are. */
const KEEP = 14
const KEEP_DAYS = 14
/** The admin account, which owns the note that a job ran (lib/job-heartbeat.ts). */
const ADMIN = process.env.ADMIN_EMAIL || 'socialmatehq@gmail.com'
const MAGIC = Buffer.from('SOCIALMATE-BACKUP-1\n')
const NAME = /^socialmate-\d{4}-\d{2}-\d{2}-\d{4}\.backup$/

/** JSON.parse, except that a number too long for JavaScript keeps every digit. */
const parse = text => JSON.parse(text, (_, value, { source } = {}) => (typeof value === 'number' && String(value) !== source ? JSON.rawJSON(source) : value))

const inside = (folder, path) => {
  const from = relative(resolve(folder), resolve(path))
  return from === '' || (!from.startsWith('..') && !isAbsolute(from))
}
const insideProject = path => inside(project, path)

// ── The database ─────────────────────────────────────────────────────────────

/**
 * Asks again twice: one dropped connection must not cost the whole backup. When
 * nothing answers at all it waits longer, up to three minutes in all: a PC that has
 * just woken up has no connection for a moment.
 */
async function ask({ url, key }, path, init = {}) {
  for (let attempt = 1; ; attempt++) {
    let answered = false
    try {
      const res = await fetch(url + path, { ...init, headers: { apikey: key, authorization: `Bearer ${key}`, ...init.headers }, signal: AbortSignal.timeout(60_000) })
      answered = true
      const text = await res.text()
      if (res.ok) return { headers: res.headers, text, json: () => JSON.parse(text) }
      const why = text.slice(0, 300)
      if (res.status < 500 && res.status !== 429) throw Object.assign(new Error(`${path.split('?')[0]} answered ${res.status}: ${why}`), { final: true })
      throw new Error(`${path.split('?')[0]} answered ${res.status}`)
    } catch (err) {
      if (err.final || attempt === (answered ? 3 : TRIES_OFFLINE)) throw answered ? err : new Error(`nothing answers at ${new URL(url).host}. Is this computer online?`)
      await new Promise(r => setTimeout(r, answered ? 500 * attempt : Math.min(1000 * attempt, 20_000)))
    }
  }
}

/** Every table with its columns and key, from the database's own description of itself. */
export async function readLayout(db) {
  const { definitions } = await (await ask(db, '/rest/v1/')).json()
  return Object.fromEntries(Object.entries(definitions).map(([table, { properties, required = [] }]) => [table, {
    key: Object.keys(properties).filter(c => /<pk\/>/.test(properties[c].description ?? '')),
    required,
    columns: Object.fromEntries(Object.entries(properties).map(([c, { format, type, default: preset, description }]) => [c, { type: format ?? type, preset, note: description }])),
  }]))
}

/**
 * How the database is built, as the statements that build it again, or null when
 * supabase/backup_definitions_dec2026.sql hasn't been run there.
 */
export async function readDefinitions(db) {
  try {
    return await (await ask(db, '/rest/v1/rpc/backup_definitions', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })).json()
  } catch (err) {
    if (/ 404: /.test(err.message)) return null
    throw err
  }
}

const count = async (db, table) => Number((await ask(db, `/rest/v1/${table}?select=*`, { method: 'HEAD', headers: { prefer: 'count=exact', range: '0-0' } })).headers.get('content-range')?.split('/')[1])

/**
 * Every row, a page at a time, each page starting after the last row of the one
 * before. Counting from the top instead would skip a row whenever one was deleted.
 */
async function* rowsOf(db, table, { key, columns }) {
  if (key.length === 0) {
    const by = columns.id ? 'id' : columns.created_at ? 'created_at' : Object.keys(columns)[0]
    for (let from = 0; ; from += PAGE) {
      const rows = parse((await ask(db, `/rest/v1/${table}?select=*&order=${by}`, { headers: { range: `${from}-${from + PAGE - 1}` } })).text)
      yield* rows
      if (rows.length < PAGE) return
    }
  }
  const order = key.map(k => `${k}.asc`).join(',')
  for (let last = null; ;) {
    const after = last === null ? '' : `&or=${encodeURIComponent(`(${key.map((k, i) => `and(${[...key.slice(0, i).map(p => `${p}.eq.${quoted(last[p])}`), `${k}.gt.${quoted(last[k])}`].join(',')})`).join(',')})`)}`
    const rows = parse((await ask(db, `/rest/v1/${table}?select=*&order=${order}&limit=${PAGE}${after}`)).text)
    yield* rows
    if (rows.length < PAGE) return
    last = rows.at(-1)
  }
}
const quoted = value => `"${(JSON.isRawJSON(value) ? value.rawJSON : String(value)).replace(/[\\"]/g, '\\$&')}"`

async function* accounts(db) {
  for (let page = 1; ; page++) {
    const { users } = await (await ask(db, `/auth/v1/admin/users?page=${page}&per_page=${PAGE}`)).json()
    yield* users
    if (users.length < PAGE) return
  }
}

// ── The file ─────────────────────────────────────────────────────────────────

/**
 * Reads the whole database into `out`, a line per row, and returns how many rows
 * each table had. A table whose count doesn't add up is read once more, then said.
 */
export async function readEverything(db, out, say = () => {}) {
  const [layout, definitions] = [await readLayout(db), await readDefinitions(db)]
  // A view only shows rows its tables already hold.
  for (const view of definitions?.views ?? []) delete layout[view]
  let admin = null
  const write = line => (out.write(line) ? undefined : new Promise(r => out.once('drain', r)))
  await write(JSON.stringify({ made: new Date().toISOString(), layout, definitions }) + '\n')
  const counts = {}, wrong = []
  const jobs = [
    ...Object.keys(layout).sort().map(table => ({ name: table, rows: () => rowsOf(db, table, layout[table]), count: () => count(db, table) })),
    { name: 'auth.users', rows: () => accounts(db), count: async () => null },
  ]
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    for (let job; (job = jobs.shift());) {
      for (let attempt = 1; ; attempt++) {
        const before = await job.count()
        const lines = []
        for await (const row of job.rows()) {
          lines.push(JSON.stringify([job.name, row]) + '\n')
          if (job.name === 'auth.users' && row.email === ADMIN) admin = row.id
        }
        const after = await job.count()
        // The site keeps running meanwhile, so a table may grow or shrink while it is read.
        const right = before === null || (lines.length >= Math.min(before, after) && lines.length <= Math.max(before, after))
        if (!right && attempt === 1) continue
        if (!right) wrong.push(`${job.name}: read ${lines.length}, the database says ${after}`)
        counts[job.name] = lines.length
        for (let i = 0; i < lines.length; i += 200) await write(lines.slice(i, i + 200).join(''))
        say(job.name, lines.length)
        break
      }
    }
  }))
  await write(JSON.stringify({ counts }) + '\n')
  out.end()
  return { counts, wrong, tables: Object.keys(layout).length, rules: Boolean(definitions), leftOut: definitions?.left_out ?? [], unread: (definitions?.tables ?? []).filter(t => !layout[t]), admin }
}

export async function seal(source, path, key) {
  const iv = randomBytes(12), cipher = createCipheriv('aes-256-gcm', key, iv)
  const file = createWriteStream(path, { flags: 'wx', mode: 0o600 }), closed = new Promise(done => file.once('close', done))
  try {
    file.write(Buffer.concat([MAGIC, iv]))
    await pipeline(source, createGzip(), cipher, file, { end: false })
    await new Promise((done, failed) => { file.on('error', failed); file.end(cipher.getAuthTag(), done) })
  } catch (err) {
    // On a busy computer the file can still be opening, and would turn up after it was removed.
    file.destroy()
    await closed
    throw err
  }
}

/** The lines of a backup. Throws on the wrong key, and on a file that was cut short or changed. */
export async function* unseal(path, key) {
  const start = MAGIC.length + 12, size = statSync(path).size
  const head = Buffer.alloc(start), tag = Buffer.alloc(16)
  const fd = openSync(path, 'r')
  try { readSync(fd, head, 0, start, 0); if (size > start + 16) readSync(fd, tag, 0, 16, size - 16) } finally { closeSync(fd) }
  if (size <= start + 16 || !head.subarray(0, MAGIC.length).equals(MAGIC)) throw new Error('That is not a whole SocialMate backup.')
  const cipher = createDecipheriv('aes-256-gcm', key, head.subarray(MAGIC.length)).setAuthTag(tag)
  const text = createGunzip()
  // Whatever goes wrong on the way comes out of `text` below, before its last line.
  pipeline(createReadStream(path, { start, end: size - 17 }), cipher, text).catch(() => {})
  try {
    // Split by hand: Node's own line reader also stops at two characters people's posts can hold.
    let rest = ''
    for await (const piece of text.setEncoding('utf8')) {
      const lines = (rest + piece).split('\n')
      rest = lines.pop()
      for (const line of lines) yield parse(line)
    }
  } catch {
    throw new Error('This backup can\'t be opened: the key is a different one, or the file was changed or cut short.')
  }
}

/** Opens a backup and checks it against its own count. */
export async function verify(path, key) {
  const found = {}
  let said = null
  for await (const line of unseal(path, key)) {
    if (Array.isArray(line)) found[line[0]] = (found[line[0]] ?? 0) + 1
    else if (line.counts) said = line.counts
  }
  if (!said) throw new Error('This backup stops before its end.')
  for (const [name, n] of Object.entries(said)) if ((found[name] ?? 0) !== n) throw new Error(`${name}: ${found[name] ?? 0} rows in the file, ${n} were read`)
  return said
}

// ── Putting rows back ────────────────────────────────────────────────────────

/** Rows in the backup whose key the live table doesn't have. */
export async function missingRows(db, path, key, table) {
  const layout = (await readLayout(db))[table]
  if (!layout) throw new Error(`There is no table called ${table}.`)
  if (layout.key.length === 0) throw new Error(`${table} has no key, so its rows can't be told apart.`)
  const id = row => JSON.stringify(layout.key.map(k => row[k]))
  const live = new Set()
  for await (const row of rowsOf(db, table, layout)) live.add(id(row))
  const missing = []
  for await (const line of unseal(path, key)) if (Array.isArray(line) && line[0] === table && !live.has(id(line[1]))) missing.push(line[1])
  // A column added or dropped since then: send only what the table has now.
  return missing.map(row => Object.fromEntries(Object.entries(row).filter(([c]) => layout.columns[c])))
}

/** Adds rows that aren't there. A row that is there is never touched, whatever the backup says. */
export async function putBack(db, table, rows) {
  for (let i = 0; i < rows.length; i += 200) {
    await ask(db, `/rest/v1/${table}`, { method: 'POST', headers: { 'content-type': 'application/json', prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify(rows.slice(i, i + 200)) })
  }
}

// ── Building an empty database again ────────────────────────────────────────

const name = id => `"${id.replace(/"/g, '""')}"`

/**
 * The SQL to run before the rows go in (the tables) and after (everything around
 * them). When the backup has no definitions the tables come from the API's own
 * description of them, and there is nothing for the rules.
 */
export function buildSql({ layout, definitions }, users = []) {
  // Supabase dates an account by when it is made. These are the real days.
  const text = v => (v ? `'${String(v).replace(/'/g, "''")}'` : 'NULL')
  const dates = users.length ? [`UPDATE auth.users u SET created_at = d.made::timestamptz, last_sign_in_at = d.seen::timestamptz\nFROM (VALUES\n  ${users.map(u => `(${text(u.id)}, ${text(u.created_at)}, ${text(u.last_sign_in_at)})`).join(',\n  ')}\n) AS d(id, made, seen) WHERE u.id = d.id::uuid;`] : []
  if (definitions) return { before: ['SET check_function_bodies = off;', ...definitions.before], after: ['SET check_function_bodies = off;', ...definitions.after, ...dates], exact: true }
  const isCall = d => /^\(.*\)$|^\w+(\.\w+)*\(.*\)$/s.test(d) || d === 'CURRENT_DATE'
  const preset = ({ type, preset: d }) => (d === undefined ? '' : ` DEFAULT ${typeof d === 'string' && !isCall(d) ? `'${d.replace(/'/g, "''")}'::${type}` : d}`)
  return {
    before: ['CREATE SCHEMA IF NOT EXISTS extensions;', 'CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA extensions;', 'CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;',
      ...Object.entries(layout).map(([table, { key, required, columns }]) => `CREATE TABLE public.${name(table)} (\n  ${[...Object.entries(columns).map(([c, d]) => `${name(c)} ${d.type}${preset(d)}${required.includes(c) ? ' NOT NULL' : ''}`), ...(key.length ? [`PRIMARY KEY (${key.map(name).join(', ')})`] : [])].join(',\n  ')}\n);`),
      'GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;', 'GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;'],
    after: dates, exact: false,
  }
}

async function firstLine(path, key) { for await (const line of unseal(path, key)) return line }

const accountOf = u => ({ id: u.id, email: u.email || undefined, phone: u.phone || undefined, email_confirm: Boolean(u.email_confirmed_at), phone_confirm: Boolean(u.phone_confirmed_at), user_metadata: u.user_metadata, app_metadata: u.app_metadata })

/** Refuses a database with anything in it: old rows must never be mixed into a live one. */
export async function whatIsThere(db) {
  const layout = await readLayout(db), found = []
  for await (const user of accounts(db)) { found.push(`an account (${user.id})`); break }
  const tables = Object.keys(layout)
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    for (let table; (table = tables.pop());) { const n = await count(db, table); if (n) found.push(`${table}: ${n} rows`) }
  }))
  return { layout, found }
}

/** Every account and row of the backup, into an empty database that has its tables. */
export async function fill(db, path, key, say = () => {}) {
  const { layout, found } = await whatIsThere(db)
  if (found.length) throw new Error(`That database isn't empty (${found.slice(0, 3).join(', ')}). Filling is only for a new one. To get lost rows back in this one, use --put-back.`)
  const { definitions } = await firstLine(path, key)
  const views = new Set(definitions?.views), workedOut = new Set((definitions?.worked_out ?? []).map(String))
  const waiting = {}, users = [], skipped = []
  for await (const line of unseal(path, key)) {
    if (!Array.isArray(line)) continue
    const [table, row] = line
    if (table === 'auth.users') { (row.email || row.phone ? users : skipped).push(row); continue }
    if (views.has(table)) continue
    if (!layout[table]) throw new Error(`There is no table called ${table} yet. Run 1-before.sql there, then try again.`)
    ;(waiting[table] ??= []).push(Object.fromEntries(Object.entries(row).filter(([c]) => !workedOut.has(`${table},${c}`))))
  }
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    for (let u; (u = users.pop());) await ask(db, '/auth/v1/admin/users', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(accountOf(u)) })
  }))
  const tables = Object.entries(waiting)
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    for (let next; (next = tables.pop());) { await putBack(db, ...next); say(next[0], next[1].length) }
  }))
  return { skipped: skipped.length }
}

/** Row by row: what the backup has and the database doesn't, the other way round, and what is different. */
export async function compare(db, path, key) {
  const layout = await readLayout(db), { definitions } = await firstLine(path, key)
  const views = new Set(definitions?.views)
  const sorted = row => JSON.stringify(Object.fromEntries(Object.entries(row).sort(([a], [b]) => (a < b ? -1 : 1))))
  const who = u => sorted({ id: u.id, email: u.email || null, phone: u.phone || null, confirmed: Boolean(u.email_confirmed_at) })
  const saved = { 'auth.users': new Map() }
  const keep = (table, row, id) => (saved[table] ??= new Map()).set(id, table === 'auth.users' ? who(row) : sorted(row))
  const idOf = (table, row) => (table === 'auth.users' ? row.id : JSON.stringify((layout[table]?.key.length ? layout[table].key : Object.keys(row)).map(k => row[k])))
  for await (const line of unseal(path, key)) if (Array.isArray(line) && !views.has(line[0])) keep(line[0], line[1], idOf(...line))
  const differ = []
  let same = 0
  const jobs = [...new Set([...Object.keys(saved), ...Object.keys(layout)])].filter(t => !views.has(t))
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    for (let table; (table = jobs.pop());) {
      const old = saved[table] ?? new Map(), n = { missing: 0, changed: 0, extra: 0 }
      if (table === 'auth.users' || layout[table]) for await (const row of table === 'auth.users' ? accounts(db) : rowsOf(db, table, layout[table])) {
        const id = idOf(table, row), was = old.get(id)
        if (was === undefined) n.extra++
        else if (was === (table === 'auth.users' ? who(row) : sorted(row))) same++
        else n.changed++
        old.delete(id)
      }
      n.missing = old.size
      if (n.missing || n.changed || n.extra) differ.push(`${table}: ${Object.entries(n).filter(([, v]) => v).map(([k, v]) => `${v} ${k}`).join(', ')}`)
    }
  }))
  return { same, differ: differ.sort() }
}

// ── Two weeks of them, in two places ─────────────────────────────────────────

/** Which of these files can go: named by this script, over two weeks old, and not among the newest. */
export const tooOld = (files, now = Date.now()) => files.filter(f => NAME.test(f)).sort().reverse().slice(KEEP)
  .filter(f => Date.parse(f.replace(/^socialmate-(\d{4}-\d{2}-\d{2})-(\d{2})(\d{2})\.backup$/, '$1T$2:$3Z')) < now - KEEP_DAYS * 86_400_000)
const tidy = folder => {
  const files = readdirSync(folder)
  // Half a file is left behind when the power goes. It is never opened, and never kept past a day.
  const half = files.filter(f => f.endsWith('.partial') && NAME.test(f.slice(0, -8)) && statSync(join(folder, f)).mtimeMs < Date.now() - 86_400_000)
  for (const old of [...tooOld(files), ...half]) rmSync(join(folder, old))
}

const hashOf = path => createHash('sha256').update(readFileSync(path)).digest('hex')

/** A second copy, compared byte for byte. It is as closed there as it is here, as long as the key isn't beside it. */
export function secondCopy(path, folder, keyPath) {
  if (insideProject(folder)) throw new Error('Keep the second copy outside this project. The project is public.')
  if (inside(folder, keyPath)) throw new Error(`The key is in ${folder}. Whoever gets that folder could open every backup in it, so keep them apart.`)
  mkdirSync(folder, { recursive: true })
  const target = join(folder, basename(path)), partial = `${target}.partial`
  try {
    copyFileSync(path, partial)
    if (hashOf(partial) !== hashOf(path)) throw new Error('The copy came out different from the backup.')
    renameSync(partial, target)
  } catch (err) {
    rmSync(partial, { force: true })
    throw err
  }
  tidy(folder)
}

// ── Running it ───────────────────────────────────────────────────────────────

/** From the environment, or else from the project's .env.local. BACKUP_ENV names another file. */
function setting(name) {
  const file = process.env.BACKUP_ENV || join(project, '.env.local')
  return process.env[name] ?? new RegExp(`^\\s*${name}\\s*=\\s*["']?([^"'\\r\\n]+)`, 'm').exec(existsSync(file) ? readFileSync(file, 'utf8') : '')?.[1]
}

function settings() {
  const url = setting('NEXT_PUBLIC_SUPABASE_URL'), key = setting('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !key) throw new Error(`NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY have to be in ${process.env.BACKUP_ENV || '.env.local'}.`)
  return { url: url.replace(/\/$/, ''), key }
}

const keyFile = () => setting('BACKUP_KEY') || join(homedir(), '.socialmate-backup.key')

function backupKey({ folder = null } = {}) {
  const path = keyFile()
  if (!existsSync(path)) {
    // A second key would leave every earlier backup shut for good.
    const earlier = folder && existsSync(folder) && readdirSync(folder).some(f => NAME.test(f))
    if (!folder || earlier) throw new Error(`The key isn't at ${path}. Put the copy from your password manager there.`)
    writeFileSync(path, randomBytes(32).toString('hex') + '\n', { flag: 'wx', mode: 0o600 })
    console.log(`Made a key at ${path}.\nCopy that file into your password manager today: without it no backup can be opened.\n`)
  }
  const key = Buffer.from(readFileSync(path, 'utf8').trim(), 'hex')
  if (key.length !== 32) throw new Error(`${path} is not a backup key.`)
  return key
}

async function main(args) {
  const at = args.indexOf('--project')
  if (at >= 0) project = args.splice(at, 2)[1]
  const [command, ...rest] = args
  const mb = n => (n / 1048576).toFixed(1)
  if (command === '--open') {
    const [file, folder] = rest
    if (!file || !folder) throw new Error('Say which backup and where to: --open FILE FOLDER')
    if (existsSync(folder) && readdirSync(folder).length) throw new Error(`${folder} already has files in it.`)
    if (insideProject(folder)) throw new Error('Open it outside this project. The project is public.')
    const key = backupKey(), tables = {}
    for await (const line of unseal(file, key)) if (Array.isArray(line)) (tables[line[0]] ??= []).push(line[1]); else if (line.layout) tables._layout = line.layout
    mkdirSync(folder, { recursive: true })
    for (const [name, rows] of Object.entries(tables)) writeFileSync(join(folder, `${name}.json`), JSON.stringify(rows, null, 1), { mode: 0o600 })
    return console.log(`${Object.keys(tables).length - 1} tables with rows are in ${folder}. They are not encrypted now, so delete the folder when you're done.`)
  }
  if (command === '--sql') {
    const [file, folder] = rest
    if (!file || !folder) throw new Error('Say which backup and where to: --sql FILE FOLDER')
    if (insideProject(folder)) throw new Error('Write it outside this project. The project is public.')
    const key = backupKey(), users = []
    for await (const line of unseal(file, key)) if (line[0] === 'auth.users') users.push(line[1])
    const { before, after, exact } = buildSql(await firstLine(file, key), users)
    mkdirSync(folder, { recursive: true })
    writeFileSync(join(folder, '1-before.sql'), before.join('\n\n') + '\n')
    writeFileSync(join(folder, '2-after.sql'), after.join('\n\n') + '\n')
    console.log(`1-before.sql and 2-after.sql are in ${folder}. Run the first in the empty database, then --fill, then the second.`)
    if (!exact) console.log("This backup was made without the database's rules, so who may read what, functions and links between tables are not in them. Those come from the SQL files in supabase/.")
    return
  }
  const db = settings()
  if (command === '--fill' || command === '--compare') {
    const [file, yes] = rest, host = new URL(db.url).host
    if (!file) throw new Error(`Say which backup: ${command} FILE`)
    const key = backupKey()
    if (command === '--fill') {
      const counts = await verify(file, key), rows = Object.entries(counts).reduce((a, [t, n]) => a + (t === 'auth.users' ? 0 : n), 0)
      if (yes !== '--yes') return console.log(`${counts['auth.users']} accounts and ${rows} rows would go into ${host}, if it is empty. Nothing was changed. Add --yes to do it.`)
      const { skipped } = await fill(db, file, key)
      console.log(`Filled ${host}.${skipped ? ` ${skipped} accounts have no email or phone and were left out.` : ''}`)
    }
    const { same, differ } = await compare(db, file, key)
    console.log(`${same} accounts and rows are exactly as in the backup.`)
    if (differ.length) { console.log('These are not:\n  ' + differ.join('\n  ')); process.exitCode = 1 }
    return
  }
  if (command === '--put-back') {
    const [file, table, yes] = rest
    if (!file || !table) throw new Error('Say which backup and which table: --put-back FILE TABLE')
    const rows = await missingRows(db, file, backupKey(), table)
    console.log(`${rows.length} rows of ${table} are in the backup and not in the live table.`)
    if (!rows.length) return
    if (yes !== '--yes') return console.log('Nothing was changed. Add --yes to put them back. Rows that are there now are never touched.')
    await putBack(db, table, rows)
    return console.log('They are back.')
  }
  if (command && !['--check', '--copy-to'].includes(command)) throw new Error(`I don't know ${command}. See the top of this file.`)
  if (command === '--copy-to' && !rest[0]) throw new Error('Say where the second copy goes: --copy-to FOLDER')

  const began = Date.now(), out = new PassThrough({ highWaterMark: 1 << 20 })
  if (command === '--check') {
    let bytes = 0
    out.on('data', d => { bytes += d.length })
    const { counts, wrong, tables } = await readEverything(db, out)
    const rows = Object.values(counts).reduce((a, n) => a + n, 0)
    console.log(`${tables} tables and ${counts['auth.users']} accounts, ${rows} rows, ${mb(bytes)} MB, in ${((Date.now() - began) / 1000).toFixed(0)} seconds. Nothing was written.`)
    if (wrong.length) { console.log('\nThese did not add up:\n  ' + wrong.join('\n  ')); process.exitCode = 1 }
    return
  }

  const folder = setting('BACKUP_FOLDER') || join(homedir(), 'SocialMate-backups')
  if (insideProject(folder)) throw new Error('Keep backups outside this project. The project is public.')
  const key = backupKey({ folder })
  mkdirSync(folder, { recursive: true })
  const made = new Date(), file = `socialmate-${made.toISOString().slice(0, 16).replace('T', '-').replace(':', '')}.backup`
  const path = join(folder, file), partial = `${path}.partial`
  // Nobody watches the daily run, so how it went is kept beside the backups.
  const said = [made.toLocaleString('en-US')]
  const say = line => { said.push(line); console.log(line); writeFileSync(join(folder, 'last-run.txt'), said.join('\n') + '\n') }
  let whole = true, who = null, size = 0
  const sealing = seal(out, partial, key)
  try {
    const [{ wrong, tables, rules, leftOut, unread, admin }] = await Promise.all([readEverything(db, out), sealing])
    const counts = await verify(partial, key)
    if (wrong.length) throw new Error('These tables did not add up:\n  ' + wrong.join('\n  '))
    renameSync(partial, path)
    const rows = Object.values(counts).reduce((a, n) => a + n, 0)
    say(`Done: ${tables} tables, ${counts['auth.users']} accounts, ${rows} rows, ${mb(statSync(path).size)} MB. Opened again and counted: all there.\n${path}`)
    if (!rules) say("The database's own rules are not in it. Run supabase/backup_definitions_dec2026.sql once in Supabase, and they will be.")
    if (leftOut.length) say(`Not in it, so they'd have to be made again by hand: ${leftOut.join(', ')}.`)
    if (unread.length) { say(`The service key may not read these tables, so their rows are not in it: ${unread.join(', ')}.`); whole = false }
    who = admin
    size = rows
  } catch (err) {
    out.destroy()
    await sealing.catch(() => {})
    rmSync(partial, { force: true })
    say(`No backup was made: ${err.message}`)
    process.exitCode = 1
    return
  }
  tidy(folder)
  if (command === '--copy-to') {
    try {
      secondCopy(path, rest[0], keyFile())
      say(`A second copy, the same byte for byte, is in ${rest[0]}.`)
    } catch (err) {
      say(`The backup was made, and the second copy was not: ${err.message}`)
      whole = false
    }
  }
  if (!whole) { process.exitCode = 1; return }
  // Only when all of it worked. The admin page and an email say so when this note is late (BACKUP_JOB in lib/job-heartbeat.ts).
  if (who) await ask(db, '/rest/v1/usage_events', { method: 'POST', headers: { 'content-type': 'application/json', prefer: 'return=minimal' }, body: JSON.stringify({ user_id: who, event_type: 'job_ran', metadata: { job: 'database-backup', rows: size } }) }).catch(err => say(`The backup is fine, but the note that it ran was not saved: ${err.message}`))
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).catch(err => { console.error(`Nothing was done: ${err.message}`); process.exitCode = 1 })
}
