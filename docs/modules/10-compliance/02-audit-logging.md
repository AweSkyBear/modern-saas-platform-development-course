# Audit logging

> After this lesson you can answer "who changed that, and when?" reliably, for your customers, your support team and an auditor.

## Why it matters

"Yesterday all alert channels disappeared. Was that us or you?" Without an audit log the answer is a guess. With one it is a sentence: *Max removed three channels at 16:12, from the settings page.*

For larger customers this is a condition of purchase. Their security teams want to see who logged in, who changed roles and who exported data. It is therefore a **product feature**, often one that sells the higher plan.

## Not the same as application logs

| | Application log | Audit log |
| --- | --- | --- |
| Reader | Developers | Customers, auditors, support |
| Question | Why did it fail? | Who did what? |
| Language | Technical | Business |
| May entries be lost? | Some | **No** |
| May they be changed? | Does not matter | **No** |
| Retention | Days to weeks | One year or more |

That is why it belongs in the database and not in the log platform.

## What an entry contains

Who, what, to what, when, from where, and with which result:

```json
{
  "id": "evt_01J…",
  "at": "2026-05-04T16:12:09Z",
  "orgId": "org_acme",
  "actor":  { "type": "user", "id": "usr_max", "name": "Max" },
  "action": "alert_channel.deleted",
  "target": { "type": "alert_channel", "id": "ch_9", "name": "#ops" },
  "context": { "ip": "203.0.113.7", "via": "web", "requestId": "0b9f…" },
  "changes": { "enabled": { "from": true, "to": null } }
}
```

Three details that are easily forgotten:

- **The actor is not always a person.** API key, SCIM, a scheduled job and *your support team* all make changes. `actor.type` says which.
- **Store the name as it was.** The channel no longer exists, and "ch_9 deleted" helps nobody.
- **No secrets and no contents.** "API key created", with its last four characters. Not the key.

Name actions as you name events: object and past tense. The list is part of your documentation, because customers build rules on it.

## What to record

Start with whatever a security team would ask about: sign-ins and failed ones, changes to members and roles, SSO and security settings, API keys, billing, exports, deletions, and **any access by your own staff**.

Do not record everything. A log with every page view hides the one line that matters. Reading sensitive data can be an exception, for instance in healthcare.

## Written in the same transaction

```ts
await withTenant(orgId, async (tx) => {
  await tx.query('update memberships set role = $1 where user_id = $2', [role, userId])
  await audit(tx, { action: 'member.role_changed', target: userId, changes: { role: { from, to: role } } })
})
```

If the change is rolled back, the entry disappears too. If the entry cannot be written, the change does not happen. With an HTTP call to a logging service, both cases go wrong sooner or later.

Write it in the **service layer**, where the business meaning is known. A database trigger sees "row in memberships changed" but neither who nor why. It is suitable as a safety net, not as the audit log.

## Making it trustworthy

An audit log that anyone can edit proves nothing. Levels, from simple to strict:

1. **Permissions**: the application's role may `insert` and `select`, but not `update` or `delete`.
2. **Triggers** that refuse changes, even when someone has more rights.
3. **Hash chain**: every entry contains a hash of its content *and of the previous entry's hash*. If someone changes a line later, no subsequent hash fits any more.
4. **An external anchor**: store the latest hash regularly somewhere else, for example in a bucket with a write-once lock. Without it, a person with full access could recalculate the entire chain.

For most products, 1 and 2 plus a regular export into a locked bucket are enough. You build 2 and 3 in the lab.

::: tip 🌉 Frontend bridge
A hash chain is what Git does with commits: each one contains the hash of its parent. You cannot change an old commit without all later ones getting new hashes. The external anchor is the colleague who has already pulled.
:::

## Impersonation by support

Support staff sometimes need to see what the customer sees. "Log in as customer" is practical and dangerous. Rules:

- With a **reason** and a time limit, and read-only by default.
- Ideally with **the customer's consent** via a switch in the settings.
- A clearly visible banner during the session.
- Each entry names **both**: "Sam (Beacon support), on behalf of Ada".

It must never look as if Ada did it herself.

## As a product feature

The viewer needs filters (person, action, period), cursor pagination and an export as CSV. Write sentences for people, "Max changed Bo's role from member to admin", with technical details available on click. Large customers want to send the data to their SIEM, so offer the entries through API and webhooks.

Retention can depend on the plan (30 days, one year). Say so clearly in the UI.

## ▶ Walkthrough

<SequencePlayer
  title="Support helps, and leaves a trail"
  :actors="[
    { id: 'ada', label: 'Ada (Acme)', icon: '👩' },
    { id: 's', label: 'Sam (support)', icon: '🧑‍💼' },
    { id: 'a', label: 'API', icon: '🖥️' },
    { id: 'l', label: 'Audit log', icon: '📖' },
  ]"
  :steps="[
    { from: 'ada', to: 's', label: 'our alerts are gone', say: 'Ada reports that all alert channels disappeared yesterday.' },
    { from: 'ada', to: 'a', label: 'allow support for 24 h', say: 'She grants support access for one day in her settings.' },
    { from: 'a', to: 'l', label: 'support_access.granted', kind: 'event', say: 'That is already an entry in the log.' },
    { from: 's', to: 'a', label: 'open Acme, reason: ticket 881', say: 'Sam opens the organization and has to give a reason.' },
    { from: 'a', to: 'l', label: 'support_session.started', kind: 'event', say: 'The entry names Sam as the actor. The session is read-only.' },
    { from: 's', to: 'l', label: 'alert_channel.* yesterday', say: 'Sam filters the audit log for alert channels.' },
    { from: 'l', to: 's', label: 'Max deleted 3 at 16:12', kind: 'res', say: 'The answer takes ten seconds. Max deleted three channels in the afternoon, using the web app.' },
    { from: 's', to: 'ada', label: 'here is what happened', kind: 'res', say: 'Sam explains it to Ada, who can see the same entries herself.' },
    { from: 'ada', to: 'l', label: 'sees the visit by Sam, too', say: 'She also sees when Sam was there, and why. That creates trust.' },
  ]"
/>

## ⚖️ Build or buy

Build the writing part, since it must happen in your transaction, and it is one table and one function. For forwarding to many SIEM systems and a ready-made viewer there are vendors such as WorkOS, who often offer it together with SSO.

## Common pitfalls

::: warning Added afterwards
"Audit log" is a request that arrives with your first large customer. What was not recorded cannot be reconstructed. The table costs an afternoon, so create it at the beginning.
:::

::: warning Personal data without a plan
Names and IP addresses are personal data. Store ids and resolve names from a separate table that can be cleared. The [next lesson](/modules/10-compliance/03-compliance) and the lab show how erasure and an immutable log fit together.
:::

::: warning Growth forgotten
The table only ever gets bigger. Index `(org_id, at desc)`, partition by month when it grows large, and move old parts to cheap storage.
:::

## Quiz

<Quiz :questions="[
  { q: 'Why write the audit entry in the same transaction as the change?', options: ['It is faster', 'Then either both exist or neither does', 'Transactions are encrypted', 'It saves an index'], answer: 1, explain: 'Otherwise you get changes without an entry, or entries about something that never happened.' },
  { q: 'What does a hash chain achieve?', options: ['It makes later changes detectable', 'It prevents any access', 'It compresses the log', 'It hides names'], answer: 0, explain: 'Changing one entry breaks all hashes after it. It detects, it does not prevent.' },
  { q: 'Support changes a setting on behalf of Ada. What does the log say?', options: ['Ada changed it', 'Nothing, since it is internal', 'System changed it', 'Sam from support changed it on behalf of Ada'], answer: 3, explain: 'Both people have to be visible, or the log contains a false statement.' },
  { q: 'Why not rely on database triggers alone?', options: ['They are not allowed in Postgres', 'They are slow', 'They know neither the acting person nor the business meaning', 'They cannot insert rows'], answer: 2, explain: 'A trigger sees changed rows. The service layer knows that Max revoked access, and through which channel.' },
]" />

## Key takeaways

- The audit log answers **who did what** for customers and auditors, and it is a **feature**.
- Actors include **API keys, jobs and your support team**.
- **Same transaction** as the change, in the language of the business.
- **Append-only**, with hash chain and external anchor when it must be provable.
- Create it **on day one**. The past cannot be added later.
