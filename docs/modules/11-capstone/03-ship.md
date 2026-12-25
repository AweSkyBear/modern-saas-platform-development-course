# Launch checklist & what to add when

> After this lesson you know what has to be in place before the first paying customer, and which signals tell you to build the next piece.

## Why it matters

Two mistakes are equally common. Some launch without a tested backup. Others polish their Kubernetes setup for half a year and never launch.

A checklist helps against both. It says what is necessary, and by leaving things out it also says what is not.

## What the reference leaves out on purpose

The capstone is a teaching model. Before real customers use it, replace these parts:

| In the reference | In production |
| --- | --- |
| Postgres inside the Node process | Managed Postgres, app role without ownership, backups |
| Worker loops in the web process | Separate process, at least two instances of the API |
| Demo routes for outage and checkout | **Remove them.** Real checkout |
| Emails in the terminal | Provider, SPF/DKIM/DMARC, bounces |
| No limits on sign-in requests | Rate limit per address and IP |
| Schema created at start-up | Numbered migrations as a step in the deployment |
| Simulated checks | SSRF-safe requests |
| No deletion of organizations | Export, grace period, permanent deletion |

## Before the first paying customer

**Data and access**
- [ ] Tests with two tenants cover every route
- [ ] Automatic backups on, **and one restore actually carried out**
- [ ] MFA on all accounts: cloud, Git, domain, payment, email
- [ ] No secrets in the repository or in the bundle

**Money**
- [ ] Payment, refusal, cancellation and failed renewal tried in test mode
- [ ] Webhook repeated and forged: nothing bad happens
- [ ] Tax question settled with an accountant

**Operation**
- [ ] Error tracking in frontend and backend, with source maps uploaded
- [ ] An external uptime check that reaches your phone
- [ ] Rolling back has been rehearsed and takes less than ten minutes
- [ ] Budget alarm in the cloud account

**Legal and trust**
- [ ] Privacy policy, terms, DPA, list of subprocessors
- [ ] A way to export and to delete data, by hand if necessary
- [ ] An address for security reports

**Product**
- [ ] A stranger gets to the first success without help. Watch three people try it.
- [ ] Empty states, error states and expired sessions have been designed
- [ ] Support has an address, and someone answers

If something is missing in the first two groups, do not launch. In the others, honest manual work is acceptable: deleting an organization by script is fine if the script exists.

::: tip 🌉 Frontend bridge
The first impression is often a transition nobody designed: the wait after payment, the invitation opened in the wrong account, an expired link. Click through your product as someone who has never seen it.
:::

## What to add when

| Signal | Then add | Not before |
| --- | --- | --- |
| The same expensive query is executed thousands of times a minute | Redis | "Because everyone has it" |
| Jobs wait for more than a minute | More workers, separate queues | |
| The third prospect asks for SSO | SSO through a vendor, as part of the higher plan | |
| Customers build scripts against your internal API | Official API with keys and webhooks | |
| Costs per customer vary a lot (AI!) | Usage metering, credits | |
| Reports slow down the app | Read replica, later a warehouse | |
| Two teams get in each other's way in one module | Extract a service | At five developers |
| "Send us your SOC 2 report" | Evidence tool, Type I, then Type II | Without customers |
| A contract demands storage in the EU or US | Region per organization | |
| A person spends more than a day a week on hosting | Platform engineering, IaC | |

The table has the same structure everywhere: *an observation, not a fear.*

## The first ninety days

**Week 1–2**: look at errors daily, answer every support request personally, fix the biggest obstacle in the onboarding.
**Month 1**: define activation and measure it. Two SLOs. First short postmortem, however small the incident.
**Month 2**: repeat the restore test. Load test with ten times the data of your largest customer.
**Month 3**: look through your ADRs: has any signal been reached? Remove finished flags. Check costs per customer.

## ▶ Walkthrough

<SequencePlayer
  title="Growing only when the signal comes"
  :actors="[
    { id: 'm', label: 'Market', icon: '🌍' },
    { id: 't', label: 'Team', icon: '🧑‍💻' },
    { id: 'p', label: 'Platform', icon: '🏗️' },
  ]"
  :steps="[
    { from: 't', to: 'p', label: 'launch: API, worker, Postgres', say: 'Beacon starts with three components and a completed checklist.' },
    { from: 'm', to: 't', label: '10 customers, one lost at setup', kind: 'event', say: 'The first ten customers arrive. One gives up during setup, so the team improves the onboarding and not the servers.' },
    { from: 'm', to: 't', label: '300 customers, slow dashboard', kind: 'event', say: 'At three hundred customers the dashboard becomes slow.' },
    { from: 't', to: 'p', label: 'one index', say: 'They measure and add an index. The cache can wait.' },
    { from: 'm', to: 't', label: 'can we use Okta?', kind: 'event', say: 'Then the third prospect in a month asks for single sign-on.' },
    { from: 't', to: 'p', label: 'SSO, Business plan', say: 'Now it is worth it. A vendor provides the connection, and a new plan pays for it.' },
    { from: 'm', to: 't', label: 'BigBank: SOC 2?', kind: 'event', say: 'A large customer asks for a SOC 2 report.' },
    { from: 't', to: 'm', label: 'Type I in 8 weeks', kind: 'res', say: 'Audit log, reviews and restore tests have existed from the beginning. What is left is mostly collecting evidence.' },
    { from: 't', to: 'p', label: 'still one codebase', kind: 'note', say: 'Two years later it is still one codebase with a few more pieces. Each one was added for a reason that somebody wrote down.' },
  ]"
/>

## Where to go from here

- **Practice**: take a small product idea and go through the milestones again, without looking at the reference.
- **Look around at work**: draw your company's platform on the [map from the beginning](/start/platform-map). Where is what? What is missing, and on purpose?
- **Look things up**: [decision guides](/reference/decision-guides), [checklists](/reference/checklists), [glossary](/reference/glossary).
- **Go deeper**: [selected books and sources](/reference/resources).

## Common pitfalls

::: warning The big rewrite
"We'll do version 2 properly" stops the product for a year. Replace one part at a time, behind an interface, while the rest keeps running.
:::

::: warning No answer for "what if you are hit by a bus?"
Customers ask it, and rightly so. Put access data in a shared password manager, runbooks in the repository, and give at least two people the ability to deploy.
:::

## Quiz

<Quiz :questions="[
  { q: 'Which gap should stop a launch?', options: ['No dark mode', 'No Redis', 'Backups that have never been restored', 'No Kubernetes'], answer: 2, explain: 'You can only rely on a backup after a successful restore. Losing customer data ends young companies.' },
  { q: 'When is the right time for SSO?', options: ['When several prospects ask for it and will pay for it', 'Before launch', 'Never', 'After 10,000 users'], answer: 0, explain: 'The data model should be ready for it. The feature follows demand.' },
  { q: 'What do good reasons for a new component have in common?', options: ['They come from a conference', 'They fear future load', 'They fit the resume', 'They describe something observed, best with a number'], answer: 3, explain: 'An observation can be checked, and it shows afterwards whether the component helped.' },
  { q: 'What must be removed from the reference before production?', options: ['The audit log', 'The demo routes for outage and checkout', 'The rate limits', 'Row-level security'], answer: 1, explain: 'The demo checkout grants a paid plan without a payment. It exists only so that you can try everything out.' },
]" />

## Key takeaways

- Before the first customer: **isolation, a tested restore, billing cases, a way back**.
- Manual work is fine if it is **honest and possible**.
- Every new component answers an **observed signal**.
- Know what your version **leaves out**, and write it down.
- You now know all the parts. **Build something with them.**
