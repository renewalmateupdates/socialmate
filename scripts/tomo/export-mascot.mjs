// Refreshes the mascot folder's images from the current drawing.
//   node scripts/tomo/export-mascot.mjs "<mascot folder>"
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'
import { tomoSvg, EXPRESSIONS } from './tomo.mjs'

const out = process.argv[2]
if (!out) throw new Error('Pass the mascot folder.')
const png = (dir, name, opts) => {
  mkdirSync(join(out, dir), { recursive: true })
  return sharp(Buffer.from(tomoSvg({ size: 1024, ...opts }))).png({ compressionLevel: 9 }).toFile(join(out, dir, `${name}.png`))
}
const talking = ['idle', 'idle-blink', 'talk', 'talk-blink']
mkdirSync(join(out, '5 SVG (any size)'), { recursive: true })
for (const e of Object.keys(EXPRESSIONS)) {
  await png(talking.includes(e) ? '1 Talking avatar' : '2 Expressions', `tomo-${e}`, { expression: e })
  await png('3 Stickers', `tomo-${e}-sticker`, { expression: e, sticker: true })
  writeFileSync(join(out, '5 SVG (any size)', `tomo-${e}.svg`), tomoSvg({ expression: e, size: 1024 }))
}
for (const gear of ['neck', 'bandana']) for (const e of ['idle', 'talk']) await png('4 Outfits', `tomo-${gear}-${e}`, { expression: e, gear })
const face = await sharp(Buffer.from(tomoSvg({ expression: 'happy', size: 860 }))).png().toBuffer()
mkdirSync(join(out, '6 Profile pictures'), { recursive: true })
await sharp({ create: { width: 1024, height: 1024, channels: 4, background: '#D9C8FA' } })
  .composite([{ input: face, left: 82, top: 90 }]).png().toFile(join(out, '6 Profile pictures', 'tomo-avatar-lavender.png'))
console.log('mascot folder refreshed')
