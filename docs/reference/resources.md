# Further resources

A short selection. Free unless marked otherwise.

## Books

| Book | Why | Free? |
| --- | --- | --- |
| *Designing Data-Intensive Applications*, Martin Kleppmann | The best book on data, consistency and scaling. Modules 3, 4, 9 | No |
| [*Site Reliability Engineering*](https://sre.google/books/), Google | SLOs, incidents, on-call. Module 9 | **Yes, online** |
| [*Use The Index, Luke*](https://use-the-index-luke.com/), Markus Winand | Indexes for developers. Modules 3, 9 | **Yes, online** |
| [*The Twelve-Factor App*](https://12factor.net/) | Rules for cloud applications. Module 8 | **Yes, online** |
| *Release It!*, Michael Nygard | How systems fail, and how they fail less. Module 9 | No |
| *Accelerate*, Forsgren, Humble, Kim | The research behind the DORA metrics. Module 8 | No |
| *Building Multi-Tenant SaaS Architectures*, Tod Golding | Tenancy, onboarding, isolation in depth. Module 3 | No |

## Standards and official docs

| Topic | Link |
| --- | --- |
| HTTP (MDN) | [developer.mozilla.org/en-US/docs/Web/HTTP](https://developer.mozilla.org/en-US/docs/Web/HTTP) |
| PostgreSQL | [postgresql.org/docs/current](https://www.postgresql.org/docs/current/) |
| Row security policies | [postgresql.org/docs/current/ddl-rowsecurity.html](https://www.postgresql.org/docs/current/ddl-rowsecurity.html) |
| Problem Details (RFC 9457) | [rfc-editor.org/rfc/rfc9457](https://www.rfc-editor.org/rfc/rfc9457) |
| Standard Webhooks | [standardwebhooks.com](https://www.standardwebhooks.com/) |
| Stripe docs | [docs.stripe.com](https://docs.stripe.com/) |
| OpenTelemetry | [opentelemetry.io/docs](https://opentelemetry.io/docs/) |
| OWASP Cheat Sheets | [cheatsheetseries.owasp.org](https://cheatsheetseries.owasp.org/) |
| GDPR text | [eur-lex.europa.eu/eli/reg/2016/679/oj](https://eur-lex.europa.eu/eli/reg/2016/679/oj) |
| Hono · Zod · PGlite | [hono.dev](https://hono.dev/) · [zod.dev](https://zod.dev/) · [pglite.dev](https://pglite.dev/) |

## Open-source SaaS products to read

Real code bases show how the pieces fit together. Look at the same thing in each: how is the tenant determined, where is billing, how are jobs defined?

- [Cal.com](https://github.com/calcom/cal.com): scheduling, TypeScript, organizations and SSO
- [PostHog](https://github.com/PostHog/posthog): analytics and feature flags, large scale
- [Dub](https://github.com/dubinc/dub): links and usage limits, Next.js
- [Documenso](https://github.com/documenso/documenso): document signing with an audit trail

## Channels and blogs

- [ByteByteGo](https://www.youtube.com/@ByteByteGo): system design in short animations
- [Hussein Nasser](https://www.youtube.com/@hnasr): databases and protocols in depth
- [Fireship](https://www.youtube.com/@Fireship): quick overviews
- [TechWorld with Nana](https://www.youtube.com/@TechWorldwithNana): containers and CI/CD

## Search terms worth knowing

"SaaS tenant isolation", "transactional outbox", "expand and contract migration", "Postgres SKIP LOCKED queue", "burn rate alerting", "SSRF prevention". Each leads to good articles that go beyond this course.
