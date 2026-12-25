// API keys: shown once, stored as a hash, recognizable by prefix (so secret scanners can find leaks).
import { createHash, randomBytes, randomUUID } from 'node:crypto'

export type Scope = 'monitors:read' | 'monitors:write'
interface KeyRow { id: string; orgId: string; hash: string; hint: string; scopes: Scope[]; revoked: boolean; lastUsedAt?: number }

// A fast hash is fine here: the key has 256 bits of randomness, unlike a human password.
const sha256 = (s: string) => createHash('sha256').update(s).digest('hex')

export class ApiKeys {
  readonly #rows = new Map<string, KeyRow>()

  create(orgId: string, scopes: Scope[]) {
    const secret = `beacon_live_${randomBytes(32).toString('base64url')}`
    const row: KeyRow = { id: randomUUID(), orgId, hash: sha256(secret), hint: secret.slice(-4), scopes, revoked: false }
    this.#rows.set(row.hash, row)
    return { id: row.id, secret, hint: row.hint }
  }
  authenticate(secret: string, scope: Scope): { ok: true; orgId: string } | { ok: false; status: 401 | 403 } {
    const row = this.#rows.get(sha256(secret))
    if (!row || row.revoked) return { ok: false, status: 401 }
    if (!row.scopes.includes(scope)) return { ok: false, status: 403 }
    row.lastUsedAt = Date.now()
    return { ok: true, orgId: row.orgId }
  }
  revoke(orgId: string, id: string) {
    for (const row of this.#rows.values()) if (row.id === id && row.orgId === orgId) row.revoked = true
  }
}
