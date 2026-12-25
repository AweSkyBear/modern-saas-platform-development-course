// Cache-aside with a TTL and single-flight. Swap the Map for Redis GET / SET EX in production.
export class Cache {
  readonly #entries = new Map<string, { value: unknown; expires: number }>()
  readonly #inflight = new Map<string, Promise<unknown>>()
  readonly #now: () => number
  constructor(now: () => number = Date.now) { this.#now = now }

  async get<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
    const hit = this.#entries.get(key)
    if (hit && hit.expires > this.#now()) return hit.value as T
    // Single-flight: a hundred simultaneous misses trigger one database query, not a hundred.
    const running = this.#inflight.get(key)
    if (running) return running as Promise<T>
    const promise = load()
      .then((value) => {
        // Skip the write if someone invalidated the key while we were loading.
        if (this.#inflight.get(key) === promise) this.#entries.set(key, { value, expires: this.#now() + ttlMs })
        return value
      })
      .finally(() => { if (this.#inflight.get(key) === promise) this.#inflight.delete(key) })
    this.#inflight.set(key, promise)
    return promise
  }

  invalidate(key: string) {
    this.#entries.delete(key)
    this.#inflight.delete(key)
  }
}

/** The tenant is part of every key, by construction. */
export const tenantKey = (orgId: string, ...parts: string[]) => ['org', orgId, ...parts].join(':')
