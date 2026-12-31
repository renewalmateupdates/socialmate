/**
 * Turns the settings exported from Vercel into the two files a move needs.
 *
 *   node server/check/settings.mjs <folder>/vercel.env
 *
 * Vercel never gives back a setting marked Secret: the export holds a stand-in,
 * which would pass for a real key until something failed. So those live in
 * locked.env in the same folder, one NAME=value line each, copied from the
 * service each belongs to, and what the export says about them is ignored.
 *
 * Writes run.env (every setting, for the host) and build.env (the ones that end
 * up in the pages, for a host that doesn't build by itself) beside them. Prints
 * names, never a value. The folder has to be outside this project, which is public.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const project = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
/** Set by the host itself, and wrong anywhere else. */
const HOST_ONLY = /^(VERCEL|TURBO|NX)(_|$)|^(NODE_ENV|PORT|SELF_HOSTED)$/
/** What a build may read: only what every visitor can see. */
const FOR_BUILD = /^NEXT_PUBLIC_/

export function readSettings(text) {
  const out = new Map()
  for (const line of text.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const found = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/.exec(line)
    if (!found || HOST_ONLY.test(found[1])) continue
    const quoted = /^(["'])(.*)\1$/.exec(found[2])
    // The export writes a stray line break at the end of a value as \n.
    const value = quoted ? (quoted[1] === '"' ? quoted[2].replace(/\\r|\\n/g, '\n').replace(/\\"/g, '"') : quoted[2]) : found[2]
    out.set(found[1], value.trim())
  }
  return out
}

/** One NAME=value line, quoted only when the value needs it. Null when no form of it is safe to write. */
export function settingLine(name, value) {
  if (/[\r\n]/.test(value) || (value.includes("'") && value.includes('"'))) return null
  if (/^[\w./:@+=,~%*?&!^()<>[\]{}|;-]*$/.test(value)) return `${name}=${value}`
  return value.includes("'") ? `${name}="${value}"` : `${name}='${value}'`
}

/** Reads like a stand-in and not a value somebody set. */
const STAND_IN = /placeholder|redacted|sensitive|replace|^[<[{(*].*[>\]})*]$/i

export function splitSettings(exported, locked = new Map()) {
  const settings = new Map([...exported, ...locked])
  const seen = new Map()
  for (const [name, value] of settings) if (value.length >= 8) seen.set(value, [...(seen.get(value) ?? []), name])
  const run = [], build = [], empty = [], odd = [], byHand = []
  for (const [name, value] of settings) {
    if (!value) { empty.push(name); continue }
    // Two settings never share a long value, and a stand-in repeats.
    if (STAND_IN.test(value) || seen.get(value)?.length > 1) { odd.push(name); continue }
    const line = settingLine(name, value)
    if (line === null) { byHand.push(name); continue }
    run.push(line)
    if (FOR_BUILD.test(name)) build.push(`${name}=${value}`) // read as it stands, by no shell
  }
  return { run, build, empty, odd, byHand }
}

export const insideProject = path => {
  const from = relative(project, resolve(path))
  return from === '' || (!from.startsWith('..') && !isAbsolute(from))
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const file = process.argv[2]
  if (!file || !existsSync(file)) { console.error('Name the exported file: node server/check/settings.mjs <folder>/vercel.env'); process.exit(1) }
  if (insideProject(file)) { console.error('Keep that file outside this project. The project is public.'); process.exit(1) }
  const folder = dirname(resolve(file)), lockedFile = join(folder, 'locked.env')
  if (!existsSync(lockedFile)) { console.error(`Make ${lockedFile} first: one NAME= line for every setting Vercel marks Secret, with its value from the service it belongs to.`); process.exit(1) }
  const { run, build, empty, odd, byHand } = splitSettings(readSettings(readFileSync(file, 'utf8')), readSettings(readFileSync(lockedFile, 'utf8')))
  writeFileSync(join(folder, 'run.env'), run.join('\n') + '\n')
  writeFileSync(join(folder, 'build.env'), build.join('\n') + '\n')
  console.log(`${run.length} settings ready in run.env, ${build.length} of them also in build.env`)
  if (byHand.length) console.log(`\nSet by hand, they hold a line break or both kinds of quote:\n  ${byHand.join('\n  ')}`)
  if (odd.length) console.log(`\nNot a real value, by the look of it. Add each to locked.env with its value, then run this again:\n  ${odd.join('\n  ')}`)
  if (empty.length) console.log(`\nStill empty. Paste each value into locked.env, then run this again:\n  ${empty.join('\n  ')}`)
  process.exit(empty.length || odd.length || byHand.length ? 1 : 0)
}
