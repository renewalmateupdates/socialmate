#!/usr/bin/env node
/**
 * A backup of the database, kept on this computer. Supabase's free plan makes none.
 *
 *   node scripts/backup-database.mjs                       makes one
 *   node scripts/backup-database.mjs --check               reads everything, writes nothing
 *   node scripts/backup-database.mjs --open FILE FOLDER    opens one, a JSON file per table
 *   node scripts/backup-database.mjs --put-back FILE TABLE says which rows are missing from the live table
 *   node scripts/backup-database.mjs --put-back FILE TABLE --yes   and puts them back
 *
 * Every row of every table, how each table is laid out, and the list of accounts.
 * Not in it: passwords (Supabase never gives them out, so after a total loss people
 * reset theirs) and stored pictures and videos.
 *
 * A backup holds people's accounts and the keys to their socials, so it is
 * encrypted, with a key made on the first run and kept outside this project. It is
 * read back and counted before it is called done. How to use it: docs/BACKUPS.md.
 */
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'
import { closeSync, createReadStream, createWriteStream, existsSync, mkdirSync, openSync, readFileSync, readSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { PassThrough } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createGunzip, createGzip } from 'node:zlib'

const project = join(dirname(fileURLToPath(import.meta.url)), '..')
/** PostgREST never gives more than this at once, whatever is asked. */
const PAGE = 1000
const AT_ONCE = 6
const KEEP = 14
const MAGIC = Buffer.from('SOCIALMATE-BACKUP-1\n')
const NAME = /^socialmate-\d{4}-\d{2}-\d{2}-\d{4}\.backup$/

/** JSON.parse, except that a number too long for JavaScript keeps every digit. */
const parse = text => JSON.parse(text, (_, value, { source } = {}) => (typeof value === 'number' && String(value) !== source ? JSON.rawJSON(source) : value))

const insideProject = path => {
  const from = relative(project, resolve(path))
  return from === '' || (!from.startsWith('..') && !isAbsolute(from))
}

// ── The database ─────────────────────────────────────────────────────────────

/** Asks again twice: one dropped connection must not cost the whole backup. */
async function ask({ url, key }, path, init = {}) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url + path, { ...init, headers: { apikey: key, authorization: `Bearer ${key}`, ...init.headers }, signal: AbortSignal.timeout(60_000) })
      if (res.ok) return res
      const why = (await res.text()).slice(0, 300)
      if (res.status < 500 && res.status !== 429) throw Object.assign(new Error(`${path.split('?')[0]} answered ${res.status}: ${why}`), { final: true })
      throw new Error(`${path.split('?')[0]} answered ${res.status}`)
    } catch (err) {
      if (err.final || attempt === 3) throw err
      await new Promise(r => setTimeout(r, 500 * attempt))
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

const count = async (db, table) => Number((await ask(db, `/rest/v1/${table}?select=*`, { method: 'HEAD', headers: { prefer: 'count=exact', range: '0-0' } })).headers.get('content-range')?.split('/')[1])

/**
 * Every row, a page at a time, each page starting after the last row of the one
 * before. Counting from the top instead would skip a row whenever one was deleted.
 */
async function* rowsOf(db, table, { key, columns }) {
  if (key.length === 0) {
    const by = columns.id ? 'id' : columns.created_at ? 'created_at' : Object.keys(columns)[0]
    for (let from = 0; ; from += PAGE) {
      const rows = parse(await (await ask(db, `/rest/v1/${table}?select=*&order=${by}`, { headers: { range: `${from}-${from + PAGE - 1}` } })).text())
      yield* rows
      if (rows.length < PAGE) return
    }
  }
  const order = key.map(k => `${k}.asc`).join(',')
  for (let last = null; ;) {
    const after = last === null ? '' : `&or=${encodeURIComponent(`(${key.map((k, i) => `and(${[...key.slice(0, i).map(p => `${p}.eq.${quoted(last[p])}`), `${k}.gt.${quoted(last[k])}`].join(',')})`).join(',')})`)}`
    const rows = parse(await (await ask(db, `/rest/v1/${table}?select=*&order=${order}&limit=${PAGE}${after}`)).text())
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
  const layout = await readLayout(db)
  const write = line => (out.write(line) ? undefined : new Promise(r => out.once('drain', r)))
  await write(JSON.stringify({ made: new Date().toISOString(), layout }) + '\n')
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
        for await (const row of job.rows()) lines.push(JSON.stringify([job.name, row]) + '\n')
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
  return { counts, wrong, tables: Object.keys(layout).length }
}

export async function seal(source, path, key) {
  const iv = randomBytes(12), cipher = createCipheriv('aes-256-gcm', key, iv)
  const file = createWriteStream(path, { flags: 'wx', mode: 0o600 })
  file.write(Buffer.concat([MAGIC, iv]))
  await pipeline(source, createGzip(), cipher, file, { end: false })
  await new Promise((done, failed) => { file.on('error', failed); file.end(cipher.getAuthTag(), done) })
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

// ── Running it ───────────────────────────────────────────────────────────────

function settings() {
  const file = process.env.BACKUP_ENV || join(project, '.env.local')
  const read = name => process.env[name] ?? new RegExp(`^\\s*${name}\\s*=\\s*["']?([^"'\\r\\n]+)`, 'm').exec(existsSync(file) ? readFileSync(file, 'utf8') : '')?.[1]
  const url = read('NEXT_PUBLIC_SUPABASE_URL'), key = read('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !key) throw new Error('NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY have to be in .env.local.')
  return { url: url.replace(/\/$/, ''), key }
}

function backupKey({ folder = null } = {}) {
  const path = process.env.BACKUP_KEY || join(homedir(), '.socialmate-backup.key')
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

async function main([command, ...rest]) {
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
  const db = settings()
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
  if (command && command !== '--check') throw new Error(`I don't know ${command}. See the top of this file.`)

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

  const folder = process.env.BACKUP_FOLDER || join(homedir(), 'SocialMate-backups')
  if (insideProject(folder)) throw new Error('Keep backups outside this project. The project is public.')
  const key = backupKey({ folder })
  mkdirSync(folder, { recursive: true })
  const name = `socialmate-${new Date().toISOString().slice(0, 16).replace('T', '-').replace(':', '')}.backup`
  const path = join(folder, name), partial = `${path}.partial`
  try {
    const [{ wrong, tables }] = await Promise.all([readEverything(db, out), seal(out, partial, key)])
    const counts = await verify(partial, key)
    if (wrong.length) throw new Error('These tables did not add up:\n  ' + wrong.join('\n  '))
    renameSync(partial, path)
    const rows = Object.values(counts).reduce((a, n) => a + n, 0)
    console.log(`Done: ${tables} tables, ${counts['auth.users']} accounts, ${rows} rows, ${mb(statSync(path).size)} MB. Opened again and counted: all there.\n${path}`)
  } catch (err) {
    rmSync(partial, { force: true })
    throw err
  }
  // Only files this script named, and never the newest ones.
  for (const old of readdirSync(folder).filter(f => NAME.test(f)).sort().reverse().slice(KEEP)) rmSync(join(folder, old))
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).catch(err => { console.error(`No backup was made or changed: ${err.message}`); process.exitCode = 1 })
}
