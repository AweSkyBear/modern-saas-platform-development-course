# SOC 2, ISO 27001 & GDPR for developers

> After this lesson you can translate compliance requirements into concrete tickets, and stop them from surprising you a week before a big contract.

## Why it matters

"BigBank wants to sign. They only need the SOC 2 report, a DPA, the list of subprocessors, and our deletion policy." It is Tuesday, the contract is due on Friday, and nothing on that list exists. A SOC 2 Type II takes months.

Compliance has a reputation for paperwork. For developers there is a more useful view: **you already work properly, and can prove it.** Those who automate well have done most of it.

## Three terms that are often mixed up

| | SOC 2 | ISO 27001 | GDPR |
| --- | --- | --- | --- |
| What is it? | Auditor's report | Certificate | **Law** (EU) |
| Voluntary? | Yes, customers demand it | Yes, customers demand it | **No**, if you process data of people in the EU |
| About | Security controls | A management system for security | Personal data and people's rights |
| Common in | North America | Europe, worldwide | Everywhere with EU users |

- **SOC 2 Type I**: the controls exist on a given day. **Type II**: they worked over a period, usually 3 to 12 months. Large customers want Type II.
- Other laws may join in depending on market and industry: UK GDPR, CCPA in California, HIPAA for US health data, PCI DSS for cards, and in the EU also NIS2 and DORA for some sectors.

## What auditors want to see

Surprisingly, much of it is ordinary good engineering:

| Requirement | Your evidence |
| --- | --- |
| Changes are reviewed | Protected `main`, pull requests with approval |
| Changes are tested | CI history |
| Access is limited | SSO, roles, quarterly review of access lists |
| Access ends with employment | Offboarding ticket, SCIM |
| You notice problems | Monitoring, alerts, incident records |
| Data can be restored | Log of the last restore test |
| Weaknesses are fixed | Scanner results and deadlines |
| Suppliers are checked | A list with their reports |

The principle: *say what you do, do what you say, and keep proof of it.* Never write a policy you do not follow. An auditor will check you against **your own** text.

Tools such as Vanta, Drata or Secureframe connect to your cloud, Git host and identity provider and collect evidence all the time. They save weeks, but do not replace the work.

## GDPR in developer terms

**Personal data** is anything that relates to an identifiable person: name, email, IP address, user id. It is much more than most people expect.

**Two roles.** For your customers' data you are the **processor**: the customer decides, you carry it out. For your own data, such as your customer list or website visitors, you are the **controller**. Hence the contract that each EU customer wants: the **data processing agreement (DPA)**.

**Principles as tickets:**

- **Minimization**: do not collect what you do not need. The easiest data to protect is data you do not have.
- **Purpose**: data collected for sign-in may not simply be used for advertising.
- **Storage limits**: every kind of data has a deletion period *and a job that enforces it*.
- **Rights**: people may see, correct, export and erase their data.

**Subprocessors**: any vendor that sees customers' personal data, such as hosting, email, error tracking, AI provider. Publish the list and announce changes. Adding a new vendor is therefore *also* a legal step, not just `npm install`.

**Transfers and data residency**: if data leaves the EU, you need a legal basis for it. Some customers contractually demand storage in the EU. The [catalog](/modules/03-tenancy/02-tenancy-models) assigns a region to each organization. Remember that logs, backups and error tracking are part of it.

::: tip 🌉 Frontend bridge
You decide a lot here without noticing: fonts loaded from a third-party server transmit IP addresses, a session replay films customer data, an error report contains the entire form. Before adding a script, ask *which data goes where?*
:::

## Deletion, the difficult part

"Delete my account" touches more than one table:

| Location | Approach |
| --- | --- |
| Database | Delete, or replace with "Deleted user" where others need the record |
| Files | Lifecycle rule or job |
| Search, cache, analytics | Via event or API |
| Vendors (email, CRM, support) | Via their API; keep a checklist |
| Backups | Leave them to expire (e.g. 30 days), and after a restore, delete again |
| Audit log | Keep the entry, remove the link to the person |
| Invoices | Keep: tax law demands it |

For the last two, storing ids instead of names pays off: the log says `usr_82`, a separate table holds the name. If you delete *that* row, the history stays intact, but no longer leads to a person.

For organizations: deactivate first, delete for good after 30 days, and confirm it in writing. This grace period has saved many a customer from their own mistake.

A **data inventory**, one table with kind of data, location, purpose, retention and vendor, is the most useful document in this lesson. Without it, every request is a treasure hunt.

## A sensible order

1. **From the beginning**: audit log, SSO for internal tools, protected `main`, backups with a tested restore, data inventory, privacy policy and DPA drawn up by a lawyer.
2. **First business customers**: a security page with the answers to common questions, a list of subprocessors, a penetration test.
3. **First large customer demands it**: SOC 2 Type I, then Type II, or ISO 27001. Start *six to twelve months* earlier.

Do not begin with certification while you are still looking for a product people want. But do not leave gaps that you will have to explain later.

## ▶ Walkthrough

<SequencePlayer
  title="Delete me, everywhere"
  :actors="[
    { id: 'b', label: 'Bo', icon: '👨' },
    { id: 'a', label: 'API', icon: '🖥️' },
    { id: 'w', label: 'Worker', icon: '⚙️' },
    { id: 'd', label: 'Postgres', icon: '🐘' },
    { id: 'v', label: 'Vendors', icon: '🏢' },
  ]"
  :steps="[
    { from: 'b', to: 'a', label: 'delete my account', say: 'Bo asks for his account to be deleted. He confirms it by signing in again.' },
    { from: 'a', to: 'd', label: 'end sessions, plan erasure', say: 'All sessions end at once. The erasure is stored as a job, so that nothing gets forgotten.' },
    { from: 'w', to: 'd', label: 'delete personal data', say: 'The worker removes the profile, preferences and memberships.' },
    { from: 'w', to: 'd', label: 'audit: usr_82 stays, name goes', say: 'In the audit log only the neutral id remains. The table with his name loses that row.' },
    { from: 'w', to: 'v', label: 'erase in email, CRM, analytics', say: 'Then the vendors are informed, each in a job of its own with retries.' },
    { from: 'v', to: 'w', label: 'CRM: 500', kind: 'error', say: 'One vendor has an outage. That step is repeated and does not hold up the others.' },
    { from: 'w', to: 'v', label: 'retry: done', kind: 'res', say: 'An hour later it works.' },
    { from: 'w', to: 'd', label: 'erasure complete, list of steps', say: 'The completed steps are recorded, as evidence without personal data.' },
    { from: 'a', to: 'b', label: 'confirmation', kind: 'event', say: 'Bo gets one last email. It also says that backups expire after thirty days.' },
  ]"
/>

## ⚖️ Build or buy

Buy the evidence platform and the audit. Have contracts written by lawyers. Build erasure, export and retention jobs yourself, because only you know your data model.

## Common pitfalls

::: warning "We are GDPR certified"
There is no general certificate that makes a company "GDPR compliant". Say what you do, for instance "we offer a DPA and store data in the EU".
:::

::: warning Production data in development
A copy of the database on a laptop is a data breach waiting for a train ride. Generate test data.
:::

::: warning Deleted, but not in the logs
Request bodies with email addresses remain in the log platform for months. Redact on the way in ([module 09](/modules/09-observability/01-telemetry)).
:::

## Quiz

<Quiz :questions="[
  { q: 'What is the difference between SOC 2 Type I and Type II?', options: ['Type II is for larger companies', 'Type I is European', 'Type II shows that controls worked over a period, not only on one day', 'Type I is about privacy'], answer: 2, explain: 'That is why you need to start months before a customer asks.' },
  { q: 'Your product stores the data of your customers’ employees. What are you under the GDPR?', options: ['Processor, acting on behalf of the customer', 'Controller in all respects', 'Not affected', 'Supervisory authority'], answer: 0, explain: 'The customer decides on the purpose. This is the reason for the data processing agreement.' },
  { q: 'What do you do with the audit log when a user must be erased?', options: ['Delete all their entries', 'Refuse the request', 'Encrypt the entire log', 'Keep the entries, but remove the link between the id and the person'], answer: 3, explain: 'With names in a separate table the history remains complete, and no longer identifies anyone.' },
  { q: 'Why is adding a new error tracking vendor more than a technical decision?', options: ['It needs a new domain', 'It may become a subprocessor that customers must be told about', 'It changes the license', 'It is not'], answer: 1, explain: 'If it receives personal data, contracts, the public list and possibly data transfers are affected.' },
]" />

## Key takeaways

- **SOC 2 and ISO 27001 are proof** that customers ask for. **The GDPR is law.**
- Much evidence comes for free from **good engineering**: reviews, CI, SSO, restore tests.
- For customers' data you are the **processor**: DPA, list of subprocessors, instructions.
- Every kind of data needs a **place in the inventory, a retention period and a job**.
- Start **six to twelve months** before the first large customer.
