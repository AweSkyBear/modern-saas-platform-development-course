# One product, many frontends

> After this lesson you can split a SaaS into separate frontends, choose their domains, and explain
> what each split buys you.

## Why it matters

Marketing wants to change the headline today. The app is mid-release with a feature freeze. If both
live in the same deployment, somebody waits, or somebody ships a pricing page together with a
half-tested editor.

"The frontend" of a SaaS is really several products with different audiences, release rhythms and
failure costs. Treating them as one is the first scaling problem most teams hit, and it is an
organizational problem, not a technical one.

## The surfaces

| Surface | Audience | Optimized for | Who changes it |
| --- | --- | --- | --- |
| **Marketing** `beacon.example` | Strangers, search engines | First load, SEO, easy editing | Marketing, weekly |
| **Docs** `docs.beacon.example` | Evaluators, developers | Search, versioning, copy-paste | Engineers, with each feature |
| **App** `app.beacon.example` | Signed-in users | Interaction speed, rich state | Product team, daily |
| **Customer pages** `acme.beaconstatus.example` | Your customers' customers | Extreme read traffic, availability | Your customers |
| **Admin** (internal) | Support, operations | Safety, audit trail | A few engineers |

Not every product has the fourth row, but many do: booking pages, shared documents, hosted forms,
storefronts. It is the row that needs the most care, because it shows **content you did not write** to
**people you do not know**.

## Choosing domains

Domains look cosmetic, but they decide three technical things: cookie scope, isolation and routing.

**App on a subdomain.** `app.beacon.example` rather than `beacon.example/app`. The marketing site can
then live on a different host entirely (a CMS, a site builder) without any routing tricks. The usual
argument for a subpath is SEO, and it applies to the blog and docs, not to pages behind a login.

**Session cookies stay on one host.** Set the session cookie *without* a `Domain` attribute. It then
belongs to exactly one host. With `Domain=beacon.example` every subdomain receives it, including the
old campaign site on someone else's server.

```http
Set-Cookie: __Host-sid=…; Secure; HttpOnly; SameSite=Lax; Path=/
```

The `__Host-` prefix makes the browser enforce this: it rejects the cookie unless it is `Secure`, has
`Path=/` and has no `Domain`.

**Customer content on a separate registrable domain.** This is why GitHub Pages lives on `github.io`
and not `github.com`. If a customer manages to run a script on `acme.beacon.example`, that page is
*same-site* with your app: it can set cookies for the parent domain, and `SameSite` no longer
protects you. On `beaconstatus.example` it is simply another website.

::: tip 🌉 Frontend bridge
**Same-origin** compares scheme, host and port. **Same-site** compares only the registrable domain. So
`app.beacon.example` and `api.beacon.example` are cross-origin, which means CORS applies, yet
same-site, which means `SameSite=Lax` cookies are still sent. That combination explains most confusing
cookie bugs.
:::

## What the surfaces share

Splitting deployments does not mean splitting code. The common setup is a **monorepo** with one
package per concern:

```text
apps/
  web/          the app
  marketing/    static site
  docs/
  api/
packages/
  ui/           design system: tokens and components
  contract/     API schemas and the typed client (module 02)
  config/       lint, tsconfig, tailwind presets
```

Keep the shared set small. Design tokens and the API contract earn their place. A shared "utils"
package tends to become the place where every surface breaks every other one.

Mobile apps are one more surface with one big difference: **you cannot force an update**. A web client
is at most a refresh behind. A mobile client may be a year behind, and the API has to keep working for
it. If a mobile app is on the roadmap, treat your API as public from day one.

## The awkward seams

Visitors do not know about your surfaces, so you have to hide the joins:

- **"Sign in" or "Open app"?** The marketing site cannot read the app's `HttpOnly` cookie. Set a second,
  harmless cookie such as `signed_in=1` on the parent domain and use it only to choose the button
  label. Never use it for access.
- **Attribution.** The campaign that brought a visitor is known on the marketing site, but the sign-up
  happens in the app. Pass it along in the sign-up link or in a first-party cookie.
- **Plan choice.** The pricing page links to `app.beacon.example/signup?plan=team`. Treat that as a
  hint: the server validates the plan again.
- **Prices.** The pricing page and the billing system should read the same source, or they will
  disagree on the worst possible day.

## ▶ Walkthrough

<SequencePlayer
  title="From the pricing page into the app"
  :actors="[
    { id: 'v', label: 'Visitor', icon: '🧑' },
    { id: 'm', label: 'Marketing', icon: '📣' },
    { id: 'a', label: 'App', icon: '🌐' },
    { id: 'api', label: 'API', icon: '🖥️' },
  ]"
  :steps="[
    { from: 'v', to: 'm', label: 'GET beacon.example/pricing', say: 'A visitor opens the pricing page. It is a static file served by the CDN, so it stays up even if the app is down.' },
    { from: 'm', to: 'v', label: '200 cached HTML', kind: 'res', say: 'No session is involved, so the same bytes work for everyone.' },
    { from: 'v', to: 'a', label: 'app.../signup?plan=team', say: 'They choose the Team plan. The link carries the plan and the campaign as plain query parameters.' },
    { from: 'a', to: 'api', label: 'POST /signup plan=team', say: 'After sign up the app passes the plan on as a hint.' },
    { from: 'api', to: 'api', label: 'is team a real plan?', say: 'The API checks the plan against its own catalog. Anything in a URL is user input.' },
    { from: 'api', to: 'v', label: 'Set-Cookie: __Host-sid', kind: 'res', say: 'The session cookie belongs to a single host. No other subdomain ever receives it.' },
    { from: 'api', to: 'v', label: 'Set-Cookie: signed_in=1', kind: 'res', say: 'A second cookie on the parent domain holds no secret. It only says that somebody is probably signed in.' },
    { from: 'v', to: 'm', label: 'GET beacon.example', say: 'The next day they visit the home page again.' },
    { from: 'm', to: 'v', label: 'button: Open app', kind: 'res', say: 'A small script reads the harmless cookie and changes the button from Sign up to Open app.' },
  ]"
/>

## ⚖️ Build or buy

| Surface | Recommendation |
| --- | --- |
| Marketing | Static site plus a headless CMS, or a site builder. Give marketing the keys. |
| Docs | A docs generator (VitePress, Docusaurus, Starlight) or a hosted tool. Keep the source in the repo so docs change in the same pull request as the feature. |
| App and customer pages | Build. This is your product. |
| Admin | An internal-tool builder, or a protected section of the app. Log every action. |

## Common pitfalls

::: warning One deploy for everything
A typo in the blog should not need the app's test suite, and an app rollback should not take the new
pricing page with it.
:::

::: warning User content on your main domain
Uploaded HTML, SVG and customer-written pages belong on a separate domain. Moving them later breaks
every link your customers have shared.
:::

::: warning Micro-frontends too early
Splitting the *app itself* into independently deployed pieces solves coordination between many teams.
With one or two teams you pay for it in bundle size and version conflicts, and gain little.
:::

## Quiz

<Quiz :questions="[
  { q: 'Why host customer-written pages on a separate registrable domain?', options: ['It is faster', 'A malicious script there is then cross-site to your app and cannot plant cookies for it', 'Search engines require it', 'CORS does not work otherwise'], answer: 1, explain: 'A sibling subdomain is same-site with your app, which weakens SameSite protection and allows cookie tossing. A separate domain is just another website.' },
  { q: 'What does the <code>__Host-</code> cookie prefix guarantee?', options: ['The cookie is encrypted', 'The cookie is shared with all subdomains', 'The cookie never expires', 'The cookie is Secure, has Path=/ and has no Domain, so it belongs to one host'], answer: 3, explain: 'The browser rejects a cookie with this prefix unless all three conditions hold.' },
  { q: 'How should the marketing site know whether to show Open app?', options: ['Read a non-secret hint cookie on the parent domain', 'Read the session cookie', 'Store the JWT in localStorage on both sites', 'Ask the visitor'], answer: 0, explain: 'The session cookie is HttpOnly and bound to another host. A harmless hint is enough to choose a label, and is never used for access.' },
  { q: 'What makes a mobile client different from a web client for API design?', options: ['It cannot send JSON', 'It needs GraphQL', 'Old versions stay in use for a long time', 'It cannot use HTTPS'], answer: 2, explain: 'You cannot force updates, so the API must stay compatible with clients that are months old.' },
]" />

## Key takeaways

- A SaaS has **several frontends** with different audiences and release rhythms. Deploy them separately.
- Keep the **session cookie on one host** with the `__Host-` prefix.
- Put **customer content on its own registrable domain** from the beginning.
- Share **design tokens and the API contract** in a monorepo, and little else.
- Hide the seams: hint cookies, attribution and one source of truth for prices.
