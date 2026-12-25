# Enterprise SSO & SCIM

> After this lesson you know what a company means by "SSO", which parts of your product it affects, and how to prepare without building it too
> early.

## Why it matters

Your first large prospect loves the product. Then an email from their IT department arrives: "Do you support SAML SSO with Okta, and SCIM
provisioning?" If the answer is no, the deal often stops there.

It is not a whim. A company with 2,000 employees uses hundreds of SaaS tools. When somebody leaves, IT wants to press *one* button. Without SSO,
that person still has a Beacon password.

## The players

- **Identity provider (IdP)**: the customer's directory, such as Okta, Microsoft Entra ID or Google Workspace. It knows the employees.
- **Service provider (SP)**: you. You trust the IdP to say who somebody is.
- **Connection**: the trust between *one* customer's IdP and your app. Every customer brings their own, and that makes it a tenant feature.

Compare "Sign in with Google" from the previous lesson. There you configure one provider for everyone. Here every organization has its own
settings, its own certificates and its own IT admin.

## SAML and OIDC

| | SAML 2.0 | OIDC |
| --- | --- | --- |
| Year | 2005 | 2014 |
| Format | Signed XML, posted through the browser | JSON and JWT |
| Used by | Older and large enterprises, still very common | Everything modern |
| Your approach | Use a vendor or a well-tested library | The flow you already know |

You need both, because the customer decides. SAML's XML signatures have a long history of subtle, critical vulnerabilities. This is the strongest
"do not write it yourself" in the whole course.

## From email to the right IdP

The login form shows an email field first. The user types `ada@acme.example`:

1. Take the domain, `acme.example`.
2. Find the organization that has **verified** this domain and has an active connection.
3. Redirect to that IdP. The password field never appears.

The word *verified* carries the weight. The customer proves ownership with a DNS `TXT` record, just like a custom domain in
[module 01](/modules/01-edge/03-cdn-edge). Without it, anyone could connect their own IdP, claim `acme.example`, and log in as any Acme
employee.

There is a second trap of the same kind. An assertion from *Acme's* IdP must only ever open sessions for **Acme's** domain and organization. If Acme's
IdP says "this is `cfo@globex.example`", refuse.

## Just-in-time and SCIM

Two ways for accounts to appear:

**Just-in-time (JIT)**: at the first login, if the IdP vouches for a person without an account, you create the user and a membership with a default
role. Simple, and enough for many customers.

JIT has a gap, however: it learns only from logins. A person who leaves **never logs in again**, so you never hear about it, and their session and API
keys live on.

**SCIM** closes the gap. The IdP calls a REST API that *you* provide:

```http
POST   /scim/v2/Users        → create Ada
PATCH  /scim/v2/Users/123    → { "active": false }   Ada has left
PATCH  /scim/v2/Groups/9     → add Bo to "Engineering"
```

On `active: false`, end all sessions **right away**, revoke personal API keys, and deactivate the membership. Do not delete the data, because their work
belongs to the organization.

Groups can be mapped to roles: "Okta group *Beacon Admins* becomes role *admin*". From then on the IdP is in charge of these roles, so your members page
should show them as read-only and say why.

::: tip 🌉 Frontend bridge
SCIM makes your members table a *controlled component*. The source of truth lives elsewhere, and local edits would be overwritten by the next sync, so
disable the inputs.
:::

## Enforcing SSO

Companies want to *require* SSO: no more email codes, no Google login. Consider in advance:

- **A way back in.** If the connection breaks because a certificate expired, the owner needs an emergency route, such as an owner login with MFA.
- **Guests.** An external consultant has no account in the customer's IdP. Let admins exempt individual members.
- **Scope.** Ada belongs to Acme (SSO required) and to her own side project. The rule applies when she *enters Acme*, not to her account as a whole. So a
  session has to remember **how** it was authenticated.

## ▶ Walkthrough

<SequencePlayer
  title="An employee joins, works and leaves"
  :actors="[
    { id: 'it', label: 'Acme IT', icon: '🧑‍💼' },
    { id: 'idp', label: 'Okta (Acme)', icon: '🔐' },
    { id: 'bo', label: 'Bo', icon: '👨' },
    { id: 'api', label: 'Beacon', icon: '🖥️' },
  ]"
  :steps="[
    { from: 'it', to: 'idp', label: 'assign Beacon to Bo', say: 'On his first day, IT assigns the Beacon app to Bo in their directory.' },
    { from: 'idp', to: 'api', label: 'SCIM POST /Users', say: 'Okta calls the Beacon SCIM API and creates his account in the Acme organization.' },
    { from: 'bo', to: 'api', label: 'login: bo@acme.example', say: 'Bo enters his email address. Beacon sees the verified domain of Acme.' },
    { from: 'api', to: 'idp', label: 'redirect to Acme IdP', say: 'It redirects him to the identity provider that belongs to Acme, and to no other.' },
    { from: 'idp', to: 'api', label: 'signed: this is Bo', kind: 'res', say: 'Okta checks his password and second factor, and sends back a signed statement.' },
    { from: 'api', to: 'bo', label: 'session, method: sso', kind: 'res', say: 'Beacon verifies the signature, the audience and the domain, then opens a session that remembers it was created through SSO.' },
    { from: 'it', to: 'idp', label: 'Bo leaves: deactivate', say: 'Two years later Bo leaves. IT presses one button.' },
    { from: 'idp', to: 'api', label: 'SCIM active: false', kind: 'event', say: 'Okta tells every connected app, including Beacon.' },
    { from: 'api', to: 'api', label: 'end sessions, revoke keys', say: 'Beacon ends his sessions and revokes his API keys within seconds.' },
    { from: 'bo', to: 'api', label: '401', kind: 'error', say: 'The dashboard that was still open on his phone stops working.' },
  ]"
/>

## Prepare early, build late

You do not need SSO at launch. You do need to avoid decisions that block it:

- Users and memberships are separate tables, and one user can have several login methods.
- The login form can ask for the **email first**.
- Sessions store how and when the user authenticated.
- There is one function that ends all sessions of a user.
- Organizations have a place for settings such as "require SSO".

## ⚖️ Build or buy

Buy. WorkOS, Auth0, Clerk, Stytch and others offer SSO and SCIM as an API together with a **setup portal** in which the customer's IT admin does the
configuration. That portal is worth the money, because the alternative is screen-sharing about XML certificates. Self-hosted options include
Keycloak and BoxyHQ's SAML Jackson. Prices are often per connection, which matters if you sell SSO in cheap plans.

On pricing: SSO is traditionally reserved for the top plan. Some buyers resent paying extra for security, and there is a public "SSO wall of shame" that
collects examples. A common compromise is Google and Microsoft login for everybody, with SAML, SCIM and enforcement in the business plan.

## Common pitfalls

::: warning Trusting the email in an assertion
Check that the address is within the verified domains of *this* connection's organization. Otherwise one customer's IdP can impersonate the users of another.
:::

::: warning Forgetting API keys when deprovisioning
The person is gone while their personal token keeps working in a script. Prefer keys owned by the organization, and revoke personal ones.
:::

::: warning Certificates expire
SAML certificates do so silently after one to three years. Store the date and warn both sides weeks ahead.
:::

## Quiz

<Quiz :questions="[
  { q: 'What does SCIM add on top of SSO with just-in-time provisioning?', options: ['Better passwords', 'You learn when somebody leaves, even though they never log in again', 'Faster login', 'Support for mobile apps'], answer: 1, explain: 'JIT reacts only to logins. SCIM pushes changes, including deactivation.' },
  { q: 'Why must a customer verify their email domain before SSO is active?', options: ['For better deliverability', 'It is required by SAML', 'To find the right logo', 'Otherwise anyone could connect an IdP and claim the users of another company'], answer: 3, explain: 'Control over the domain is the proof that this organization may vouch for those addresses.' },
  { q: 'Acme requires SSO. Ada is also a member of a private organization. What should happen?', options: ['She needs SSO to enter Acme, and her other organization is unaffected', 'SSO applies to her entire account', 'She must choose one organization', 'SSO is switched off for her'], answer: 0, explain: 'Enforcement is a policy of the organization. The session records how the user authenticated, and it is checked on entry.' },
  { q: 'What should you do with SAML?', options: ['Write a small XML parser', 'Refuse to support it', 'Use a vendor or a well-tested library', 'Convert it to JSON in the browser'], answer: 2, explain: 'XML signature validation has caused many critical vulnerabilities, even in mature products.' },
]" />

## Key takeaways

- Enterprise SSO is a **per-tenant connection** to the customer's directory.
- Support **SAML and OIDC** through a vendor. Never parse SAML yourself.
- **Verify domains**, and limit each connection to its own organization.
- **SCIM** handles the most important moment: when somebody **leaves**.
- Prepare the data model now, and buy the feature when the first deal needs it.
