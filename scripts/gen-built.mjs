// Writes lib/built-prs.json: every merged SocialMate pull request (number,
// title, merge date), for /built and /milestones. Run it before shipping a
// milestone; nothing reads GitHub at runtime. Needs the gh CLI signed in.
//   node scripts/gen-built.mjs
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'

const raw = execFileSync('gh', ['pr', 'list', '--repo', 'renewalmateupdates/socialmate', '--state', 'merged',
  '--limit', '5000', '--json', 'number,title,mergedAt'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
const prs = JSON.parse(raw)
  .map(p => ({ n: p.number, t: p.title.trim(), d: p.mergedAt.slice(0, 10) }))
  .sort((a, b) => b.n - a.n)
writeFileSync('lib/built-prs.json', JSON.stringify(prs) + '\n')
console.log(`lib/built-prs.json: ${prs.length} merged PRs, #${prs.at(-1)?.n} to #${prs[0]?.n}`)
