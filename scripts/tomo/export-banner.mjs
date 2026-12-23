// Tomo's channel banner, 2560 x 1440 (YouTube's size).
//   node scripts/tomo/export-banner.mjs "<folder>"
// Phones only show the middle 1546 x 423, so everything that matters is there.
import { join } from 'node:path'
import sharp from 'sharp'
import { tomoSvg } from './tomo.mjs'

const out = process.argv[2]
if (!out) throw new Error('Pass the target folder.')
const inner = (svg) => svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')
const FONT = "'Arial Black', 'Segoe UI Black', Arial, sans-serif"
const fox = (expression, x, y, size, id, opts = {}) =>
  `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 512 512">${inner(tomoSvg({ expression, idPrefix: id, ...opts }))}</svg>`
const dots = Array.from({ length: 17 }, (_, r) => Array.from({ length: 29 }, (_, c) =>
  `<circle cx="${c * 92 + (r % 2) * 46}" cy="${r * 90}" r="5" fill="#EAC020" opacity="0.13"/>`).join('')).join('')
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="2560" height="1440" viewBox="0 0 2560 1440">
<rect width="2560" height="1440" fill="#0D0B0A"/>${dots}
<rect y="500" width="2560" height="440" fill="#EAC020"/>
<rect y="488" width="2560" height="12" fill="#FFF4E3"/><rect y="940" width="2560" height="12" fill="#FFF4E3"/>
${fox('excited', 535, 508, 424, 'a-')}
<text x="985" y="712" font-family="${FONT}" font-size="104" font-weight="900" fill="#0D0B0A">Tomo the Fox</text>
<text x="990" y="794" font-family="${FONT}" font-size="43" font-weight="900" fill="#0D0B0A">Real stories from building an app</text>
<text x="990" y="856" font-family="'Segoe UI', Arial, sans-serif" font-size="38" font-weight="600" fill="#2B1A10">What broke, what worked, what it cost</text>
${fox('sleepy', 90, 512, 400, 'b-', { gear: 'none', prop: 'laptop' })}
${fox('love', 2070, 512, 400, 'c-', { gear: 'none' })}
</svg>`
await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile(join(out, 'tomo-youtube-banner.png'))
console.log('banner drawn')
