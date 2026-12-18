import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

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
