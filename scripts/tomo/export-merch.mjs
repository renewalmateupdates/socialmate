// Print-ready Tomo merch art (transparent PNG), for Printify.
//   node scripts/tomo/export-merch.mjs "<empty folder>"
// Each design comes as -on-dark (cream text) and -on-light (dark text).
import { mkdirSync, existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'
import { tomoSvg } from './tomo.mjs'

const out = process.argv[2]
if (!out) throw new Error('Pass the target folder.')
if (existsSync(out) && readdirSync(out).length) throw new Error('Folder not empty; not overwriting.')
mkdirSync(out, { recursive: true })

const FONT = "'Arial Black', 'Segoe UI Black', Arial, sans-serif"
const inner = (svg) => svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;')

// One square design: Tomo, optional line above and below.
function square({ tomo, top, bottom }, dark) {
  const ink = dark ? '#FFF4E3' : '#2B1A10'
  const art = tomoSvg({ ...tomo, size: 512, onDark: dark, idPrefix: 'm-' })
  const wide = tomo.prop === 'desk'
  const vb = wide ? '0 0 768 512' : '0 0 512 512'
  const tw = wide ? 1000 : 720, th = wide ? 667 : 720
  const ty = top ? 190 : 140
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000" viewBox="0 0 1000 1000">
${top ? `<text x="500" y="150" text-anchor="middle" font-family="${FONT}" font-size="96" font-weight="900" fill="${ink}" letter-spacing="2">${esc(top)}</text>` : ''}
<svg x="${(1000 - tw) / 2}" y="${ty}" width="${tw}" height="${th}" viewBox="${vb}">${inner(art)}</svg>
${bottom ? `<text x="500" y="${top ? 975 : 955}" text-anchor="middle" font-family="${FONT}" font-size="${bottom.length > 22 ? 66 : 84}" font-weight="900" fill="${ink}">${esc(bottom)}</text>` : ''}
</svg>`
}

// The eight moods, two across and four down: a sheet (white die-cut outlines)
// and the Meet Tomo poster, which has the title above them. Printify adds the
// poster's pink background (#FFE1EC).
function moods({ w, h, top = 0, title }) {
  const list = ['happy', 'wink', 'excited', 'love', 'sleepy', 'thinking', 'smug', 'celebrating']
  const size = Math.min(w / 2, (h - top) / 4) * 0.98
  const gapX = (w - 2 * size) / 3, gapY = (h - top - 4 * size) / 5
  const cells = list.map((e, i) => {
    const x = gapX + (i % 2) * (size + gapX), y = top + gapY + Math.floor(i / 2) * (size + gapY)
    return `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 512 512">${inner(tomoSvg({ expression: e, gear: 'none', sticker: true, idPrefix: `sh${i}-` }))}</svg>`
  }).join('')
  const text = title ? `<text x="${w / 2}" y="${top * 0.82}" text-anchor="middle" font-family="${FONT}" font-size="${top * 0.6}" font-weight="900" fill="#2B1A10">${esc(title)}</text>` : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${text}${cells}</svg>`
}

// Wide desk scene for desk mats and posters (3:2).
function desk(expression, gear, line, dark) {
  const ink = dark ? '#FFF4E3' : '#2B1A10'
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1500" height="1000" viewBox="0 0 1500 1000">
<svg x="150" y="40" width="1200" height="800" viewBox="0 0 768 512">${inner(tomoSvg({ expression, gear, prop: 'desk', onDark: dark, idPrefix: 'dk-' }))}</svg>
${line ? `<text x="750" y="910" text-anchor="middle" font-family="${FONT}" font-size="${line.length > 24 ? 74 : 90}" font-weight="900" fill="${ink}">${esc(line)}</text>` : ''}
</svg>`
}

export const DESIGNS = {
  'going-live': { tomo: { expression: 'talk', gear: 'headset' }, top: 'GOING LIVE' },
  'post-schedule-repeat': { tomo: { expression: 'idle', gear: 'none', prop: 'laptop' }, bottom: 'Post. Schedule. Repeat.' },
  'scheduled-it': { tomo: { expression: 'sleepy', gear: 'none' }, top: 'Scheduled it.', bottom: 'Going to bed.' },
  'shipped-it': { tomo: { expression: 'celebrating', gear: 'none' }, bottom: 'Shipped it.' },
  'content-brain': { tomo: { expression: 'thinking', gear: 'none', prop: 'laptop' }, bottom: 'Content brain: on' },
  'built-in-public': { tomo: { expression: 'smug', gear: 'neck' }, bottom: 'Built in public' },
  'one-more-take': { tomo: { expression: 'happy', gear: 'none', prop: 'phone' }, bottom: 'Just one more take' },
  'tomo-love': { tomo: { expression: 'love', gear: 'none' } },
  'tomo-hi': { tomo: { expression: 'wink', gear: 'none' }, bottom: 'Tomo' },
  'gg': { tomo: { expression: 'excited', gear: 'headset' }, top: 'GG' },
}

const write = (svg, file, w) => sharp(Buffer.from(svg), { density: 300 }).resize(w).png().toFile(join(out, file))
let n = 0
for (const [name, d] of Object.entries(DESIGNS)) {
  for (const dark of [true, false]) { await write(square(d, dark), `${name}-on-${dark ? 'dark' : 'light'}.png`, 4500); n++ }
}
await write(moods({ w: 1000, h: 1418 }), 'sticker-sheet.png', 3500); n++
// 4:5, the shortest poster size sold (8x10), so no size crops it.
await write(moods({ w: 1000, h: 1210, top: 170, title: 'Meet Tomo' }), 'meet-tomo-poster.png', 3600); n++
for (const [name, e, g, line] of [['desk-mat', 'idle', 'headset', ''], ['desk-gg', 'celebrating', 'headset', 'GG, see you next stream'], ['desk-sleepy', 'sleepy', 'neck', 'Stream ended. The queue didn’t.']]) {
  for (const dark of [true, false]) { await write(desk(e, g, line, dark), `${name}-on-${dark ? 'dark' : 'light'}.png`, 6000); n++ }
}
console.log(`${n} files in ${out}`)
