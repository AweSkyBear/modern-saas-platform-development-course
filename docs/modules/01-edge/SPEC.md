# SPEC — Module 01: Frontend & Edge

Parent: [../../../SPEC.md](../../../SPEC.md) · Authoring rules: [../../SPEC.md](../../SPEC.md) · Lab: `labs/01-edge`

| File | Must cover | Walkthrough |
| --- | --- | --- |
| `01-surfaces.md` | Marketing vs docs vs app vs customer pages; domains and cookie scope; monorepo and shared packages; mobile | Visitor moves from marketing to app |
| `02-rendering.md` | Audience-driven choice of SSG/ISR/SSR/SPA; auth and personalization; bootstrap data | App shell bootstrap |
| `03-cdn-edge.md` | Cache-Control, keys, SWR, purge by tag; tenant subdomains and custom domains (TLS); edge logic limits | Status page during an outage spike |

Lab: Hono "edge" with host routing, cache, SWR, tag purge, header spoofing defense.
