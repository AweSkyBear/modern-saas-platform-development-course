# API contracts the frontend can trust

> After this lesson you can design an API whose types, errors and retries are predictable, and change it
> without breaking the clients already out there.

## Why it matters

A user double-clicks "Create monitor" on hotel Wi-Fi. The first request succeeded but its response was
lost. Your fetch wrapper retries. Now there are three monitors, a plan limit has been reached, and support
has a ticket.

You could debounce the button, disable it, deduplicate in the store. Or the API could offer a contract in
which **sending the same thing twice is safe**. The best place to solve many frontend problems is the
contract.

## Pick a style

| Style | Pick it when | Watch out for |
| --- | --- | --- |
| **REST + OpenAPI** | Customers or mobile apps will call it, or several languages are involved | Discipline about consistency |
| **tRPC / typed RPC** | One TypeScript team owns both ends in one repo | It is not a public API |
| **GraphQL** | Many clients need very different shapes of the same graph | Per-field authorization, query cost limits, caching |
| **Server functions** | Forms and mutations inside a full-stack framework | They are public endpoints, even if they do not look like it |

A pragmatic SaaS setup is REST for everything a customer might automate one day, since module 07 turns it
into your public API. An internal typed layer on top is fine.

## One schema, both sides

TypeScript types vanish at runtime, so `await res.json() as Monitor` is a wish rather than a check. Put
**schemas** in a shared package and derive everything from them:

```ts
// packages/contract/monitors.ts
export const MonitorInput = z.strictObject({
  name: z.string().trim().min(1).max(80),
  url: z.url({ protocol: /^https$/ }),
  intervalSeconds: z.number().int().min(30).max(3600).default(60),
})
export type MonitorInput = z.input<typeof MonitorInput>
```

- The **server** parses the request with it. `strictObject` rejects unknown fields, which blocks attempts to
  sneak in `orgId` or `role`.
- The **form** uses it for instant validation.
- The **client** parses responses with the output schema, so a breaking change fails at the border with a clear
  message instead of as `undefined` in a chart.
- **OpenAPI** documents and SDKs are generated from it.

Never return database rows directly. Map them to an explicit output type, or the column you add next month
will be public the day you add it.

## One error format

Use **problem details** (RFC 9457) for every failure:

```json
{
  "type": "/problems/validation-failed",
  "title": "Validation failed",
  "status": 422,
  "requestId": "0b9f…",
  "errors": [{ "field": "url", "message": "Must be an https URL" }]
}
```

The frontend then needs exactly one error path: `errors` go to form fields, `title` to a toast, `requestId`
to the "contact support" link. The codes that matter in a SaaS:

| Status | Meaning | UI reaction |
| --- | --- | --- |
| `401` | No valid session | Go to login, remember where they were |
| `402` | Plan does not include this | Show the upgrade dialog |
| `403` | Role does not allow this | "Ask an admin" |
| `404` | Missing, **or belongs to another tenant** | Not-found page |
| `409` | Conflicts with the current state | Reload and let the user decide |
| `422` | Input is invalid | Mark the fields |
| `429` | Too fast | Wait for `Retry-After` |

Technically `402` is reserved, and some teams use `403` with a specific `type` instead. Either works. What
matters is that the UI can tell **"upgrade"** apart from **"ask your admin"**.

## Safe retries

`GET`, `PUT` and `DELETE` can be repeated without harm by definition. `POST` cannot, so let the client name
the *operation*:

```http
POST /v1/monitors
Idempotency-Key: 6f1c2a9e-…
```

The server stores the key together with the response. The same key again returns the stored response and does
no work. The same key with a different body is a `409`, because that is a bug in the client.

Generate the key when the user **starts** the action, for example when the form opens, and not inside the
fetch wrapper. A key per attempt protects nothing.

::: tip 🌉 Frontend bridge
It is the same idea as `key` in a list: a stable identity chosen by you, so that the other side can tell "the
same one again" from "a new one".
:::

## Lists that do not skip

`?page=3` breaks while data changes: insert a row at the top, and page 3 repeats an item. Use a **cursor**, an
opaque pointer to the last item seen:

```http
GET /v1/monitors?limit=50&cursor=eyJ0IjoiMjAyNi0w…
→ { "items": [...], "nextCursor": "eyJ0Ijoi…" }
```

Behind it is `where (created_at, id) < ($1, $2) order by created_at desc, id desc limit 51`, which an index
answers equally fast on page 1 and page 1,000. The extra row tells you whether there is another page. Put a
hard limit on `limit`.

## Changing it later

You will deploy several times a day while old tabs stay open, so every API has **two versions of its client**
in the wild at all times.

- **Safe**: adding an endpoint, an optional input field, or an output field that clients ignore.
- **Breaking**: removing or renaming a field, making an input required, changing a type, or adding an enum value
  that clients handle with an exhaustive `switch`.

For your own frontend, do breaking changes in steps: add the new field, ship the client, remove the old field
later. For external customers, version the API and publish an end date (see
[module 07](/modules/07-integrations/02-public-api-webhooks)).

## ▶ Walkthrough

<SequencePlayer
  title="A lost response and an idempotency key"
  :actors="[
    { id: 'u', label: 'Form', icon: '📝' },
    { id: 'a', label: 'API', icon: '🖥️' },
    { id: 'd', label: 'Postgres', icon: '🐘' },
  ]"
  :steps="[
    { from: 'u', to: 'u', label: 'key = randomUUID()', say: 'The form creates an idempotency key when it opens. The key stands for one intention of the user.' },
    { from: 'u', to: 'a', label: 'POST key=6f1c', say: 'The user submits. The key travels as a header.' },
    { from: 'a', to: 'd', label: 'insert monitor + key 6f1c', say: 'The API stores the monitor and the key with its response, in one transaction.' },
    { from: 'a', to: 'u', label: '201 lost on hotel Wi-Fi', kind: 'error', say: 'The work is done, but the response never arrives. The client cannot tell this apart from a failure.' },
    { from: 'u', to: 'a', label: 'retry POST key=6f1c', say: 'So the client retries with the same key.' },
    { from: 'a', to: 'd', label: 'key 6f1c already exists', say: 'The API finds the key and does not create a second monitor.' },
    { from: 'a', to: 'u', label: '201 same monitor', kind: 'res', say: 'It replays the stored response. For the client it looks like a normal success.' },
    { from: 'u', to: 'a', label: 'POST key=6f1c, other body', kind: 'error', say: 'If the same key arrives with different content, something is wrong in the client.' },
    { from: 'a', to: 'u', label: '409 key reused', kind: 'error', say: 'The API refuses loudly instead of guessing.' },
  ]"
/>

## 🎬 Watch

<VideoEmbed id="-mN3VyJuCjM" title="What Is REST API? Examples And How To Use It: Crash Course System Design #3" author="ByteByteGo" />

## Common pitfalls

::: warning 200 with an error inside
`200 { "success": false }` hides failures from every tool: fetch wrappers, caches, monitoring and customers.
:::

::: warning Leaking internals
A stack trace or an SQL message in a response helps attackers and confuses users. Log the details, return the
request id.
:::

::: warning 403 for other tenants' objects
`403` confirms that the object exists. For anything outside the caller's organization, answer `404`.
:::

## Quiz

<Quiz :questions="[
  { q: 'When should the client create the idempotency key?', options: ['On every fetch attempt', 'Once per user intention, before the first attempt', 'On the server', 'Once per session'], answer: 1, explain: 'All retries of one intention have to share the key. A new key per attempt makes each retry look like a new operation.' },
  { q: 'Which change is breaking?', options: ['Adding an optional query parameter', 'Adding a new endpoint', 'Renaming an output field', 'Adding an output field'], answer: 2, explain: 'Old clients still read the previous name. Add the new field next to the old one and remove the old one later.' },
  { q: 'Why does offset pagination misbehave on live data?', options: ['New rows shift the pages, so items repeat or are skipped', 'It cannot be sorted', 'It needs GraphQL', 'It only works with 100 rows'], answer: 0, explain: 'An offset counts positions, and positions move. A cursor points at a row.' },
  { q: 'A member without the right role and a customer without the right plan hit a wall. What should the API do?', options: ['Return 500 for both', 'Return 200 with a message', 'Return 401 for both', 'Return distinguishable errors, so the UI can say ask an admin or upgrade'], answer: 3, explain: 'The two situations need different actions by different people.' },
]" />

## Key takeaways

- Put **schemas in a shared contract** and parse on both sides of the wire.
- Use **one error format** with a request id and field errors.
- Make creates repeatable with an **idempotency key per intention**.
- Use **cursors** for lists, with a capped limit.
- Assume **old clients always exist**: add first, remove much later.
