# Product analytics & CRM sync

> After this lesson you can set up tracking that answers real questions, and pass customer data to sales and support without creating a privacy problem.

## Why it matters

"Do people use the new editor?" Someone opens the analytics tool and finds `button_clicked`, `Button Click`, `btn-click-2` and `editor_open_NEW`. Nobody knows which one is correct, or whether the ad blocker swallowed half of them.

Tracking calls are usually written by frontend developers in the last hour before a release. A little structure turns them from noise into the most useful data the company has.

## Four kinds of data that get confused

| Kind | Question | Tool | May it lose data? |
| --- | --- | --- | --- |
| **Product analytics** | What do people do? | PostHog, Mixpanel, Amplitude | Yes |
| **Web analytics** | Where do visitors come from? | Plausible, Google Analytics | Yes |
| **Observability** | Is the system healthy? | Module 09 | A little |
| **Usage metering** | What do we charge? | Your database, module 06 | **Never** |

## Events that remain useful

An event says: *someone did something, with these details*. Three conventions are enough:

- **Name = object + verb in the past tense**: `monitor_created`, `invitation_accepted`, `plan_upgraded`.
- **Business actions, not clicks**: `report_exported`, not `blue_button_clicked`. The button will be redesigned.
- **Properties for detail**: `monitor_created { source: 'import', interval: 60 }` rather than a new event for each variant.

Keep the list in code, so that a typo is a compile error:

```ts
// packages/analytics/events.ts — the tracking plan
interface Events {
  monitor_created:     { source: 'ui' | 'api' | 'import'; interval: number }
  invitation_accepted: { role: Role }
  plan_upgraded:       { from: PlanId; to: PlanId }
}
export function track<E extends keyof Events>(event: E, props: Events[E]): void
```

Thirty good events are better than three hundred. For each one, be able to say which decision depends on it.

::: tip 🌉 Frontend bridge
Treat the tracking plan like the props of a shared component: typed, reviewed, documented, and not changed without telling those who use it. For the data team it *is* your public API.
:::

## Client or server?

| Send from the client | Send from the server |
| --- | --- |
| Page views, tabs opened, hovered help | Anything that changes data |
| What happens *before* a request | Sign-ups, upgrades, invitations |
| | Actions through the API or by jobs |

Ad blockers remove a considerable share of client events, and an action through the public API never passes your frontend. If the number matters, send it from the server, ideally as a job in the same transaction as the change.

## People and organizations

In B2B you analyze **accounts**. "Ada is active" is interesting. "Acme has 12 active people, last month it was 4" is a sales call. So attach the organization to every event. Tools call this *groups* or *accounts*.

Connect the anonymous phase with the known one: a visitor gets an anonymous id, and when they sign up, `identify` links it with the user id. On logout, `reset`, or the next person on the same computer is merged into the first.

## The few numbers that matter

- **Activation**: the moment a new customer first gets the value. For Beacon: *a monitor is running and at least one alert channel is set up, within 7 days*. Find yours, and build the onboarding around it.
- **Retention**: how many come back after 1, 4 and 12 weeks, by month of sign-up. A curve that flattens out is a sign of a good product.
- **Funnel**: sign-up → first monitor → invitation → payment. The largest drop shows where to work next.
- **Expansion and churn**: do accounts grow, shrink or leave?

## Informing sales and support

Colleagues do not look into your database. They work in a **CRM** (HubSpot, Salesforce) and a **support tool** (Intercom, Zendesk). When Ada writes to support, the plan, the role and the last incident should be right beside her message.

Three ways to get the data there:

1. **Directly, by job**: on `plan_upgraded`, update the contact. Good for a few fields and one or two tools.
2. **Customer data platform** (Segment, RudderStack): you send an event once, and it distributes it to many tools.
3. **Warehouse and reverse ETL**: Postgres is copied into a warehouse (BigQuery, Snowflake), models calculate things like `health_score`, and a tool (Hightouch, Census) writes them back into the CRM.

Most teams go from 1 to 3 as they grow. In every case **your database remains the truth**, and the CRM is a copy. If sales can change the plan in the CRM, you have two truths and soon an incident.

## Privacy is part of the design

- **Collect little.** Ids instead of email addresses. Never the content that customers enter.
- **Consent.** In the EU and elsewhere, non-essential cookies and tracking on the marketing site generally need opt-in. "Decline" has to work as well as "Accept".
- **Session replay** records screens, including your customers' data. Mask all text and inputs by default.
- **Deletion must reach the tools.** When a user is erased ([module 10](/modules/10-compliance/03-compliance)), it applies to analytics, CRM and support as well. Keep a list of where personal data goes.
- **Every tool is a subprocessor** that business customers will ask about.

## ▶ Walkthrough

<SequencePlayer
  title="From a click to a well-timed conversation"
  :actors="[
    { id: 'u', label: 'Browser', icon: '🌐' },
    { id: 'a', label: 'API', icon: '🖥️' },
    { id: 'p', label: 'Analytics', icon: '📈' },
    { id: 'c', label: 'CRM', icon: '🤝' },
    { id: 's', label: 'Sales', icon: '🧑‍💼' },
  ]"
  :steps="[
    { from: 'u', to: 'p', label: 'page view, anonymous id', kind: 'event', say: 'A visitor reads the pricing page after giving consent. The tool knows only an anonymous id.' },
    { from: 'u', to: 'a', label: 'sign up', say: 'The visitor signs up.' },
    { from: 'u', to: 'p', label: 'identify usr_1, group org_acme', kind: 'event', say: 'Now the anonymous id is linked to the user id and to the organization. No email address is sent.' },
    { from: 'a', to: 'p', label: 'monitor_created (server)', kind: 'event', say: 'Important events come from the server, where no ad blocker can remove them.' },
    { from: 'a', to: 'p', label: 'alert_channel_added', kind: 'event', say: 'With an alert channel in place, Acme meets the definition of activated.' },
    { from: 'a', to: 'c', label: 'job: activated, 12 of 10 seats', kind: 'event', say: 'A job updates the account in the CRM. Acme has been activated and uses more seats than the plan includes.' },
    { from: 'c', to: 's', label: 'task: Acme is growing', kind: 'event', say: 'A rule in the CRM creates a task for the account manager.' },
    { from: 's', to: 'u', label: 'a helpful email', kind: 'event', say: 'Ada receives a relevant message at the right moment, not a generic campaign.' },
  ]"
/>

## ⚖️ Build or buy

Buy analytics. Choose a tool with EU hosting or self-hosting if your customers care, and check how pricing grows with events. Wrap it in your own `track()`. Build the CRM sync as a job while it is small.

## Common pitfalls

::: warning Track everything, decide later
Autocapture records every click and creates data that nobody trusts. Begin with the questions, then add events.
:::

::: warning Personal data in URLs
`/invite?email=ada@acme.example` ends up in analytics, logs, referrers and browser history. Use ids or tokens.
:::

::: warning Analytics that blocks the app
If the vendor's script fails to load, everything has to keep working. Load it late, catch its errors, and never `await` it.
:::

## Quiz

<Quiz :questions="[
  { q: 'Which event name will still make sense in two years?', options: ['<code>blue_button_clicked</code>', '<code>editor_v2_NEW</code>', '<code>report_exported</code>', '<code>click_37</code>'], answer: 2, explain: 'It describes a business action, independent of how the interface looks.' },
  { q: 'Why send <code>plan_upgraded</code> from the server?', options: ['It is certain to be recorded, regardless of ad blockers and closed tabs', 'Browsers cannot send JSON', 'It is cheaper', 'The client does not know the plan'], answer: 0, explain: 'Everything that changes data passes the server, including actions through the API.' },
  { q: 'What does activation mean?', options: ['The account was created', 'The email address was confirmed', 'The first payment was made', 'A new customer has experienced the core value for the first time'], answer: 3, explain: 'It is specific to your product and usually the best early sign of long-term use.' },
  { q: 'Sales changes a plan in the CRM. What should happen in the product?', options: ['It is updated automatically', 'Nothing: the CRM is a copy, and billing remains the source of truth', 'The CRM overwrites the database at night', 'The customer is notified'], answer: 1, explain: 'Data flows in one direction. Plan changes go through billing.' },
]" />

## Key takeaways

- Track **business actions** with consistent, **typed** names.
- What matters is sent from the **server**.
- Analyze **organizations**, and define your own **activation**.
- The CRM is a **copy**. Data flows out of your system, not back in.
- **Collect little, respect consent, and make deletion reach every tool.**
