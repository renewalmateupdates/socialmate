// Tomo, the SocialMate mascot: a chibi kitsune (fox). She's a girl (Joshua, Dec 22, 2026):
// a bow by one ear and full lashes in every expression. Everything she wears or holds is
// pink and pastel (Joshua, Dec 23, 2026); gold stays in her eyes and around her.
// tomoSvg({ expression, size, sticker, gear }) returns one standalone SVG string.
// tomoParts() returns { defs, body } for nesting several in one sheet.
// gear: 'headset' (streamer headset with mic), 'neck' (headphones round the neck), 'bandana', 'none'.
// prop: 'none', 'laptop', 'phone' (recording), or 'desk' (a wider gaming-desk scene).
// Copied into the repo for PR 1000; scripts/tomo/export-web.mjs writes public/tomo/.
// No dependencies; the build scripts render PNGs with sharp.

export const C = {
  line: '#2B1A10',
  fur: '#EFA12D',
  furShade: '#D7831B',
  furDeep: '#B9651A',
  cream: '#FFF4E3',
  creamShade: '#F0D8B4',
  dark: '#26211D',
  darkHi: '#4E443D',
  innerEar: '#FFD3C2',
  blush: '#FF8A9B',
  blushLine: '#EE5F77',
  irisTop: '#2B1A10',
  irisMid: '#6A3A12',
  irisLow: '#D9A219',
  irisBot: '#EAC020',
  pupil: '#170C05',
  mouth: '#5E1F1C',
  tongue: '#FF8A9B',
  gold: '#EAC020',
  goldDeep: '#D4A017',
  pink: '#FFA3C7',
  pinkDeep: '#F0719F',
  pinkPale: '#FFE1EC',
  lilac: '#CDB8F7',
  lilacDeep: '#A98BE6',
  mint: '#B4EAD6',
  sky: '#B5DCFF',
  butter: '#FFE7A0',
}

export const EXPRESSIONS = {
  idle: { eyes: 'open', mouth: 'closed', label: 'Idle' },
  'idle-blink': { eyes: 'blink', mouth: 'closed', label: 'Idle, blink' },
  talk: { eyes: 'open', mouth: 'open', label: 'Talking' },
  'talk-blink': { eyes: 'blink', mouth: 'open', label: 'Talking, blink' },
  happy: { eyes: 'happy', mouth: 'smile', label: 'Happy' },
  wink: { eyes: 'wink', mouth: 'smile', label: 'Wink' },
  surprised: { eyes: 'surprised', mouth: 'o', label: 'Surprised' },
  smug: { eyes: 'smug', mouth: 'smirk', label: 'Smug' },
  // Added for PR 1000 (Dec 19, 2026). `extra` draws something around the head.
  sleepy: { eyes: 'blink', mouth: 'closed', label: 'Sleepy', extra: 'zzz' },
  thinking: { eyes: 'side', mouth: 'smirk', label: 'Thinking', extra: 'question' },
  excited: { eyes: 'sparkle', mouth: 'smile', label: 'Excited', extra: 'sparkles' },
  love: { eyes: 'heart', mouth: 'smile', label: 'Love', extra: 'hearts' },
  proud: { eyes: 'happy', mouth: 'closed', label: 'Proud', extra: 'sparkles' },
  celebrating: { eyes: 'happy', mouth: 'smile', label: 'Celebrating', extra: 'confetti' },
  confused: { eyes: 'open', mouth: 'wobble', label: 'Confused', extra: 'sweat' },
}

// [left eye, right eye]
const EYE_KINDS = {
  open: ['open', 'open'],
  blink: ['blink', 'blink'],
  happy: ['happy', 'happy'],
  wink: ['happy', 'open'],
  surprised: ['surprised', 'surprised'],
  smug: ['smug', 'smug'],
  side: ['side', 'side'],
  sparkle: ['sparkle', 'sparkle'],
  heart: ['heart', 'heart'],
}

const HEAD = 'M 256 92 C 338 92 398 136 410 208 C 416 242 428 268 446 288 C 420 292 406 290 398 296 C 408 308 412 320 410 332 C 370 344 318 356 256 356 C 194 356 142 344 102 332 C 100 320 104 308 114 296 C 106 290 92 292 66 288 C 84 268 96 242 102 208 C 114 136 174 92 256 92 Z'
const EAR = 'M 112 214 C 96 150 88 84 104 30 Q 108 22 116 26 C 160 48 204 82 232 122 Z'
const EAR_INNER = 'M 132 196 C 120 150 114 100 122 60 C 154 78 184 102 206 132 Z'
const EAR_TIP = 'M 40 0 L 240 0 L 240 24 Q 168 50 128 70 Q 98 86 40 116 Z'
const TUFT = 'M 228 104 C 226 70 244 46 274 36 C 262 56 262 80 272 102 Z'
const MASK = 'M 40 290 L 66 288 C 104 270 136 262 170 268 C 204 274 234 262 256 240 C 278 262 308 274 342 268 C 376 262 408 270 446 288 L 472 290 L 472 400 L 40 400 Z'
const BODY = 'M 166 490 C 158 430 182 360 256 352 C 330 360 354 430 346 490 C 300 502 212 502 166 490 Z'
const BELLY = 'M 200 380 C 214 362 236 356 256 356 C 276 356 298 362 312 380 C 318 428 298 474 256 478 C 214 474 194 428 200 380 Z'
const TAIL = 'M 318 472 C 380 490 452 464 470 398 C 484 346 466 298 432 272 C 440 306 436 342 412 368 C 386 396 350 412 318 420 Z'
const TAIL_TIP = 'M 400 230 L 512 230 L 512 350 Q 474 352 448 334 Q 424 318 410 292 Z'
const OPEN_MOUTH = 'M 236 292 Q 246 302 256 294 Q 266 302 276 292 Q 279 332 256 336 Q 233 332 236 292 Z'
const SMILE_MOUTH = 'M 228 290 Q 242 300 256 292 Q 270 300 284 290 Q 282 332 256 336 Q 230 332 228 290 Z'
const BAND = 'M 92 214 C 88 122 162 82 256 82 C 350 82 424 122 420 214'
const BOOM = 'M 104 250 C 112 294 150 318 194 316'
const NECKBAND = 'M 184 350 C 214 366 298 366 328 350 L 334 370 C 300 390 212 390 178 370 Z'
const BIB = 'M 196 370 C 230 384 282 384 316 370 C 304 398 282 420 256 436 C 230 420 208 398 196 370 Z'

const EYE_L = { cx: 184, cy: 224 }
const EYE_R = { cx: 328, cy: 224 }

const r1 = (v) => Math.round(v * 10) / 10
const LINE = `stroke="${C.line}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"`

// Eye-local points: +x always points to the outer corner, so one drawing serves both eyes.
function pt(cx, cy, s) {
  return (lx, ly) => `${r1(cx + s * lx)} ${r1(cy + ly)}`
}

function lidBand(P, rx, ry) {
  const a = rx + 3
  const b = rx + 7
  return `<path d="M ${P(-a, -12)} Q ${P(-a + 6, -ry - 8)} ${P(0, -ry - 9)} Q ${P(b - 8, -ry - 8)} ${P(b, -10)} Q ${P(b - 8, -ry + 2)} ${P(0, -ry)} Q ${P(-a + 8, -ry + 2)} ${P(-a, -12)} Z" fill="${C.line}"/>
<path d="M ${P(b - 5, -20)} L ${P(b + 11, -30)} L ${P(b + 1, -11)} Z" fill="${C.line}" stroke="${C.line}" stroke-width="2" stroke-linejoin="round"/>
${lashes(P, [[b - 13, -ry + 13, b - 5, -ry - 4], [b - 6, -ry + 21, b + 8, -ry + 7]])}`
}

// Tapered lashes, each [root x, root y, tip x, tip y] in eye-local points.
function lashes(P, list) {
  return list.map(([x, y, tx, ty]) => `<path d="M ${P(x - 5, y - 1)} Q ${P(x + 1, y - 9)} ${P(tx, ty)} Q ${P(x + 6, y - 3)} ${P(x + 4, y + 6)} Z" fill="${C.line}" stroke="${C.line}" stroke-width="2" stroke-linejoin="round"/>`).join('')
}

function iris(id, cx, cy, rx, ry, pupil, pupilDy = -3) {
  return `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#${id}iris)"/>
<ellipse cx="${cx}" cy="${cy + pupilDy}" rx="${pupil[0]}" ry="${pupil[1]}" fill="${C.pupil}"/>`
}

function highlights(cx, cy, big = 11) {
  return `<ellipse cx="${cx + 12}" cy="${cy - 16}" rx="${big}" ry="${r1(big * 1.2)}" fill="#fff"/>
<circle cx="${cx - 13}" cy="${cy + 16}" r="5.5" fill="#fff"/>
<circle cx="${cx + 14}" cy="${cy + 15}" r="2.8" fill="#fff" opacity="0.85"/>`
}

function lidClip(id, side) {
  const { cx, cy } = side < 0 ? EYE_L : EYE_R
  const P = pt(cx, cy, side)
  return `<clipPath id="${id}lid${side < 0 ? 'L' : 'R'}"><path d="M ${P(-42, -1)} Q ${P(0, -16)} ${P(48, -5)} L ${P(48, 52)} L ${P(-42, 52)} Z"/></clipPath>`
}

function eye(id, kind, side) {
  const { cx, cy } = side < 0 ? EYE_L : EYE_R
  const P = pt(cx, cy, side)
  if (kind === 'happy') {
    return `<path d="M ${P(-32, 12)} Q ${P(0, -32)} ${P(33, 12)}" fill="none" stroke="${C.line}" stroke-width="8.5" stroke-linecap="round"/>
<path d="M ${P(24, -3)} L ${P(38, -13)} M ${P(31, 7)} L ${P(47, 1)}" fill="none" stroke="${C.line}" stroke-width="5.5" stroke-linecap="round"/>`
  }
  if (kind === 'blink') {
    return `<path d="M ${P(-34, 0)} Q ${P(0, 24)} ${P(36, -2)}" fill="none" stroke="${C.line}" stroke-width="7.5" stroke-linecap="round"/>
<path d="M ${P(34, -1)} L ${P(48, 2)} M ${P(25, 7)} L ${P(38, 16)} M ${P(12, 11)} L ${P(20, 23)}" fill="none" stroke="${C.line}" stroke-width="5" stroke-linecap="round"/>`
  }
  if (kind === 'smug') {
    const clip = `${id}lid${side < 0 ? 'L' : 'R'}`
    return `<g clip-path="url(#${clip})">${iris(id, cx, cy, 33, 42, [16, 20], 7)}
<circle cx="${cx + 11}" cy="${cy + 4}" r="6.5" fill="#fff"/><circle cx="${cx - 11}" cy="${cy + 22}" r="3.8" fill="#fff"/>
<ellipse cx="${cx}" cy="${cy}" rx="33" ry="42" fill="none" stroke="${C.line}" stroke-width="3"/></g>
<path d="M ${P(-37, -2)} Q ${P(0, -17)} ${P(42, -6)}" fill="none" stroke="${C.line}" stroke-width="8.5" stroke-linecap="round"/>
<path d="M ${P(40, -7)} L ${P(53, -17)} M ${P(28, -11)} L ${P(38, -24)}" fill="none" stroke="${C.line}" stroke-width="5.5" stroke-linecap="round"/>`
  }
  if (kind === 'heart') {
    const h = `M ${cx} ${cy + 26} C ${cx - 44} ${cy - 2} ${cx - 30} ${cy - 40} ${cx} ${cy - 18} C ${cx + 30} ${cy - 40} ${cx + 44} ${cy - 2} ${cx} ${cy + 26} Z`
    return `<path d="${h}" fill="#F0475E" stroke="${C.line}" stroke-width="5" stroke-linejoin="round"/>
<ellipse cx="${cx - 13}" cy="${cy - 14}" rx="7" ry="5" fill="#fff" opacity="0.85"/>`
  }
  if (kind === 'side') {
    // Looking up and to the right, as if thinking.
    return `${iris(id, cx, cy, 33, 42, [14, 19], 0).replace(`cx="${cx}" cy="${cy}" rx="14"`, `cx="${cx + 12}" cy="${cy - 14}" rx="14"`)}
<ellipse cx="${cx}" cy="${cy}" rx="33" ry="42" fill="none" stroke="${C.line}" stroke-width="3"/>
${lidBand(P, 33, 42)}
<ellipse cx="${cx + 18}" cy="${cy - 24}" rx="7" ry="8.5" fill="#fff"/><circle cx="${cx - 8}" cy="${cy + 14}" r="4" fill="#fff"/>`
  }
  if (kind === 'sparkle') {
    const star = (x, y, r) => `<path d="M ${x} ${y - r} Q ${x + r * 0.22} ${y - r * 0.22} ${x + r} ${y} Q ${x + r * 0.22} ${y + r * 0.22} ${x} ${y + r} Q ${x - r * 0.22} ${y + r * 0.22} ${x - r} ${y} Q ${x - r * 0.22} ${y - r * 0.22} ${x} ${y - r} Z" fill="#fff"/>`
    return `${iris(id, cx, cy, 34, 43, [15, 20])}
<ellipse cx="${cx}" cy="${cy}" rx="34" ry="43" fill="none" stroke="${C.line}" stroke-width="3"/>
${lidBand(P, 34, 43)}
${star(cx + 10, cy - 12, 17)}${star(cx - 13, cy + 17, 7)}`
  }
  const surprised = kind === 'surprised'
  const rx = surprised ? 35 : 33
  const ry = surprised ? 45 : 42
  return `${iris(id, cx, cy, rx, ry, surprised ? [9, 13] : [16, 22])}
<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="${C.line}" stroke-width="3"/>
${lidBand(P, rx, ry)}
${highlights(cx, cy, surprised ? 9 : 11)}`
}

const NOSE_LINE = `<path d="M 256 285 L 256 292" stroke="${C.line}" stroke-width="5" stroke-linecap="round"/>`

function mouth(id, kind) {
  const stroke = `stroke="${C.line}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"`
  if (kind === 'closed') return `${NOSE_LINE}<path d="M 235 290 Q 246 304 256 292 Q 266 304 277 290" fill="none" ${stroke}/>`
  if (kind === 'o') return `${NOSE_LINE}<ellipse cx="256" cy="306" rx="11" ry="14" fill="${C.mouth}" ${stroke}/>`
  if (kind === 'wobble') return `${NOSE_LINE}<path d="M 234 302 Q 240 294 246 302 Q 252 310 258 302 Q 264 294 270 302 Q 274 307 278 302" fill="none" ${stroke}/>`
  if (kind === 'smirk') return `${NOSE_LINE}<path d="M 236 294 Q 247 304 256 292 Q 270 299 283 283" fill="none" ${stroke}/>`
  const smile = kind === 'smile'
  const d = smile ? SMILE_MOUTH : OPEN_MOUTH
  return `<path d="${d}" fill="${C.mouth}"/>
<g clip-path="url(#${id}mouth)"><ellipse cx="256" cy="333" rx="${smile ? 17 : 15}" ry="12" fill="${C.tongue}"/></g>
<path d="${smile ? 'M 240 295 L 250 297 L 245 306 Z' : 'M 241 296 L 251 297.5 L 246 306 Z'}" fill="#fff" stroke="${C.line}" stroke-width="1.5" stroke-linejoin="round"/>
<path d="${d}" fill="none" ${stroke}/>
${NOSE_LINE}`
}

const NOSE = `<path d="M 243 270 Q 256 262 269 270 Q 266 282 256 286 Q 246 282 243 270 Z" fill="${C.line}" stroke="${C.line}" stroke-width="2" stroke-linejoin="round"/>
<ellipse cx="251" cy="269" rx="4" ry="2.2" fill="#fff" opacity="0.75"/>`

function blush() {
  return [134, 378].map((x) => `<ellipse cx="${x}" cy="282" rx="22" ry="11" fill="${C.blush}" opacity="0.55"/>
<path d="M ${x - 11} 278 l -4 9 M ${x} 278 l -4 9 M ${x + 11} 278 l -4 9" stroke="${C.blushLine}" stroke-width="2.5" stroke-linecap="round" opacity="0.8"/>`).join('')
}

function ear(id) {
  return `<path d="${EAR}" fill="${C.fur}"/>
<path d="${EAR_INNER}" fill="${C.innerEar}"/>
<g clip-path="url(#${id}ear)"><path d="${EAR_TIP}" fill="${C.dark}"/></g>
<path d="${EAR}" fill="none" ${LINE}/>`
}

function tail(id) {
  return `<g clip-path="url(#${id}tail)">
<path d="${TAIL}" fill="${C.furShade}"/>
<path d="${TAIL}" fill="${C.fur}" transform="translate(-10 -8)"/>
<path d="${TAIL_TIP}" fill="${C.cream}"/>
</g>
<path d="M 352 452 Q 404 440 438 396" fill="none" stroke="${C.furDeep}" stroke-width="4" stroke-linecap="round" opacity="0.55"/>
<path d="${TAIL}" fill="none" ${LINE}/>`
}

function body(id) {
  return `<g clip-path="url(#${id}body)">
<path d="${BODY}" fill="${C.furShade}"/>
<path d="${BODY}" fill="${C.fur}" transform="translate(-12 -6)"/>
<path d="${BELLY}" fill="${C.creamShade}"/>
<path d="${BELLY}" fill="${C.cream}" transform="translate(-6 -6)"/>
<ellipse cx="256" cy="360" rx="96" ry="26" fill="${C.furDeep}" opacity="0.35"/>
</g>
<path d="${BODY}" fill="none" ${LINE}/>`
}

function paws() {
  return [218, 294].map((x) => `<ellipse cx="${x}" cy="488" rx="27" ry="15" fill="${C.dark}" stroke="${C.line}" stroke-width="5"/>
<path d="M ${x - 8} 483 L ${x - 8} 494 M ${x + 8} 483 L ${x + 8} 494" stroke="${C.darkHi}" stroke-width="3" stroke-linecap="round"/>`).join('')
}

// The heart on her ear cups and bandana.
function heart(x, y, k) {
  return `<path d="M ${x} ${r1(y + 18 * k)} C ${r1(x - 30 * k)} ${y} ${r1(x - 20 * k)} ${r1(y - 26 * k)} ${x} ${r1(y - 12 * k)} C ${r1(x + 20 * k)} ${r1(y - 26 * k)} ${r1(x + 30 * k)} ${y} ${x} ${r1(y + 18 * k)} Z" fill="${C.pinkDeep}"/>`
}

function cup(x, y, rx, ry) {
  return `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${C.pink}" stroke="${C.line}" stroke-width="5"/>
<ellipse cx="${x}" cy="${y}" rx="${rx - 9}" ry="${ry - 10}" fill="${C.pinkPale}" stroke="#fff" stroke-width="5"/>
${heart(x, y + 1, 0.62)}
<path d="M ${x - rx + 9} ${y - ry + 14} Q ${x - rx + 16} ${y - ry + 4} ${x} ${y - ry + 3}" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity="0.75"/>`
}

function neckphones() {
  return cup(184, 384, 28, 32) + cup(328, 384, 28, 32)
}

function headset() {
  return `<path d="${BAND}" fill="none" stroke="${C.line}" stroke-width="20" stroke-linecap="round"/>
<path d="${BAND}" fill="none" stroke="${C.pink}" stroke-width="12" stroke-linecap="round"/>
<path d="${BAND}" fill="none" stroke="${C.pinkPale}" stroke-width="3" stroke-linecap="round" opacity="0.9"/>
<path d="${BOOM}" fill="none" stroke="${C.line}" stroke-width="11" stroke-linecap="round"/>
<path d="${BOOM}" fill="none" stroke="${C.pink}" stroke-width="5" stroke-linecap="round"/>
<ellipse cx="203" cy="315" rx="13" ry="9.5" fill="${C.pink}" stroke="${C.line}" stroke-width="4"/>
<ellipse cx="206" cy="314" rx="5" ry="4" fill="${C.pinkPale}"/>
${cup(94, 222, 25, 37)}
${cup(418, 222, 25, 37)}`
}

function bandana() {
  return `<path d="${BIB}" fill="${C.lilac}" stroke="${C.line}" stroke-width="5" stroke-linejoin="round"/>
<path d="${BIB}" fill="none" stroke="#fff" stroke-width="3" transform="translate(256 392) scale(0.82) translate(-256 -392)"/>
${heart(256, 398, 0.8)}
<path d="${NECKBAND}" fill="${C.lilac}" stroke="${C.line}" stroke-width="5" stroke-linejoin="round"/>
<path d="M 186 360 C 216 376 296 376 326 360" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`
}

// Her bow, at the base of the ear on the viewer's left. Drawn over the headset band.
const BOW_LOOP = 'M 0 0 C -14 -34 -52 -42 -62 -26 C -68 -10 -68 12 -60 26 C -48 40 -14 30 0 0 Z'
const BOW_TAIL = 'M -4 8 C -14 26 -24 38 -36 50 L -18 48 L -10 62 C 0 44 6 26 6 10 Z'
const BOW_AT = 'translate(148 98) rotate(-24) scale(0.92)'
function bow() {
  const ink = `stroke="${C.line}" stroke-width="6.5" stroke-linejoin="round" stroke-linecap="round"`
  const half = `<path d="${BOW_TAIL}" fill="${C.pinkDeep}" ${ink}/><path d="${BOW_LOOP}" fill="${C.pink}" ${ink}/>
<path d="M -14 -4 C -26 -12 -38 -14 -48 -12 M -14 6 C -26 10 -36 14 -44 16" fill="none" stroke="${C.pinkDeep}" stroke-width="5" stroke-linecap="round"/>
<path d="M -50 -25 C -42 -30 -34 -28 -27 -23" fill="none" stroke="#FFF0F6" stroke-width="5" stroke-linecap="round"/>`
  return `<g transform="${BOW_AT}">${half}<g transform="scale(-1 1)">${half}</g>
<rect x="-13" y="-15" width="26" height="30" rx="11" fill="${C.pink}" ${ink}/><path d="M -5 -7 L 4 -8" stroke="#FFF0F6" stroke-width="4.5" stroke-linecap="round"/></g>`
}

function stickerBack(gear) {
  const s = 'fill="#fff" stroke="#fff" stroke-width="24" stroke-linejoin="round" stroke-linecap="round"'
  let extra = ''
  if (gear === 'headset') {
    extra = `<path d="${BAND}" fill="none" stroke="#fff" stroke-width="46" stroke-linecap="round"/>
<ellipse cx="94" cy="222" rx="25" ry="37" ${s}/><ellipse cx="418" cy="222" rx="25" ry="37" ${s}/>`
  }
  if (gear === 'bandana') extra = `<path d="${NECKBAND}" ${s}/>`
  return `<path d="${TAIL}" ${s}/><path d="${BODY}" ${s}/>
<ellipse cx="218" cy="488" rx="27" ry="15" ${s}/><ellipse cx="294" cy="488" rx="27" ry="15" ${s}/>
<path d="${EAR}" ${s}/><path d="${EAR}" ${s} transform="matrix(-1 0 0 1 512 0)"/>
<path d="${TUFT}" ${s}/><path d="${HEAD}" ${s}/>${extra}
<g transform="${BOW_AT}">${[1, -1].map((k) => `<g transform="scale(${k} 1)"><path d="${BOW_LOOP}" ${s}/><path d="${BOW_TAIL}" ${s}/></g>`).join('')}</g>`
}

function head(id) {
  return `<g clip-path="url(#${id}head)">
<path d="${HEAD}" fill="${C.furShade}"/>
<path d="${HEAD}" fill="${C.fur}" transform="translate(-14 -12)"/>
<g clip-path="url(#${id}mask)">
<path d="${HEAD}" fill="${C.creamShade}"/>
<path d="${HEAD}" fill="${C.cream}" transform="translate(-14 -14)"/>
</g>
</g>
${blush()}
<path d="${HEAD}" fill="none" ${LINE}/>`
}


// Around-the-head extras for the new expressions. Head space: x 40..472, y 0..360.
function extra(kind, onDark) {
  const loose = onDark ? C.cream : C.line // lines with no fill behind them
  const ink = `stroke="${C.line}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"`
  if (kind === 'zzz') {
    const z = (x, y, k) => `<path d="M ${x} ${y} h ${22 * k} l ${-22 * k} ${24 * k} h ${22 * k}" fill="none" stroke="${loose}" stroke-width="${6 * k}" stroke-linecap="round" stroke-linejoin="round"/>`
    return z(436, 76, 0.9) + z(466, 40, 0.7) + z(488, 12, 0.5)
  }
  if (kind === 'question') {
    return `<path d="M 432 52 C 432 22 486 22 486 52 C 486 74 460 76 460 98" fill="none" stroke="${C.line}" stroke-width="14" stroke-linecap="round"/>
<path d="M 432 52 C 432 22 486 22 486 52 C 486 74 460 76 460 98" fill="none" stroke="${C.gold}" stroke-width="7" stroke-linecap="round"/>
<circle cx="460" cy="124" r="9" fill="${C.gold}" ${ink}/>`
  }
  if (kind === 'sparkles') {
    const sp = (x, y, r, f) => `<path d="M ${x} ${y - r} Q ${x + r * 0.25} ${y - r * 0.25} ${x + r} ${y} Q ${x + r * 0.25} ${y + r * 0.25} ${x} ${y + r} Q ${x - r * 0.25} ${y + r * 0.25} ${x - r} ${y} Q ${x - r * 0.25} ${y - r * 0.25} ${x} ${y - r} Z" fill="${f}" ${ink}/>`
    return sp(52, 120, 22, C.gold) + sp(462, 92, 26, C.gold) + sp(488, 170, 13, '#fff')
  }
  if (kind === 'hearts') {
    const h = (x, y, k) => `<path d="M ${x} ${y + 18 * k} C ${x - 30 * k} ${y} ${x - 20 * k} ${y - 26 * k} ${x} ${y - 12 * k} C ${x + 20 * k} ${y - 26 * k} ${x + 30 * k} ${y} ${x} ${y + 18 * k} Z" fill="#F0475E" ${ink}/>`
    return h(456, 80, 1.1) + h(60, 110, 0.8) + h(486, 160, 0.6)
  }
  if (kind === 'confetti') {
    const bits = [[60, 70, '#F0475E', 20], [110, 24, C.gold, -30], [400, 30, '#4FB3FF', 40], [462, 84, C.gold, 10], [36, 150, '#4FB3FF', -15], [480, 150, '#7BD86A', 25], [150, 6, '#7BD86A', 60], [360, 4, '#F0475E', -40]]
    return bits.map(([x, y, f, r]) => `<rect x="${x - 9}" y="${y - 5}" width="18" height="10" rx="3" fill="${f}" stroke="${C.line}" stroke-width="3" transform="rotate(${r} ${x} ${y})"/>`).join('')
  }
  if (kind === 'sweat') {
    return `<path d="M 440 120 C 452 140 460 152 460 162 C 460 174 450 180 440 180 C 430 180 420 174 420 162 C 420 152 428 140 440 120 Z" fill="#9AD7FF" ${ink}/>
<ellipse cx="434" cy="160" rx="4" ry="7" fill="#fff" opacity="0.8"/>`
  }
  return ''
}

// Props drawn in front of the body. A prop covers the paws, so it sits last.
function prop(kind, onDark) {
  const ink = `stroke="${C.line}" stroke-width="6" stroke-linejoin="round"`
  if (kind === 'laptop') {
    return `<path d="M 128 360 L 384 360 L 368 456 L 144 456 Z" fill="${C.lilac}" ${ink}/>
<path d="M 144 372 L 368 372 L 356 444 L 156 444 Z" fill="${C.lilacDeep}" opacity="0.35"/>
${heart(256, 410, 1.1)}
<path d="M 96 456 L 416 456 L 430 486 Q 432 494 422 494 L 90 494 Q 80 494 82 486 Z" fill="#F3ECFF" ${ink}/>
<path d="M 224 466 L 288 466" stroke="${C.lilacDeep}" stroke-width="5" stroke-linecap="round"/>
<path d="M 150 340 C 140 360 150 372 170 370" fill="${C.fur}" ${ink}/><path d="M 362 340 C 372 360 362 372 342 370" fill="${C.fur}" ${ink}/>`
  }
  if (kind === 'phone') {
    return `<g transform="rotate(-8 330 420)">
<rect x="292" y="350" width="88" height="148" rx="16" fill="${C.pink}" ${ink}/>
<rect x="302" y="364" width="68" height="112" rx="8" fill="#FFF7FB"/>
<circle cx="336" cy="420" r="16" fill="#F0475E" stroke="#fff" stroke-width="4"/>
<path d="M 282 430 C 270 450 280 470 300 466" fill="${C.fur}" ${ink}/>
</g>
<g><circle cx="430" cy="350" r="9" fill="#F0475E"/><text x="446" y="357" font-family="Arial, sans-serif" font-size="22" font-weight="700" fill="${onDark ? C.cream : C.line}">REC</text></g>`
  }
  return ''
}

// The gaming desk is a scene, not a prop: Tomo sits behind a desk with a
// monitor, keyboard and RGB glow. Drawn on a wider 768x512 canvas.
function deskBack() {
  return `<rect x="476" y="170" width="270" height="176" rx="14" fill="${C.pinkPale}" stroke="${C.line}" stroke-width="7"/>
<rect x="490" y="184" width="242" height="148" rx="6" fill="url(#deskscreen)"/>
${heart(611, 258, 2.2)}
<path d="M 590 346 L 632 346 L 646 396 L 576 396 Z" fill="${C.pink}" stroke="${C.line}" stroke-width="6" stroke-linejoin="round"/>`
}
function deskFront() {
  return `<rect x="0" y="420" width="768" height="92" fill="#FFF4F9" stroke="${C.line}" stroke-width="7"/>
<rect x="0" y="420" width="768" height="10" fill="url(#rgb)"/>
<rect x="420" y="392" width="230" height="34" rx="8" fill="${C.lilac}" stroke="${C.line}" stroke-width="6"/>
${Array.from({ length: 9 }, (_, i) => `<rect x="${432 + i * 24}" y="400" width="18" height="8" rx="2" fill="#fff" opacity="0.9"/>`).join('')}
<path d="M 200 402 C 186 420 196 436 218 432" fill="${C.fur}" stroke="${C.line}" stroke-width="6" stroke-linejoin="round"/>
<path d="M 330 402 C 344 420 334 436 312 432" fill="${C.fur}" stroke="${C.line}" stroke-width="6" stroke-linejoin="round"/>`
}

export function tomoParts({ expression = 'idle', sticker = false, gear = 'headset', prop: propKind = 'none', onDark = false, idPrefix } = {}) {
  const ex = EXPRESSIONS[expression]
  if (!ex) throw new Error(`Unknown expression: ${expression}`)
  const id = idPrefix ?? `tomo-${expression}-${gear}-${propKind}${sticker ? '-st' : ''}-`
  const openMouth = ex.mouth === 'open' || ex.mouth === 'smile'
  const defs = `<defs>
<linearGradient id="${id}iris" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="${C.irisTop}"/><stop offset="0.5" stop-color="${C.irisMid}"/><stop offset="0.86" stop-color="${C.irisLow}"/><stop offset="1" stop-color="${C.irisBot}"/>
</linearGradient>
<clipPath id="${id}head"><path d="${HEAD}"/></clipPath>
<clipPath id="${id}mask"><path d="${MASK}"/></clipPath>
<clipPath id="${id}ear"><path d="${EAR}"/></clipPath>
<clipPath id="${id}body"><path d="${BODY}"/></clipPath>
<clipPath id="${id}tail"><path d="${TAIL}"/></clipPath>
${openMouth ? `<clipPath id="${id}mouth"><path d="${ex.mouth === 'smile' ? SMILE_MOUTH : OPEN_MOUTH}"/></clipPath>` : ''}
${ex.eyes === 'smug' ? lidClip(id, -1) + lidClip(id, 1) : ''}
</defs>`
  const [left, right] = EYE_KINDS[ex.eyes]
  const art = `<g transform="translate(256 256) scale(0.94) translate(-256 -262)">
${sticker ? stickerBack(gear) : ''}
${tail(id)}
${body(id)}
${paws()}
${gear === 'neck' ? neckphones() : ''}
${gear === 'bandana' ? bandana() : ''}
${ear(id)}
<g transform="matrix(-1 0 0 1 512 0)">${ear(id)}</g>
<path d="${TUFT}" fill="${C.fur}"/><path d="${TUFT}" fill="none" ${LINE}/>
${head(id)}
${gear === 'headset' ? headset() : ''}
${bow()}
${eye(id, left, -1)}
${eye(id, right, 1)}
${NOSE}
${mouth(id, ex.mouth)}
${ex.extra ? extra(ex.extra, onDark) : ''}
${prop(propKind, onDark)}
</g>`
  return { defs, body: art }
}

export function tomoSvg({ expression = 'idle', size = 512, sticker = false, gear = 'headset', prop = 'none', onDark = false, idPrefix } = {}) {
  const label = `Tomo, the SocialMate mascot: ${EXPRESSIONS[expression].label}`
  if (prop === 'desk') {
    // Wider scene: Tomo at a gaming desk. The fox is drawn at 0.78 scale on the left.
    const { defs, body: art } = tomoParts({ expression, sticker: false, gear, onDark, idPrefix })
    const w = Math.round(size * 1.5)
    const extraDefs = `<defs>
<linearGradient id="rgb" x1="0" x2="1"><stop offset="0" stop-color="${C.pink}"/><stop offset="0.33" stop-color="${C.lilac}"/><stop offset="0.66" stop-color="${C.sky}"/><stop offset="1" stop-color="${C.mint}"/></linearGradient>
<linearGradient id="deskscreen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${C.lilac}"/><stop offset="1" stop-color="${C.sky}"/></linearGradient>
</defs>`
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${size}" viewBox="0 0 768 512" role="img" aria-label="${label}, at a gaming desk">${extraDefs}${defs}
${deskBack()}
<g transform="translate(60 24) scale(0.82)">${art}</g>
${deskFront()}
</svg>`
  }
  const { defs, body: art } = tomoParts({ expression, sticker, gear, prop, onDark, idPrefix })
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512" role="img" aria-label="${label}">${defs}${art}</svg>`
}
