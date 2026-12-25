#!/usr/bin/env node
/**
 * The first thing a browser draws is what the server drew, whatever language it speaks.
 *
 * Until Dec 25, 2026 the language was read from the browser during the first render, and
 * the server can't know it. So for anyone whose browser is set to one of our other eight
 * languages, the flag in the menu differed, and React threw the whole page away and drew
 * it again (error 418), on every public page.
 *
 *   node scripts/test-first-paint-language.mjs
 */
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { loadWith } from './lib/load-ts.mjs'

const require = createRequire(import.meta.url)
const { createElement } = require('react')
const { renderToStaticMarkup } = require('react-dom/server')

/** The language and one line of text, as first drawn at an address, on the server or in a browser. */
function firstDrawn(path, browser) {
  const { I18nProvider, useI18n } = loadWith('contexts/I18nContext.tsx',
    { 'next/navigation': { usePathname: () => path }, '@/lib/supabase': { supabase: {} } },
    {
      window: browser && { location: { pathname: path } },
      navigator: { language: browser?.speaks },
      localStorage: { getItem: () => browser?.saved ?? null },
    })
  const Page = () => { const { locale, t } = useI18n(); return `${locale}: ${t('nav.pricing')}` }
  return renderToStaticMarkup(createElement(I18nProvider, null, createElement(Page)))
}

test('a browser draws first what the server drew', () => {
  for (const path of ['/', '/pricing', '/blog/a-post', '/de/affiliates', '/es/pricing', '/dashboard']) {
    const server = firstDrawn(path)
    for (const browser of [{ speaks: 'en-US' }, { speaks: 'de-DE' }, { speaks: 'pt-BR' }, { speaks: 'sv-SE' }, { speaks: 'en-US', saved: 'fr' }, { speaks: 'de-DE', saved: 'en' }]) {
      assert.equal(firstDrawn(path, browser), server, `${path} for ${JSON.stringify(browser)}`)
    }
  }
})

test('a translated address already says its language on the server', () => {
  assert.match(firstDrawn('/de/affiliates'), /^de: /)
  assert.match(firstDrawn('/es/pricing'), /^es: /)
  assert.match(firstDrawn('/pricing'), /^en: /)
})
