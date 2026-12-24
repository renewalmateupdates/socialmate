#!/usr/bin/env node
/**
 * Words into a video: the script, its timing, what is drawn and the music.
 * Splitting text is where words go missing, so random text is run through it.
 *
 *   node scripts/test-words-video.mjs
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(process.env.SM_ROOT ? join(process.env.SM_ROOT, 'package.json') : join(root, 'package.json'))
const ts = require('typescript')
const cache = {}
function load(rel) {
  if (cache[rel]) return cache[rel]
  const { outputText } = ts.transpileModule(readFileSync(join(root, rel), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } })
  const mod = { exports: {} }
  new Function('module', 'exports', 'require', outputText)(mod, mod.exports, id => load(id.startsWith('@/') ? `${id.slice(2)}.ts` : join(dirname(rel), `${id}.ts`).replace(/\\/g, '/')))
  return (cache[rel] = mod.exports)
}
const { MAX_CHARS, PACES, captionOf, lengthOf, sceneAt, scenesOf } = load('lib/words/script.ts')
const said = text => scenesOf(text).map(s => s.words.map(w => w.text).join(' '))

test('sentences become screens, a line break starts a new one', () => {
  assert.deepEqual(said('Stop scrolling. This took me six months to learn.\nPost before you feel ready.'), ['Stop scrolling.', 'This took me six months to learn.', 'Post before you feel ready.'])
  assert.deepEqual(said('Yes. Really.\nNo.'), ['Yes. Really.', 'No.'])
  assert.deepEqual(said('   \n\n  '), [])
})

test('a period inside a number, an address or a title does not end a sentence', () => {
  for (const s of ['It costs 3.50 a day.', 'Go to socialmate.studio for more.', 'Dr. Lee said e.g. this one.', 'Version 2.0 is out!']) assert.deepEqual(said(s), [s])
  assert.deepEqual(said('She said "wait." Then she left.'), ['She said "wait."', 'Then she left.'])
  assert.deepEqual(said('今日は晴れ。明日は雨。'), ['今日は晴れ。', '明日は雨。'])
})

test('a long sentence breaks at its commas, or evenly, and never leaves one word alone', () => {
  const long = said('When you start out nobody is watching, so use that time to try things, get them wrong, and find the voice that sounds like you.')
  assert.ok(long.length >= 2 && long[0].endsWith(','), long.join(' | '))
  for (const s of said('this is a very long sentence that has no commas at all and it just keeps on going until somebody finally decides that it should probably stop')) assert.ok(s.split(' ').length >= 3 && s.length <= 90, s)
})

test('no word is ever lost, added or moved, whatever is typed', () => {
  let seed = 7; const rnd = n => (seed = (seed * 48271) % 2147483647) % n
  const bits = ['hello', 'a', 'I', '3.5', 'www.site.com/x?y=1', '*loud*', '*two', 'words*', '*', '5 * 3', '—', '...', 'WOW', '"quoted."', 'e.g.', 'Dr.', '日本語のテキスト。', '👩‍👩‍👧', 'x'.repeat(130), 'end.', 'really?!', ',', '(maybe)', "don't", '\n', '\n\n', '  ', '#tag', '**bold**', 'слово.', 'fin…']
  for (let i = 0; i < 4000; i++) {
    const text = Array.from({ length: 1 + rnd(40) }, () => bits[rnd(bits.length)]).join(rnd(9) ? ' ' : '')
    const letters = s => s.replace(/[\s*]/g, '')
    const scenes = scenesOf(text)
    assert.equal(letters(scenes.map(s => s.words.map(w => w.text).join('')).join('')), letters(text.slice(0, MAX_CHARS)), JSON.stringify(text))
    let t = 0
    for (const s of scenes) {
      assert.equal(s.start, t); assert.ok(s.end - s.start >= 1.5 - 1e-9 && s.end - s.start < 20, `${s.end - s.start}`); t = s.end
      assert.ok(s.words.length > 0 && s.words.length <= 17)
      s.words.forEach((w, k) => assert.ok(w.at >= s.start && w.at < s.end && (!k || w.at >= s.words[k - 1].at)))
      // Time left to read the last word after it comes in.
      assert.ok(s.end - s.words[s.words.length - 1].at > 0.6)
    }
  }
})

test('stars, numbers and capitals are colored; a lone star stays a star', () => {
  const loud = t => scenesOf(t).flatMap(s => s.words).filter(w => w.loud).map(w => w.text)
  assert.deepEqual(loud('Post *every single day.* It took 30 days. DO IT now, I say.'), ['every', 'single', 'day.', '30', 'DO', 'IT'])
  assert.deepEqual(said('What is 5 * 3 and *this*?'), ['What is 5 * 3 and this?'])
  assert.deepEqual(said('one * two'), ['one * two'])
  assert.equal(captionOf('Do *this* today.\nThen rest.'), 'Do this today. Then rest.')
})

test('a faster pace is shorter, and the full box still fits a Short', () => {
  const text = 'You do not need a better camera to start. You need one honest sentence and the nerve to post it.'
  const [slow, normal, quick] = PACES.map(p => lengthOf(scenesOf(text, p.id)))
  assert.ok(slow > normal && normal > quick)
  assert.ok(normal > 6 && normal < 14, `${normal}`)
  const full = 'Every day you wait is a day somebody else posts it first. '.repeat(60).slice(0, MAX_CHARS)
  assert.ok(lengthOf(scenesOf(full, 'quick')) < 180, `${lengthOf(scenesOf(full, 'quick'))}`)
  const scenes = scenesOf(text)
  assert.equal(sceneAt(scenes, 0).index, 0); assert.equal(sceneAt(scenes, 9999).index, scenes.length - 1); assert.equal(sceneAt([], 0), null)
})

const { PALETTES, fitWords, photoAt, tomoPose } = load('lib/words/draw.ts')
const { TRACKS, musicFor } = load('lib/words/music.ts')

test('every color set is readable: 4.5 to 1 for the words, 3 to 1 for the big colored ones', () => {
  const lum = hex => { const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }
  for (const p of PALETTES) for (const back of [p.from, p.to]) { assert.ok(ratio(p.ink, back) >= 4.5, `${p.id} words`); assert.ok(ratio(p.loud, back) >= 3, `${p.id} colored`) }
})

test('words are as big as fits, never wider than the frame, and none go missing', () => {
  const measure = (s, size) => Array.from(s).length * size * 0.62
  for (const text of ['Go.', 'You do not need a better camera to start posting.', 'Internationalization matters.', `See https://example.com/${'a'.repeat(60)} now.`]) {
    for (const { words } of scenesOf(text)) {
      const { size, lines } = fitWords(measure, words, 590, 716, 124, 34)
      assert.ok(size >= 34 && size <= 124)
      for (const l of lines) assert.ok(l.reduce((n, x) => n + measure(x.text, size), 0) + measure(' ', size) * (l.length - 1) <= 590.01, `${l.map(x => x.text).join(' ')} at ${size}`)
      assert.equal(lines.flat().map(x => x.text).join(''), words.map(x => x.text).join(''))
    }
  }
  assert.equal(fitWords(measure, scenesOf('Go.')[0].words, 590, 716, 124, 34).size, 124)
})

test('each photo gets a turn, in order, whether there are more photos or more screens', () => {
  const scenes = scenesOf('One line here.\nTwo lines here.\nThree lines here.\nFour lines here.'), total = lengthOf(scenes)
  for (const count of [1, 2, 3, 4, 7, 12]) {
    const seen = []
    for (let t = 0; t < total; t += 0.02) { const p = photoAt(scenes, count, t); if (seen[seen.length - 1] !== p.index) seen.push(p.index); assert.ok(p.share >= 0 && p.share <= 1 && p.before >= 0 && p.before <= 1) }
    assert.deepEqual(seen, Array.from({ length: count }, (_, i) => i), `${count} photos`)
  }
  assert.equal(photoAt(scenes, 3, 0).before, 0)
})

test('Tomo talks while words arrive, rests after, and smiles at the end', () => {
  const scenes = scenesOf('You do not need a better camera to start posting today.\nJust start.')
  const during = new Set(); for (let t = 0; t < scenes[0].words.at(-1).at; t += 0.05) during.add(tomoPose(scenes, t))
  assert.deepEqual([...during].sort(), ['rest', 'talk'])
  assert.equal(tomoPose(scenes, lengthOf(scenes) - 0.05), 'happy')
  assert.equal(tomoPose([], 1), 'rest')
})

test('music fills the video exactly, with no gap where it repeats, and fades at the end', () => {
  const rate = 1000, src = new Float32Array(1050).fill(0.5)   // 1 s loop with 50 ms of overlap
  for (let i = 1000; i < 1050; i++) src[i] = 0
  const [out] = musicFor([src, src], rate, 1, 7.3)
  assert.equal(out.length, 7300)
  for (let i = 200; i < 5600; i++) assert.ok(Math.abs(out[i] - 0.5) < 1e-6, `sample ${i}`)
  assert.equal(out[0], 0); assert.ok(Math.abs(out[7299]) < 1e-6 && out[6500] < 0.5)
  assert.equal(musicFor([src], rate, 1, 0.4)[0].length, 400)
})

test('there are 20 tracks, each a real file under 900 KB, and none left over', () => {
  assert.equal(TRACKS.length, 20)
  assert.equal(new Set(TRACKS.map(t => t.id)).size, 20)
  const dir = join(root, 'public/music'), files = readdirSync(dir).filter(f => f.endsWith('.mp3')).sort()
  assert.deepEqual(files, TRACKS.map(t => `${t.id}.mp3`).sort())
  for (const f of files) assert.ok(statSync(join(dir, f)).size > 50_000 && statSync(join(dir, f)).size < 900_000, f)
})
