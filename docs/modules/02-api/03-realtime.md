# Real-time updates in a SaaS

> After this lesson you can choose the simplest channel that keeps a UI fresh, and make it work with many
> servers and many tenants.

## Why it matters

"Can we make the dashboard live?" is a one-line request with a wide range of costs. Polling every ten seconds
takes an afternoon. A stateful WebSocket cluster is something you operate forever. Both can look the same to
the user.

You have consumed these channels before. This lesson is about what they ask of the platform.

## Choose by need

| Need | Channel | Cost to the platform |
| --- | --- | --- |
| Fresh within 10–30 s | **Polling** | None. Works with every host and cache. |
| Server tells the browser quickly: status, progress, notifications, AI output | **Server-Sent Events** | Long-lived HTTP responses |
| Both directions, constantly: collaborative editing, presence, games | **WebSockets** | Stateful connections, own protocol, own auth handling |

Work down the table and stop at the first row that is good enough. For most SaaS screens that is polling with
refetch-on-focus, or SSE.

Ask "how fresh is fresh enough?" before anything else. A billing page needs seconds or minutes. An incident
timeline during an outage wants a second or two. Only a shared cursor needs milliseconds.

## SSE in one minute

SSE is an ordinary HTTP response that does not end:

```http
Content-Type: text/event-stream

id: 1042
event: incident.opened
data: {"id":"inc_7","monitorId":"mon_1"}

```

`EventSource` reconnects by itself and sends `Last-Event-ID: 1042`, so the server can replay what was missed.
That is the feature people end up rebuilding on top of WebSockets.

Its limits: only server to client, text only, and `EventSource` cannot set headers. Cookies work, which is one
more argument for cookie sessions. On HTTP/1.1 a browser allows about six connections per host, which a few open
tabs use up. HTTP/2 removes that limit.

## Send hints rather than state

The most robust design does not push data at all. It pushes a **hint** that something changed:

```ts
source.addEventListener('incident.updated', (e) => {
  const { id } = JSON.parse(e.data)
  queryClient.invalidateQueries({ queryKey: ['incidents', id] })
})
```

The client then refetches through the normal API. Permissions are checked where they always are, the payload has
one shape instead of two, and a missed event costs a moment of staleness instead of a corrupted store. Pushing
full data is an optimization for high-frequency streams.

::: tip 🌉 Frontend bridge
Think of the event as calling `invalidateQueries` from the server. Your cache layer already knows what to do.
:::

## Many servers

With one server, "notify everyone who watches Acme" is a loop over a list. With three servers, Ada is connected to
server 1 while the change happened on server 3.

The answer is a **pub/sub** channel between the servers, usually Redis:

1. The server or worker that made the change publishes to `org:acme`.
2. Every server subscribes to the channels of the tenants it currently has connections for.
3. Each forwards the message to its own clients.

Redis pub/sub does not store anything, so a server that is restarting misses messages. That is fine with the hint
approach, since clients refetch on reconnect. If you need a gapless replay, keep recent events in a table or a
Redis Stream and use its ids as the event ids.

## Tenants and sessions

Live channels are easy to forget in a security review. Three rules:

- **Authorize on connect, by tenant.** The server derives the channel from the session. The client never names an
  arbitrary channel.
- **Re-check during long connections.** A stream opened this morning belongs to someone who may have been removed at
  noon. Close streams when a membership is revoked, and end every stream after, say, 15 minutes. The client
  reconnects and is checked again.
- **Limit connections** per user and per tenant.

## Hosting reality

- **Serverless functions** charge for, and limit, long-running responses. Check the limits of your host, or use a
  managed real-time service.
- **Proxies buffer.** If events arrive in clumps, a proxy or a compression layer is holding them back. Turn off
  buffering for that route.
- **Idle connections get cut**, often after 60 seconds. Send a comment line (`: ping`) every 20 to 30 seconds.
- **Deploys disconnect everyone at once.** Add random jitter to reconnects, or your own users will flood the new
  release.

## ▶ Walkthrough

<SequencePlayer
  title="One event, two servers, the right tenant"
  :actors="[
    { id: 'ada', label: 'Ada (Acme)', icon: '👩' },
    { id: 's1', label: 'Server 1', icon: '🖥️' },
    { id: 'r', label: 'Redis', icon: '📮' },
    { id: 's2', label: 'Server 2', icon: '🖥️' },
    { id: 'gus', label: 'Gus (Globex)', icon: '👨' },
  ]"
  :steps="[
    { from: 'ada', to: 's1', label: 'GET /events (cookie)', say: 'Ada opens the dashboard. The load balancer happens to choose server one.' },
    { from: 's1', to: 'r', label: 'SUBSCRIBE org:acme', say: 'Server one takes the tenant from her session and subscribes to that tenant channel.' },
    { from: 'gus', to: 's2', label: 'GET /events (cookie)', say: 'Gus from Globex is connected to server two.' },
    { from: 's2', to: 'r', label: 'SUBSCRIBE org:globex', say: 'Server two subscribes to the Globex channel.' },
    { from: 's2', to: 'r', label: 'PUBLISH org:acme', kind: 'event', say: 'An Acme monitor goes down, and the request that records it is handled by server two. It publishes a small hint.' },
    { from: 'r', to: 's1', label: 'incident.opened inc_7', kind: 'event', say: 'Redis delivers it to server one, the only server with an Acme connection.' },
    { from: 's1', to: 'ada', label: 'event: incident.opened', kind: 'event', say: 'Ada receives the hint. Gus receives nothing.' },
    { from: 'ada', to: 's1', label: 'GET /incidents/inc_7', say: 'Her cache is invalidated, so the app fetches the incident through the normal API with the normal permission checks.' },
    { from: 's1', to: 'ada', label: '200', kind: 'res', say: 'The dashboard is up to date about a tenth of a second after the change.' },
  ]"
/>

## 🎬 Watch

<VideoEmbed id="4HlNv1qpZFY" title="Server-Sent Events Crash Course" author="Hussein Nasser" />

## ⚖️ Build or buy

Polling and SSE: build, they are small. WebSockets at scale and presence: consider a managed service such as Ably,
Pusher or Liveblocks. Collaborative text editing: use an established CRDT library (Yjs, Automerge). Do not write
your own.

## Common pitfalls

::: warning WebSockets for a notification bell
You take on a stateful protocol, reconnection logic and custom auth for something that changes twice an hour.
:::

::: warning Events before commit
Publishing inside the transaction means a client can refetch *before* the change is visible, or be told about
something that was rolled back. Publish after the commit.
:::

## Quiz

<Quiz :questions="[
  { q: 'What is the main advantage of sending hints instead of full data?', options: ['Hints are encrypted', 'The client refetches through the normal API, so permissions and data shape stay in one place', 'Hints never get lost', 'It avoids HTTP'], answer: 1, explain: 'A missed or duplicated hint is harmless, and there is only one code path that returns the data.' },
  { q: 'Your API runs on three servers. How does an event reach a client connected to another one?', options: ['Through the browser', 'It cannot', 'Through pub/sub between the servers, for example Redis', 'By restarting the connection'], answer: 2, explain: 'Every server subscribes to the tenants it serves and forwards messages to its own connections.' },
  { q: 'What does <code>Last-Event-ID</code> give you?', options: ['The ability to resume after a lost connection', 'Authentication', 'Compression', 'Two-way messaging'], answer: 0, explain: 'The browser sends the id of the last event it saw, and the server can replay the rest.' },
  { q: 'A user is removed from an organization while their stream is open. What should happen?', options: ['Nothing until they log out', 'The stream continues, since it was authorized at the start', 'Only new streams matter', 'The stream is closed, and streams are limited in duration anyway'], answer: 3, explain: 'Authorization at connect time is not enough for connections that live for hours.' },
]" />

## Key takeaways

- **Polling, then SSE, then WebSockets.** Stop at the first one that is fresh enough.
- Push **hints** and let the client refetch.
- More than one server means **pub/sub** between them.
- Derive channels from the **session**, and end long streams regularly.
- Publish **after commit**, send heartbeats, and add jitter to reconnects.
