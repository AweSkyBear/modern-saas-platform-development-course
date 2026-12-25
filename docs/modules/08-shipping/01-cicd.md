# CI/CD pipelines

> After this lesson you can design a pipeline that turns every merge into a safe release, and explain what each step protects you from.

## Why it matters

Two teams. One releases every second Friday, with a checklist, a release manager and a slightly tense mood. The other releases eleven times a day, and nobody talks about it. The second team has *fewer* incidents.

That sounds backwards until you look at the size of each change. Eleven small releases contain one idea each. When something breaks, you know what it was. The biweekly release contains sixty changes, and the search begins.

The research program DORA has measured this for years: teams that deploy often also tend to be more stable. A pipeline makes small releases cheap.

## Two halves

**Continuous integration (CI)** answers: *is this change good?* It runs on every pull request.

**Continuous delivery (CD)** answers: *how does it get to customers?* It runs after the merge. If production needs a button press, it is continuous *delivery*. If nobody presses anything, it is continuous *deployment*.

## What CI checks

Cheapest first, so that a typo fails after seconds rather than minutes:

| Step | Finds | Target |
| --- | --- | --- |
| Format, lint, types | Typos, wrong calls | < 1 min |
| Unit tests | Logic errors in rules, pricing, permissions | < 1 min |
| Integration tests with real Postgres | Wrong SQL, missing constraints, **tenant leaks** | 2–4 min |
| Migration check | Dangerous schema changes ([lesson 3](/modules/08-shipping/03-safe-releases)) | seconds |
| Dependency and secret scan | Known vulnerabilities, committed keys | < 1 min |
| Build + a few end-to-end tests | Broken bundle, broken main flows | 3–5 min |

Keep the total **under ten minutes** by running steps in parallel and caching dependencies. Above that people start doing something else while waiting, and the flow is gone.

For a SaaS the middle of the test pyramid counts most: tests that call your API with a **real database**. Mocked databases do not find missing `where` clauses. End-to-end tests are slow and fragile, so keep them for the five flows that
earn money: sign up, invite, pay, the core action, sign in.

::: tip 🌉 Frontend bridge
A flaky test is like a component that sometimes renders twice: at first annoying, later ignored, and then it hides a real bug. Quarantine it the same day, and repair or delete it within the week. A red build has to mean something.
:::

## Build once, promote everywhere

A common mistake is building again for each environment. What you tested on staging is then not what runs in production.

Build **one artifact**, usually a container image tagged with the commit, and move it from environment to environment:

```text
merge → build image app:3f9c2a1 → staging → (checks) → production
                                    same image, different configuration
```

Everything that differs between environments (URLs, keys, log level) comes from **environment variables** at start-up. Validate them with a schema when the process starts, so that a missing variable stops the deployment and not the first customer.

With frontends there is a catch: `VITE_…` and `NEXT_PUBLIC_…` variables are baked in at build time. Load public configuration at runtime, for example through the bootstrap response, if you want to promote the same bundle.

## Preview environments

Each pull request gets its own URL. Reviewers click instead of imagining. For the frontend this is standard. For the backend the open question is *data*: either previews share one staging API, or each receives a database branch with anonymized or generated data.
Some Postgres providers create such branches in seconds. Never copy production data into previews.

## Secrets and trust

Your pipeline can deploy to production, which makes it an attractive target:

- **No long-lived cloud keys.** GitHub Actions can identify itself to AWS, GCP and Azure through **OIDC** and receive credentials valid for minutes.
- **Minimal permissions**: `permissions: contents: read` at the top, and more only where it is needed.
- **Pin third-party actions** to a commit hash. A tag can be moved to malicious code, and this has happened.
- **Install from the lockfile** with `npm ci`, and consider delaying brand-new package versions by a few days. Many compromised releases are discovered within hours.
- **Protect `main`**: review and green checks required, for everyone.

## Measuring

Four numbers from DORA describe the health of delivery: **how often** you deploy, **how long** a commit takes to reach production, **what share** of deployments causes trouble, and **how quickly** you recover. Follow your own trend. Do not compare people with them.

## ▶ Walkthrough

<SequencePlayer
  title="From commit to production"
  :actors="[
    { id: 'd', label: 'Developer', icon: '🧑‍💻' },
    { id: 'ci', label: 'CI', icon: '🧪' },
    { id: 'r', label: 'Registry', icon: '📦' },
    { id: 's', label: 'Staging', icon: '🎭' },
    { id: 'p', label: 'Production', icon: '🌍' },
  ]"
  :steps="[
    { from: 'd', to: 'ci', label: 'open pull request', say: 'A small change, one idea, goes into a pull request.' },
    { from: 'ci', to: 'ci', label: 'types, tests, migrations, scan', say: 'Checks run in parallel. The integration tests use a real Postgres.' },
    { from: 'ci', to: 'd', label: 'green + preview URL', kind: 'res', say: 'After six minutes everything is green, and the reviewer can try the change on a preview URL.' },
    { from: 'd', to: 'ci', label: 'merge', say: 'The change is merged into main.' },
    { from: 'ci', to: 'r', label: 'push app:3f9c2a1', say: 'One image is built and tagged with the commit. From here on nothing is built again.' },
    { from: 'r', to: 's', label: 'deploy + smoke test', say: 'The image goes to staging, where a short smoke test signs in and creates a monitor.' },
    { from: 'r', to: 'p', label: 'same image, 1 of 4 servers', say: 'The very same image starts on one production server.' },
    { from: 'p', to: 'ci', label: 'error rate normal', kind: 'res', say: 'The pipeline watches errors and latency for a few minutes. All is well.' },
    { from: 'r', to: 'p', label: 'remaining servers', say: 'The other servers follow. Half an hour after the merge, everyone has the change.' },
  ]"
/>

## 🎬 Watch

<VideoEmbed id="scEDHsr3APg" title="DevOps CI/CD Explained in 100 Seconds" author="Fireship" />

<VideoEmbed id="R8_veQiYBjI" title="GitHub Actions Tutorial - Basic Concepts and CI/CD Pipeline with Docker" author="TechWorld with Nana" />

## ⚖️ Build or buy

Use the CI that comes with your Git host: GitHub Actions or GitLab CI. Hosting platforms such as Vercel, Render or Railway deploy on every push without your own pipeline, which is an excellent start. Keep the actual steps in **npm scripts**, so that `npm run verify` does the
same on your laptop as in CI. Changing providers later is then a matter of an hour.

## Common pitfalls

::: warning Staging as a museum
A staging environment with an old schema, three test users and someone's experiment tells you nothing. Deploy to it automatically, on every merge, and reset its data regularly.
:::

::: warning Secrets in logs
`echo $DATABASE_URL` for debugging is stored in the build log for months. Rotate everything that ever appeared there.
:::

## Quiz

<Quiz :questions="[
  { q: 'Why build only one image and promote it?', options: ['It saves disk space', 'What runs in production is exactly what was tested', 'Docker requires it', 'It avoids version numbers'], answer: 1, explain: 'A second build may pick up other dependencies or settings. Differences belong in configuration.' },
  { q: 'Which test is most likely to find a missing tenant filter?', options: ['A unit test with a mocked database', 'A snapshot test', 'An API test against a real Postgres with two tenants', 'A linter'], answer: 2, explain: 'A mock returns what you tell it to. Only a real query over data of two tenants shows the leak.' },
  { q: 'How should CI authenticate with your cloud provider?', options: ['With an admin key stored as a secret', 'With the password of the team lead', 'With a key in the repository', 'With short-lived credentials through OIDC'], answer: 3, explain: 'There is no permanent key that could leak, and access can be limited to one repository and branch.' },
  { q: 'Why do frequent small releases tend to be safer?', options: ['Each contains little, so causes are found and undone quickly', 'They skip the tests', 'Users do not notice them', 'They run at night'], answer: 0, explain: 'The risk of a release grows with its size, and so does the time spent searching for the cause.' },
]" />

## Key takeaways

- **CI** asks whether a change is good, **CD** brings it to customers.
- Order checks by cost and stay **below ten minutes**.
- Test the API against a **real database with two tenants**.
- **Build once**, promote the same artifact, configure through the environment.
- The pipeline is a production system: **short-lived credentials, minimal rights, pinned dependencies**.
