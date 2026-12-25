# Usage metering & quotas

> After this lesson you can count what customers use, accurately enough to bill for it, and enforce limits without annoying people.

## Why it matters

Beacon adds AI-written incident summaries. Every summary costs real money, so the plan includes 200 a month. Where is that number counted? What if the job retries and counts twice? What does the
user see at number 201?

Usage has become part of most pricing, above all where AI is involved, because costs grow with every click. A wrong number here is a wrong invoice.

## Three kinds of limits

| Kind | Example | How to check |
| --- | --- | --- |
| **Stock**: how many exist now | 50 monitors, 10 seats, 5 GB | `count(*)`, or a counter |
| **Flow**: how many per period | 200 summaries a month | Events or a counter per period |
| **Rate**: how fast | 100 requests a second | Token bucket ([module 04](/modules/04-async/01-redis)) |

Stock and flow are *commercial* limits: "upgrade for more". Rate is a *technical* one: "slow down". They need different messages and different status codes.

## Counting correctly

A counter with `+ 1` seems enough until a retry runs. Record **usage events** instead:

```sql
create table usage_events (
  id       text primary key,          -- chosen by the producer: 'summary:inc_42'
  org_id   uuid not null,
  meter    text not null,             -- 'ai_summary'
  quantity bigint not null,
  at       timestamptz not null default now()
);

insert into usage_events (id, org_id, meter, quantity)
values ('summary:inc_42', $1, 'ai_summary', 1)
on conflict (id) do nothing;          -- a retry counts nothing
```

The id describes *what was used* rather than *when it was sent*, so repeating is harmless. The rows are also your evidence when a customer asks "where do these 4,312 come from?".

For display and checks, keep a **summary per organization, meter and period**, updated in the same transaction. With very high volumes (every API call, every page view) you collect in batches, or
use a specialized pipeline that ends in a column store such as ClickHouse. Do not start there.

::: tip 🌉 Frontend bridge
Events plus a summary is the reducer pattern: an append-only list of actions, and a state derived from it. If the summary turns out to be wrong, you calculate it again from the events.
:::

## The race at the limit

```ts
const used = await count(orgId)
if (used < limit) await create()      // two requests both read 49
```

Two simultaneous requests both see 49 of 50, and now there are 51. Three solutions:

- **Atomic counter**: `update usage set used = used + 1 where org_id = $1 and used < $2 returning used`. No row returned means the limit is reached.
- **A lock per organization** (`pg_advisory_xact_lock`), then count and insert. The capstone does this.
- **Accept it.** 51 monitors harm nobody. For expensive things, do not accept it.

## When the cost is known only afterwards

An AI call may use 500 tokens or 50,000. Checking first is not possible, and checking afterwards is too late. Do it as hotels do:

1. **Reserve** an estimate before the call.
2. **Do** the work.
3. **Settle** the real amount, and release the rest.

A reservation needs an expiry, so that a crashed worker does not block a customer's credits forever. Set an absolute maximum per request as well.

## Being kind at the limit

| Policy | When | What the user sees |
| --- | --- | --- |
| **Hard stop** | The thing costs you money, or is on a free plan | "You've used 200 of 200. Resets on 1 June, or upgrade." |
| **Soft limit** | Paying customers, small overshoot | Works, plus a message to the admin |
| **Overage** | Usage-based plans | Works, billed per unit, with a spending cap chosen by the customer |

General rules:

- **Warn early**, at 80 and at 100 percent, by email to those who can act.
- **Never stop reading.** Existing data remains visible and exportable.
- **Never break the core promise.** Beacon can refuse a 51st monitor. It must not stop checking the existing 50.
- **Show usage where it is used**, not only in the billing settings.

For the API, return everything the UI needs to explain the situation:

```json
{ "title": "Plan limit reached", "status": 402,
  "entitlement": "ai_summary", "used": 200, "limit": 200, "resetsAt": "2026-06-01T00:00:00Z" }
```

## Sending usage to billing

If usage is on the invoice, your totals go to the provider's metering API, by a job, with an idempotency key, for example hourly. Two traps:

- **Periods.** Billing periods start on the day of the subscription and not on the first of the month. Use the period from the subscription.
- **Late events.** Usage from 23:59 may arrive at 00:03. Decide by the *event's* time, and wait a little before closing a period.

Compare your totals with the invoice regularly. Revenue disappears silently here.

## ▶ Walkthrough

<SequencePlayer
  title="AI credits: reserve, run, settle"
  :actors="[
    { id: 'u', label: 'Browser', icon: '🌐' },
    { id: 'a', label: 'API', icon: '🖥️' },
    { id: 'd', label: 'Usage', icon: '📊' },
    { id: 'm', label: 'AI provider', icon: '✨' },
  ]"
  :steps="[
    { from: 'u', to: 'a', label: 'summarize incident 42', say: 'The user asks for an AI summary. Its cost is not known in advance.' },
    { from: 'a', to: 'd', label: 'reserve 5,000 tokens', say: 'The API reserves a generous estimate in one atomic step. It succeeds only if enough credit is left.' },
    { from: 'd', to: 'a', label: 'reservation r7, expires in 5 min', kind: 'res', say: 'The reservation has an expiry, in case the process dies.' },
    { from: 'a', to: 'm', label: 'generate, max 5,000 tokens', say: 'The call has a hard maximum, equal to the reservation. It can never cost more than expected.' },
    { from: 'm', to: 'a', label: 'done: 1,840 tokens', kind: 'res', say: 'The provider reports what was really used.' },
    { from: 'a', to: 'd', label: 'settle r7: 1,840', say: 'The API records the actual amount under the reservation id and releases the rest. Repeating this step changes nothing.' },
    { from: 'a', to: 'u', label: '200 + remaining credits', kind: 'res', say: 'The response includes the new balance, so the interface can update its usage bar right away.' },
    { from: 'u', to: 'a', label: 'another summary', say: 'Later the credit is used up.' },
    { from: 'a', to: 'u', label: '402 used, limit, resetsAt', kind: 'error', say: 'The refusal explains itself: what was used, what is included, and when it resets.' },
  ]"
/>

## ⚖️ Build or buy

Stock limits: build, they are one query. Flow limits with modest volume: build with the table above. High-volume usage billing: look at Stripe's meters, or at specialists such as Orb, Metronome, Lago or
OpenMeter. Keep the raw events yourself in any case.

## Common pitfalls

::: warning Counting in the analytics tool
Product analytics loses events by design: ad blockers, closed tabs, sampling. It is fine for trends and unacceptable for invoices.
:::

::: warning No spending cap
A customer's script loops overnight and creates a $9,000 invoice. You will refund it, and lose their trust as well. Offer caps and alert on unusual jumps.
:::

## Quiz

<Quiz :questions="[
  { q: 'What makes a usage event safe to send twice?', options: ['A timestamp', 'An id derived from what was used, with a unique constraint', 'HTTPS', 'A small quantity'], answer: 1, explain: 'The second insert with the same id does nothing, so retries cannot inflate the count.' },
  { q: 'Two requests arrive at 49 of 50. How do you prevent 51?', options: ['Check twice in the browser', 'Add a delay', 'Use a bigger limit', 'Use an atomic conditional update or a lock per organization'], answer: 3, explain: 'Reading and writing have to be one step. Otherwise both requests see the same old number.' },
  { q: 'Why reserve credits before an AI call?', options: ['The cost is known only afterwards, and a check after the call would be too late', 'The provider requires it', 'It makes the call faster', 'It avoids rate limits'], answer: 0, explain: 'Reserve an upper bound, run with that bound, then settle the real amount.' },
  { q: 'An organization exceeds its monitor limit after a downgrade. What is the best behavior?', options: ['Delete the extra monitors', 'Lock the account', 'Keep the data readable, block new ones, and let them choose what to keep active', 'Ignore it forever'], answer: 2, explain: 'Never destroy customer data because of billing. Block growth and let the customer decide.' },
]" />

## Key takeaways

- Distinguish **stock, flow and rate** limits.
- Record **usage events with meaningful ids**, and derive totals from them.
- Make the check at the limit **atomic**.
- Unknown costs: **reserve, run, settle**, with a cap.
- Warn early, keep reading possible, and **never delete data over a limit**.
