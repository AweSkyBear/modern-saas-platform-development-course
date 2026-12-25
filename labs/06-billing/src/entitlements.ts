// Plans grant entitlements. Application code asks about entitlements and never about plan names.
export interface Entitlements { monitors: number; minIntervalSeconds: number; customDomain: boolean; sso: boolean }
export type PlanId = 'free' | 'team' | 'business'
export type SubscriptionStatus = 'trialing' | 'active' | 'past_due' | 'unpaid' | 'canceled'
export interface Subscription { id: string; orgId: string; plan: PlanId; status: SubscriptionStatus; pastDueSince?: number }

export const PLANS: Record<PlanId, Entitlements> = {
  free: { monitors: 3, minIntervalSeconds: 300, customDomain: false, sso: false },
  team: { monitors: 50, minIntervalSeconds: 60, customDomain: true, sso: false },
  business: { monitors: 500, minIntervalSeconds: 30, customDomain: true, sso: true },
}
export const GRACE_MS = 14 * 86_400_000

/** Which plan does this subscription buy right now? Failed payments keep access during a grace period. */
export function effectivePlan(sub: Subscription | undefined, now: number): PlanId {
  if (!sub) return 'free'
  if (sub.status === 'active' || sub.status === 'trialing') return sub.plan
  if (sub.status === 'past_due' && now - (sub.pastDueSince ?? now) < GRACE_MS) return sub.plan
  return 'free'
}

/** Plan entitlements plus per-customer overrides (a sales promise, a beta, a support credit). */
export function resolve(sub: Subscription | undefined, overrides: Partial<Entitlements>, now: number): Entitlements {
  return { ...PLANS[effectivePlan(sub, now)], ...overrides }
}
