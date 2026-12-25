# Public API, API keys & webhooks

> After this lesson you can open your platform to customers' code: keys they can manage, an API that does not break under them, and webhooks they can trust.

## Why it matters

"Can Beacon open a ticket in our Jira when something goes down?" You can build a Jira integration, then one for Linear, then for ServiceNow. Or you offer an **API** and **webhooks**, and customers, or tools such as Zapier and n8n, connect
the rest themselves.

A public API makes your product harder to replace. It is also a promise: code you have never seen depends on it and will not be updated when you change your mind.

## API keys

Browsers have sessions, scripts need keys. The rules resemble those for passwords, with some differences:

- **Show once**, at creation. Afterwards only the last four characters.
- **Store a hash.** SHA-256 is enough here, unlike for passwords, because a key has 256 random bits and cannot be guessed.
- **Recognizable prefix**: `beacon_live_…`, `beacon_test_…`. People can see what it is, and secret scanners such as GitHub's can detect leaked keys and tell you.
- **Belongs to the organization**, not to a person, so that it survives when people leave. Do record who created it.
- **Scopes**: `monitors:read` for a dashboard, `monitors:write` for a deploy script. Default to the minimum.
- **Two active keys at once**, so customers can rotate without downtime. Show "last used" next to each, since that answers the question "can I delete this one?".

::: tip 🌉 Frontend bridge
The page for creating a key is a small UX exercise: reveal once, a copy button, a clear warning, and a dialog that does not close when somebody clicks beside it. A key lost because of an accidental click means starting over.
:::

If *other companies* want to build apps for *your* customers, keys are not enough. Then you become an **OAuth provider**: the customer clicks "Allow", and the app receives a limited, revocable token. Build it when a real partner asks.

## An API that others depend on

The contract principles from [module 02](/modules/02-api/02-api-contracts) apply twice over. In addition:

- **Dogfooding**: use the same API in your own frontend wherever possible. Then it is complete and tested.
- **Versioning**: a version in the path (`/v1`) for the rare big break. Within a version only additions are allowed. Some providers use dated versions that are fixed per key.
- **Deprecation**: announce, send `Deprecation` and `Sunset` headers, look at the logs to see *who* is still using it, and write to those customers. Then switch it off.
- **Limits per key or organization**, with `Retry-After`.
- **Documentation**, generated from OpenAPI, with examples to copy. For most customers the docs *are* the API.
- **An audit entry** for changes made through a key: "API key *deploy-bot* deleted a monitor".

## Outbound webhooks

An API answers questions. Webhooks tell customers *when to ask*. You are now on the sending side of what you received in [module 06](/modules/06-billing/02-payment-webhooks), and you owe your customers the same quality:

| You promise | You need |
| --- | --- |
| It is really from you | A signature with timestamp, using one secret per endpoint |
| It arrives, even if you are down for a while | Retries spread over a day or more |
| You can detect duplicates | A stable message id, the same on each retry |
| You can see what happened | A delivery log with status codes and a "resend" button |

Do not invent a signature scheme. The **Standard Webhooks** specification defines three headers (`webhook-id`, `webhook-timestamp`, `webhook-signature`), and libraries for verifying exist in many languages.

Send small payloads with ids, a type and a timestamp. If the data is sensitive, send only the id and let the customer fetch the rest with their key.

**An endpoint that is always failing** costs you workers and blocks others. Give every endpoint its own line of deliveries, use a timeout of a few seconds, and disable it after several days without success, with an email to the
customer.

## The dangerous part: SSRF

A customer gives you a URL, and *your server* calls it. What if the URL is `http://169.254.169.254/`? That is the metadata service of many clouds, reachable only from inside, and it may hand out credentials. Or
`http://localhost:6379`, your Redis. This attack is called **server-side request forgery**.

Defenses, all of them:

1. Only `https`.
2. Resolve the host name and refuse **private and internal addresses**.
3. Connect to exactly the address you checked. Otherwise DNS may give a different answer the second time.
4. **Do not follow redirects.**
5. Do not show the full response body in the delivery log.
6. Ideally, send from an isolated network, or through a proxy that can reach nothing internal.

The same applies to every feature that fetches a URL for a user: link previews, imports, avatars from a URL, and Beacon's own monitors.

## ▶ Walkthrough

<SequencePlayer
  title="A webhook that survives an outage at the customer"
  :actors="[
    { id: 'b', label: 'Beacon', icon: '🖥️' },
    { id: 'q', label: 'Deliveries', icon: '📮' },
    { id: 'c', label: 'Acme server', icon: '🏢' },
  ]"
  :steps="[
    { from: 'b', to: 'q', label: 'monitor.down for Acme', kind: 'event', say: 'Something happens in the Acme organization. One delivery is stored for each endpoint that subscribed to this event.' },
    { from: 'q', to: 'q', label: 'https? public address?', say: 'Before sending, the address is checked. Internal targets are refused.' },
    { from: 'q', to: 'c', label: 'POST msg_1 + signature', say: 'The message goes out with an id, a timestamp and a signature.' },
    { from: 'c', to: 'q', label: '502', kind: 'error', say: 'The Acme server is being updated and answers with an error.' },
    { from: 'q', to: 'c', label: 'after 1 min: msg_1', say: 'After a minute Beacon tries again. The id is the same, and the signature is fresh.' },
    { from: 'c', to: 'c', label: 'processed, then timeout', kind: 'error', say: 'This time Acme processes the message, but the response is too slow and Beacon gives up waiting.' },
    { from: 'q', to: 'c', label: 'after 5 min: msg_1', say: 'So Beacon sends it a third time.' },
    { from: 'c', to: 'c', label: 'verify, msg_1 already seen', say: 'Acme verifies the signature, recognizes the id, and skips the work.' },
    { from: 'c', to: 'q', label: '204', kind: 'res', say: 'It confirms. The delivery is complete, and the log shows all three attempts.' },
  ]"
/>

## ⚖️ Build or buy

- **API keys**: build, about a hundred lines. Some auth vendors include them.
- **Webhook sending**: build a simple version as in the lab, or buy (Svix, Hookdeck) when customers expect a portal with logs and replays.
- **Integrations** with dozens of tools: publish a Zapier or Make app first. Build native integrations for the two or three that customers ask for most. Unified-API vendors (Merge, Nango) help in between.
- **AI agents** are a new kind of API client. An MCP server on top of your public API is a thin layer when the API is clean, with the same scopes and limits.

## Common pitfalls

::: warning Keys in the browser
An API key in frontend code is public. If customers want to call you from their website, offer a separate kind of key that is safe to publish and can do very little.
:::

::: warning Exposing your internal API
Endpoints built for one screen are not a public API. Publish a small, deliberate set, and grow it on request.
:::

::: warning Promising exactly-once
Nobody can. Promise "at least once", document the id, and show how to deduplicate.
:::

## Quiz

<Quiz :questions="[
  { q: 'Why is a fast hash acceptable for API keys but not for passwords?', options: ['Keys are less important', 'A key has so much randomness that guessing is hopeless', 'Keys are shorter', 'Passwords are not hashed'], answer: 1, explain: 'Slow hashes protect low-entropy secrets chosen by people. 256 random bits need no such help.' },
  { q: 'A customer registers the webhook URL <code>https://169.254.169.254/latest</code>. What are they trying to do?', options: ['Test the timeout', 'Use IPv6', 'Make your server call an internal cloud service (SSRF)', 'Skip the signature'], answer: 2, explain: 'It is the metadata address of many clouds. Refuse private and link-local ranges, also after DNS resolution.' },
  { q: 'What must stay the same on every retry of a webhook?', options: ['The message id', 'The timestamp', 'The signature', 'The IP address'], answer: 0, explain: 'The id lets the receiver recognize duplicates. Timestamp and signature are renewed for each attempt.' },
  { q: 'Who should own an API key used by a deploy script?', options: ['The developer who created it', 'The support team', 'Nobody', 'The organization, with a record of who created it'], answer: 3, explain: 'Personal keys stop working, or worse, keep working unnoticed, when that person leaves.' },
]" />

## Key takeaways

- API keys: **prefix, hash, scopes, shown once**, owned by the organization.
- A public API is a **promise**: add only, deprecate slowly, find out who still uses the old version.
- Webhooks: **signed, retried, deduplicable, visible**. Follow **Standard Webhooks**.
- Every URL from a customer is an **SSRF** risk.
- Keep endpoints separate so that **one broken customer** cannot delay the rest.
