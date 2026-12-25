# Module 07 — Integrations & Growth

No SaaS stands alone. It sends email, customers want to automate it, and your own colleagues want to know what is going on inside. This module covers the traffic that leaves your platform.

## What you'll learn

- Send **transactional email and notifications** that arrive, once, in the right channel.
- Offer a **public API** with keys and **webhooks** that customers can rely on.
- Collect **product analytics** and sync customer data to sales and support tools, with privacy in mind.

## Why it matters for frontend developers

You will build the notification center, the API key page and the webhook settings, and you will add the tracking calls. All of them have a server side that decides whether they are trustworthy.

## Lessons

| # | Lesson | In one line |
| --- | --- | --- |
| 1 | [Transactional email & notifications](/modules/07-integrations/01-notifications) | Deliverability, preferences, digests |
| 2 | [Public API, API keys & webhooks](/modules/07-integrations/02-public-api-webhooks) | Letting customers build on you |
| 3 | [Product analytics & CRM sync](/modules/07-integrations/03-analytics-crm) | Events, tracking plans, and data for sales |
| — | [Lab: outbound webhooks](/modules/07-integrations/lab) | Sign, retry, and refuse dangerous URLs |

## Prerequisites

- [Background workers & queues](/modules/04-async/02-background-jobs).
- [Checkout & payment webhooks](/modules/06-billing/02-payment-webhooks): you received webhooks there. Here you send them.

## The lab

You run a webhook sender: signatures that follow an open standard, retries spread over a day, automatic disabling of dead endpoints, and API keys that are stored only as hashes.
