# Build guide (milestones)

> After this guide you have built a complete small SaaS, or taken one apart, and you know why each piece is there.

## Why it matters

Tutorials show each piece on its own. In a real product they touch: creating a monitor involves session, membership, role, plan, transaction, row-level security and audit log, in 25 lines. Those 25 lines are what this module is about.

## A tour of the reference

Start it with `npm run dev`, and open `http://localhost:3000`:

1. Enter any email address. The sign-in link appears **in the terminal**. Open it.
2. Create an organization, for example *Acme* with the URL `acme`.
3. Add two monitors. The third fails: the free plan ends here.
4. Choose **Switch plan (demo checkout)**. A signed webhook arrives, as from a real provider, and the limit is gone.
5. Simulate an **outage** for a monitor. After about two seconds it is down, and the terminal shows the email.
6. Open `/status/acme` in a private window. This is what your customers' customers see.
7. Look at the audit log: the organization, each monitor and the change of plan, with who did it.

| File | Responsibility | Comes from |
| --- | --- | --- |
| `src/db.ts` | Schema, RLS, `withTenant`, `audit`, `enqueue` | [Module 03](/modules/03-tenancy/), [10](/modules/10-compliance/) |
| `src/plans.ts` | Plans and roles as data | [Module 05](/modules/05-identity/), [06](/modules/06-billing/) |
| `src/app.ts` | Pipeline and all routes | [Module 02](/modules/02-api/), 05, 06 |
| `src/worker.ts` | Checks, incidents, notification jobs | [Module 04](/modules/04-async/), [07](/modules/07-integrations/) |
| `src/server.ts` | Connects real dependencies, demo controls | [Module 08](/modules/08-shipping/) |
| `public/` | Small UI without a framework, to be replaced by you | |

## Building it yourself

Each milestone ends with a check. Continue only when it passes, and write the check **as an automated test**.

### 1. Skeleton (1 h)

Hono, a health route, request id, JSON logs, secure headers, error handler. The app is created by a function that receives its dependencies, so tests can call `app.request()` without a network.

**Check:** an exception in a route yields a `500` without details, and the log contains the stack with the request id.

### 2. Data model (1–2 h)

`users`, `organizations`, `memberships`, `monitors`, `audit_log`. Every tenant table gets `org_id`, a policy, and `force row level security`. All access goes through `withTenant(db, orgId, fn)`.

**Check:** a query without a tenant returns zero rows.

### 3. Sign-in (1–2 h)

Magic links: a random token, stored only as a hash, valid for 15 minutes, used once. Then a session in an `HttpOnly` cookie.

**Check:** the same link fails the second time, even with two requests at once. The trick is `delete … returning`.

### 4. Organizations and roles (1 h)

The middleware `allow('monitor:write')` reads the organization from the URL, **loads the membership of the signed-in user**, and checks the permission. Not a member: `404`. Member without the right: `403`.

**Check:** Gus gets a `404` for every route of Acme. A viewer can read and cannot write.

### 5. Monitors with a limit (1 h)

Count and insert under a lock, in the same transaction as the audit entry. Limit reached: `402` with the name of the entitlement.

**Check:** three simultaneous requests on the free plan create exactly two monitors. (Only a database with several connections really puts the lock to the test. See exercise 5.)

### 6. Billing (1 h)

A webhook endpoint: verify the signature over the raw body, store the event id, change the plan, write the audit entry, all in one transaction.

**Check:** a wrong signature gives `400`. The same event twice produces one audit entry.

### 7. Worker (2 h)

Two loops: run checks and process jobs. A change of status, its incident and its notification job commit together. The slow network call stays *outside* the transaction.

**Check:** the email provider fails once. The email still arrives, and there is one incident and not two.

### 8. Public page (1 h)

Rendered on the server, escaped, without a session, with `s-maxage=10`.

**Check:** a monitor named `<script>` shows up as text.

::: tip 🌉 Frontend bridge
Now replace `public/` with an app in your favorite framework. The API stays as it is. Start with a central API client that knows what to do with `401` (sign in), `402` (upgrade dialog), `403` (ask an admin) and `404`.
:::

## ▶ Walkthrough

<SequencePlayer
  title="One outage through all layers of Beacon"
  :actors="[
    { id: 'w', label: 'Worker', icon: '⚙️' },
    { id: 's', label: 'Acme site', icon: '🏢' },
    { id: 'd', label: 'Postgres', icon: '🐘' },
    { id: 'e', label: 'Email', icon: '✉️' },
    { id: 'v', label: 'Visitor', icon: '👤' },
  ]"
  :steps="[
    { from: 'w', to: 's', label: 'GET /health', say: 'The worker checks the website of Acme. No transaction is open while it waits.' },
    { from: 's', to: 'w', label: 'timeout', kind: 'error', say: 'There is no answer.' },
    { from: 'w', to: 'd', label: 'begin: status up to down', say: 'A transaction begins. The status changes only if it was different before, so repeated checks do not create new incidents.' },
    { from: 'w', to: 'd', label: 'incident + job, commit', say: 'Incident and notification job are stored in the same transaction. Either all three exist, or none.' },
    { from: 'v', to: 'd', label: '/status/acme via CDN', say: 'A visitor opens the status page. At most ten seconds later the CDN has the new state.' },
    { from: 'w', to: 'd', label: 'take job (skip locked)', say: 'The job loop picks up the notification.' },
    { from: 'w', to: 'e', label: 'send to Ada and Max', say: 'It sends the message to owners and members. Viewers are left out.' },
    { from: 'e', to: 'w', label: '503', kind: 'error', say: 'The email provider is having a bad moment. The job goes back into the queue with a delay.' },
    { from: 'w', to: 'e', label: 'second attempt', say: 'A second later it works.' },
    { from: 'w', to: 'd', label: 'up again: incident resolved', say: 'When the site recovers, the same path runs in the other direction. The incident is closed, and everyone is told.' },
  ]"
/>

## Extension exercises

Choose what you need for your work. The first three belong in every real version.

### 1. Invitations

Owners invite by email and role. A single-use token, valid for 7 days. The sign-in address must match the invited one. And do not forget: the last owner can neither leave nor be demoted.

### 2. One email per person

`runJob` sends to all recipients in one job. If the second address fails, the first gets the message *twice*. Create one job for each recipient, with a `dedupe_key` from incident, status and user.

::: details Hint
Let the first job only fan out: read the recipients and call `enqueue` for each, in one transaction. Add a test with a provider that fails for one address only.
:::

### 3. A real check, safe against SSRF

`server.ts` only simulates checks. Write a `probe(url)` that really makes a request:

- only `https`, a timeout of 5 seconds, `redirect: 'manual'`, and do not read the body
- resolve the name and refuse private, loopback and link-local addresses (IPv4 **and** IPv6)
- connect to exactly the address you checked

::: details Hint
See [exercise 3 of the webhook lab](/modules/07-integrations/lab): an `undici` agent with its own `lookup`. Test it with `https://localhost`, `https://169.254.169.254` and a name that resolves to `127.0.0.1`. Then require two failures in a row before a monitor counts as down.
:::

### 4. Stripe in test mode

Replace the demo checkout by a real session and the endpoint's signature check by the SDK. Keep `processed_events`. Use test keys only.

### 5. Real Postgres

Replace PGlite with `pg` and a pool. Connect as a role that is **neither superuser nor owner** of the tables, and run the isolation tests again. Then remove the lock in `POST …/monitors`: with real parallel connections, the test for the plan limit can now fail.

### 6. Live updates

Add SSE to the dashboard. Send only "monitors changed", and let the client refetch.

### 7. Take an existing gap seriously

Search the reference for three things you would not accept in production, and compare with the [next lesson](/modules/11-capstone/03-ship).

## Common pitfalls

::: warning The interface first
A pretty dashboard is motivating but hides gaps in milestones 2 to 5. Tests with two organizations come before the first component.
:::

::: warning Copying the reference instead of understanding it
Remove one safeguard at a time and see which test fails. Without the event id, the billing test does. Without the lock around the plan limit, **none does**: PGlite has a single connection, so transactions run one after another
anyway. On a real server with a pool the race is back, and exercise 5 is where you can prove it.
:::

## Quiz

<Quiz :questions="[
  { q: 'Why does the uptime check happen outside the transaction?', options: ['Postgres has no network access', 'A slow website would otherwise hold a database connection and locks for seconds', 'Checks need no database', 'It makes tests harder'], answer: 1, explain: 'Transactions should contain only fast database work. Do the slow part first and then store the result.' },
  { q: 'Why are incident and notification job created in one transaction?', options: ['So that neither exists without the other', 'To save a connection', 'Because of RLS', 'To send faster'], answer: 0, explain: 'If the process crashes in between, you would otherwise have an incident nobody hears about.' },
  { q: 'What protects against three simultaneous requests at a limit of two?', options: ['A disabled button', 'The primary key', 'The CSRF check', 'A lock per organization around counting and inserting'], answer: 3, explain: 'Without it, all three requests count zero and all three insert.' },
  { q: 'Gus calls a route of Acme. Why 404 and not 403?', options: ['403 is outdated', 'The route does not exist', 'A 403 would confirm that the organization exists', 'It saves a query'], answer: 2, explain: 'Outsiders should not learn which customers you have. Members lacking a right do get a 403.' },
]" />

## Key takeaways

- The value lies in the **seams**: session, membership, plan, transaction and audit in one request.
- Every milestone ends with a **test**, and the first ones use two organizations.
- **Slow work outside, related changes inside** the transaction.
- Dependencies are passed in, so everything can be tested **without a network**.
- Remove a safeguard and see what fails. That is the quickest way to understand it.
