// Writes Tomo's web images into public/tomo/ (static SVG, nothing at runtime).
//   node scripts/tomo/export-web.mjs           write the SVGs
//   node scripts/tomo/export-web.mjs --sheet   also write a PNG contact sheet to the given path
import { writeFileSync, mkdirSync } from 'node:fs'
import { tomoSvg, EXPRESSIONS } from './tomo.mjs'

// What the app uses. Names are the file names under /tomo/.
export const TOMO_IMAGES = {
  // Expressions, no headset (the default look in the app since PR 1000)
  ...Object.fromEntries(Object.keys(EXPRESSIONS).map(e => [e, { expression: e, gear: 'none' }])),
  // With gear
  'streamer': { expression: 'talk', gear: 'headset' },
  'streamer-happy': { expression: 'happy', gear: 'headset' },
  // Poses
  'laptop': { expression: 'idle', gear: 'none', prop: 'laptop' },
  'laptop-thinking': { expression: 'thinking', gear: 'none', prop: 'laptop' },
  'laptop-excited': { expression: 'excited', gear: 'neck', prop: 'laptop' },
  'phone-recording': { expression: 'happy', gear: 'none', prop: 'phone' },
  'desk': { expression: 'idle', gear: 'headset', prop: 'desk' },
  'desk-celebrating': { expression: 'celebrating', gear: 'headset', prop: 'desk' },
  'desk-sleepy': { expression: 'sleepy', gear: 'neck', prop: 'desk' },
}

mkdirSync('public/tomo', { recursive: true })
for (const [name, opts] of Object.entries(TOMO_IMAGES)) {
  const svg = tomoSvg({ ...opts, size: 512, idPrefix: `t-${name}-` })
  writeFileSync(`public/tomo/${name}.svg`, svg)
}
console.log(`public/tomo: ${Object.keys(TOMO_IMAGES).length} SVGs`)

const sheetAt = process.argv[process.argv.indexOf('--sheet') + 1]
if (process.argv.includes('--sheet') && sheetAt) {
  const sharp = (await import('sharp')).default
  const names = Object.keys(TOMO_IMAGES)
  const cols = 6, cell = 300, rows = Math.ceil(names.length / cols)
  const tiles = await Promise.all(names.map(async (n, i) => {
    const opts = TOMO_IMAGES[n]
    const wide = opts.prop === 'desk'
    const buf = await sharp(Buffer.from(tomoSvg({ ...opts, size: 240, idPrefix: `s-${n}-` }))).resize(wide ? 280 : 240, wide ? 187 : 240, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer()
    const label = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${cell}" height="40"><text x="${cell / 2}" y="26" text-anchor="middle" font-family="Arial" font-size="18" fill="#333">${n}</text></svg>`)
    return [
      { input: buf, left: (i % cols) * cell + (wide ? 10 : 30), top: Math.floor(i / cols) * (cell + 20) + 10 },
      { input: label, left: (i % cols) * cell, top: Math.floor(i / cols) * (cell + 20) + 260 },
    ]
  }))
  await sharp({ create: { width: cols * cell, height: rows * (cell + 20), channels: 4, background: '#F4EFE8' } })
    .composite(tiles.flat()).png().toFile(sheetAt)
  console.log('sheet:', sheetAt)
}
