# Lab: invitations & roles

**Goal:** run an API with sessions, invitations and four roles, attack it from several angles, and add a role without touching a handler.

<LabLink lab="05-identity" />

**Time:** about 60 minutes. **Infrastructure:** none.

## What is in the box

| File | What it does |
| --- | --- |
| `src/policy.ts` | Roles, permissions, `can()` and `canAssign()` |
| `src/app.ts` | Sessions, organizations, invitations, member management |
| `src/server.ts` | Prints "emails" to the terminal |
| `test/access.test.ts` | Seven tests: escalation, stolen links, last owner, revocation |

::: warning The login route is a stand-in
`POST /demo-login` signs in **anyone who types an email address**. It exists so that you can play several people quickly. A real app puts an auth provider here.
:::

## Step 1 — run it

```bash
cd labs/05-identity
npm install
npm test
npm run dev
```

## Step 2 — play two people

Use Git Bash. The script keeps each person's cookie in a variable and sends it by hand, because the cookies are `Secure`
and many curl versions refuse to store those over plain HTTP.

```bash
B=http://localhost:3000; J='content-type: application/json'
login() { curl -si $B/demo-login -H "$J" -d "{\"email\":\"$1\"}" | grep -io 'sid=[^;]*'; }

ADA=$(login ada@acme.example)
curl -s $B/orgs -H "$J" -H "cookie: $ADA" -d '{"name":"Acme"}'
# {"id":"…","name":"Acme"}
ORG=PASTE_THE_ID

curl -s $B/orgs/$ORG/invitations -H "$J" -H "cookie: $ADA" -d '{"email":"max@acme.example","role":"admin"}'
```

The server terminal shows the "email" with the token. Accept it as Max:

```bash
MAX=$(login max@acme.example)
curl -s $B/invitations/accept -H "$J" -H "cookie: $MAX" -d '{"token":"PASTE_TOKEN"}'
curl -s $B/orgs/$ORG/me -H "cookie: $MAX"
# {"role":"admin","permissions":["monitor:read", …]}
```

## Step 3 — attack it

As Max, try each of these and explain the status code:

```bash
curl -s $B/invitations/accept -H "$J" -H "cookie: $MAX" -d '{"token":"PASTE_TOKEN"}'            # again
curl -s $B/orgs/$ORG/invitations -H "$J" -H "cookie: $MAX" -d '{"email":"x@x.example","role":"owner"}'
curl -s $B/orgs/$ORG/members -H "cookie: $MAX"                                                   # copy Ada's userId
curl -s -X PATCH $B/orgs/$ORG/members/ADA_ID -H "$J" -H "cookie: $MAX" -d '{"role":"viewer"}'
```

Then log in as a stranger and request `/orgs/$ORG/me`. You get `404` rather than `403`. Why?

## Exercises

### 1. Add a billing manager

Add a role `billing` that can read members and manage billing, but cannot see monitors. Which files change?

::: details Solution
Only `policy.ts`. The interesting part is `rank()`: the roles are an ordered list, and `billing` does not fit into a line from weak to strong. Compare permission sets
instead of positions:

```ts
export const canAssign = (actor: Role, target: Role) =>
  can(actor, 'member:manage') && PERMISSIONS[target].every((p) => can(actor, p))
```

"You can grant a role if you hold everything it contains" is more general than a rank. Note a consequence: an admin can no longer create a billing manager, because admins do
not manage billing themselves.
:::

### 2. Let people leave

Add `POST /orgs/:org/leave` for any member. Mind the last owner.

::: details Hint
Reuse `isLastOwner`. In a real database, run the check and the delete in one transaction and lock the organization's row first, otherwise two owners who leave at the same
moment both pass the check.
:::

### 3. List and revoke sessions

Add `GET /sessions` (created at, user agent) and `DELETE /sessions/:id`. What may you use as the public id of a session?

::: details Hint
Neither the cookie value nor its hash. Add a random id used only for display.
:::

## Stretch goals

- Rebuild the members page as a small UI that shows and hides controls using `permissions` from `/orgs/:org/me`.
- Add the policy "SSO required" to an organization, and store the login method in each session.

## What you practiced

Permission checks, invitation security, escalation rules, `404` versus `403`, and instant revocation.
