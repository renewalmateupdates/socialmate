#!/usr/bin/env node
/**
 * Tests for lib/blog/markdown-lines.ts and the blog post page that draws it.
 *
 * 450 of the 650 rows in blog_posts (and every post kept in code) are written
 * as lines, and the page only understood `## `, a line bold from end to end and
 * `- `. On Dec 2, 2026 a logged-out crawl of the sitemap found 371 of 702 blog
 * pages printing `**Label.** text`, `### Step 1`, `[label](/path)` and tables
 * drawn in pipes as text, to readers and to every crawler. /blog/free-link-in-bio-tools
 * read "**Unlimited links.** Some free tiers cap you at 3-5 links."
 *
 *   node scripts/test-blog-markdown.mjs
 */
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(join(root, 'package.json'))
const ts = require('typescript')
const read = p => readFileSync(join(root, p), 'utf8')

const cache = new Map()
function load(rel) {
  if (cache.has(rel)) return cache.get(rel).exports
  const mod = { exports: {} }
  cache.set(rel, mod)
  const localRequire = id => (id.startsWith('./') ? load(join(dirname(rel), `${id.slice(2)}.ts`).replace(/\\/g, '/')) : require(id))
  new Function('module', 'exports', 'require', ts.transpileModule(read(rel), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText)(mod, mod.exports, localRequire)
  return mod.exports
}

const { inlineText, looksLikeHtml } = load('lib/blog/html-blocks.ts')
const { parseInline, linesToBlocks } = load('lib/blog/markdown-lines.ts')
const { POSTS } = load('lib/blog/static-posts.ts')

const kinds = nodes => nodes.map(n => n.kind)
const blockText = b => {
  if (b.kind === 'spacer' || b.kind === 'rule') return ''
  if (b.kind === 'table') return [b.head, ...b.rows].map(r => r.map(inlineText).join(' | ')).join('\n')
  return inlineText(b.children)
}
const visible = blocks => blocks.map(blockText).join('\n')
const words = s => s.match(/[\p{L}\p{N}]+/gu) ?? []
const nonSpacers = blocks => blocks.filter(b => b.kind !== 'spacer')

// ── the shapes the crawl found, written the way the live posts write them ────

test('a bold label that carries on in the same line (248 posts)', () => {
  const [b] = nonSpacers(linesToBlocks('**Channels** are broadcast tools. Only admins can post.'))
  assert.equal(b.kind, 'p')
  assert.deepEqual(kinds(b.children), ['strong', 'text'])
  assert.equal(inlineText(b.children[0].children), 'Channels')
  assert.equal(inlineText(b.children), 'Channels are broadcast tools. Only admins can post.')
})

test('bold inside a bullet (106 posts) and inside a numbered line (82 posts)', () => {
  const [li] = nonSpacers(linesToBlocks('- **3x per week:** Original content (opinions, insights, original ideas)'))
  assert.equal(li.kind, 'li')
  assert.equal(li.children[0].kind, 'strong')
  assert.equal(inlineText(li.children[0].children), '3x per week:')
  const [n] = nonSpacers(linesToBlocks('1. **Sunday or Monday morning:** Write all content for the week in one sitting (1–2 hours)'))
  assert.equal(n.kind, 'p')
  assert.deepEqual(kinds(n.children), ['text', 'strong', 'text'])
  assert.equal(n.children[0].text, '1. ')
})

test('### and #### are sub-headings (51 posts)', () => {
  const blocks = nonSpacers(linesToBlocks('## Why\n\n### Authority Content (40% of Posts)\n\n#### Deeper'))
  assert.deepEqual(blocks.map(b => b.kind), ['h2', 'h3', 'h3'])
  assert.equal(inlineText(blocks[1].children), 'Authority Content (40% of Posts)')
})

test('the call to action that is bold from end to end and holds a link', () => {
  const [b] = nonSpacers(linesToBlocks('**[Track SM-Give at socialmate.studio/give](https://socialmate.studio/give)**'))
  assert.equal(b.kind, 'label')
  assert.equal(b.children[0].kind, 'link')
  assert.equal(b.children[0].href, 'https://socialmate.studio/give')
  assert.equal(inlineText(b.children), 'Track SM-Give at socialmate.studio/give')
})

test('links: a site path, an https URL, next to bold text', () => {
  const [a] = nonSpacers(linesToBlocks('[Start free](/signup) or read more.'))
  assert.deepEqual(kinds(a.children), ['link', 'text'])
  assert.equal(a.children[0].href, '/signup')
  const [b] = nonSpacers(linesToBlocks('**See full pricing** → [socialmate.studio/pricing](https://socialmate.studio/pricing)'))
  assert.deepEqual(kinds(b.children), ['strong', 'text', 'link'])
})

test('a link that is not a site path or http(s) stays as the text it was', () => {
  for (const bad of ['[x](javascript:alert(1))', '[x](data:text/html,hi)', '[x](//evil.example/a)', '[x](#top)', '[x](mailto:javascript:alert(1))', '[x](mailto:a@b)']) {
    const [b] = nonSpacers(linesToBlocks(`See ${bad} now`))
    assert.equal(b.children.some(n => n.kind === 'link'), false, bad)
    assert.equal(inlineText(b.children).startsWith('See [x]('), true, bad)
  }
})

test('an email address is a link: the recruiting post ends on one', () => {
  const [b] = nonSpacers(linesToBlocks('**[Interested? Reach out at socialmatehq@gmail.com](mailto:socialmatehq@gmail.com)**'))
  assert.equal(b.kind, 'label')
  assert.equal(b.children[0].kind, 'link')
  assert.equal(b.children[0].href, 'mailto:socialmatehq@gmail.com')
  assert.equal(inlineText(b.children), 'Interested? Reach out at socialmatehq@gmail.com')
})

test('a line with two bold parts is not a label (the old code dropped its outer stars and kept the middle)', () => {
  const [b] = nonSpacers(linesToBlocks('**A** and **B**'))
  assert.equal(b.kind, 'p')
  assert.deepEqual(kinds(b.children), ['strong', 'text', 'strong'])
})

test('a table drawn in pipes becomes a table, with the header above the rule (17 posts)', () => {
  const blocks = nonSpacers(linesToBlocks('Intro line\n| Purpose | Tool | Cost |\n|---|---|---|\n| Posting | **SocialMate** | Free |\n| Alerts | HERMES | Pro |\nAfter'))
  assert.deepEqual(blocks.map(b => b.kind), ['p', 'table', 'p'])
  const t = blocks[1]
  assert.equal(t.head.length, 3)
  assert.equal(inlineText(t.head[1]), 'Tool')
  assert.equal(t.rows.length, 2)
  assert.equal(t.rows[0][1][0].kind, 'strong')
  assert.equal(visible([t]).includes('---'), false)
})

test('a table with no rule under its first row keeps every row as a body row', () => {
  const [t] = nonSpacers(linesToBlocks('| a | b |\n| c | d |'))
  assert.equal(t.head.length, 0)
  assert.equal(t.rows.length, 2)
})

test('quotes, rules, italics and code', () => {
  const [q] = nonSpacers(linesToBlocks('> **Update, October 2026:** The series has grown to 14 volumes.'))
  assert.equal(q.kind, 'quote')
  assert.equal(q.children[0].kind, 'strong')
  assert.equal(nonSpacers(linesToBlocks('---'))[0].kind, 'rule')
  const [i] = nonSpacers(linesToBlocks('The things that make people follow *you* and not them.'))
  assert.deepEqual(kinds(i.children), ['text', 'em', 'text'])
  const [c] = nonSpacers(linesToBlocks('3. Enter your Bluesky handle (e.g., `@yourname.bsky.social`)'))
  assert.deepEqual(kinds(c.children), ['text', 'code', 'text'])
  assert.equal(inlineText(c.children[1].children), '@yourname.bsky.social')
})

test('stars that are not emphasis stay as they are', () => {
  for (const s of ['5 * 3 * 2', '2*3*4', 'a*b*c', 'Terms apply* and more', '**unclosed bold', 'one * two', '`unclosed code', 'a [b] (c)', '***triple***']) {
    const nodes = parseInline(s)
    assert.equal(nodes.some(n => n.kind === 'em'), false, s)
    assert.equal(inlineText(nodes).replace(/\s+/g, ''), s.replace(/\s+/g, '').replace(/\*\*\*triple\*\*\*/, '***triple***'), s)
  }
})

test('a `# ` heading on the first line that repeats the title is dropped, any other is a section heading', () => {
  const title = 'How to Connect Bluesky to SocialMate'
  const same = nonSpacers(linesToBlocks(`# ${title}\n\nBody text.`, title))
  assert.deepEqual(same.map(b => b.kind), ['p'])
  const loose = nonSpacers(linesToBlocks('# How to connect Bluesky to SocialMate!\n\nBody', title))
  assert.deepEqual(loose.map(b => b.kind), ['p'])
  const different = nonSpacers(linesToBlocks('# Something else\n\nBody', title))
  assert.deepEqual(different.map(b => b.kind), ['h2', 'p'])
  const later = nonSpacers(linesToBlocks(`Intro\n\n# ${title}`, title))
  assert.deepEqual(later.map(b => b.kind), ['p', 'h2'])
  const noTitle = nonSpacers(linesToBlocks(`# ${title}\n\nBody`))
  assert.deepEqual(noTitle.map(b => b.kind), ['h2', 'p'])
})

test('Windows line endings read the same as Unix ones', () => {
  const a = linesToBlocks('## Head\r\n\r\n**Label:** text\r\n- item one\r\n- item two\r\n')
  const b = linesToBlocks('## Head\n\n**Label:** text\n- item one\n- item two')
  assert.deepEqual(a, b)
})

test('blank lines are still one spacer each, as they were', () => {
  assert.deepEqual(linesToBlocks('a\n\nb\n\n\nc').map(b => b.kind), ['p', 'spacer', 'p', 'spacer', 'spacer', 'p'])
})

test('what the old reader did with plain lines is unchanged', () => {
  const blocks = nonSpacers(linesToBlocks('## Heading\n\n**Sub-heading**\n\n- one\n- two\n\nPlain text.'))
  assert.deepEqual(blocks.map(b => b.kind), ['h2', 'label', 'li', 'li', 'p'])
  assert.equal(inlineText(blocks[1].children), 'Sub-heading')
})

// ── fuzz: nothing the reader is given may be dropped ─────────────────────────

function rng(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

test('fuzz: every word that goes in comes out, in order, whatever marks surround it', () => {
  const rand = rng(20261202)
  const pick = arr => arr[Math.floor(rand() * arr.length)]
  const vocab = ['alpha', 'beta', 'gamma', 'delta', '3x', '50%', 'Q4', 'x', 'été', 'naïve']
  const word = () => pick(vocab)
  const piece = () => {
    switch (Math.floor(rand() * 12)) {
      case 0: return `**${word()} ${word()}**`
      case 1: return `*${word()}*`
      case 2: return `\`${word()}\``
      case 3: return `[${word()} ${word()}](/p/${word()})`
      case 4: return `[${word()}](https://e.example/${word()})`
      case 5: return '*'
      case 6: return '**'
      // Not a lone backtick: two of them make a code span, which keeps a link's address as plain text
      // (that is what code is), so the word count below could not tell a bug from that.
      case 7: return '#'
      case 8: return '['
      case 9: return ']'
      default: return word()
    }
  }
  const inline = () => Array.from({ length: 1 + Math.floor(rand() * 7) }, piece).join(' ')
  const line = () => {
    switch (Math.floor(rand() * 11)) {
      case 0: return `## ${inline()}`
      case 1: return `### ${inline()}`
      case 2: return `- ${inline()}`
      case 3: return `${1 + Math.floor(rand() * 9)}. ${inline()}`
      case 4: return `> ${inline()}`
      case 5: return `**${word()} ${word()}**`
      case 6: return ''
      case 7: return '---'
      case 8: return `| ${inline()} | ${inline()} |\n|---|---|\n| ${inline()} | ${inline()} |`
      default: return inline()
    }
  }
  for (let n = 0; n < 400; n++) {
    const src = Array.from({ length: 1 + Math.floor(rand() * 12) }, line).join('\n')
    const out = linesToBlocks(src)
    const expected = words(src.replace(/\]\([^)\s]*\)/g, ']'))
    assert.deepEqual(words(visible(out)), expected, `case ${n}:\n${src}`)
  }
})

test('fuzz: a markup character never reaches the page as a stray pair', () => {
  const rand = rng(7)
  const marks = ['**', '*', '`', '[', ']', '(', ')', '|', '#', '>', '-', ' ', 'a', 'b', '\n', '1.', '](/x)', '](https://a.b)', '---']
  for (let n = 0; n < 600; n++) {
    const src = Array.from({ length: 1 + Math.floor(rand() * 30) }, () => marks[Math.floor(rand() * marks.length)]).join('')
    assert.doesNotThrow(() => linesToBlocks(src, 'a b'), JSON.stringify(src))
  }
})

// ── the posts that live in code ──────────────────────────────────────────────

test('no post kept in code shows a bold marker, link markup or pipe table', () => {
  const bad = []
  let checked = 0
  for (const [slug, post] of Object.entries(POSTS)) {
    if (looksLikeHtml(post.content)) continue
    checked += 1
    const text = visible(linesToBlocks(post.content, post.title))
    for (const [name, re] of [['bold', /\*\*[^*]/], ['link', /\]\((\/|https?:)/], ['heading', /(^|\n)#{1,4} /], ['table', /\|\s*-{3,}/]]) {
      if (re.test(text)) bad.push(`${slug}: ${name}`)
    }
  }
  assert.ok(checked > 20, `only ${checked} static posts checked`)
  assert.deepEqual(bad, [])
})

test('the posts kept in code lose no words', () => {
  for (const [slug, post] of Object.entries(POSTS)) {
    if (looksLikeHtml(post.content)) continue
    const src = post.content.replace(/\]\([^)\s]*\)/g, ']')
    let expected = words(src)
    const first = post.content.trim().split('\n')[0].trim()
    if (/^# \S/.test(first)) expected = expected.slice(words(first).length)
    assert.deepEqual(words(visible(linesToBlocks(post.content, post.title))), expected, slug)
  }
})

// ── the page ─────────────────────────────────────────────────────────────────

test('the post page draws line-format posts from the blocks and passes the title', () => {
  const page = read('app/blog/[slug]/page.tsx')
  assert.match(page, /import \{ linesToBlocks \} from '@\/lib\/blog\/markdown-lines'/)
  assert.match(page, /linesToBlocks\(content, title\)/)
  assert.match(page, /renderContent\(post\.content, slug, post\.title\)/)
  assert.match(page, /looksLikeHtml\(content\) \? renderHtml\(content\) : renderLines\(content, title\)/)
  const code = page.replace(/\/\/.*$/gm, '')
  assert.doesNotMatch(code, /linkifyText/, 'the old one-pattern link reader is back')
  assert.doesNotMatch(code, /trimmed\.startsWith\('\*\*'\)/, 'the old whole-line bold test is back')
  assert.doesNotMatch(code, /dangerouslySetInnerHTML=\{\{ __html: (post|b|content)/, 'post text must never be inserted as HTML')
})

test('the HTML path and the line path share one table and one quote', () => {
  const page = read('app/blog/[slug]/page.tsx')
  assert.equal((page.match(/<table\b/g) ?? []).length, 1, 'two copies of the table markup')
  assert.equal((page.match(/<blockquote\b/g) ?? []).length, 1, 'two copies of the quote markup')
})
