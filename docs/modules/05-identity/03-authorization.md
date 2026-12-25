# Organizations, invitations & RBAC

> After this lesson you can design roles that survive growth, build invitations that cannot be abused, and keep the UI and the server in agreement.

## Why it matters

Search a two-year-old codebase for `role === 'admin'`. You will find it in forty places, in the frontend and the backend, sometimes as
`role !== 'viewer'`. Now product wants a "billing manager" who may see invoices but not monitors. Forty places have to be found and judged, and the one
you miss is a security hole.

Authentication happened once, at the door. **Authorization** happens on every request, and it needs a structure that can change.

## Ask for permissions, never for roles

RBAC, role-based access control, has three parts: users have **roles**, roles contain **permissions**, and code checks **permissions**.

```ts
type Permission = 'monitor:read' | 'monitor:write' | 'member:invite' | 'billing:manage' | 'org:delete'

const PERMISSIONS: Record<Role, readonly Permission[]> = {
  viewer: ['monitor:read'],
  member: ['monitor:read', 'monitor:write'],
  admin:  ['monitor:read', 'monitor:write', 'member:invite'],
  owner:  ['monitor:read', 'monitor:write', 'member:invite', 'billing:manage', 'org:delete'],
}
export const can = (role: Role, p: Permission) => PERMISSIONS[role].includes(p)
```

The "billing manager" is now one line in this table. No handler changes, because no handler ever mentioned a role.

Four roles cover most products: **owner** (everything, including billing and deletion), **admin** (manages people and settings), **member** (does the work)
and **viewer**. Resist custom roles until large customers insist. They are easy to build on this structure, since they are rows instead of constants, but
hard to support.

## Two checks per request

```ts
app.delete('/v1/monitors/:id', allow('monitor:write'), async (c) => {   // 1. may this role do this?
  const deleted = await monitors.delete(c.var.ctx, c.req.param('id'))   // 2. is this object in their org?
  return deleted ? c.body(null, 204) : notFound(c)
})
```

The first question is about the **function**, the second about the **object**. Forgetting the second is the most common API vulnerability there is, known as
broken object level authorization. In our design, the tenant context and row-level security from
[module 03](/modules/03-tenancy/03-row-level-security) answer it automatically.

Some rules depend on the object itself: "members can edit incidents *they created*". Put them in the same policy module, as
`can(user, 'incident:edit', incident)`, and not into the handler.

::: tip 🌉 Frontend bridge
Send the list of permissions with the bootstrap response and use the same vocabulary in components: `<Can do="member:invite">`. The UI and the server then
speak one language, and new roles need no frontend release. Remember that hiding is a courtesy, and the server is the rule.
:::

**Hide or disable?** Hide what will never apply to this person. Disable with an explanation what they could obtain: "Only admins can invite people. Ask
Ada." That turns a dead end into a next step.

## Invitations

An invitation gives access to a company's data by email, so treat it with the seriousness of a password reset:

1. **A random token**, at least 128 bits. Store only its **hash**.
2. **Expires** after about seven days and works **once**.
3. **Bound to the email address.** The person accepting must be signed in with the invited address, or must confirm it. Forwarded links are then harmless.
4. **The role is stored in the invitation** on the server, never in the link.
5. **One error message** for expired, used and unknown.
6. **Rate limited**, and free of attacker-controlled text. Otherwise spammers use your "Ada invited you to *[any text here]*" emails.

Accept on a button click and not when the link is opened, because corporate mail scanners open every link before the human does.

## Closing the escalation holes

Three rules prevent people from climbing the ladder:

- **Nobody grants more than they have.** An admin can create admins, never owners.
- **Nobody touches somebody above them.** An admin cannot demote or remove an owner.
- **There is always an owner.** The last one cannot leave, be removed or be demoted. They must transfer ownership first. Check this inside a transaction with a
  lock, since two owners may leave at the same second.

And authorization must be **fresh**. Read the membership from the database, or from a cache of a few seconds, on every request. Removing a member then takes effect
with their next click.

## When RBAC is not enough

| You hear | You need |
| --- | --- |
| "Only the EU team may see EU monitors" | **Attributes** (ABAC): rules over properties |
| "Share this one page with this one person" | **Relationships** (ReBAC): Google-Docs-style sharing |
| "Everyone in the parent folder can see it" | ReBAC with inheritance |

For ReBAC there are specialized systems, modeled on Google's Zanzibar: OpenFGA, SpiceDB and others. They are powerful, and they are one more critical system in every
request. For a few shared resources, a `shares` table does the job.

## Support access

Your own team needs to look into customer accounts sometimes. Do not share passwords, and do not build a silent "log in as". Do it properly: a separate internal role,
a reason for each access, a time limit, read-only by default, a visible banner, and an entry in the customer's **audit log**
([module 10](/modules/10-compliance/02-audit-logging)). Large customers will ask about exactly this.

## ▶ Walkthrough

<SequencePlayer
  title="Invitation, and an attempt to climb the ladder"
  :actors="[
    { id: 'ada', label: 'Ada (owner)', icon: '👩' },
    { id: 'api', label: 'API', icon: '🖥️' },
    { id: 'max', label: 'Max', icon: '🧔' },
    { id: 'eve', label: 'Eve', icon: '🦹' },
  ]"
  :steps="[
    { from: 'ada', to: 'api', label: 'invite max@acme.example, admin', say: 'Ada invites Max as an admin.' },
    { from: 'api', to: 'max', label: 'email with one-time link', kind: 'event', say: 'Max receives a random token. The API keeps only the hash, along with the address and the role.' },
    { from: 'max', to: 'eve', label: 'forwards the email', kind: 'event', say: 'Max forwards the message by mistake, and Eve opens the link.' },
    { from: 'eve', to: 'api', label: 'accept as eve@evil.example', kind: 'error', say: 'Eve is signed in with her own address and tries to accept.' },
    { from: 'api', to: 'eve', label: '400 invalid or expired', kind: 'error', say: 'The address does not match the invitation. The message does not say why.' },
    { from: 'max', to: 'api', label: 'accept as max@acme.example', say: 'Max accepts with the right address. He is an admin now, and the token is used up.' },
    { from: 'max', to: 'api', label: 'PATCH my role: owner', kind: 'error', say: 'Curious, Max tries to promote himself with a hand-written request. The interface never offered this.' },
    { from: 'api', to: 'max', label: '403', kind: 'error', say: 'Nobody can grant a role above their own, whatever the interface shows.' },
    { from: 'ada', to: 'api', label: 'remove Max', say: 'Ada notices the attempt in the audit log and removes him.' },
    { from: 'max', to: 'api', label: 'next click: 404', kind: 'error', say: 'Membership is checked on every request, so his next click already finds nothing.' },
  ]"
/>

## ⚖️ Build or buy

Build RBAC. It is a table and a function, and it is about *your* product. Libraries like CASL help to share rules between client and server. Consider a policy engine
(Cedar, OPA) or a ReBAC service when several services must share complex rules.

## Common pitfalls

::: warning Checks only in the UI
A disabled button is a CSS property. Every rule needs a server check and a test that calls the API directly.
:::

::: warning Mass assignment
`update(member, await c.req.json())` lets the client send `role`, or `orgId`. Accept only named fields through a strict schema.
:::

::: warning Mixing plan and role
"May this *person* do it?" is authorization. "Has this *organization* paid for it?" is an entitlement. Keep two functions, two errors and two messages. See
[module 06](/modules/06-billing/04-entitlements-flags).
:::

## Quiz

<Quiz :questions="[
  { q: 'Why should code check permissions rather than role names?', options: ['Role names are secret', 'New or changed roles then need an edit in one table only', 'Permissions are faster', 'Browsers cannot read roles'], answer: 1, explain: 'Handlers state what they need. The mapping from role to permission can change without touching them.' },
  { q: 'An admin sends a request that makes themselves an owner. What stops it?', options: ['The hidden option in the dropdown', 'The JWT signature', 'A server rule: nobody can grant a role above their own', 'CORS'], answer: 2, explain: 'The UI is no protection against a hand-written request.' },
  { q: 'What protects an invitation link that was forwarded to somebody else?', options: ['The invitation is bound to the email address that was invited', 'HTTPS', 'The length of the URL', 'A friendly warning'], answer: 0, explain: 'Whoever accepts must have verified the invited address, so owning the link is not enough.' },
  { q: 'Why accept an invitation with a button instead of simply opening the link?', options: ['It looks better', 'Buttons are encrypted', 'GET requests are slower', 'Mail scanners open links automatically and would use up the token'], answer: 3, explain: 'A GET request should not change state. Security scanners and link previews do open links.' },
]" />

## Key takeaways

- Roles map to **permissions**, and code asks for permissions.
- Every request needs **two checks**: may they do this, and is this object theirs?
- Invitations are **single-use, expiring, hashed and bound to an email address**.
- **Nobody grants above their own level**, and there is always **one owner left**.
- Check membership **on every request**, so removal works immediately.
