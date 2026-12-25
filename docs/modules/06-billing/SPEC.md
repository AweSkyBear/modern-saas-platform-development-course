# SPEC — Module 06: Billing & Entitlements

Parent: [../../../SPEC.md](../../../SPEC.md) · Authoring rules: [../../SPEC.md](../../SPEC.md) · Lab: `labs/06-billing`

| File | Must cover | Walkthrough |
| --- | --- | --- |
| `01-subscriptions.md` | Pricing models, product/price/subscription/invoice, lifecycle states, trials, proration, dunning, tax/MoR | Failed renewal and recovery |
| `02-payment-webhooks.md` | Hosted checkout, signature over raw body, dedupe, ordering (fetch latest), success page race, reconciliation | Checkout to unlocked plan |
| `03-usage-metering.md` | Usage events, idempotent counting, aggregation, hard/soft limits, races, usage UI | AI credits with reserve and settle |
| `04-entitlements-flags.md` | Plan vs entitlement vs flag vs permission, overrides, grandfathering, downgrade, rollouts | Upgrade dialog from a 402 |

Lab: Fake Stripe, signed webhooks, entitlement resolution, overrides.
