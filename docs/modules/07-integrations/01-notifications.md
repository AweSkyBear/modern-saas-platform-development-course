# Transactional email & notifications

> After this lesson you can build a notification system that reaches people reliably without wearing them out.

## Why it matters

"Just send an email" is one API call. Then invitations land in spam. A flapping monitor sends 140 messages overnight. A customer asks for Slack instead. Somebody unsubscribes from the newsletter and stops
getting password resets.

Notifications are a small system of their own. For Beacon they even *are* the product.

## Two kinds of email

| | Transactional | Marketing |
| --- | --- | --- |
| Trigger | Something the person did or needs | Your campaign |
| Examples | Invitation, reset, invoice, alert | Newsletter, onboarding tips |
| Consent | Follows from using the service | Required in most places |
| Unsubscribe | Per type, not for security messages | Always, one click |

Send them through **separate streams**: different subdomains, or at least separate streams at the provider. If a campaign annoys people and gets marked as spam, your password resets must not suffer from it.

## Arriving in the inbox

Mailbox providers decide by *reputation* and *authentication*. Three DNS records are mandatory:

- **SPF** lists the servers that may send for your domain.
- **DKIM** adds a cryptographic signature to each message.
- **DMARC** tells receivers what to do when both fail, and sends you reports. Begin with `p=none`, read the reports, then move to `quarantine` and `reject`.

Google and Yahoo have required all three from bulk senders since 2024, along with one-click unsubscribe for marketing mail.

Then stay clean. The provider sends you a webhook for each **bounce** (address does not exist) and **complaint** (marked as spam). Stop writing to these addresses immediately. Keep a suppression list, and show in your UI
that someone's address does not work, because otherwise they wait for an invitation that will never arrive.

## One door for all notifications

As with the database and the payment provider: one function, called from everywhere.

```ts
await notify(tx, {
  type: 'incident.opened',
  orgId, 
  subject: { type: 'incident', id: incident.id },
  dedupeKey: `incident.opened:${incident.id}`,
})
```

Behind it a job works through the steps:

1. **Who?** Members who follow this monitor and are allowed to see it.
2. **Which channel?** Their preferences for this type: in-app, email, push, Slack.
3. **Now or later?** Digest, quiet hours, grouping.
4. **Render** the template for each channel, in the person's language.
5. **Send**, each delivery as its own job with its own retries.

The business code says *what happened*. It does not know that email exists. A new channel then needs no change in the product.

::: tip 🌉 Frontend bridge
Email HTML is stuck around the year 2005: tables, inline styles, no scripts, and dark mode that inverts colors as it pleases. Tools like React Email or MJML let you write components and generate the rest. Preview templates
in Storybook, send a text version too, and never put essential information only in an image.
:::

## Respecting attention

The best notification system is one that people do not switch off.

- **Group**: "3 monitors are down" instead of three emails.
- **Digest**: collect unimportant things in a daily summary.
- **Damp flapping**: report a monitor as down after two failed checks, not one. Send "recovered" to those who got "down".
- **Categories with preferences**: security (always), incidents, activity, product news.
- **Links lead to the thing itself**, and an email says enough that the click is often unnecessary.

## In-app notifications

The bell needs a table (`user_id`, `type`, `data`, `read_at`), an endpoint with a cursor, and an unread count. Send a hint through the SSE channel when something new arrives, and let the client refetch. Mark as read when it has been *seen*,
and keep it in step with the email: opening the incident through the email link should clear the bell too.

## Writing to the right people

A few habits prevent embarrassing accidents:

- **Outside production, never send to real addresses.** Use the provider's sandbox or a local catcher such as Mailpit, and an allow-list for staging.
- **User text in emails is untrusted.** An organization named "Your account is locked, visit evil.example" turns your invitations into a phishing tool. Limit length, strip links, escape HTML.
- **No secrets in emails.** Links with single-use tokens, yes. Passwords and API keys, never.

## ▶ Walkthrough

<SequencePlayer
  title="One incident, three people, four channels"
  :actors="[
    { id: 'p', label: 'Product', icon: '🧠' },
    { id: 'n', label: 'Notifier', icon: '📣' },
    { id: 'e', label: 'Email API', icon: '✉️' },
    { id: 's', label: 'Slack', icon: '💬' },
    { id: 'u', label: 'People', icon: '👥' },
  ]"
  :steps="[
    { from: 'p', to: 'n', label: 'incident.opened inc_42', kind: 'event', say: 'A monitor fails twice in a row. The product code records the incident, and a notification job in the same transaction.' },
    { from: 'n', to: 'n', label: 'who follows it? preferences?', say: 'The notifier finds three people. Ada wants everything, Bo wants Slack, and Cy receives only a daily digest.' },
    { from: 'n', to: 'u', label: 'bell: +1', kind: 'event', say: 'All three get an in-app entry at once.' },
    { from: 'n', to: 'e', label: 'to Ada, key inc_42:ada:email', say: 'The email for Ada is a job of its own, with an idempotency key.' },
    { from: 'e', to: 'n', label: '503', kind: 'error', say: 'The email provider has a problem. Only this delivery waits for its retry.' },
    { from: 'n', to: 's', label: 'post to #ops for Bo', say: 'Slack is not affected, so Bo knows about it already.' },
    { from: 'n', to: 'e', label: 'retry, same key', say: 'A few seconds later the email goes out. If the first attempt had secretly worked, the key would prevent a second message.' },
    { from: 'e', to: 'u', label: 'Checkout API is down', kind: 'event', say: 'Ada reads the message. It says what is down, since when, and links straight to the incident.' },
    { from: 'n', to: 'u', label: '9:00 digest for Cy', kind: 'event', say: 'The next morning Cy gets a single summary, which already says that it was resolved.' },
  ]"
/>

## ⚖️ Build or buy

| Part | Recommendation |
| --- | --- |
| Sending email | **Buy**: Resend, Postmark, SES, SendGrid and others. Running your own mail server is a full-time job. |
| Templates | In your repo, as code |
| Routing, preferences, digests | **Build** a simple version. With many channels, look at Knock, Novu or Courier. |
| SMS and voice | Buy. Expensive and regulated, and a target for fraud, so set strict limits. |

Keep the provider behind your own interface. Changing it should mean editing one file.

## Common pitfalls

::: warning Sending inside the request
If the provider is slow, sign-up is slow. If it is down, sign-up is down. Always use a job.
:::

::: warning No-reply
People answer emails, and some of those answers are your best feedback. Use an address that someone reads.
:::

::: warning Open rates as truth
Mail clients load images automatically for privacy reasons, so "opened" means little. Measure clicks, or better, whether the person did the thing.
:::

## Quiz

<Quiz :questions="[
  { q: 'Why separate transactional and marketing email?', options: ['They need different HTML', 'A poor reputation from campaigns would otherwise hurt password resets', 'Providers forbid mixing', 'Transactional email is free'], answer: 1, explain: 'Reputation is attached to domains and sending streams. Keep the critical one clean.' },
  { q: 'What does DMARC do?', options: ['Encrypts the message', 'Compresses attachments', 'Tracks opens', 'Tells receivers how to handle mail that fails SPF and DKIM, and sends you reports'], answer: 3, explain: 'SPF and DKIM authenticate the message, and DMARC is the policy that builds on them.' },
  { q: 'An address produces a hard bounce. What now?', options: ['Suppress it, and show in the UI that it does not work', 'Retry every hour', 'Try another provider', 'Ignore it'], answer: 0, explain: 'Repeated mail to dead addresses damages your reputation, and people need to know why nothing arrives.' },
  { q: 'What should the business code pass to the notification system?', options: ['Finished HTML', 'The list of email addresses', 'What happened, and to which object', 'The Slack token'], answer: 2, explain: 'Recipients, channels, timing and rendering are decided in one place.' },
]" />

## Key takeaways

- Separate **transactional from marketing** mail, and set up **SPF, DKIM and DMARC**.
- Process **bounces and complaints**, and keep a suppression list.
- One `notify()`: business code says **what happened**, and the notifier decides who, where and when.
- **Group, digest and damp**, because attention is the scarce resource.
- Send from **jobs**, with one idempotent delivery per person and channel.
