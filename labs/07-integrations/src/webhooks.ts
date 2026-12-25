// Outbound webhooks, signed following the Standard Webhooks spec (standardwebhooks.com).
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto'
import { BlockList, isIP } from 'node:net'

export interface Endpoint { id: string; orgId: string; url: string; secret: string; events: string[]; disabled: boolean; failures: number }
export interface Delivery { id: string; endpointId: string; body: string; attempt: number; nextAt: number; status: 'pending' | 'delivered' | 'failed'; lastStatus?: number }
type Send = (url: string, init: { method: string; headers: Record<string, string>; body: string }) => Promise<{ status: number }>

const MINUTE = 60_000
/** Delay before attempt 2, 3, 4... Spread over a day so a customer outage overnight is survivable. */
export const RETRY_DELAYS = [MINUTE, 5 * MINUTE, 30 * MINUTE, 120 * MINUTE, 480 * MINUTE, 960 * MINUTE]
const DISABLE_AFTER = 5 // consecutive deliveries that failed for good

export function signWebhook(secret: string, id: string, timestamp: number, body: string) {
  const key = Buffer.from(secret.replace(/^whsec_/, ''), 'base64')
  return `v1,${createHmac('sha256', key).update(`${id}.${timestamp}.${body}`).digest('base64')}`
}
/** What your customer runs on their side. */
export function verifyWebhook(secret: string, headers: Record<string, string>, body: string, nowSeconds: number) {
  const timestamp = Number(headers['webhook-timestamp'])
  if (!(Math.abs(nowSeconds - timestamp) <= 300)) return false
  const expected = Buffer.from(signWebhook(secret, headers['webhook-id'] ?? '', timestamp, body))
  return (headers['webhook-signature'] ?? '').split(' ').some((s) => {
    const got = Buffer.from(s)
    return got.length === expected.length && timingSafeEqual(got, expected)
  })
}

const internal = new BlockList()
for (const [net, bits] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.168.0.0', 16]] as const) {
  internal.addSubnet(net, bits, 'ipv4')
}
/**
 * First line of SSRF defense, applied when a customer registers a URL. IPv6 literals are refused.
 * A hostname can still RESOLVE to an internal address: production senders must check the resolved IP
 * at connect time too, or send through an egress proxy.
 */
export function isAllowedUrl(raw: string): boolean {
  if (!URL.canParse(raw)) return false
  const { protocol, hostname } = new URL(raw)
  if (protocol !== 'https:' || hostname === 'localhost' || hostname.endsWith('.localhost') || hostname.startsWith('[')) return false
  return isIP(hostname) !== 4 || !internal.check(hostname, 'ipv4')
}

export class WebhookService {
  readonly endpoints = new Map<string, Endpoint>()
  readonly deliveries: Delivery[] = []
  readonly #send: Send
  readonly #now: () => number
  constructor(send: Send, now: () => number = Date.now) { this.#send = send; this.#now = now }

  register(orgId: string, url: string, events: string[], secret: string): Endpoint {
    if (!isAllowedUrl(url)) throw new Error('URL not allowed')
    const endpoint: Endpoint = { id: randomUUID(), orgId, url, secret, events, disabled: false, failures: 0 }
    this.endpoints.set(endpoint.id, endpoint)
    return endpoint
  }

  /** One delivery row per interested endpoint, so a broken customer never delays a healthy one. */
  publish(orgId: string, type: string, data: unknown) {
    const body = JSON.stringify({ type, timestamp: new Date(this.#now()).toISOString(), data })
    for (const e of this.endpoints.values()) {
      if (e.orgId !== orgId || e.disabled || !e.events.includes(type)) continue
      this.deliveries.push({ id: `msg_${randomUUID()}`, endpointId: e.id, body, attempt: 0, nextAt: this.#now(), status: 'pending' })
    }
  }

  /** Called by a worker loop. */
  async deliverDue() {
    for (const d of this.deliveries.filter((x) => x.status === 'pending' && x.nextAt <= this.#now())) {
      const endpoint = this.endpoints.get(d.endpointId)!
      const timestamp = Math.floor(this.#now() / 1000)
      d.attempt++
      d.lastStatus = await this.#send(endpoint.url, {
        method: 'POST',
        body: d.body,
        headers: {
          'content-type': 'application/json',
          'webhook-id': d.id, // the same on every retry: customers deduplicate on it
          'webhook-timestamp': String(timestamp),
          'webhook-signature': signWebhook(endpoint.secret, d.id, timestamp, d.body),
        },
      }).then((r) => r.status, () => 0)

      if (d.lastStatus >= 200 && d.lastStatus < 300) {
        d.status = 'delivered'
        endpoint.failures = 0
      } else if (d.attempt > RETRY_DELAYS.length) {
        d.status = 'failed'
        if (++endpoint.failures >= DISABLE_AFTER) endpoint.disabled = true // and email the customer
      } else {
        d.nextAt = this.#now() + RETRY_DELAYS[d.attempt - 1]!
      }
    }
  }
}
