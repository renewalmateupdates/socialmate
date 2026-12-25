// Copies what belongs on the website into dist/, and nothing else: no code, notes, or secrets can end up public.
import { cpSync, mkdirSync, readdirSync, rmSync } from 'node:fs'

rmSync('dist', { recursive: true, force: true })
mkdirSync('dist')
for (const name of readdirSync('.')) {
  const page = /\.(html|txt|xml|svg)$/.test(name) || ['manifest.json', 'sw.js', '_headers'].includes(name)
  if (page || ['css', 'js', 'images', 'video'].includes(name)) cpSync(name, `dist/${name}`, { recursive: true })
}
