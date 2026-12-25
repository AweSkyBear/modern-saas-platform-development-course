# Pricing models & the subscription lifecycle

> After this lesson you can translate a pricing page into data, and handle every state a subscription goes through, including the unpleasant ones.

## Why it matters

"We have three plans, just add a `plan` column." A month later: Acme upgrades on the 14th. What do they pay? Globex's card expired. Do we lock them out today?
Initech cancelled, but paid until December. And sales sold BigBank the Business plan at a special price with 700 monitors.

None of these is exotic. Every subscription business meets all of them in its first year.

## Pricing models

| Model | Example | Engineering consequence |
| --- | --- | --- |
| **Flat tiers** | Free, Team $29, Business $199 | Entitlements per plan |
| **Per seat** | $12 per member per month | Sync the member count with billing |
| **Usage-based** | $0.002 per check, per AI token, per GB | Exact metering ([lesson 3](/modules/06-billing/03-usage-metering)) |
| **Hybrid** | $29 including 50 monitors, $0.50 for each more | All of the above |

For a first version choose flat tiers, possibly with seats. Both can be explained in one sentence and need no metering pipeline.

## The vocabulary

Stripe's names have become the common language, and other providers use similar ones:

- **Product**: what you sell ("Team").
- **Price**: an amount, a currency and an interval. One product has several: monthly, yearly, EUR, USD. Prices are never edited. You create a new one and
  existing customers stay on the old.
- **Customer**: belongs to one of your *organizations*. Store the id.
- **Subscription**: connects a customer to prices and has a **status**.
- **Invoice** and **payment**: created for every period.

The payment provider is the **source of truth** for money. Your database holds a small **copy** (plan, status, period end), because you need it on every request and
cannot call an external API each time.

## The lifecycle

| Status | Meaning | Access |
| --- | --- | --- |
| `trialing` | Trying it out, not charged yet | Full |
| `active` | Paid | Full |
| `past_due` | Renewal failed, retries are running | Full, **plus a banner** |
| `unpaid` / `canceled` | Retries exhausted, or cancelled | Free plan |

Cancelling is the state people get wrong. A customer who clicks "Cancel" has normally paid until the end of the period. The subscription remains `active` with
`cancel_at_period_end = true`, and the UI says "Your plan ends on 31 May" with a button to resume. Access ends when the *period* ends.

## Trials

- **Without a card**: more sign-ups, fewer conversions, and a good fit for products that explain themselves.
- **With a card**: fewer but more serious sign-ups. Remind people before the first charge. In many places the law demands clear information, and it saves you from
  disputes everywhere.
- **Freemium**: a permanent free plan. Free customers cost money too, so the shared tenancy model matters here.

When a trial ends without payment, **reduce access and keep the data**. Many people come back.

## Proration

Acme moves from Team to Business in the middle of the month. The provider credits the unused half of Team and charges half of Business. Let it do the calculation, and show
the *preview* from its API before the customer confirms. A surprising invoice causes more support tickets than most bugs.

A common policy: **upgrades take effect at once** and are prorated; **downgrades apply at the end of the period**, so there is nothing to refund.

## Failed payments

Cards expire, limits are reached, banks say no. For many companies this *involuntary churn* is a considerable part of all cancellations, and most of it can be prevented.
The process of recovering it is called **dunning**:

1. The provider retries over one to three weeks, at times that tend to work.
2. Each failure triggers an email with a link to update the card.
3. The app shows a banner, to those who can act on it.
4. During a **grace period** everything keeps working.
5. After it, the organization falls back to the free plan. The data stays.

::: tip 🌉 Frontend bridge
Show the banner by permission. Someone with `billing:manage` sees "Payment failed. Update card". Everybody else sees nothing or, late in the grace period, "Ask Ada to update the
payment method". Telling twenty colleagues that the bill is unpaid embarrasses your customer.
:::

## Tax and invoices

Selling software internationally means VAT, GST or sales tax in many places, reverse charge for EU companies with a VAT number, and invoices with required details. There are two
ways to deal with it:

- **Payment service provider** plus tax add-on (Stripe with Stripe Tax): it calculates, *you* register and file.
- **Merchant of record** (Paddle, Lemon Squeezy and others): legally *they* sell to your customer and take care of the taxes. The fee is higher and there is much less work.

For a small team that sells worldwide to consumers and small businesses, a merchant of record is often worth its fee.

## ▶ Walkthrough

<SequencePlayer
  title="A renewal fails, and is rescued"
  :actors="[
    { id: 'p', label: 'Provider', icon: '💳' },
    { id: 'a', label: 'Beacon API', icon: '🖥️' },
    { id: 'ada', label: 'Ada (owner)', icon: '👩' },
    { id: 'bo', label: 'Bo (member)', icon: '👨' },
  ]"
  :steps="[
    { from: 'p', to: 'p', label: 'renewal: card expired', kind: 'error', say: 'On the first of the month the provider tries to charge the saved card. The bank refuses.' },
    { from: 'p', to: 'a', label: 'subscription: past_due', kind: 'event', say: 'It tells Beacon that the subscription is past due.' },
    { from: 'a', to: 'a', label: 'grace period: 14 days', say: 'Beacon stores the status and keeps all paid features switched on.' },
    { from: 'a', to: 'ada', label: 'email + banner', kind: 'event', say: 'Ada can manage billing, so she gets an email and sees a banner.' },
    { from: 'bo', to: 'a', label: 'keeps working', say: 'Bo is a member. For him nothing changes, and he sees no banner.' },
    { from: 'p', to: 'p', label: 'retry on day 3: refused', kind: 'error', say: 'The provider tries again on day three. The card is still expired.' },
    { from: 'ada', to: 'p', label: 'updates card in the portal', say: 'On day five Ada opens the customer portal of the provider and enters a new card.' },
    { from: 'p', to: 'a', label: 'subscription: active', kind: 'event', say: 'The outstanding invoice is paid, and Beacon hears that the subscription is active.' },
    { from: 'a', to: 'ada', label: 'banner disappears', kind: 'res', say: 'The banner disappears. No feature was lost, no data was touched, and a customer was saved.' },
  ]"
/>

## ⚖️ Build or buy

Buy payments, always. Handling card numbers yourself puts you in the full scope of **PCI DSS**. With hosted checkout, card data never touches your servers.

Buy the **customer portal** too. Updating cards, downloading invoices and cancelling are screens the provider has already built. Build only what is part of your product: the
pricing page, the plan comparison and the usage display.

## Common pitfalls

::: warning Billing the user
Subscriptions belong to the organization. If they hang on the person who entered the card, everything breaks when that person leaves.
:::

::: warning Calculating money yourself
Proration, rounding, tax and currency conversion are details that lawyers care about. Display the numbers the provider calculates.
:::

::: warning Making cancellation hard
Apart from being hostile, it is illegal in a growing number of places. One click, a short optional question, and a clear end date.
:::

## Quiz

<Quiz :questions="[
  { q: 'A customer cancels a yearly plan in month three. What is the usual behavior?', options: ['Access ends immediately', 'The account is deleted', 'The plan stays active until the end of the paid period, then ends', 'The customer has to call support'], answer: 2, explain: 'They have paid for the period. Show the end date and offer a way to resume.' },
  { q: 'What should happen first when a renewal payment fails?', options: ['Keep access during a grace period while payment is retried', 'Lock the organization', 'Delete the data', 'Downgrade at once'], answer: 0, explain: 'Most failures are expired cards or temporary refusals and are resolved within days.' },
  { q: 'What does a merchant of record do that a payment processor does not?', options: ['Accept credit cards', 'Send webhooks', 'Offer subscriptions', 'Act as the legal seller and take care of sales taxes'], answer: 3, explain: 'It takes over tax registration and filing, for a higher fee.' },
  { q: 'Why keep a local copy of the subscription?', options: ['The provider forgets it', 'You need plan and status on every request and cannot call the provider each time', 'To change prices', 'It is required by PCI'], answer: 1, explain: 'The provider remains the source of truth. The copy makes entitlement checks fast and keeps you running if it is down.' },
]" />

## Key takeaways

- Start with **flat tiers**, and add seats or usage when the business demands it.
- The **provider owns the money**. You keep a small copy per **organization**.
- Learn the states: `trialing`, `active`, `past_due`, `canceled`, and *cancelled but still active*.
- Failed payments get a **grace period**, retries and a discreet banner.
- When access ends, **reduce features and keep the data**.
