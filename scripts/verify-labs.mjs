// Installs, type-checks and tests every lab, a few at a time.
// Usage: node scripts/verify-labs.mjs [lab ...]
import { exec } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import { promisify } from 'node:util'

const run = promisify(exec)
const CONCURRENCY = 4
const wanted = process.argv.slice(2)
const queue = readdirSync('labs', { withFileTypes: true })
  .filter((d) => d.isDirectory() && (!wanted.length || wanted.includes(d.name)))
  .map((d) => d.name)

let bad = 0
async function check(lab) {
  const opts = { cwd: `labs/${lab}`, maxBuffer: 1e8 }
  try {
    if (!existsSync(`labs/${lab}/node_modules`)) await run('npm install --no-audit --no-fund', opts)
    const [, test] = await Promise.all([run('npm run typecheck', opts), run('npm test', opts)])
    console.log(`✔ ${lab}: ${test.stdout.match(/pass (\d+)/)?.[1] ?? '?'} tests pass`)
  } catch (e) {
    bad++
    console.log(`✘ ${lab}\n${e.stdout ?? e}\n${e.stderr ?? ''}`)
  }
}
await Promise.all(
  Array.from({ length: CONCURRENCY }, async () => {
    for (let lab = queue.shift(); lab; lab = queue.shift()) await check(lab)
  }),
)
process.exit(bad ? 1 : 0)
