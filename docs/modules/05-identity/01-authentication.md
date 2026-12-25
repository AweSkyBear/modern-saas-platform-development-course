# Authentication: build, buy & beyond JWT

> After this lesson you can choose login methods and a session strategy for a SaaS, and say precisely which parts you want a vendor to own.

## Why it matters

You have probably implemented this: `POST /login` returns a JWT, the frontend puts it into `localStorage`, every request sends
`Authorization: Bearer`. It works on the first day. Then come the questions. How do we log somebody out *now*? What about a stolen laptop?
Why did the pentest report mark `localStorage` in red? Where do password reset, email verification, Google login and MFA come from?

The token was the easy ten percent.

## What authentication includes

Behind one login form there is a list: sign-up, email verification, login, password reset, social login, MFA and passkeys, session
management, device list, account linking, email change, brute-force protection, breached-password checks, enterprise SSO, and a
notification for each security event. Each item is small. Each has a well-known way to go wrong.

## Login methods

| Method | For | Remember |
| --- | --- | --- |
| **Social (OIDC)**: Google, Microsoft, GitHub | Nearly everyone | Fast, and no password to protect |
| **Magic link or email code** | Low-friction products | Security equals the user's inbox. Single-use, 10–15 minutes. |
| **Passkeys** | The best option where supported | Phishing-resistant, but needs a recovery path |
| **Password** | Still expected | Hash with Argon2id or scrypt, check against breach lists, offer MFA |
| **Enterprise SSO** | Business customers | [Next lesson](/modules/05-identity/02-enterprise-sso) |

A good B2B start: Google, Microsoft and an email code. No passwords at all.

## OAuth and OIDC, briefly

**OAuth 2** lets an app act *on someone's behalf*: "Beacon may post to your Slack". **OpenID Connect (OIDC)** adds identity on top: a
signed **ID token** that says who has just logged in. "Sign in with Google" is OIDC.

The flow to use is **Authorization Code with PKCE**. Your server sends the browser to Google, Google sends it back with a short-lived code,
and your server exchanges the code for tokens. Afterwards you create **your own session**. Google's tokens stay on the server, or are
thrown away.

Identify the account by the provider plus the `sub` claim, never by the email address alone.

## Sessions: where the JWT belongs

| | Session cookie | JWT in the browser |
| --- | --- | --- |
| Revoke now | Delete the row | Wait for expiry, or keep a deny list, which is a session store again |
| Role changed | Effective immediately | Old role until refresh |
| XSS | `HttpOnly`: a script cannot read it | A token in `localStorage` can be stolen and used elsewhere |
| CSRF | Needs `SameSite` and an origin check | Not affected when sent as a header |
| Cost | One lookup per request | None |

For a browser app talking to its own backend, choose an **opaque session id in an `HttpOnly` cookie**:

```http
Set-Cookie: __Host-sid=x7Kf…; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=604800
```

JWTs are a good fit elsewhere: between services, as short-lived access tokens for mobile apps, or when an auth vendor hands you one that
lives for a minute and is refreshed in the background. If you verify JWTs yourself, pin the algorithm and check `iss`, `aud` and `exp`.

Keep **permissions out of the token**. A role in a JWT is a cached role, and cached permissions are how dismissed employees keep access until
the evening.

::: tip 🌉 Frontend bridge
The best thing about cookie sessions is what your code no longer does. No token storage, no refresh logic, no interceptor that replays failed
requests. `fetch('/v1/monitors')` simply works, and `401` means "show the login page".
:::

## Details that separate good from good enough

- **The same answer for known and unknown emails.** "If that address exists, we sent a link." Otherwise your login form is a tool to check who is
  a customer.
- **Rotate the session id at login**, so that an id planted beforehand is worthless (session fixation).
- **Two lifetimes**: idle (a few days) and absolute (perhaps 30). Enterprise customers will ask to configure both.
- **Step-up**: ask again before dangerous actions such as changing the email, deleting the organization or creating an API key.
- **Email change** needs confirmation from the *new* address and a warning to the *old* one.

## Account linking

Ada signs up with an email code and later clicks "Sign in with Google" using the same address. One account or two? Users expect one. Link
automatically only if **both** sides have verified the address. Otherwise an attacker creates an unverified account with your email first, and
waits for you to log in "to it".

## ▶ Walkthrough

<SequencePlayer
  title="Sign in with Google, ending in your own session"
  :actors="[
    { id: 'b', label: 'Browser', icon: '🌐' },
    { id: 'a', label: 'Beacon API', icon: '🖥️' },
    { id: 'g', label: 'Google', icon: '🔐' },
    { id: 'd', label: 'Postgres', icon: '🐘' },
  ]"
  :steps="[
    { from: 'b', to: 'a', label: 'GET /auth/google', say: 'The user clicks Sign in with Google.' },
    { from: 'a', to: 'b', label: '302 + state, nonce, PKCE', kind: 'res', say: 'The API creates one-time values, remembers them in a short-lived cookie, and redirects to Google.' },
    { from: 'b', to: 'g', label: 'login and consent', say: 'The user signs in at Google. Beacon never sees a password.' },
    { from: 'g', to: 'b', label: '302 /auth/callback?code=...', kind: 'res', say: 'Google sends the browser back with a code that works once and expires quickly.' },
    { from: 'b', to: 'a', label: 'code + state', say: 'The API compares the state with its cookie. That proves this browser started the login.' },
    { from: 'a', to: 'g', label: 'exchange code + verifier', say: 'Server to server, the API exchanges the code for an ID token.' },
    { from: 'g', to: 'a', label: 'ID token: sub, email', kind: 'res', say: 'It checks signature, issuer, audience and nonce, and reads the stable subject id.' },
    { from: 'a', to: 'd', label: 'find or create user, new session', say: 'It finds the user by provider and subject, and creates a brand new session.' },
    { from: 'a', to: 'b', label: 'Set-Cookie: __Host-sid', kind: 'res', say: 'The browser receives an opaque cookie. No token ever reaches JavaScript.' },
  ]"
/>

## 🎬 Watch

<VideoEmbed id="996OiexHze0" title="OAuth 2.0 and OpenID Connect (in plain English)" author="OktaDev" />

<VideoEmbed id="UBUNrFtufWo" title="Session vs Token Authentication in 100 Seconds" author="Fireship" />

## ⚖️ Build or buy

| Option | Examples | Good when | Think about |
| --- | --- | --- | --- |
| **Hosted service** | Clerk, Auth0, WorkOS, Stytch | You want UI, MFA and SSO quickly | Price per active user or SSO connection; users live elsewhere |
| **Part of your platform** | Supabase Auth, Cognito, Firebase | You already use the platform | Coupling |
| **Library in your app** | Better Auth, Auth.js, Passport | You want users in your own database | Updates and incidents are your job |
| **Self-hosted server** | Keycloak, Ory, Zitadel | Data residency, many apps | It is one more system to operate |

Never write password hashing, OIDC validation or SAML parsing yourself. Whatever you choose, ask one question first: **can we export our users,
including password hashes?** If not, you are locked in.

Whatever the vendor, keep your own `users` row with your own id. The vendor's id is a column.

## Common pitfalls

::: warning JWT in localStorage
Any script on the page can read it: a compromised npm package, a tag manager, an XSS bug. An `HttpOnly` cookie does not make XSS harmless, but
the attacker cannot carry the session away.
:::

::: warning Verifying only the signature
A valid Google token issued for a *different* app is still a valid Google token. Always check the audience.
:::

::: warning Forgotten side doors
Strict MFA at login and a password reset that skips it is not MFA. Recovery flows need the same care as login.
:::

## Quiz

<Quiz :questions="[
  { q: 'What is the best default for a browser app with its own backend?', options: ['A JWT in localStorage', 'An opaque session id in an HttpOnly cookie', 'The Google access token', 'A JWT in the URL'], answer: 1, explain: 'It cannot be read by scripts, it can be revoked at once, and the frontend needs no token code.' },
  { q: 'An admin removes a member, but the role is stored in a JWT valid for 8 hours. What happens?', options: ['The token is updated', 'The member is logged out at once', 'The browser deletes the token', 'The member keeps access until the token expires'], answer: 3, explain: 'A signed token is a snapshot. Look up the membership on the server for each request.' },
  { q: 'Which identifier should link a Google login to your user?', options: ['Provider plus the <code>sub</code> claim', 'The email address', 'The display name', 'The access token'], answer: 0, explain: 'The subject is stable. Email addresses change and are sometimes reassigned to other people.' },
  { q: 'When is it safe to link a social login to an existing account automatically?', options: ['Always, when the emails match', 'Never', 'When the address is verified on both sides', 'When the names match'], answer: 2, explain: 'With an unverified side, an attacker can prepare an account using the address of the victim.' },
]" />

## Key takeaways

- Authentication is a **long list of small features**. Rent most of it.
- Browser sessions: **opaque id, `HttpOnly` cookie, server-side record**.
- JWTs suit **service-to-service** and short-lived access tokens. Keep **roles out** of them.
- "Sign in with…" is **OIDC**. Identify users by **provider + sub**.
- Keep **your own user row**, and make sure you can leave the vendor.
