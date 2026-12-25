# Entitlements & feature flags

> After this lesson you can answer "may this organization use this feature?" in one place, and keep plans, rollouts and permissions from getting tangled.

## Why it matters

`if (org.plan === 'pro' || org.plan === 'business')`. It looks harmless. Then marketing renames Pro to Team. A new Starter plan sits between Free and Team. Early customers keep the old conditions for
life. BigBank gets SSO on the Team plan because sales promised it. Every one of those changes means searching the entire codebase for plan names.

A plan is a **commercial package** and changes with the market. Code should not know it exists.

## Four questions that look like one

| Question | Concept | Depends on | Who decides |
| --- | --- | --- | --- |
| May this **person** do this? | **Permission** | Role | The customer's admin |
| Has this **organization** paid for this? | **Entitlement** | Plan and contract | Sales, pricing |
| Is this **code** switched on here? | **Feature flag** | Rollout | Engineering |
| Is there any **left**? | **Quota** | Usage | Entitlement + counter |

A request for AI summaries passes all four: the flag is on for this group, the plan includes it, the member may use it, and there are credits left. Four checks, four different messages when one fails.

::: tip 🌉 Frontend bridge
The UI reaction differs each time. Flag off: the feature **does not exist**, so render nothing. No entitlement: show it with an **upgrade** hint. No permission: "**ask an admin**". Quota empty: "**resets on**…".
If your component knows only `disabled`, it cannot help anyone.
:::

## Entitlements

Describe what a plan *grants* as data:

```ts
interface Entitlements { monitors: number; customDomain: boolean; sso: boolean; auditLogDays: number }

const PLANS: Record<PlanId, Entitlements> = {
  free:     { monitors: 3,   customDomain: false, sso: false, auditLogDays: 0 },
  team:     { monitors: 50,  customDomain: true,  sso: false, auditLogDays: 30 },
  business: { monitors: 500, customDomain: true,  sso: true,  auditLogDays: 365 },
}

/** Plan + overrides = what applies to this organization. */
function resolve(sub: Subscription, overrides: Partial<Entitlements>, now: number): Entitlements {
  return { ...PLANS[effectivePlan(sub, now)], ...overrides }
}
```

The code asks `ent.sso` or `ent.monitors` and never sees a plan name. Look at what became simple:

- **Rename a plan**: change the label. The id stays.
- **New plan**: one more entry.
- **Special deal**: a row in `entitlement_overrides`, with a reason and an expiry date.
- **Old conditions for early customers** (*grandfathering*): version the plans, `team_2025` and `team_2026`, and leave existing customers where they are.
- **Grace period**: `effectivePlan` handles it in a single place.

Resolve once per request in the pipeline, put the result into the context, send it with the bootstrap response, and **enforce it on the server**.

## Downgrades

Upgrades are simple. A downgrade leaves an organization with 40 monitors on a plan that allows 3. Decide for every entitlement:

- **Limits**: existing things stay visible. New ones are blocked. Let the customer choose which three stay active, with a sensible default such as the oldest.
- **Features**: configuration is kept but inactive. If they upgrade again, the custom domain works at once.
- **Before confirming**, show precisely what will change. "37 monitors will be paused" is fair. Discovering it the next morning is not.

## Feature flags

A feature flag separates **deploying** code from **releasing** it. The code is in production, switched off, and you turn it on without a deploy.

| Type | Lifetime | Example |
| --- | --- | --- |
| **Release** | Weeks | New editor for 10% of organizations |
| **Kill switch** | Permanent | Turn off AI summaries when the provider is down |
| **Experiment** | Weeks | Two versions of onboarding, measured |

For a percentage rollout, compute a stable number from flag and organization, `hash(flag + orgId) % 100`, and compare it with the percentage. The same organization always gets the same answer, and going from 10 to 50
percent never takes the feature away from anyone.

In B2B, roll out by **organization** and not by user. Colleagues who see different interfaces on the same call think something is broken.

Flags are **debt with an expiry date**. Every flag doubles the number of possible states. Give each one an owner and a removal date, and delete it when the rollout is complete.

## Do not mix the two

Flag tools can target "all customers on the Team plan", so it is tempting to use them for entitlements. Avoid it:

- An outage of the flag service, or a wrong click, would take **paid features** away from paying customers.
- Entitlements need an audit trail, contracts and consistency with billing. Flags need speed.

Flags are temporary and belong to engineering. Entitlements are permanent and belong to the business.

## ▶ Walkthrough

<SequencePlayer
  title="One click, four checks, one helpful dialog"
  :actors="[
    { id: 'u', label: 'Browser', icon: '🌐' },
    { id: 'a', label: 'API', icon: '🖥️' },
    { id: 'e', label: 'Entitlements', icon: '🎟️' },
    { id: 'b', label: 'Billing', icon: '💳' },
  ]"
  :steps="[
    { from: 'u', to: 'a', label: 'POST /custom-domains', say: 'Ada wants to connect a custom domain. Her organization is on the free plan.' },
    { from: 'a', to: 'a', label: 'flag on? role allowed?', say: 'The feature is released, and her role allows changing settings. Two checks have passed.' },
    { from: 'a', to: 'e', label: 'customDomain?', say: 'Third check: does the organization have the entitlement?' },
    { from: 'e', to: 'a', label: 'false (free)', kind: 'res', say: 'The free plan does not include it, and there is no special agreement.' },
    { from: 'a', to: 'u', label: '402 entitlement: customDomain', kind: 'error', say: 'The API refuses and names the missing entitlement.' },
    { from: 'u', to: 'u', label: 'dialog: included in Team', say: 'The app knows which plan contains it and shows a fitting dialog, not a generic error.' },
    { from: 'u', to: 'b', label: 'upgrade', say: 'Ada upgrades.' },
    { from: 'b', to: 'e', label: 'webhook: plan team', kind: 'event', say: 'The billing webhook updates the subscription, and the entitlements change with it.' },
    { from: 'u', to: 'a', label: 'POST /custom-domains again', say: 'The app repeats what she wanted to do in the first place.' },
    { from: 'a', to: 'u', label: '201', kind: 'res', say: 'Now all checks pass. Nowhere in this flow did the code mention the name of a plan.' },
  ]"
/>

## ⚖️ Build or buy

| | Start with | Move to a service when |
| --- | --- | --- |
| **Entitlements** | A typed object plus an overrides table | Sales changes packages weekly (Stripe Entitlements, Stigg, Schematic) |
| **Flags** | A table and a hash function, about 50 lines | Non-engineers operate them, or you run experiments (PostHog, LaunchDarkly, Unleash, GrowthBook) |

If you use a flag service, evaluate flags **on the server** and pass the results to the client. The list of flag names in a browser SDK tells competitors your roadmap.

## Common pitfalls

::: warning Enforcing only in the UI
A lock icon next to "SSO" is decoration. If the endpoint does not check the entitlement, the feature is free for anyone with DevTools.
:::

::: warning No default when the flag service is down
Every flag needs a default in the code, and evaluation must not wait for the network. Choose the default that is safe *today*.
:::

::: warning Flags that never die
`new_dashboard_v2_final` from three years ago is on for everyone, and nobody dares to remove it. Let CI warn about flags that are past their date.
:::

## Quiz

<Quiz :questions="[
  { q: 'What is wrong with <code>if (plan === \'pro\')</code>?', options: ['String comparison is slow', 'Commercial packaging leaks into code, so each pricing change becomes a code change', 'It should be a number', 'Nothing'], answer: 1, explain: 'Ask for the capability instead. Which plan contains it is data that the business may change.' },
  { q: 'Sales promises one Team customer SSO. How do you implement it?', options: ['Add <code>|| org.id === 42</code>', 'Move them to Business for free', 'Add an entitlement override with a reason and an expiry', 'Create a feature flag for them'], answer: 2, explain: 'Overrides are made for contracts: visible, auditable and limited in time.' },
  { q: 'Why roll out by organization in a B2B product?', options: ['Colleagues then see the same product', 'It uses less memory', 'Users have no ids', 'It avoids hashing'], answer: 0, explain: 'Teams work together, share links and share their screens. Different interfaces cause confusion.' },
  { q: 'Why not keep paid entitlements in the feature flag service?', options: ['It cannot store booleans', 'It is illegal', 'Flags are only for the frontend', 'An outage or a wrong click could remove features that customers pay for'], answer: 3, explain: 'Entitlements need stability, an audit trail and a tie to billing. Flags are built for quick, temporary change.' },
]" />

## Key takeaways

- **Permission, entitlement, flag, quota**: four questions, four messages.
- Code asks for **capabilities**, never for plan names.
- **Plan + overrides** covers special deals and grandfathering.
- Plan **downgrades** as carefully as upgrades: pause, never delete.
- Flags separate **deploy from release**. Roll out per organization, and **remove** them.
