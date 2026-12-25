# Glossary

One clear sentence for each term, with a link to the lesson that explains it.


## A

- **Activation**: The moment a new customer first experiences the core value of the product. [→](/modules/07-integrations/03-analytics-crm)
- **ADR**: Architecture decision record: one page with context, decision, consequences and a signal for revisiting it. [→](/modules/11-capstone/01-design)
- **API gateway**: A single entrance in front of one or more services that handles routing, limits and authentication. [→](/modules/02-api/01-backend-shape)
- **API key**: A long random secret with which scripts identify themselves. Stored only as a hash. [→](/modules/07-integrations/02-public-api-webhooks)
- **At-least-once**: Delivery guarantee under which messages may arrive more than once but are not lost. Requires idempotent receivers. [→](/modules/04-async/02-background-jobs)
- **Audit log**: Permanent record of who did what, for customers and auditors. [→](/modules/10-compliance/02-audit-logging)
- **AuthN / AuthZ**: Authentication: who are you? Authorization: what may you do? [→](/modules/05-identity/01-authentication)

## B

- **Backfill**: Filling in existing rows for a new column. A job in batches, not a migration. [→](/modules/08-shipping/03-safe-releases)
- **Backoff**: Growing pauses between attempts, usually with a random part (jitter). [→](/modules/04-async/02-background-jobs)
- **Blue-green deployment**: Two complete environments between which traffic is switched. [→](/modules/08-shipping/03-safe-releases)
- **Burn rate**: How fast the error budget is being used up. 1 means exactly on plan. [→](/modules/09-observability/02-slos-incidents)

## C

- **Cache-aside**: Look in the cache first, on a miss read the database and store the result. [→](/modules/04-async/01-redis)
- **Canary**: A new version first receives a small share of the traffic. [→](/modules/08-shipping/03-safe-releases)
- **Cardinality**: Number of different values of a label. High cardinality makes metrics expensive. [→](/modules/09-observability/01-telemetry)
- **CDN**: Network of servers close to users that delivers and caches content. [→](/modules/01-edge/03-cdn-edge)
- **Churn**: Customers who cancel. Involuntary churn is caused by failed payments. [→](/modules/06-billing/01-subscriptions)
- **Circuit breaker**: Stops calling a failing dependency for a while. [→](/modules/09-observability/03-scaling)
- **Container image**: Package of program, runtime and system libraries that runs the same everywhere. [→](/modules/08-shipping/02-cloud-infrastructure)
- **CSP**: Content Security Policy: tells the browser which scripts and resources are allowed. [→](/modules/10-compliance/01-security-baseline)
- **CSRF**: Attack in which a foreign website triggers requests using the victim's cookies. [→](/modules/05-identity/01-authentication)
- **Cursor pagination**: Continue after a particular item rather than skipping n rows. [→](/modules/02-api/02-api-contracts)

## D

- **Dead letter**: A job that has failed too often and is waiting for a person. [→](/modules/04-async/02-background-jobs)
- **DKIM / SPF / DMARC**: DNS records that prove an email really comes from your domain. [→](/modules/07-integrations/01-notifications)
- **DORA metrics**: Four numbers for the speed and stability of software delivery. [→](/modules/08-shipping/01-cicd)
- **DPA**: Data processing agreement between a customer and a company that processes data for them. [→](/modules/10-compliance/03-compliance)
- **Dunning**: The process of recovering failed payments: retries, emails, grace period. [→](/modules/06-billing/01-subscriptions)

## E

- **Entitlement**: What an organization may use because of its plan or contract. [→](/modules/06-billing/04-entitlements-flags)
- **Error budget**: The amount of failure that the SLO permits. [→](/modules/09-observability/02-slos-incidents)
- **Expand / contract**: Schema change in compatible steps: add, migrate, remove. [→](/modules/08-shipping/03-safe-releases)

## F

- **Feature flag**: Switch that turns code on or off without a deployment. [→](/modules/06-billing/04-entitlements-flags)

## G

- **Grace period**: Time after a failed payment during which everything keeps working. [→](/modules/06-billing/01-subscriptions)
- **Grandfathering**: Existing customers keep their previous conditions. [→](/modules/06-billing/04-entitlements-flags)

## H

- **Hash chain**: Each entry contains the hash of the one before, so later changes are noticed. [→](/modules/10-compliance/02-audit-logging)

## I

- **Idempotency**: Doing something twice has the same effect as doing it once. [→](/modules/02-api/02-api-contracts)
- **IdP**: Identity provider: the system in which a company manages its accounts, such as Okta or Entra. [→](/modules/05-identity/02-enterprise-sso)
- **Impersonation**: Support looks at the product as a customer. Limited, visible and logged. [→](/modules/10-compliance/02-audit-logging)
- **Infrastructure as code**: Cloud resources described in versioned files. [→](/modules/08-shipping/02-cloud-infrastructure)

## J

- **JIT provisioning**: An account is created at the first SSO sign-in. [→](/modules/05-identity/02-enterprise-sso)
- **JWT**: Signed token with claims. Can be verified without a lookup, and is hard to revoke. [→](/modules/05-identity/01-authentication)

## L

- **Least privilege**: Everyone gets only the access they need. [→](/modules/10-compliance/01-security-baseline)
- **Liveness / readiness**: Is the process stuck? Can it accept requests? Two different checks. [→](/modules/08-shipping/03-safe-releases)

## M

- **Magic link**: Single-use sign-in link sent by email. [→](/modules/05-identity/01-authentication)
- **Mass assignment**: Unexpected fields in the input change data they should not. [→](/modules/10-compliance/01-security-baseline)
- **Membership**: Connects a user with an organization, and carries the role. [→](/modules/03-tenancy/01-core-data-model)
- **Merchant of record**: Company that legally acts as the seller and handles sales taxes for you. [→](/modules/06-billing/01-subscriptions)
- **Modular monolith**: One deployable application with clear inner boundaries. [→](/modules/02-api/01-backend-shape)
- **Multi-tenancy**: Many customers share one system without seeing each other. [→](/modules/03-tenancy/02-tenancy-models)

## N

- **N+1**: One query for a list, and then one more for each item. [→](/modules/09-observability/03-scaling)
- **Noisy neighbor**: One tenant uses so much that others suffer. [→](/modules/03-tenancy/02-tenancy-models)

## O

- **OIDC**: OpenID Connect: a sign-in protocol based on OAuth 2. [→](/modules/05-identity/02-enterprise-sso)
- **OpenTelemetry**: Open standard for traces, metrics and logs. [→](/modules/09-observability/01-telemetry)
- **Optimistic UI**: Show the expected result at once and correct it if the server disagrees. [→](/modules/02-api/03-realtime)
- **Outbox**: Events are stored in the same transaction as the change and sent afterwards. [→](/modules/04-async/02-background-jobs)

## P

- **p95 / p99**: 95 or 99 percent of requests are faster than this value. [→](/modules/09-observability/01-telemetry)
- **PaaS**: Platform on which you deploy code without managing servers. [→](/modules/08-shipping/02-cloud-infrastructure)
- **Partitioning**: Dividing a large table into parts, usually by time. [→](/modules/09-observability/03-scaling)
- **Passkey**: Sign-in with a key pair on the device, resistant to phishing. [→](/modules/05-identity/01-authentication)
- **PCI DSS**: Security standard for card data. Hosted checkout keeps you largely out of it. [→](/modules/06-billing/01-subscriptions)
- **Postmortem**: Blameless review after an incident, with concrete measures. [→](/modules/09-observability/02-slos-incidents)
- **Presigned URL**: Temporary signed address for uploading or downloading a single file directly. [→](/modules/04-async/03-object-storage)
- **Problem Details**: Standard format for API errors (RFC 9457). [→](/modules/02-api/02-api-contracts)
- **Prompt injection**: Text in the data gives a language model unwanted instructions. [→](/modules/10-compliance/01-security-baseline)
- **Proration**: Calculating a plan change in the middle of a period proportionally. [→](/modules/06-billing/01-subscriptions)

## Q

- **Quota**: Included amount per period or in total. [→](/modules/06-billing/03-usage-metering)

## R

- **Rate limit**: Maximum number of requests per time span. Exceeding it returns 429. [→](/modules/04-async/01-redis)
- **RBAC**: Role-based access control: permissions are attached to roles. [→](/modules/05-identity/03-authorization)
- **Read replica**: Read-only copy of the database, slightly behind. [→](/modules/09-observability/03-scaling)
- **Reconciliation**: Regular comparison of your copy with the source of truth. [→](/modules/06-billing/02-payment-webhooks)
- **RED**: Rate, errors, duration: the basic metrics of each service. [→](/modules/09-observability/01-telemetry)
- **Reverse ETL**: Data flows from the warehouse back into tools such as the CRM. [→](/modules/07-integrations/03-analytics-crm)
- **RLS**: Row-level security: Postgres itself filters rows by policy. [→](/modules/03-tenancy/03-row-level-security)
- **RPO / RTO**: Maximum tolerable data loss, and maximum recovery time. [→](/modules/08-shipping/02-cloud-infrastructure)

## S

- **SAML**: XML-based SSO protocol, common in large companies. [→](/modules/05-identity/02-enterprise-sso)
- **SCIM**: Standard by which an IdP creates and disables accounts in your product. [→](/modules/05-identity/02-enterprise-sso)
- **Scope**: Limits what a key or token may do. [→](/modules/07-integrations/02-public-api-webhooks)
- **Session**: Server-side record of who is signed in, referred to by a cookie. [→](/modules/05-identity/01-authentication)
- **Sharding**: Distributing data across several databases. [→](/modules/09-observability/03-scaling)
- **SKIP LOCKED**: Postgres option that lets several workers take different jobs. [→](/modules/04-async/02-background-jobs)
- **SLI / SLO / SLA**: What is measured, what you aim for, what you promise in the contract. [→](/modules/09-observability/02-slos-incidents)
- **SOC 2**: Auditor's report on the security controls of a service provider. [→](/modules/10-compliance/03-compliance)
- **SSE**: Server-Sent Events: a one-way stream from the server to the browser. [→](/modules/02-api/03-realtime)
- **SSG / SSR / CSR**: HTML is created at build time, on request, or in the browser. [→](/modules/01-edge/02-rendering)
- **SSO**: Single sign-on: one company account for all applications. [→](/modules/05-identity/02-enterprise-sso)
- **SSRF**: Attack that makes your server call internal addresses. [→](/modules/07-integrations/02-public-api-webhooks)
- **Subprocessor**: Vendor that processes your customers' personal data on your behalf. [→](/modules/10-compliance/03-compliance)
- **Surface**: One of the interfaces of a platform: website, app, docs, API, status page. [→](/modules/01-edge/01-surfaces)

## T

- **Tenant**: A customer from the system's point of view, usually an organization. [→](/modules/03-tenancy/01-core-data-model)
- **Token bucket**: Rate limit algorithm that permits short bursts. [→](/modules/04-async/01-redis)
- **Trace / span**: The path of a request through the system, and one section of it. [→](/modules/09-observability/01-telemetry)
- **Tracking plan**: The agreed, typed list of analytics events. [→](/modules/07-integrations/03-analytics-crm)
- **TTL**: Time after which a cached value expires. [→](/modules/04-async/01-redis)

## U

- **Usage event**: Unique record of something that was used, the basis for limits and invoices. [→](/modules/06-billing/03-usage-metering)

## V

- **Visibility timeout**: Time after which a job taken by a crashed worker is available again. [→](/modules/04-async/02-background-jobs)

## W

- **WAF**: Web application firewall: filters known attacks before your server. [→](/modules/01-edge/03-cdn-edge)
- **Webhook**: HTTP request with which one server informs another about an event. [→](/modules/06-billing/02-payment-webhooks)
