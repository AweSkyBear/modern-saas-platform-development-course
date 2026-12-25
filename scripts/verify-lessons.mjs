// Checks that every lesson in docs/.vitepress/course.ts exists, every module has a SPEC.md,
// and every lesson contains the required building blocks with valid component data.
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { modules } from '../docs/.vitepress/course.ts'

let problems = 0
const warn = (msg) => {
  problems++
  console.log('✘ ' + msg)
}

/** Component attributes are plain JS literals, so evaluate them like Vue would. */
function attr(tag, name) {
  const m = tag.match(new RegExp(`:${name}="([^"]*)"`))
  return m ? new Function(`return ${m[1]}`)() : undefined
}

for (const m of modules) {
  const dir = join('docs', m.base)
  if (!existsSync(join(dir, 'SPEC.md'))) warn(`${dir}SPEC.md missing`)
  if (m.lab && !existsSync(join('labs', m.lab, 'README.md'))) warn(`labs/${m.lab}/README.md missing`)
  for (const { slug } of m.lessons) {
    const file = join(dir, `${slug}.md`)
    if (!existsSync(file)) {
      warn(`${file} missing`)
      continue
    }
    const t = readFileSync(file, 'utf8')
    if (/^\d\d-/.test(slug)) {
      if (!t.includes('<SequencePlayer')) warn(`${file}: no <SequencePlayer> walkthrough`)
      if (!t.includes('<Quiz')) warn(`${file}: no <Quiz>`)
      if (!/## Key takeaways/i.test(t)) warn(`${file}: no "Key takeaways" section`)
      const words = t.split(/\s+/).length
      if (words < 900) warn(`${file}: only ${words} words`)
    }
    if (slug === 'lab' && !t.includes('<LabLink')) warn(`${file}: no <LabLink>`)

    for (const [tag] of t.matchAll(/<(?:SequencePlayer|Quiz)[\s\S]*?\n\s*\]"\s*\/>/g)) {
      if (/\n\s*\n/.test(tag)) warn(`${file}: blank line inside a component tag`)
      try {
        for (const q of attr(tag, 'questions') ?? []) {
          if (!q.options?.[q.answer] || !q.explain) warn(`${file}: bad quiz question "${q.q}"`)
        }
        const actors = new Set((attr(tag, 'actors') ?? []).map((a) => a.id))
        for (const s of attr(tag, 'steps') ?? []) {
          for (const id of [s.from, s.to, ...[s.over ?? []].flat()]) {
            if (id && !actors.has(id)) warn(`${file}: unknown actor "${id}"`)
          }
          if (!s.say) warn(`${file}: step without narration`)
          if ((s.label ?? '').length > 42) warn(`${file}: label too long "${s.label}"`)
        }
      } catch (e) {
        warn(`${file}: component data does not parse (${e.message})`)
      }
    }
  }
}
console.log(problems ? `\n${problems} problem(s)` : `✔ ${modules.length} modules look complete`)
process.exit(problems ? 1 : 0)
