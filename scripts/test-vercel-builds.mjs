#!/usr/bin/env node
/**
 * Tests for what Vercel builds (vercel.json). Each build costs money and reads
 * the whole blog out of Supabase, so only `main` and `preview/` branches build,
 * and a merge that changed nothing the site is made of doesn't. The rule that
 * decides is run for real, in a throwaway repo.
 *
 *   node scripts/test-vercel-builds.mjs
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const { git, ignoreCommand } = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8'))

test('only preview/ branches are built, because the live site is Railway', () => {
  assert.deepEqual(git.deploymentEnabled, { '**': false, main: false, 'preview/**': true })
})

test('a merge is skipped only when nothing the site is made of changed since the last build', t => {
  assert.ok(ignoreCommand.length <= 256, 'Vercel takes up to 256 characters')
  const repo = mkdtempSync(join(tmpdir(), 'vercel-builds-'))
  t.after(() => rmSync(repo, { recursive: true, force: true }))
  const run = (args, env = {}) => spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], { cwd: repo, encoding: 'utf8', env: { ...process.env, ...env } })
  const commit = files => {
    for (const [path, text] of Object.entries(files)) { mkdirSync(dirname(join(repo, path)), { recursive: true }); writeFileSync(join(repo, path), text) }
    run(['add', '-A']); run(['commit', '-qm', 'c'])
    return run(['rev-parse', 'HEAD']).stdout.trim()
  }
  // git runs an alias that starts with ! in its own shell, on Windows too.
  // Vercel: 0 skips the build, 1 builds.
  const decide = last => run(['-c', `alias.decide=!${ignoreCommand}`, 'decide'], { VERCEL_GIT_PREVIOUS_SHA: last }).status

  run(['init', '-q'])
  const live = commit({ 'app/page.tsx': '1', 'README.md': '1', 'scripts/a.mjs': '1', 'scripts/allow.json': '1', 'supabase/a.sql': '1' })
  commit({ 'README.md': '2', 'docs/deep/note.md': '1', 'docs/plan.html': '1', 'app/notes.md': '1', 'scripts/a.mjs': '2', 'scripts/b.py': '1', 'supabase/a.sql': '2', '.github/workflows/x.yml': '1' })
  assert.equal(decide(live), 0, 'notes, tests, SQL and workflows')
  assert.equal(decide(''), 1, 'no build to compare with')
  assert.equal(decide('0123456789012345678901234567890123456789'), 1, 'a last build too old for the short history Vercel fetches')

  const page = commit({ 'app/page.tsx': '2' })
  assert.equal(decide(live), 1, 'a page')
  // The next merge is only notes, but that page was never built: it still has to be.
  const notes = commit({ 'README.md': '3' })
  assert.equal(decide(live), 1, 'a page left waiting by the merge before')
  assert.equal(decide(page), 0, 'once it was built')

  commit({ 'scripts/allow.json': '2' })
  assert.equal(decide(notes), 1, 'a list the site reads')
  const list = run(['rev-parse', 'HEAD']).stdout.trim()
  commit({ 'something-new/file.txt': '1' })
  assert.equal(decide(list), 1, 'anything not known to be safe')
})
