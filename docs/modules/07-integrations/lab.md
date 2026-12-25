# Lab: outbound webhooks

**Goal:** operate a webhook sender that customers could trust, and see why each of its safety measures exists.

<LabLink lab="07-integrations" />

**Time:** about 60 minutes. **Infrastructure:** none. The demo "customer" is a route on the same server.

## What is in the box

| File | What it does |
| --- | --- |
| `src/api-keys.ts` | Create, authenticate, scope and revoke keys. Only hashes are stored. |
| `src/webhooks.ts` | Signing (Standard Webhooks), URL checks, retry schedule, disabling endpoints |
| `src/server.ts` | An API protected by a key, a worker loop, and the pretend customer |
| `test/integrations.test.ts` | Six tests with a fake clock, so a day of retries takes milliseconds |

## Step 1 — run it

```bash
cd labs/07-integrations
npm install
npm test
npm run dev
```

The server prints an API key once. Copy it.

```bash
KEY=beacon_live_…
curl -s -X POST localhost:3000/v1/monitors -H "authorization: Bearer $KEY"
curl -s localhost:3000/v1/deliveries
```

In the server terminal you see the customer's side: `signature valid`, followed by the payload.

## Step 2 — disappoint the customer

In `src/server.ts`, make the `/customer` route return `500` and create another monitor. `/v1/deliveries` shows `attempt: 1` and `nextAt` about a minute ahead. Undo the change, wait, and watch the delivery succeed with the same id.

## Step 3 — probe the URL guard

Read `isAllowedUrl` and the list of bad URLs in the tests. `https://2130706433/` looks strange: it is `127.0.0.1` written as one number. The `URL` parser normalizes it, which is why the check uses `new URL(raw).hostname` and not a regular
expression on the text.

::: warning What this guard does not cover
A host name such as `internal.evil.example` can *resolve* to `10.0.0.5`. The function sees only the name. Exercise 3 closes the gap.
:::

## Exercises

### 1. A resend button

Add `resend(deliveryId)`: the same id and body, a new attempt right away. What should happen to a delivery that has already succeeded?

::: details Hint
Allow it. Customers use this after fixing a bug on their side. Because the id stays the same, a receiver that deduplicates will skip it, so document that, or offer "send as new message" as a second option.
:::

### 2. Rotate the secret

Allow two active secrets per endpoint for 24 hours, and sign with both.

::: details Solution
The header may contain several signatures separated by spaces, and `verifyWebhook` already accepts any of them:

```ts
'webhook-signature': endpoint.secrets.map((s) => signWebhook(s, d.id, timestamp, d.body)).join(' ')
```

The customer switches to the new secret at any time during these 24 hours and does not lose a message.
:::

### 3. Check the resolved address

Resolve the host before sending and refuse it if *any* returned address is internal. Then connect to exactly that address.

::: details Hint
`undici`'s `Agent` accepts `connect: { lookup }`. Write a lookup function that calls `dns.lookup` with `all: true`, checks each address against the block list (including IPv6 ranges such as `::1`, `fc00::/7` and `fe80::/10`), and
passes on the result. Check and connection then use the same answer, so DNS cannot change in between.
:::

### 4. Key expiry and "last used"

Add an optional `expiresAt` to keys and an endpoint that lists them with hint, scopes and last use. Never return the hash.

## Stretch goals

- Verify your signatures with the official `standardwebhooks` package.
- Build the settings page: endpoints, a delivery log with status codes, and the resend button.

## What you practiced

Hashed and scoped keys, standard signatures, retry schedules, isolating bad endpoints, and SSRF defense.
