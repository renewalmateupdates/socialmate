#!/usr/bin/env node
/**
 * Tests for the source scan in scripts/audit-realtime.mjs (no network).
 *
 * The audit itself probes Supabase and needs production keys; this checks it
 * finds every table the code listens to, and holds the list to the tables
 * Realtime has been enabled for, so a listener on a new table can't ship
 * without that step.
 *
 *   node scripts/test-audit-realtime.mjs
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { realtimeTables, realtimeListeners } from './audit-realtime.mjs'

test('finds the table in each listener shape the code uses', () => {
  assert.deepEqual(realtimeTables(`
    supabase.channel('a')
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'posts' }, () => {})
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: "notifications", filter },
        onRowChanged
      )
      .on("postgres_changes", {event:'*',schema:'public',table:\`tiktok_posts\`,filter:\`user_id=eq.\${uid}\`}, f)
  `), ['notifications', 'posts', 'tiktok_posts'])
})

test('ignores other listeners, schema-wide ones and comments', () => {
  assert.deepEqual(realtimeTables(`
    ch.on('system', {}, p => p)
    ch.on('broadcast', { event: 'table' }, f)
    ch.on('postgres_changes', { event: '*', schema: 'public' }, f)
    // .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'old_table' }, f)
    /* .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'older_table' }, f) */
  `), [])
})

test('a listener on a table that is not on the Realtime list fails here', () => {
  // The tables Realtime must be enabled for in Supabase; the audit checks they are.
  // Listening to a new table? Enable Realtime for it first:
  //   alter publication supabase_realtime add table public.<table>;
  // then run `node scripts/audit-realtime.mjs` and add the table here.
  const ENABLED = ['notifications', 'posts']
  const listeners = realtimeListeners()
  assert.deepEqual([...listeners.keys()], ENABLED, JSON.stringify(Object.fromEntries(listeners)))
  assert.ok(listeners.get('notifications').includes('hooks/useUnreadNotifications.ts'))
  for (const f of ['app/dashboard/page.tsx', 'app/drafts/page.tsx', 'components/Sidebar.tsx']) {
    assert.ok(listeners.get('posts').includes(f), f)
  }
})
