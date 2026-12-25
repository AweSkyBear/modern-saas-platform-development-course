// Usage: node src/cli.ts [folder]   Exits 1 when a migration is risky, which fails the CI job.
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { checkMigration } from './check-migrations.ts'

const dir = process.argv[2] ?? 'migrations'
let total = 0
for (const file of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
  const findings = checkMigration(readFileSync(join(dir, file), 'utf8'))
  total += findings.length
  console.log(`${findings.length ? '✘' : '✔'} ${file}`)
  for (const f of findings) console.log(`    [${f.rule}] ${f.message}\n      ${f.statement}`)
}
process.exitCode = total ? 1 : 0
