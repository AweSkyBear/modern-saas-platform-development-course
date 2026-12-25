// Single source of truth for the curriculum.
// The sidebar, progress tracking and "next lesson" navigation are all generated from this file.
// Every lesson listed here MUST exist as `docs/<base><slug>.md`.

export interface Lesson {
  slug: string // file name without .md ('' or 'index' = overview page)
  title: string
  minutes: number // estimated reading + walkthrough time
}

export interface Module {
  id: string // '01'
  title: string
  base: string // url base, e.g. '/modules/01-edge/'
  summary: string
  lab?: string // folder under labs/
  lessons: Lesson[]
}

export const modules: Module[] = [
  {
    id: '00',
    title: 'Start Here',
    base: '/start/',
    summary: 'How the course works, the five-layer platform map, and your setup.',
    lessons: [
      { slug: 'index', title: 'Welcome & how to learn', minutes: 6 },
      { slug: 'platform-map', title: 'The platform map: five layers', minutes: 15 },
      { slug: 'setup', title: 'Set up your environment', minutes: 10 },
    ],
  },
  {
    id: '01',
    title: 'Frontend & Edge',
    base: '/modules/01-edge/',
    summary: 'App, marketing site, docs and the CDN that sits in front of all of them.',
    lab: '01-edge',
    lessons: [
      { slug: 'index', title: 'Module overview', minutes: 3 },
      { slug: '01-surfaces', title: 'One product, many frontends', minutes: 14 },
      { slug: '02-rendering', title: 'Choosing a rendering strategy per surface', minutes: 14 },
      { slug: '03-cdn-edge', title: 'CDN, edge logic & tenant domains', minutes: 16 },
      { slug: 'lab', title: 'Lab: an edge router', minutes: 45 },
    ],
  },
  {
    id: '02',
    title: 'Backend & APIs',
    base: '/modules/02-api/',
    summary: 'The shape of the core service, its contract, and live updates.',
    lab: '02-api',
    lessons: [
      { slug: 'index', title: 'Module overview', minutes: 3 },
      { slug: '01-backend-shape', title: 'Modular monolith, gateway & request pipeline', minutes: 16 },
      { slug: '02-api-contracts', title: 'API contracts the frontend can trust', minutes: 16 },
      { slug: '03-realtime', title: 'Real-time updates in a SaaS', minutes: 14 },
      { slug: 'lab', title: 'Lab: a contract-first API', minutes: 60 },
    ],
  },
  {
    id: '03',
    title: 'Data & Multi-Tenancy',
    base: '/modules/03-tenancy/',
    summary: 'Modeling organizations and keeping every customer in their own box.',
    lab: '03-tenancy',
    lessons: [
      { slug: 'index', title: 'Module overview', minutes: 3 },
      { slug: '01-core-data-model', title: 'The core SaaS data model', minutes: 16 },
      { slug: '02-tenancy-models', title: 'Shared, schema or database per tenant', minutes: 15 },
      { slug: '03-row-level-security', title: 'Enforcing isolation with row-level security', minutes: 18 },
      { slug: 'lab', title: 'Lab: prove tenants cannot leak', minutes: 60 },
    ],
  },
  {
    id: '04',
    title: 'Cache, Jobs & Files',
    base: '/modules/04-async/',
    summary: 'Redis, background workers and object storage: everything around the database.',
    lab: '04-async',
    lessons: [
      { slug: 'index', title: 'Module overview', minutes: 3 },
      { slug: '01-redis', title: 'Redis: caching, sessions & rate limits', minutes: 16 },
      { slug: '02-background-jobs', title: 'Background workers & queues', minutes: 17 },
      { slug: '03-object-storage', title: 'Object storage & file uploads', minutes: 15 },
      { slug: 'lab', title: 'Lab: a job queue with retries', minutes: 60 },
    ],
  },
  {
    id: '05',
    title: 'Identity & Access',
    base: '/modules/05-identity/',
    summary: 'Sign-up, sessions, enterprise SSO, organizations and roles.',
    lab: '05-identity',
    lessons: [
      { slug: 'index', title: 'Module overview', minutes: 3 },
      { slug: '01-authentication', title: 'Authentication: build, buy & beyond JWT', minutes: 18 },
      { slug: '02-enterprise-sso', title: 'Enterprise SSO & SCIM', minutes: 16 },
      { slug: '03-authorization', title: 'Organizations, invitations & RBAC', minutes: 17 },
      { slug: 'lab', title: 'Lab: invitations & roles', minutes: 60 },
    ],
  },
  {
    id: '06',
    title: 'Billing & Entitlements',
    base: '/modules/06-billing/',
    summary: 'Plans, subscriptions, metering, and deciding who gets which feature.',
    lab: '06-billing',
    lessons: [
      { slug: 'index', title: 'Module overview', minutes: 3 },
      { slug: '01-subscriptions', title: 'Pricing models & the subscription lifecycle', minutes: 16 },
      { slug: '02-payment-webhooks', title: 'Checkout & payment webhooks', minutes: 17 },
      { slug: '03-usage-metering', title: 'Usage metering & quotas', minutes: 14 },
      { slug: '04-entitlements-flags', title: 'Entitlements & feature flags', minutes: 16 },
      { slug: 'lab', title: 'Lab: webhooks to entitlements', minutes: 75 },
    ],
  },
  {
    id: '07',
    title: 'Integrations & Growth',
    base: '/modules/07-integrations/',
    summary: 'Email, public API, outbound webhooks, analytics and CRM sync.',
    lab: '07-integrations',
    lessons: [
      { slug: 'index', title: 'Module overview', minutes: 3 },
      { slug: '01-notifications', title: 'Transactional email & notifications', minutes: 16 },
      { slug: '02-public-api-webhooks', title: 'Public API, API keys & webhooks', minutes: 18 },
      { slug: '03-analytics-crm', title: 'Product analytics & CRM sync', minutes: 14 },
      { slug: 'lab', title: 'Lab: outbound webhooks', minutes: 60 },
    ],
  },
  {
    id: '08',
    title: 'Shipping & Infrastructure',
    base: '/modules/08-shipping/',
    summary: 'CI/CD, cloud hosting, and releasing without downtime.',
    lab: '08-shipping',
    lessons: [
      { slug: 'index', title: 'Module overview', minutes: 3 },
      { slug: '01-cicd', title: 'CI/CD pipelines', minutes: 15 },
      { slug: '02-cloud-infrastructure', title: 'Cloud infrastructure & containers', minutes: 17 },
      { slug: '03-safe-releases', title: 'Safe releases & zero-downtime migrations', minutes: 16 },
      { slug: 'lab', title: 'Lab: a migration safety gate', minutes: 45 },
    ],
  },
  {
    id: '09',
    title: 'Observability & Scaling',
    base: '/modules/09-observability/',
    summary: 'Know when it breaks before customers do, and grow without a rewrite.',
    lab: '09-observability',
    lessons: [
      { slug: 'index', title: 'Module overview', minutes: 3 },
      { slug: '01-telemetry', title: 'Logs, metrics, traces & error tracking', minutes: 17 },
      { slug: '02-slos-incidents', title: 'SLOs, alerting & incidents', minutes: 15 },
      { slug: '03-scaling', title: 'Scaling: find the next bottleneck', minutes: 18 },
      { slug: 'lab', title: 'Lab: per-tenant telemetry', minutes: 60 },
    ],
  },
  {
    id: '10',
    title: 'Security & Compliance',
    base: '/modules/10-compliance/',
    summary: 'The security baseline, audit logs, and what SOC 2 and GDPR ask of your code.',
    lab: '10-compliance',
    lessons: [
      { slug: 'index', title: 'Module overview', minutes: 3 },
      { slug: '01-security-baseline', title: 'The SaaS security baseline', minutes: 17 },
      { slug: '02-audit-logging', title: 'Audit logging', minutes: 15 },
      { slug: '03-compliance', title: 'SOC 2, ISO 27001 & GDPR for developers', minutes: 17 },
      { slug: 'lab', title: 'Lab: a tamper-evident audit log', minutes: 60 },
    ],
  },
  {
    id: '11',
    title: 'Capstone: Beacon',
    base: '/modules/11-capstone/',
    summary: 'Design, build and ship a small but complete multi-tenant SaaS.',
    lab: '11-capstone',
    lessons: [
      { slug: 'index', title: 'Capstone overview', minutes: 5 },
      { slug: '01-design', title: 'Choosing a lean architecture', minutes: 20 },
      { slug: '02-build', title: 'Build guide (milestones)', minutes: 25 },
      { slug: '03-ship', title: 'Launch checklist & what to add when', minutes: 18 },
    ],
  },
]

export const reference = {
  title: 'Reference',
  base: '/reference/',
  pages: [
    { slug: 'index', title: 'Reference home' },
    { slug: 'decision-guides', title: 'Decision guides' },
    { slug: 'checklists', title: 'Checklists' },
    { slug: 'glossary', title: 'Glossary' },
    { slug: 'resources', title: 'Further resources' },
  ],
}

export function lessonPath(m: Module, l: Lesson): string {
  return l.slug === 'index' ? m.base : `${m.base}${l.slug}`
}

export const allLessons = modules.flatMap((m) =>
  m.lessons.map((l) => ({ module: m, lesson: l, path: lessonPath(m, l) })),
)
