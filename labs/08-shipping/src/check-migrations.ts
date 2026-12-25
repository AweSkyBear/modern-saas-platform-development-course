// A tiny migration linter: flags SQL that breaks the running version or locks a busy table.
// Regex-based on purpose, so you can read it in five minutes. Real tools: squawk, strong_migrations.
export interface Finding { rule: string; message: string; statement: string }
interface Rule { id: string; test: (sql: string) => boolean; message: string }

export const RULES: Rule[] = [
  { id: 'drop-column', test: (s) => /alter table .* drop column/.test(s),
    message: 'The previous app version still reads this column. Drop it one release after the code stops using it.' },
  { id: 'rename', test: (s) => /alter table .* rename /.test(s),
    message: 'Renames break the running version. Expand (add new), backfill, switch, then contract.' },
  { id: 'drop-table', test: (s) => /^drop table/.test(s), message: 'Drop tables only after a release that no longer uses them.' },
  { id: 'index-not-concurrent', test: (s) => /^create (unique )?index (?!concurrently)/.test(s),
    message: 'Blocks writes while building. Use CREATE INDEX CONCURRENTLY.' },
  { id: 'not-null-without-default', test: (s) => /add column .* not null/.test(s) && !/default/.test(s),
    message: 'Fails on a non-empty table, and old code does not send the value. Add it nullable first.' },
  { id: 'change-type', test: (s) => /alter column \S+ (set data )?type /.test(s),
    message: 'May rewrite the whole table under an exclusive lock.' },
  { id: 'constraint-validates', test: (s) => /add constraint .* (check|foreign key)/.test(s) && !/not valid/.test(s),
    message: 'Scans the table while holding a lock. Add it NOT VALID, then VALIDATE CONSTRAINT separately.' },
]

/** Tables created in the same migration are empty and unused, so those statements are safe. */
export function checkMigration(sql: string): Finding[] {
  const statements = sql
    .split('\n').filter((l) => !/^\s*--(?!\s*safe:)/.test(l)).join('\n')
    .split(';').map((s) => s.trim()).filter(Boolean)
  const created = new Set<string>()
  const findings: Finding[] = []
  for (const raw of statements) {
    // An explicit, reviewable escape hatch: "-- safe: <reason>" above the statement.
    const acknowledged = /^--[ \t]*safe:[ \t]*\S/m.test(raw)
    const s = raw.replace(/--.*$/gm, '').replace(/\s+/g, ' ').trim().toLowerCase()
    const made = s.match(/^create table (?:if not exists )?(\S+)/)?.[1]
    if (made) created.add(made)
    const target = s.match(/^alter table (?:only )?(\S+)/)?.[1] ?? s.match(/^create .*index .* on (\S+)/)?.[1]
    if (acknowledged || (target && created.has(target))) continue
    for (const rule of RULES) if (rule.test(s)) findings.push({ rule: rule.id, message: rule.message, statement: s })
  }
  return findings
}
