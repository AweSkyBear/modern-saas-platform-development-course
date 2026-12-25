# Decision guides

Defaults for common situations. They are starting points, not laws. If in doubt, choose the simplest option that meets today's needs and leaves a way out.

## How do I render this page?

| Situation | Recommendation | Read |
| --- | --- | --- |
| Marketing, docs, blog | **Static** (SSG), purge when content changes | [Rendering](/modules/01-edge/02-rendering) |
| App behind a login | **SPA**, or SSR if your framework offers it anyway | [Rendering](/modules/01-edge/02-rendering) |
| Public page with changing data (status page) | **SSR + short edge cache** | [CDN & edge](/modules/01-edge/03-cdn-edge) |
| Public content that search engines must find | SSG or SSR | [Rendering](/modules/01-edge/02-rendering) |

## Which channel for updates?

| Situation | Recommendation | Read |
| --- | --- | --- |
| A delay of 30 seconds is fine | **Polling**, paused in hidden tabs | [Real-time](/modules/02-api/03-realtime) |
| Server informs the browser | **SSE** with "something changed", then refetch | [Real-time](/modules/02-api/03-realtime) |
| Both directions, many messages | **WebSocket** | [Real-time](/modules/02-api/03-realtime) |
| Your server informs a customer's server | **Webhook** | [Public API](/modules/07-integrations/02-public-api-webhooks) |

## How do I separate tenants?

| Situation | Recommendation | Read |
| --- | --- | --- |
| Default | **Shared tables, `org_id`, RLS** | [Tenancy models](/modules/03-tenancy/02-tenancy-models) |
| One customer demands or needs isolation | Own database for that one, same code | [Tenancy models](/modules/03-tenancy/02-tenancy-models) |
| Data must stay in a region | Region per organization, with a catalog | [Tenancy models](/modules/03-tenancy/02-tenancy-models) |

## Where does this data go?

| Data | Place | Read |
| --- | --- | --- |
| Customers' business data | **Postgres** | [Data model](/modules/03-tenancy/01-core-data-model) |
| May vanish without harm: cache, counters | **Redis** | [Redis](/modules/04-async/01-redis) |
| Files, exports | **Object storage** | [Object storage](/modules/04-async/03-object-storage) |
| Technical events | **Log platform** | [Telemetry](/modules/09-observability/01-telemetry) |
| Who did what | **Audit table** in Postgres | [Audit logging](/modules/10-compliance/02-audit-logging) |
| Billable usage | **Usage events** in Postgres | [Metering](/modules/06-billing/03-usage-metering) |

## Request, job or schedule?

| Situation | Recommendation | Read |
| --- | --- | --- |
| Fast, and the user needs the result | In the request | [Backend shape](/modules/02-api/01-backend-shape) |
| Slow, external, or may fail | **Job**, stored with the change | [Background jobs](/modules/04-async/02-background-jobs) |
| Regularly | Scheduler that creates jobs | [Background jobs](/modules/04-async/02-background-jobs) |
| Many steps over days | Workflow engine | [Background jobs](/modules/04-async/02-background-jobs) |

| Queue | When |
| --- | --- |
| **Postgres table** | Default, up to hundreds of jobs per second |
| Redis (BullMQ) | You already run Redis and need more throughput |
| Cloud queue or hosted workflows | You do not want to operate anything, or you use serverless |
| Kafka and the like | Many teams consume the same stream of events |

## Which kind of sign-in?

| Situation | Recommendation | Read |
| --- | --- | --- |
| Browser on your own domain | **Session in an HttpOnly cookie** | [Authentication](/modules/05-identity/01-authentication) |
| First product, B2B | Google/Microsoft + magic link or passkey | [Authentication](/modules/05-identity/01-authentication) |
| Customer uses Okta or Entra | **SSO + SCIM** through a vendor | [Enterprise SSO](/modules/05-identity/02-enterprise-sso) |
| Customer's script calls you | **API key** with scopes | [Public API](/modules/07-integrations/02-public-api-webhooks) |
| Third-party app acts for a user | **OAuth** | [Public API](/modules/07-integrations/02-public-api-webhooks) |

## Permission, entitlement, flag or quota?

| Question | Concept | Status | UI |
| --- | --- | --- | --- |
| May this *person*? | Permission | `403` | "Ask an admin" |
| Has the *organization* paid for it? | Entitlement | `402` | Upgrade |
| Is it *released* here? | Feature flag | `404` | Not visible |
| Is any *left*? | Quota | `402` | "Resets on…" |
| Too *fast*? | Rate limit | `429` | Try again automatically |

Read: [Entitlements & feature flags](/modules/06-billing/04-entitlements-flags), [Authorization](/modules/05-identity/03-authorization)

## Where do I host?

| Situation | Recommendation | Read |
| --- | --- | --- |
| Up to about ten people | **PaaS + managed Postgres** | [Infrastructure](/modules/08-shipping/02-cloud-infrastructure) |
| Irregular traffic, no long-running tasks | Serverless + connection pooler | [Infrastructure](/modules/08-shipping/02-cloud-infrastructure) |
| Cloud requirements from customers | Managed containers | [Infrastructure](/modules/08-shipping/02-cloud-infrastructure) |
| Many services **and** a platform team | Kubernetes | [Infrastructure](/modules/08-shipping/02-cloud-infrastructure) |

## Something is slow. What now?

1. Measure: a trace or `explain analyze`. 2. Index, N+1, pagination. 3. Move work to a job. 4. Cache. 5. Larger database. 6. More instances + pooler. 7. Read replica. 8. Partitioning.

Read: [Scaling](/modules/09-observability/03-scaling)

## Build or buy?

| Block | Default | Reason |
| --- | --- | --- |
| Payments, tax | **Buy** | PCI, laws |
| Sign-in | **Buy** or a mature library | Mistakes are expensive |
| Email delivery | **Buy** | Reputation |
| Error tracking, analytics | **Buy** | Not your product |
| Tenancy, permissions | **Build** | It *is* your data model |
| Entitlements | **Build** (small) | Business rules |
| Audit log | **Build** the writing part | Must share the transaction |
| Feature flags | Build small, buy for experiments | |
| Your core feature | **Always build** | It is the reason you exist |

Three questions for every vendor: *What happens if it is down for an hour? What does it cost at ten times the size? How do we get out?*
