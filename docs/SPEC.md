# SPEC — Course site & authoring guide

Parent: [../SPEC.md](../SPEC.md). Scope: everything under `docs/`.

## 1. Platform

- VitePress 1.6, `cleanUrls`, local search. `SPEC.md` and `README.md` files are excluded.
- `docs/.vitepress/course.ts` is the **single source of truth**: sidebar, lesson header, "mark complete", "up next" and progress are generated from it. Adding a lesson = one entry + one `.md` file.
- `DOCS_BASE` sets the base path, `COURSE_REPO` the GitHub address used by `<LabLink>`.
- Progress is stored in `localStorage` under `saas-progress-v1`.

| Component | Purpose |
| --- | --- |
| `<SequencePlayer title :actors :steps />` | Animated, narrated sequence diagram |
| `<Quiz :questions />` | Multiple choice with explanations |
| `<VideoEmbed id title author />` | YouTube, loaded only after a click |
| `<LabLink lab="01-edge" />` | Card with run commands and links |
| `<CourseProgress />` | Progress by module |

`LessonMeta` and `LessonFooter` are added automatically. Do not write them in Markdown.

## 2. Lesson template

````md
# Title

> After this lesson you can …

## Why it matters            ← a concrete situation, no definitions
## <2–6 concept sections>    ← tables, short TS/SQL, one `::: tip 🌉 Frontend bridge`
## ▶ Walkthrough             ← one <SequencePlayer>, 6–14 steps, 2–5 actors
## 🎬 Watch                  ← optional, verified IDs only
## ⚖️ Build or buy
## Common pitfalls           ← `::: warning Title`
## Quiz                      ← 4 questions
## Key takeaways             ← 4–6 bullets
````

Length: 1,300–1,700 words. Second person, plain language, one idea per paragraph. Show the trade-off and when *not* to use something.

## 3. Component data

```ts
steps: { from?, to?, over?, label?, say, kind?: 'req'|'res'|'event'|'error'|'note'|'self' }[]
questions: { q, options, answer /* 0-based */, explain }[]
```

- Strings use single quotes. **No double quotes inside the attribute**, and avoid apostrophes.
- Step labels up to 42 characters. `say` is read aloud: plain text, one to three sentences.
- **No blank lines inside a component tag.** Avoid double curly braces in prose.
- Vary the position of the correct answer.

## 4. Facts

- Prefer principles to prices and version numbers.
- Name several vendors, never only one, except for the example in use.
- Legal topics carry a "not legal advice" note.
- A video is embedded only if `node scripts/verify-videos.mjs <id>` confirms title and channel.

## 5. Acceptance

`npm run verify:lessons`, `npm run verify:videos` and `npm run docs:build` succeed.
