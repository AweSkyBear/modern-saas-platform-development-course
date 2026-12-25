# Module 01 — Frontend & Edge

You know this layer better than any other, so this module skips the frameworks. It covers what changes
when the frontend belongs to a **platform**: several sites with different needs, customers who bring
their own domain, and a global network that decides what your servers ever get to see.

## What you'll learn

- Split a product into **surfaces** (marketing, docs, app, public customer pages) and decide what they
  share.
- Choose **static, server or client rendering** per surface, for reasons other than fashion.
- Use a **CDN** well: cache keys, `s-maxage`, stale-while-revalidate and purging by tag.
- Route **subdomains and custom domains** to the right tenant, safely.

## Why it matters for frontend developers

These decisions often land on the frontend team by default. Choose well and marketing can publish
without a deploy, a traffic spike never reaches your API, and an XSS bug on a customer page cannot
touch the app. Choose badly and you find out during a launch.

## Lessons

| # | Lesson | In one line |
| --- | --- | --- |
| 1 | [One product, many frontends](/modules/01-edge/01-surfaces) | Surfaces, domains, cookies and the monorepo |
| 2 | [Choosing a rendering strategy per surface](/modules/01-edge/02-rendering) | Static, SSR and SPA, matched to the audience |
| 3 | [CDN, edge logic & tenant domains](/modules/01-edge/03-cdn-edge) | Cache rules, purging, custom domains |
| — | [Lab: an edge router](/modules/01-edge/lab) | Read and extend a 100-line CDN |

## Prerequisites

- [The platform map](/start/platform-map).
- Everyday knowledge of cookies and HTTP headers.

## The lab

You run a miniature edge network: one server that receives every hostname, works out the surface and
the tenant, caches public pages and refuses to cache private ones. Its tests cover the classic ways
this goes wrong, including serving one customer's page to another.
