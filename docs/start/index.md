# Welcome & how to learn

> You can already build the part of a SaaS that people see. This course shows you everything behind
> it: what a modern platform consists of, why each part exists, and how the parts fit together.

## Who this is for

You are an experienced frontend developer. Components, state, bundlers and performance are home
turf. You have also been on the other side a little: you have written a **Node.js** endpoint, run
queries against **Postgres**, and know what is inside a **JWT**.

What you may not have seen is the whole machine. Who creates the tenant when somebody signs up? What
happens between "Stripe says paid" and the feature unlocking? How does one customer's data stay
invisible to another? Why does an enterprise buyer ask about audit logs?

This course is deliberately **high level**. Each lesson explains one building block: the problem it
solves, how it works, the mistakes that hurt, and whether to **build or buy** it. It does not
re-teach HTTP, SQL or React.

## What you will be able to do

- **Draw the map** of a SaaS platform, and place any tool or vendor on it.
- **Split the frontend** into app, marketing site, docs and customer-facing pages, each with the
  right rendering strategy and caching.
- **Design a multi-tenant backend** where isolation is enforced by the database, not by discipline.
- **Reason about identity and money**: sessions, SSO, roles, subscriptions, metering, entitlements.
- **Connect to the outside world** through email, webhooks, a public API and analytics.
- **Ship and run it**: pipelines, hosting, migrations, telemetry, scaling, security and compliance.
- **Decide what not to build yet**, which is the most valuable skill of all.

## The running example: Beacon

Every module uses the same imaginary product. **Beacon** sells status pages: a team adds the URLs it
wants to watch, Beacon checks them, opens an incident when one goes down, notifies people, and
publishes a public status page.

It is a small idea that touches every layer: a private app and public pages, many tenants, background
work, plans with limits, email, webhooks and an audit log. In the [capstone](/modules/11-capstone/)
you run and extend a working version.

## How every lesson works

| Part | What it is |
| --- | --- |
| **Why it matters** | The situation, usually one you have met from the frontend side. |
| **Concepts** | Short sections, tables and small TypeScript or SQL samples. 🌉 *Frontend bridge* callouts connect new ideas to ones you know. |
| **⚖️ Build or buy** | A recommendation, and the signal that should change your mind. |
| **▶ Walkthrough** | An animated, narrated sequence diagram. Press play and turn on 🔊 narration, or step through it. |
| **🎬 Watch** | An optional video from a well-known channel, where a good one exists. |
| **Common pitfalls, quiz, key takeaways** | The mistakes everyone makes, a quick check, and the sticky-note version. |

Every module ends with a **lab** in the `labs/` folder: a small codebase with tests that you run,
break and extend. Labs need only Node.

### Try the walkthrough player

<SequencePlayer
  title="How a walkthrough works"
  :actors="[
    { id: 'you', label: 'You', icon: '🧑‍💻' },
    { id: 'course', label: 'This course', icon: '📚' },
  ]"
  :steps="[
    { from: 'you', to: 'course', label: 'press Next', say: 'This is a walkthrough. Each step draws one arrow and shows a caption like this one.' },
    { from: 'course', to: 'you', label: 'one idea per step', kind: 'res', say: 'Responses are green dashed arrows. Requests are blue and solid.' },
    { from: 'course', to: 'you', label: 'something happened', kind: 'event', say: 'Purple arrows are events: things pushed to you later, like a webhook or an email.' },
    { from: 'you', to: 'you', label: 'turn on narration', say: 'Turn on narration and your browser reads every caption aloud.' },
  ]"
/>

## The course map

<CourseProgress compact />

## Suggested schedule

The course takes roughly **25 hours**: about 2 hours per module including the lab, and 3 to 4 for the
capstone. Two or three modules a week is a comfortable pace.

| Pace | Plan |
| --- | --- |
| **Steady** | One module per week, lab on a separate day. |
| **Intensive** | One week, two modules a day, capstone on the last day. |
| **Minimum path** | Platform map → 03 Tenancy → 05 Identity → 06 Billing → 11 Capstone. |

::: tip Want more depth?
This course goes wide. Its sibling, *Backend Patterns for Frontend Developers*, goes deep on HTTP,
SQL, queues, resilience and Docker. They share the same format, and you can take them in either order.
:::

Ready? Start with [the platform map](/start/platform-map).
