# Lab: a tamper-evident audit log

**Goal:** build trust in a table. It refuses changes, notices manipulation, and can still forget a person.

<LabLink lab="10-compliance" />

**Time:** about 60 minutes. **Infrastructure:** none (Postgres runs in the Node process).

## What is in the box

| File | What it does |
| --- | --- |
| `src/audit.ts` | Table, triggers, `audit()`, `verifyChain()`, `list()`, `eraseUser()` |
| `src/server.ts` | Role changes that leave a trace, and endpoints to read and verify the log |
| `test/audit.test.ts` | Six tests, including an attacker with full database rights |

## Step 1 — run it

```bash
cd labs/10-compliance
npm install
npm test
npm run dev
```

```bash
curl -s -X POST localhost:3000/acme/members/usr_bo/role/admin
curl -s -X POST localhost:3000/acme/members/usr_bo/role/member
curl -s localhost:3000/acme/audit
curl -s localhost:3000/acme/audit/verify
```

## Step 2 — read the attack

Look at the test in which someone disables the triggers and edits a row. The database cannot prevent this from a superuser. `verifyChain` finds the exact entry, though.

Then look at the test with the anchor. An attacker who removes the *newest* entries leaves a chain that is consistent in itself. Only a hash stored elsewhere reveals that something is missing.

::: tip Why a lock for each organization?
Two parallel changes would both read the same "last hash" and the chain would fork. `audit()` therefore takes an advisory lock per organization, released at the end of the transaction. The price: changes that write audit entries run one after another within one organization. For audit events that is no problem. For millions of events per
second it would be.
:::

## Exercises

### 1. Transaction or nothing

Write a test in which `audit()` throws inside the transaction of a role change. The role must be unchanged afterwards.

### 2. Export with proof

Write `exportCsv(org)` with columns for time, actor, action, target and hash. Then write a script that checks the exported file **without** access to the database.

::: details Hint
The verifier needs precisely the fields that went into the hash, in the same form. Export the canonical JSON as well, or document exactly how it is composed. This is why real formats specify it down to the last space.
:::

### 3. Impersonation

Add an optional `onBehalfOf` to entries. It has to be part of the hash. Display it as "Sam (support) on behalf of Ada".

### 4. Retention

An organization on the Team plan has 30 days of history. How do you delete old entries when deletion is forbidden and the chain must still be verifiable?

::: details One solution
Partition by month and drop entire partitions with a separate, privileged role. Before that, store the last hash of the deleted part as an anchor. The verification then starts from the anchor instead of from the beginning. `verifyChain` already accepts an anchor for the end of the chain; you now need the same for the start.
:::

## Stretch goals

- Build the viewer: filters, sentences for people, "load more" with a cursor.
- Write the current hash of each organization to a file every minute, and verify against it.

## What you practiced

Append-only tables, transactional audit entries, hash chains and their limits, and erasing people without destroying history.
