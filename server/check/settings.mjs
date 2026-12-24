/**
 * Turns the settings exported from Vercel into the two files a move needs, and
 * names the ones still empty: Vercel never gives back a setting marked Secret,
 * so those are copied again from the service each belongs to.
 *
 *   node server/check/settings.mjs <folder>/vercel.env
 *
 * Writes run.env (what the server reads) and build.env (what a build reads)
 * beside it. Prints names, never a value. The folder has to be outside this
 * project, which is public.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const project = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
/** Set by the host itself, and wrong anywhere else. */
const HOST_ONLY = /^(VERCEL|TURBO|NX)_|^(NODE_ENV|PORT|SELF_HOSTED)$/
/** What a build reads: the public values, which end up in the pages, and the key that fills in the blog. */
const FOR_BUILD = /^NEXT_PUBLIC_|^SUPABASE_SERVICE_ROLE_KEY$/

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

export function splitSettings(settings) {
  const run = [], build = [], empty = [], byHand = []
  for (const [name, value] of settings) {
    if (!value) { empty.push(name); continue }
    const line = settingLine(name, value)
    if (line === null) { byHand.push(name); continue }
    run.push(line)
    if (FOR_BUILD.test(name)) build.push(line)
  }
  return { run, build, empty, byHand }
}

export const insideProject = path => {
  const from = relative(project, resolve(path))
  return from === '' || (!from.startsWith('..') && !isAbsolute(from))
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const file = process.argv[2]
  if (!file || !existsSync(file)) { console.error('Name the exported file: node server/check/settings.mjs <folder>/vercel.env'); process.exit(1) }
  if (insideProject(file)) { console.error('Keep that file outside this project. The project is public.'); process.exit(1) }
  const { run, build, empty, byHand } = splitSettings(readSettings(readFileSync(file, 'utf8')))
  const folder = dirname(resolve(file))
  writeFileSync(join(folder, 'run.env'), run.join('\n') + '\n')
  writeFileSync(join(folder, 'build.env'), build.join('\n') + '\n')
  console.log(`${run.length} settings ready in run.env, ${build.length} of them also in build.env`)
  if (byHand.length) console.log(`\nSet by hand, they hold a line break or both kinds of quote:\n  ${byHand.join('\n  ')}`)
  if (empty.length) console.log(`\nStill empty. Paste each value into ${file}, then run this again:\n  ${empty.join('\n  ')}`)
  process.exit(empty.length || byHand.length ? 1 : 0)
}
