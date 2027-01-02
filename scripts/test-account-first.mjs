#!/usr/bin/env node
/**
 * An account comes first (Dec 23, 2026): the clip maker, the free tools and the
 * guide PDFs need a free account, their pages stay readable, and signing up
 * from one goes straight back to it. Holds every tool page to the gate, and
 * every page and language to not saying "no signup" about them again.
 *
 *   node scripts/test-account-first.mjs
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(join(root, 'package.json'))
const ts = require('typescript')
const read = p => readFileSync(join(root, p), 'utf8')
function load(rel) {
  const { outputText } = ts.transpileModule(read(rel), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } })
  const mod = { exports: {} }
  new Function('module', 'exports', 'require', outputText)(mod, mod.exports, require)
  return mod.exports
}
const { beforeSetup, signUpFor, afterSignUp, hasSessionCookie, menuLinks, pdfGateRules } = load('lib/account-first.ts')
const { safeRedirectPath } = load('lib/new-account.ts')

const tools = readdirSync(join(root, 'app/tools'), { withFileTypes: true })
  .filter(d => d.isDirectory() && existsSync(join(root, 'app/tools', d.name, 'page.tsx'))).map(d => d.name)

test('every tool page puts its tool behind the gate', () => {
  assert.ok(tools.length >= 9)
  for (const t of tools) {
    const src = read(`app/tools/${t}/page.tsx`)
    const gate = new RegExp(`<ToolGate href="/tools/${t}"[^>]*>\\s*<[A-Z]\\w+[^>]*/>\\s*</ToolGate>`)
    assert.match(src, gate, `app/tools/${t}/page.tsx`)
  }
})

test('signing up from a tool or a guide comes back to it before setup, and nothing else does', () => {
  for (const t of tools) {
    const back = afterSignUp(`/tools/${t}`)
    assert.equal(beforeSetup(safeRedirectPath(back)), back)
    assert.equal(new URL(signUpFor(back), 'https://x.test').searchParams.get('redirect'), back)
  }
  assert.equal(afterSignUp('/tools/clip-maker'), '/clips')
  for (const p of ['/guides', '/guides#downloads', '/guides/seo-for-beginners', '/clips', '/tools']) assert.equal(beforeSetup(p), p)
  for (const p of [null, '/dashboard', '/compose?from=tool', '/tiktok/studio?from=clip', '/clipsy', '/toolshed', '/guides/../admin', '/tools/a/b', '/admin']) assert.equal(beforeSetup(p), null, String(p))
})

test('the top menu on a tool page comes back to the tool, and nowhere else', () => {
  for (const t of tools) {
    const l = menuLinks(`/tools/${t}`), back = afterSignUp(`/tools/${t}`)
    for (const href of [l.signup, l.login]) assert.equal(new URL(href, 'https://x.test').searchParams.get('redirect'), back)
  }
  for (const p of [null, '/', '/tools', '/pricing', '/guides/seo-for-beginners', '/es', '/tools/a/b']) assert.deepEqual(menuLinks(p), { signup: '/signup', login: '/login' }, String(p))
  const nav = read('components/PublicNav.tsx')
  assert.doesNotMatch(nav, /href="\/(?:signup|login)"/, 'every menu link asks menuLinks')
})

test('a session cookie is told apart from the sign-in leftovers', () => {
  for (const c of ['sb-abc123-auth-token=x', 'a=1; sb-abc123-auth-token.0=x; sb-abc123-auth-token.1=y']) assert.equal(hasSessionCookie(c), true, c)
  for (const c of ['', 'a=1', 'sb-abc123-auth-token-code-verifier=x', 'xsb-abc-auth-token=1']) assert.equal(hasSessionCookie(c), false, c)
})

test('a PDF opened without a session goes to sign-up, and the build uses the rule', () => {
  const [rule] = pdfGateRules('https://abc123.supabase.co')
  assert.deepEqual(rule.missing.map(m => m.key), ['sb-abc123-auth-token', 'sb-abc123-auth-token.0'])
  assert.equal(rule.permanent, false, 'a browser must not remember it after signing up')
  assert.equal(rule.destination, signUpFor('/guides#downloads'))
  assert.deepEqual(pdfGateRules(undefined), [])
  assert.match(read('next.config.ts'), /\.\.\.pdfGateRules\(process\.env\.NEXT_PUBLIC_SUPABASE_URL\)/)
})

test('no guide links a PDF around the gate', () => {
  for (const p of ['app/guides/page.tsx', 'components/GuidePdfCard.tsx']) {
    assert.doesNotMatch(read(p), /<a\b[^>]*\bdownload\b/, p)
    assert.match(read(p), /<PdfLink/, p)
  }
  // `download` on the sign-up link would save the page under the PDF's name.
  assert.doesNotMatch(/if \(!open\) return .*/.exec(read('components/PdfLink.tsx'))[0], /\bdownload\b(?!s)/)
  assert.match(read('components/GuidePDFDownload.tsx'), /if \(!open\) \{ window\.location\.assign\(signUpFor/)
})

test('nothing still says these work without an account', () => {
  const claim = /\bno (?:sign-?up|account)\b(?! connected| yet|s\b)|without an account|without signing up/i
  const files = [
    'app/tools/page.tsx', ...tools.map(t => `app/tools/${t}/page.tsx`), 'components/GuidePdfCard.tsx', 'components/clips/ClipMaker.tsx',
    'app/vs/highlightz/page.tsx', 'app/vs/opus-clip/page.tsx', 'app/vs/authoredup/page.tsx', 'app/vs/supergrow/page.tsx',
    'lib/audiences.ts', 'lib/llms.ts', 'lib/site-facts.ts', 'lib/tools/catalog.ts', 'lib/tools/related-tool.ts', 'app/roadmap/RoadmapClient.tsx',
  ]
  for (const f of files) assert.doesNotMatch(read(f), claim, f)
  const gone = /No sign-up, no email|no account needed|Ohne Anmeldung, ohne|ohne Konto|Sin registro y sin correo|sin cuenta|Sans inscription, sans|sans compte|登録もメール|アカウント不要|가입도 이메일도|계정 필요 없음|Sem cadastro, sem e-mail|sem conta|Без регистрации и без почты|без аккаунта|无需注册，无需邮箱|无需账号/
  for (const l of ['de', 'en', 'es', 'fr', 'ja', 'ko', 'pt', 'ru', 'zh']) {
    const m = JSON.parse(read(`messages/${l}.json`))
    assert.doesNotMatch(m.guides_landing.pdfs_desc, gone, l)
    assert.doesNotMatch(m.landing.demo.chapters.tools, gone, l)
  }
})
