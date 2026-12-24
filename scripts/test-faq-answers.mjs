#!/usr/bin/env node
/**
 * Every answer on /faq and /support is in the page before anything is pressed.
 *
 * Until Dec 24, 2026 an answer was added to the page when its question was
 * pressed, so /faq sent 45 questions and no answers. Search engines and AI
 * assistants read the HTML, and ChatGPT is where a third of signups come from.
 *
 *   node scripts/test-faq-answers.mjs
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { loadTs } from './lib/load-ts.mjs'

const require = createRequire(import.meta.url)
const { createElement } = require('react')
const { renderToStaticMarkup } = require('react-dom/server')

test('a closed question still carries its answer', () => {
  const FaqAccordion = loadTs('app/faq/FaqAccordion.tsx').default
  const html = renderToStaticMarkup(createElement(FaqAccordion, { sections: [{ title: 'Plans', faqs: [{ q: 'What does Pro cost?', a: 'Eight dollars a month.' }] }] }))
  assert.match(html, /What does Pro cost\?/)
  assert.match(html, /Eight dollars a month\./)
  assert.match(html, /aria-expanded="false"/)
  assert.match(html, /<div hidden=""/)
})

test('neither page adds an answer only once it is opened, and both give the answers as data', () => {
  for (const file of ['app/faq/FaqAccordion.tsx', 'app/support/page.tsx']) {
    assert.doesNotMatch(readFileSync(file, 'utf8'), /\{open && \(|\{openSections\[section\.title\] && \(/, file)
  }
  for (const file of ['app/faq/page.tsx', 'app/support/page.tsx']) assert.match(readFileSync(file, 'utf8'), /'@type': 'FAQPage'/, file)
})
