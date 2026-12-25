# Checkout & payment webhooks

> After this lesson you can connect a payment provider so that every successful payment unlocks the plan exactly once, whatever the network does.

## Why it matters

The obvious implementation: after payment, the provider redirects to `/billing/success`, and that page calls `POST /upgrade`. It passes every demo.

Then a customer pays and closes the tab before the redirect. Money taken, nothing unlocked. Another customer discovers that opening `/billing/success` by hand unlocks the plan
for free.

The redirect tells the **user** something. Only the **webhook** tells your **server**.

## The flow

1. The user clicks *Upgrade*. Your API creates a **checkout session** at the provider, with the price and your `org_id` as metadata, and returns its URL.
2. The browser goes to the hosted payment page. Card data, 3-D Secure and wallets are handled there.
3. After payment the provider does two things *independently*: it redirects the browser, and it sends a webhook to your server.
4. The webhook handler updates your copy of the subscription.

The server chooses the price in step 1. The browser says "team, yearly", and your API looks up the matching price id. An amount from the client is never used.

## A webhook is an unauthenticated request from the internet

Anyone can send `POST /webhooks/billing`. The provider therefore signs each request with a shared secret:

```http
Stripe-Signature: t=1767225600,v1=5257a869e7…
```

The signature is `HMAC-SHA256(secret, timestamp + "." + body)`. You calculate the same value and compare. Three details matter:

- **Use the raw body.** `JSON.stringify(JSON.parse(body))` may change spaces or number formats, and the signature no longer matches. This is the most common webhook bug. In
  most frameworks you must read the text *before* a JSON middleware does.
- **Check the timestamp**, five minutes of tolerance is typical, so a recorded request cannot be replayed next year.
- **Compare in constant time** with `timingSafeEqual`.

In production use the provider's SDK function for it. The lab shows what happens inside.

## Four things that will happen

**Events arrive twice.** Delivery is at-least-once. Store the event id in a table with a unique constraint, in the same transaction as the change.

**Events arrive in the wrong order.** `updated` may overtake `created`. The most robust answer is to treat an event as a *hint* and **fetch the current state** from the provider:

```ts
app.post('/webhooks/billing', async (c) => {
  const raw = await c.req.text()
  const event = verifyOrThrow(raw, c.req.header('stripe-signature'))
  if (await alreadyProcessed(event.id)) return c.json({ received: true })

  const sub = await stripe.subscriptions.retrieve(event.data.object.id)  // the truth, now
  await saveSubscription(sub, event.id)                                  // upsert + event id, one transaction
  return c.json({ received: true })
})
```

Whatever the order, the last write reflects the latest state.

**Events do not arrive.** Your endpoint was down, or someone changed a firewall rule. Providers retry for days, but not forever. Run a **reconciliation job** every night that compares
all active subscriptions with the provider and reports differences. When it finds something, it has just saved you an angry email.

**Your handler is slow.** Providers wait a few seconds, then count it as a failure. Verify, store, answer `200`, and do the rest in a job.

::: tip 🌉 Frontend bridge
Fetching the latest state on an event is the invalidate-and-refetch pattern from [real-time updates](/modules/02-api/03-realtime). It is robust there and robust here, for the same reason: you
never have to merge partial updates.
:::

## The success page race

The redirect often arrives **before** the webhook. The user lands on "Thank you!" and still sees the free plan. Handle it openly:

1. The success page shows "Confirming your payment…" and polls `GET /v1/bootstrap` every second or two.
2. When the plan changes, show the confirmation.
3. After 20 seconds: "This is taking longer than usual. We'll email you when your plan is active."

Alternatively, when the success page loads, your **server** can fetch the checkout session from the provider and run the same `saveSubscription` function as the webhook. It is safe
because the function is idempotent and the information comes from the provider, not from the URL.

## Testing it

- The provider's **test mode** has special card numbers for success, refusal and 3-D Secure.
- Its **CLI** forwards webhooks to `localhost` and can trigger events.
- **Test clocks** advance a subscription by a month in seconds, so you can see renewal and dunning.

Automated tests should send your own signed payloads to the handler: valid, forged, duplicate and out of order. The lab does exactly that.

## ▶ Walkthrough

<SequencePlayer
  title="From the upgrade button to the unlocked plan"
  :actors="[
    { id: 'b', label: 'Browser', icon: '🌐' },
    { id: 'a', label: 'API', icon: '🖥️' },
    { id: 's', label: 'Stripe', icon: '💳' },
    { id: 'd', label: 'Postgres', icon: '🐘' },
  ]"
  :steps="[
    { from: 'b', to: 'a', label: 'POST /billing/checkout team', say: 'Ada clicks Upgrade. The browser sends only the name of the plan.' },
    { from: 'a', to: 's', label: 'create session: price, org_id', say: 'The API checks her permission, chooses the price itself, and attaches the organization id.' },
    { from: 'b', to: 's', label: 'pays on the hosted page', say: 'She pays on the page of the provider. Card details never touch Beacon.' },
    { from: 's', to: 'b', label: '302 /billing/success', kind: 'res', say: 'The provider sends the browser back. This tells the user something, but proves nothing.' },
    { from: 'b', to: 'a', label: 'GET /bootstrap: still free', say: 'The success page is faster than the webhook. It says that payment is being confirmed, and keeps asking.' },
    { from: 's', to: 'a', label: 'webhook + signature', kind: 'event', say: 'Now the webhook arrives. The API verifies the signature over the raw body.' },
    { from: 'a', to: 's', label: 'fetch current subscription', say: 'It treats the event as a hint and asks for the current state.' },
    { from: 'a', to: 'd', label: 'upsert plan + event id', say: 'Plan and event id are stored in one transaction, so a second delivery changes nothing.' },
    { from: 's', to: 'a', label: 'same webhook again', kind: 'event', say: 'The network hiccups and the provider delivers it twice. The event id is known, so the API simply answers OK.' },
    { from: 'b', to: 'a', label: 'GET /bootstrap: team', say: 'The next poll sees the Team plan, and the page celebrates.' },
  ]"
/>

## ⚖️ Build or buy

Use the provider's hosted checkout and customer portal until you have a concrete reason not to. Embedded payment elements are the next step, if conversion on your own page really
matters. What you write yourself is the webhook handler, the local copy and the reconciliation job: about 300 lines you should know well.

## Common pitfalls

::: warning Granting access in the browser
Neither the success URL nor a query parameter nor a message from the frontend may ever change a plan.
:::

::: warning Answering 200 after an error
If saving fails and you answer `200` anyway, the provider considers the event delivered and never sends it again. Let errors become a `500`, and let it retry.
:::

::: warning One secret for all environments
Test events must not reach production. Use separate keys and secrets, and check the `livemode` flag.
:::

## Quiz

<Quiz :questions="[
  { q: 'Why must the signature be checked against the raw request body?', options: ['Parsing and re-serializing can change the bytes, and then the signature does not match', 'JSON is not allowed in webhooks', 'It is faster', 'The body is encrypted'], answer: 0, explain: 'The HMAC covers exact bytes. Any change in whitespace or number format breaks it.' },
  { q: 'How do you deal best with events that arrive out of order?', options: ['Wait a minute before processing', 'Sort them in memory', 'Ask the provider to stop it', 'Treat each event as a hint and fetch the current state'], answer: 3, explain: 'The current state is correct regardless of the order in which the hints arrive.' },
  { q: 'A user lands on the success page, but the plan is still free. What is going on?', options: ['The payment failed', 'The redirect overtook the webhook, so the page should wait and poll', 'The cache is broken', 'The user must log in again'], answer: 1, explain: 'Redirect and webhook are independent. The page should show an honest pending state.' },
  { q: 'What is the reconciliation job for?', options: ['Calculating taxes', 'Sending invoices', 'Finding differences caused by webhooks that never arrived', 'Speeding up checkout'], answer: 2, explain: 'Retries end at some point. A nightly comparison with the provider catches everything that slipped through.' },
]" />

## Key takeaways

- The **redirect informs the user**, and the **webhook informs the server**.
- Verify the **signature over the raw body**, with a timestamp check.
- Expect events to be **duplicated, reordered and lost**: dedupe, fetch the latest state, reconcile.
- Prices come from **your server**, never from the client.
- Design an honest **"confirming payment"** state.
