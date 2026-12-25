# SLOs, alerting & incidents

> After this lesson you can say what "reliable enough" means in numbers, raise the alarm only when it matters, and lead a calm incident.

## Why it matters

Three in the morning, the phone rings: "CPU above 80 percent". You look, everything works, you go back to sleep. After the third time you mute the alarm. On the fourth night it was real.

Bad alerts are worse than none, since they teach people to look away. Good ones begin with a question: **what do our users actually notice?**

## Defining reliability

- **SLI** (indicator): what you measure. *The share of API requests that succeed in under 500 ms.*
- **SLO** (objective): what you aim for. *99.9 percent over 30 days.*
- **SLA** (agreement): what you promise in a contract, with consequences. Always lower than the SLO.

What the nines mean in 30 days:

| Target | Allowed outage |
| --- | --- |
| 99% | 7.2 hours |
| 99.9% | 43 minutes |
| 99.95% | 22 minutes |
| 99.99% | 4 minutes |

Four minutes means that no human can react in time, so everything has to heal itself. Each additional nine costs many times more than the one before. For most SaaS products 99.9 is ambitious and sensible.

You also cannot be more reliable than what you strictly depend on. Five vendors with 99.9 percent each, all required for each request, give about 99.5.

## The error budget

100 percent minus the SLO is your **error budget**: 0.1 percent of requests *may* fail. That turns an argument of opinions into arithmetic:

- Budget left? Release, experiment, take risks.
- Budget gone? Reliability takes priority until it recovers.

::: tip 🌉 Frontend bridge
It is like a performance budget for your bundle. Nobody argues about whether 5 KB more is "okay". The budget decides, and going over it has an agreed consequence.
:::

Choose a few SLOs along the **user journeys**: sign-in, the core action (for Beacon: "a failure is reported within 90 seconds"), the public status page.

## Alerts that deserve attention

**Symptoms rather than causes.** "Users see errors" is worth an alarm. "CPU at 80 percent" is a note on a dashboard.

**Burn rate.** How fast is the budget being used up? A rate of 1 uses it exactly in 30 days. At 14.4 it is gone in about two days, and an hour of that costs 2 percent of the budget: wake someone. At 3, a ticket for tomorrow is enough. Check *two windows* at once: one hour proves that it matters, and
five minutes prove that it is still going on.

**Watch for silence.** The worst failures raise no errors, because nothing happens any more: the worker is stuck, the webhook no longer arrives. Alert on *missing* events: "no check completed for 5 minutes", "oldest job older than 10 minutes".

**Test from outside.** A synthetic check signs in every minute from another network and performs the core action. And who monitors the monitoring? A small independent service, hosted somewhere else.

Each alert needs a link to a **runbook**: what does it mean, where do I look, what may I do? An alert that nobody can act on gets deleted.

## When it happens

Mitigate first, understand later. Rolling back is allowed, even without knowing the cause.

| Role | Job |
| --- | --- |
| **Incident lead** | Decides, keeps the overview, does not debug |
| **Investigators** | Look for cause and remedy |
| **Communication** | Status page, support, customers |

In a small team one person has several roles, but someone says out loud "I'm leading". Define severity levels in advance:

- **SEV1**: core function down for many, or data at risk. Everyone, now.
- **SEV2**: important part impaired. During the day, right away.
- **SEV3**: annoying, with a workaround. A normal ticket.

## Talking about it

Customers forgive outages more easily than silence. Update your status page early, in the customers' language, with the time of the next update:

> **14:22 — Investigating.** Some customers cannot sign in. Existing sessions keep working. Next update by 14:45.

Not: "We are experiencing elevated error rates in the auth cluster." And of course the status page runs on different infrastructure than the product. Otherwise they fail together.

Note: if personal data was affected, legal deadlines may start running. Under the GDPR the supervisory authority generally has to be told within 72 hours. Know beforehand whom to call.

## Afterwards

A **blameless postmortem** within a few days: timeline, impact, causes, what went well, measures with an owner and a date. "Ada deployed the wrong thing" is not a cause. "The pipeline allowed a deployment without a smoke test" is one, and it can be fixed.

If people are punished, the next incident will be hidden. That is the only outcome worse than the incident itself.

## ▶ Walkthrough

<SequencePlayer
  title="An incident from alarm to lesson"
  :actors="[
    { id: 'm', label: 'Monitoring', icon: '📟' },
    { id: 'o', label: 'On call', icon: '🧑‍💻' },
    { id: 's', label: 'System', icon: '🖥️' },
    { id: 'p', label: 'Status page', icon: '📢' },
    { id: 'c', label: 'Customers', icon: '👥' },
  ]"
  :steps="[
    { from: 's', to: 'm', label: '3% of logins fail', kind: 'error', say: 'At two in the afternoon, three percent of all sign-ins begin to fail.' },
    { from: 'm', to: 'o', label: 'burn rate 30, both windows', kind: 'event', say: 'The error budget is burning thirty times too fast, over an hour and over five minutes. The person on call is paged.' },
    { from: 'o', to: 'o', label: 'SEV2, I am leading', say: 'She opens the runbook, sets the severity, and says clearly that she is leading.' },
    { from: 'o', to: 'p', label: 'Investigating sign-in errors', say: 'Before anyone searches for the cause, the status page is updated.' },
    { from: 'p', to: 'c', label: 'notified, next update 14:45', kind: 'event', say: 'Customers know that somebody is working on it. The support inbox stays quiet.' },
    { from: 'o', to: 's', label: 'roll back release 14:01', say: 'A release went out just before it started. She does not wait for proof and rolls it back.' },
    { from: 's', to: 'm', label: 'errors back to normal', kind: 'res', say: 'The error rate drops within three minutes.' },
    { from: 'o', to: 'p', label: 'Resolved, 21 minutes', say: 'The incident is closed, with a short honest explanation.' },
    { from: 'o', to: 's', label: 'postmortem: smoke test for SSO', say: 'Two days later the team agrees on one measure: the smoke test will cover single sign-on, so this cannot reach production again.' },
  ]"
/>

## 🎬 Watch

<VideoEmbed id="tEylFyxbDLE" title="SLIs, SLOs, SLAs, oh my! (class SRE implements DevOps)" author="Google Cloud Tech" />

## ⚖️ Build or buy

Buy on-call schedules and paging (PagerDuty, incident.io, Grafana OnCall), a status page and external uptime checks. Build your SLO definitions and runbooks, because they describe *your* product. With two people, an uptime check that calls both phones is a complete solution.

## Common pitfalls

::: warning A promise without measurement
A 99.99 percent SLA on the pricing page while nobody measures is a bet against yourself, with refunds as the stake.
:::

::: warning Green because of averages
99.95 percent overall can mean that your largest customer has been down for an hour. Look at SLIs per organization for the most important ones, from logs or traces.
:::

::: warning On call without relief
An on-call person who is woken more than once or twice a week burns out. Too many alarms are a defect of the system and belong at the top of the backlog.
:::

## Quiz

<Quiz :questions="[
  { q: 'What is an error budget?', options: ['Money for refunds', 'The amount of failure the SLO permits, which you may spend on releases and risk', 'The number of bugs per sprint', 'The size of the on-call team'], answer: 1, explain: 'With 99.9 percent, 0.1 percent may fail. If it is used up, stability takes priority.' },
  { q: 'Which alert should wake somebody at night?', options: ['CPU at 80 percent', 'A failed nightly backup of the test system', 'Disk 60 percent full', 'The budget for successful sign-ins is burning 30 times too fast'], answer: 3, explain: 'Users notice it right now and it is getting worse. The others are tasks for the working day.' },
  { q: 'Why check a short and a long time window together?', options: ['The long one shows that it matters, the short one that it is still happening', 'It saves storage', 'One of them might fail', 'To calculate an average'], answer: 0, explain: 'This prevents both alarms about brief blips and alarms about problems that are long over.' },
  { q: 'What comes first in an incident?', options: ['Finding the root cause', 'Writing the postmortem', 'Reducing the impact, for example by rolling back', 'Finding out who did it'], answer: 2, explain: 'Users need a working product. The cause can be examined afterwards in peace.' },
]" />

## Key takeaways

- Measure reliability **from the users' point of view**, as SLI and SLO.
- The **error budget** decides between speed and stability.
- Alert on **symptoms, burn rate and silence**, each with a runbook.
- In an incident: **one lead, mitigate first, communicate early**.
- Learn **without blame**. Fix the system and not the people.
