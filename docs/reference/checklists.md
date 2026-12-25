# Checklists

Short lists for recurring tasks. Copy them into your pull request template.

## A new endpoint

- [ ] Input is validated with a schema, and unknown fields are rejected
- [ ] The organization comes from the **membership**, not from the body
- [ ] Permission and, if necessary, entitlement are checked **on the server**
- [ ] Every query runs inside the tenant context
- [ ] A test proves that another tenant gets a `404`
- [ ] Lists are paginated with an upper limit
- [ ] Errors use the common format and reveal nothing internal
- [ ] Repeating the request does no harm (idempotency key where it does)
- [ ] Changes that matter write an audit entry

Read: [API contracts](/modules/02-api/02-api-contracts), [Authorization](/modules/05-identity/03-authorization)

## A new table

- [ ] `org_id not null`, with a foreign key
- [ ] Row-level security **enabled and forced**, policy for reading and writing
- [ ] Index begins with `org_id`
- [ ] Unique constraints include `org_id`
- [ ] Decided: what happens when the organization is deleted?
- [ ] Entry in the data inventory if it contains personal data

Read: [Row-level security](/modules/03-tenancy/03-row-level-security)

## Receiving a webhook

- [ ] Signature over the **raw** body, including the timestamp
- [ ] Event id stored with a unique constraint, in the same transaction
- [ ] Current state fetched instead of trusting the order
- [ ] Fast `2xx`, with slow work in a job
- [ ] An error results in `5xx`, so it is repeated
- [ ] Reconciliation job for lost events

Read: [Payment webhooks](/modules/06-billing/02-payment-webhooks)

## Sending webhooks, or fetching customers' URLs

- [ ] `https` only, no internal addresses, **also after DNS resolution**
- [ ] No redirects, short timeout, limited response size
- [ ] Signed, with an id that stays the same on repeats
- [ ] Repeats over hours; permanently failing endpoints get disabled
- [ ] Visible delivery log

Read: [Public API & webhooks](/modules/07-integrations/02-public-api-webhooks)

## A background job

- [ ] Created in the same transaction as the change
- [ ] Running it twice does no harm
- [ ] Contains ids and not whole objects
- [ ] Carries `org_id` and the trace id
- [ ] Limit on attempts, growing delays, visible dead jobs
- [ ] One tenant cannot block the queue

Read: [Background jobs](/modules/04-async/02-background-jobs)

## A migration

- [ ] The version running **now** works with the new schema
- [ ] No rename, no drop, no type change in the same release
- [ ] `create index concurrently`; constraints `not valid`, then validated
- [ ] `lock_timeout` is set
- [ ] Backfill as a job, in batches
- [ ] Tried on a realistic amount of data

Read: [Safe releases](/modules/08-shipping/03-safe-releases)

## A release

- [ ] Small enough to describe in one sentence
- [ ] Risky parts behind a flag
- [ ] It is clear how to go back, and at which number
- [ ] Someone watches the metrics afterwards

## A new vendor or script

- [ ] Which data does it receive? Personal data?
- [ ] DPA signed, subprocessor list updated
- [ ] What happens when it is down?
- [ ] Access through SSO, keys in the secret manager
- [ ] Hidden behind an interface of your own
- [ ] For browser scripts: do you need them, and does the CSP allow only what is necessary?

Read: [Compliance](/modules/10-compliance/03-compliance)

## An alert

- [ ] Users notice the problem
- [ ] Someone can do something about it, right now
- [ ] Runbook linked
- [ ] Two time windows, no single spikes

Read: [SLOs & incidents](/modules/09-observability/02-slos-incidents)

## Launch

See the [launch checklist](/modules/11-capstone/03-ship) in the capstone.
