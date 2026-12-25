# Lab: webhooks to entitlements

**Goal:** follow a payment event from a signed webhook to an unlocked limit, and make sure that forged, duplicated and late events do no harm.

<LabLink lab="06-billing" />

**Time:** about 75 minutes. **Infrastructure:** none. The payment provider is a class in the lab, so no account or card is involved.

## What is in the box

| File | What it does |
| --- | --- |
| `src/signature.ts` | Signs and verifies in Stripe's format, in 15 lines |
| `src/provider.ts` | `FakeStripe`: owns subscriptions, produces signed events |
| `src/entitlements.ts` | Plans, grace period, `resolve()` with overrides |
| `src/app.ts` | The webhook endpoint and one limited resource |
| `test/billing.test.ts` | Seven tests, including out-of-order delivery |

## Step 1 — run it

```bash
cd labs/06-billing
npm install
npm test
npm run dev
```

## Step 2 — hit the wall, then pay

```bash
for i in 1 2 3 4; do curl -s -X POST localhost:3000/acme/monitors; echo; done
```

The fourth answer is a `402` with `used`, `limit` and `upgradeUrl`: everything a good dialog needs. Now "pay" through the demo endpoint, which makes the fake provider send a signed webhook:

```bash
curl -s -X POST localhost:3000/demo/acme/team/active
curl -s localhost:3000/acme/entitlements
curl -s -X POST localhost:3000/acme/monitors
```

Try `past_due` as well. The entitlements stay, because the grace period has started. Then try `canceled`.

## Step 3 — forge a payment

```bash
curl -si localhost:3000/webhooks/billing -H "stripe-signature: t=1,v1=00" \
  -d '{"id":"evt_fake","type":"customer.subscription.updated","data":{"object":{"id":"sub_acme"}}}'
# 400 Bad signature
```

## Step 4 — break it to understand it

| Change in `src/app.ts` | Which test fails, and why? |
| --- | --- |
| Verify `JSON.stringify(JSON.parse(raw))` instead of `raw` | None. Then add a space to the body in `provider.ts` and run them again. |
| Move `processed.add(event.id)` above the `if` | None either. What happens if `getSubscription` throws now? |

The second one is worth writing a test for, because the bug appears only when the provider's API has a bad minute.

## Exercises

### 1. Test the failure path

Write a test in which `getSubscription` throws the first time. The webhook must answer `500`, and the second delivery of the *same event* must succeed.

::: details Solution
```ts
let fail = true
const { app } = createApp({
  webhookSecret: 'whsec_test',
  getSubscription: async (id) => { if (fail) throw new Error('provider down'); return stripe.getSubscription(id) },
  now: () => t,
})
assert.equal((await deliver(e)).status, 500)
fail = false
assert.equal((await deliver(e)).status, 200)
assert.equal((await entitlements()).monitors, 50)
```
Hono turns an uncaught exception into a `500`, which is precisely what makes the provider try again.
:::

### 2. Overrides that expire

BigBank gets 700 monitors until the end of the year. Give overrides a `reason` and an `expiresAt`, and ignore them once they have expired.

### 3. Downgrade without data loss

An organization with 10 monitors falls back to Free. Extend the model so that monitors are `active` or `paused`. After the downgrade the three oldest stay active and the others are paused. After an upgrade everything is
active again.

::: details Hint
Do not store the pause. Calculate it: sort by creation date, and the first `limit` monitors are active. Then there is nothing to repair when the plan changes again.
:::

### 4. Reconcile

Write `reconcile(subscriptions)` that compares local copies with the provider and returns the differences. Simulate a lost webhook by calling `stripe.set(…)` without delivering the event.

## Stretch goals

- Build the upgrade dialog as a component that receives the `402` body and nothing else.
- Create a free Stripe **test mode** account, forward events to this lab with the Stripe CLI, and replace `FakeStripe` with the SDK. Use test keys only.

## What you practiced

Signature verification, idempotent event handling, fetch-latest, grace periods, overrides, and enforcing limits on the server.
