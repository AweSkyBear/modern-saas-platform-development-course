# Module 06 — Billing & Entitlements

This is where a web app becomes a business. Charging a card is the easy part, since a provider does it for you. The engineering is in keeping *what
customers paid for* and *what the product lets them do* in agreement, while cards expire, webhooks arrive twice and sales makes promises.

## What you'll learn

- Model **plans, prices and the subscription lifecycle**, including failed payments.
- Process **payment webhooks** correctly: signed, repeated and out of order.
- Meter **usage** for limits and for invoices.
- Separate **entitlements** from plans, and both from **feature flags**.

## Why it matters for frontend developers

Pricing pages, checkout, upgrade dialogs, usage bars, "your payment failed" banners: billing has more UI states than almost any other area. They become manageable once
the server exposes one clean answer to "what may this organization do?".

## Lessons

| # | Lesson | In one line |
| --- | --- | --- |
| 1 | [Pricing models & the subscription lifecycle](/modules/06-billing/01-subscriptions) | Trials, proration, dunning, and the states between |
| 2 | [Checkout & payment webhooks](/modules/06-billing/02-payment-webhooks) | Why the success page must not grant anything |
| 3 | [Usage metering & quotas](/modules/06-billing/03-usage-metering) | Counting correctly, limiting kindly |
| 4 | [Entitlements & feature flags](/modules/06-billing/04-entitlements-flags) | Never write `plan === 'pro'` |
| — | [Lab: webhooks to entitlements](/modules/06-billing/lab) | A fake payment provider that misbehaves on purpose |

## Prerequisites

- [Background workers & queues](/modules/04-async/02-background-jobs): idempotency and retries.
- [The core SaaS data model](/modules/03-tenancy/01-core-data-model): the organization pays.

## The lab

A fake payment provider sends signed events to your webhook: duplicates, late ones and forged ones. You trace how they become entitlements, and then add usage limits and
a downgrade that does not destroy data.

::: warning Not legal or tax advice
Taxes, invoices and consumer rights differ by country. These lessons explain how the systems work. Let an accountant confirm what applies to you.
:::
