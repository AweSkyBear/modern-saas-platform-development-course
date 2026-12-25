# Lab: a migration safety gate

**Goal:** let CI refuse migrations that would break the running version or lock a busy table, and repair one that fails.

<LabLink lab="08-shipping" />

::: tip This lab is a command-line tool
There is no server here. Use `npm run check` where the box above says `npm run dev`.
:::

**Time:** about 45 minutes. **Infrastructure:** none. Docker is optional for step 4.

## What is in the box

| File | What it does |
| --- | --- |
| `src/check-migrations.ts` | Seven rules, each a small function and an explanation |
| `src/cli.ts` | Reads a folder, prints findings, exits with 1 |
| `src/rollout.ts` | Stable percentage rollouts by organization |
| `migrations/` | Three migrations. The third is wrong on purpose. |
| `Dockerfile`, `workflows/ci.yml` | Templates for your own project |

## Step 1 — see it refuse

```bash
cd labs/08-shipping
npm install
npm test
npm run check
```

```text
✔ 001_monitors.sql
✔ 002_expand_display_name.sql
✘ 003_risky.sql
    [rename] Renames break the running version. …
    [index-not-concurrent] Blocks writes while building. …
    [not-null-without-default] Fails on a non-empty table, …
```

The command ends with exit code 1, and that is all CI needs to stop.

Notice that `001` also creates an index without `concurrently`, yet passes. The table is created in the same file, so it is empty and nobody uses it.

## Step 2 — read the rules

Each rule is a regular expression on normalized SQL. That is easy to read and easy to fool: a string literal containing a semicolon confuses it, for example. Real tools such as **squawk** parse SQL properly. The idea is the same.

There is also an escape hatch: a comment `-- safe: reason` above the statement. It appears in the diff, so a reviewer sees the claim and can question it.

## Exercises

### 1. Repair the migration

Rewrite `003_risky.sql` so that `npm run check` passes and the goal is still reached: a column called `target_url`, an index on `display_name`, and a mandatory `region`.

::: details Solution
```sql
-- expand only; the old version keeps working
alter table monitors add column target_url text;
alter table monitors add column region text not null default 'eu';
create index concurrently monitors_display_name on monitors (display_name);
```

Copying `url` to `target_url` is a job. Dropping `url` is a later migration with `-- safe: unused since release X`. And since `create index concurrently` cannot run inside a transaction, it belongs in its own file if your migration tool wraps each file in one.
:::

### 2. Write a rule

Flag an `update` or `delete` without a `where`. Write the test first.

::: details Solution
```ts
{ id: 'unbounded-write', test: (s) => /^(update|delete from) /.test(s) && !/ where /.test(s),
  message: 'Touches every row in one transaction. Backfill in batches with a job.' },
```
:::

### 3. Forbid mixing

A migration that both adds *and* drops something is nearly always an expand and a contract in one release. Report it, even if each statement has a `safe` comment.

### 4. Roll out by percentage

`isOn({ percent: 10 }, orgId)` is on for about 10 percent. Print the first 20 organizations that are on for 10, 25 and 50 percent, and convince yourself that nobody drops out as the percentage grows. Then remove `flag:` from the hash in `bucket()`. What changes when you have five flags at 10
percent each?

::: details Answer
All five flags now hit the *same* 10 percent of customers. The same unlucky organizations get every experiment, and the others get none. Including the flag name shuffles the order for each flag.
:::

## Stretch goals

- Build the image with `docker build -t shipping .` and look at `docker history shipping`. Which layer is the largest?
- Copy the check into a project of your own, with the workflow from `workflows/ci.yml`.

## What you practiced

Compatibility between versions, locks, expand/contract, reviewable exceptions, and stable rollouts.
