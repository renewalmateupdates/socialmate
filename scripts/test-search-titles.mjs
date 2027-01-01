import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'

const src = readFileSync('lib/blog/search-titles.ts', 'utf8')
const entries = [...src.matchAll(/'([a-z0-9-]+)': \{\s*title: (['"])(.*?)\2,\s*description: (['"])(.*?)\4,/gs)]

test('every search title fits a results page and says nothing it should not', () => {
  assert.ok(entries.length >= 10)
  for (const [, slug, , title, , description] of entries) {
    assert.ok((title + ' | SocialMate').length <= 70, `${slug} title too long`)
    assert.ok(description.length <= 160, `${slug} description too long`)
    assert.ok(!/unlimited|no cap/i.test(title + description), `${slug} claims unlimited`)
    assert.ok(!/—/.test(title + description), `${slug} has an em dash`)
  }
})

test('the post page uses the search titles', () => {
  const page = readFileSync('app/blog/[slug]/page.tsx', 'utf8')
  assert.match(page, /searchTitleFor\(slug\)/)
  assert.doesNotMatch(page, /— SocialMate Blog`/)
})

// app/layout.tsx adds "| SocialMate Studio" to every page's title. 26 pages also ended theirs with it,
// so search results read "FAQ — SocialMate | SocialMate" until Dec 31, 2026. The share titles
// (openGraph, twitter) get nothing added, so they may still end with the name.
const doubled = text => /^ {2}title:.*(?:—|\||-) SocialMate(?: Studio)?['"`],?\s*$/m.test(text) || /metadata: Metadata = \{ title: '[^']*(?:—|\|) SocialMate'/.test(text)

test('no page title ends with the name the layout adds', () => {
  assert.match(readFileSync('app/layout.tsx', 'utf8'), /template: `%s \| \$\{BRAND\.fullName\}`/)
  assert.ok(doubled("  title: 'FAQ — SocialMate',"))
  assert.ok(!doubled("    title: 'FAQ — SocialMate',"), 'a share title is left alone')
  const files = readdirSync('app', { recursive: true }).map(String).filter(f => /(?:page|layout)\.tsx$/.test(f))
  assert.ok(files.length > 300)
  assert.deepEqual(files.filter(f => doubled(readFileSync('app/' + f.replaceAll('\\', '/'), 'utf8'))), [])
})
