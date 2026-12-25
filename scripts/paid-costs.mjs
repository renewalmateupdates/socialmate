#!/usr/bin/env node
/**
 * The private list of what we pay for every month or year (lib/paid-costs.ts).
 *
 *   node --env-file=.env.local scripts/paid-costs.mjs              prints it
 *   node --env-file=.env.local scripts/paid-costs.mjs costs.json   replaces it with that file's list
 *
 * Keep the file out of this repository: it is public, and this list is not.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createClient } from '@supabase/supabase-js'
import { loadTs, repoRoot } from './lib/load-ts.mjs'

const { PAID_COSTS_EVENT, monthly, priceOf, readPaidCosts, wrongWith } = loadTs(join(repoRoot, 'lib/paid-costs.ts'))
const { adminAccountId } = loadTs(join(repoRoot, 'lib/admin-account.ts'))
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

const [file] = process.argv.slice(2)
if (file) {
  const costs = JSON.parse(readFileSync(file, 'utf8')), wrong = wrongWith(costs)
  if (wrong) { console.error(`Not saved: ${wrong}.`); process.exit(1) }
  const { error } = await db.from('usage_events').insert({ user_id: await adminAccountId(db), event_type: PAID_COSTS_EVENT, metadata: { costs } })
  if (error) { console.error(`Not saved: ${error.message}`); process.exit(1) }
}
const costs = await readPaidCosts(db)
console.log(costs ? `${costs.map(c => `${c.name}: ${priceOf(c)}${c.note ? `. ${c.note}` : ''}`).join('\n')}\n$${monthly(costs).toFixed(2)} a month in all` : 'No list yet.')
