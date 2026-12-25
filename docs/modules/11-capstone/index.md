# Module 11 — Capstone: Beacon

Everything comes together here. You run, understand and extend a small but complete SaaS: sign-in, organizations, roles, plans with limits, payment webhooks, background checks, notifications, an audit log and a public page.

## What you'll learn

- Choose a **lean architecture** for a given product, team and market, and give reasons for it.
- Follow a request, a payment and an outage **through every layer** of a working platform.
- Decide what must be ready at **launch**, and what can wait for the signal that you need it.

## Why it matters for frontend developers

You now know the parts. A platform, however, consists of the seams: where the plan limit meets the transaction, where the webhook meets the audit log. You learn those only by building the whole.

## Lessons

| # | Lesson | In one line |
| --- | --- | --- |
| 1 | [Choosing a lean architecture](/modules/11-capstone/01-design) | B2B or B2C, two people or twenty |
| 2 | [Build guide (milestones)](/modules/11-capstone/02-build) | Eight milestones, each with a check |
| 3 | [Launch checklist & what to add when](/modules/11-capstone/03-ship) | Ready enough, and the signals for the next step |

## The reference implementation

<LabLink lab="11-capstone" />

```bash
cd labs/11-capstone
npm install
npm test
npm run dev     # http://localhost:3000
```

There is no Docker, no account and no key. Postgres runs inside the Node process. Emails, including your sign-in link, appear in the terminal.

## Two ways to work

- **Build first** (about 12 hours): follow the [milestones](/modules/11-capstone/02-build) in an empty folder and compare with the reference afterwards. You learn most this way.
- **Read first** (about 4 hours): start the reference, take the tour in the build guide, and then solve the extension exercises.

## Finished when

- [ ] Two organizations exist, and neither can see the other's data. A test proves it.
- [ ] The plan limit holds, even for simultaneous requests.
- [ ] A forged payment webhook is refused, and a repeated one changes nothing.
- [ ] An outage produces one incident and one email per person, even if the email provider fails the first time.
- [ ] You can explain each table and each middleware to a colleague.
