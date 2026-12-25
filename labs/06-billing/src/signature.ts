// Verifies "Stripe-Signature: t=<unix seconds>,v1=<hex hmac>" the same way Stripe's SDK does.
import { createHmac, timingSafeEqual } from 'node:crypto'

const hmac = (secret: string, t: number, rawBody: string) => createHmac('sha256', secret).update(`${t}.${rawBody}`).digest()

export const sign = (secret: string, rawBody: string, t: number) => `t=${t},v1=${hmac(secret, t, rawBody).toString('hex')}`

export function verify(secret: string, rawBody: string, header: string, nowSeconds: number, toleranceSeconds = 300): boolean {
  const parts = header.split(',').map((p) => p.split('='))
  const t = Number(parts.find(([k]) => k === 't')?.[1])
  if (!Number.isFinite(t) || Math.abs(nowSeconds - t) > toleranceSeconds) return false // replayed or broken
  const expected = hmac(secret, t, rawBody)
  // Several v1 values are valid while a secret is being rotated.
  return parts.some(([k, v]) => {
    const got = Buffer.from(v ?? '', 'hex')
    return k === 'v1' && got.length === expected.length && timingSafeEqual(got, expected)
  })
}
