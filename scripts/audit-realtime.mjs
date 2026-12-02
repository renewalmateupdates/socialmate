#!/usr/bin/env node
/**
 * Which tables the code listens to over Supabase Realtime, and whether
 * Realtime is enabled for each (Nov 29, 2026).
 *
 * A postgres_changes subscription to a table Realtime won't serve still
 * reports SUBSCRIBED. The refusal arrives afterwards as a `system` message
 * that nothing listens for, and no change ever comes.
 *
 * Probes each table with the public key, the way the browser connects.
 * Subscribing writes nothing. Not the service-role key: on Nov 29, 2026 it was
 * refused ("Unable to subscribe to changes ... Please check Realtime is
 * enabled") for posts and notifications, which were both enabled, and the
 * public key subscribed to both at once.
 * Needs NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in
 * .env.local. Exits 1 when a table the code listens to isn't served.
 *
 *   node scripts/audit-realtime.mjs
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { dirname, join } from 'node:path'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const SOURCE_DIRS = ['app', 'components', 'hooks', 'contexts', 'lib']

/** Source without comments, so an explanation is not mistaken for a listener. */
export function stripComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1')
}

/** Every table a `postgres_changes` listener names in this source text. */
export function realtimeTables(src) {
  const tables = new Set()
  for (const m of stripComments(src).matchAll(/['"`]postgres_changes['"`]\s*,\s*\{([^}]*)\}/g)) {
    const t = /\btable\s*:\s*['"`]([A-Za-z0-9_]+)['"`]/.exec(m[1])
    if (t) tables.add(t[1])
  }
  return [...tables].sort()
}

function walk(dir, out = []) {
  let names
  try { names = readdirSync(join(root, dir)) } catch { return out }
  for (const name of names) {
    if (name === 'node_modules' || name.startsWith('.')) continue
    const rel = join(dir, name)
    if (statSync(join(root, rel)).isDirectory()) walk(rel, out)
    else if (/\.(ts|tsx|js|jsx)$/.test(name)) out.push(rel.replace(/\\/g, '/'))
  }
  return out
}

/** table -> the files that listen to it. */
export function realtimeListeners() {
  const byTable = new Map()
  for (const file of SOURCE_DIRS.flatMap(d => walk(d))) {
    for (const table of realtimeTables(readFileSync(join(root, file), 'utf8'))) {
      byTable.set(table, [...(byTable.get(table) ?? []), file])
    }
  }
  return new Map([...byTable].sort(([a], [b]) => a.localeCompare(b)))
}

// One client per table: a second channel on a client whose first channel was
// just removed got no system message at all (Nov 29, 2026), which read as
// "no answer" for a table that answers in half a second on its own.
function probe(newClient, table, ms = 8000) {
  const db = newClient()
  return new Promise(resolve => {
    let done = false
    // finish only ever runs after this line, from a timer or a socket message.
    const timer = setTimeout(() => finish('no answer', `nothing from Supabase in ${ms / 1000} s`), ms)
    function finish(verdict, detail) {
      if (done) return
      done = true
      clearTimeout(timer)
      Promise.resolve(db.removeAllChannels())
        .catch(() => {})
        .finally(() => resolve({ verdict, detail: String(detail ?? '') }))
    }
    db
      .channel(`audit-realtime-${table}`)
      .on('postgres_changes', { event: '*', schema: 'public', table }, () => {})
      .on('system', {}, p => {
        if (p?.status === 'ok') finish('enabled', p.message)
        else if (p?.status === 'error') finish('NOT ENABLED', p.message)
      })
      .subscribe((status, err) => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') finish('error', err?.message ?? status)
      })
  })
}

async function main() {
  const env = Object.fromEntries(
    readFileSync(join(root, '.env.local'), 'utf8')
      .split(/\r?\n/)
      .filter(l => /^[A-Z0-9_]+=/.test(l))
      .map(l => { const i = l.indexOf('='); return [l.slice(0, i), l.slice(i + 1).replace(/^["']|["']$/g, '')] }),
  )
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    console.error('needs NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local')
    process.exit(2)
  }
  const { createClient } = createRequire(join(root, 'package.json'))('@supabase/supabase-js')
  const newClient = () => createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY)

  const listeners = realtimeListeners()
  const off = []
  for (const [table, files] of listeners) {
    const { verdict, detail } = await probe(newClient, table)
    console.log(`${verdict.padEnd(12)} ${table}  (${files.join(', ')})`)
    if (verdict !== 'enabled') {
      console.log(`             ${detail.slice(0, 160)}`)
      off.push(table)
    }
  }
  console.log(`\n${listeners.size} table(s) listened to, ${off.length} not getting changes`)
  if (off.length) {
    console.log(`Enable them (Supabase SQL editor):\n  alter publication supabase_realtime add table ${off.map(t => `public.${t}`).join(', ')};`)
  }
  process.exit(off.length ? 1 : 0)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(err => { console.error(err); process.exit(2) })
}
