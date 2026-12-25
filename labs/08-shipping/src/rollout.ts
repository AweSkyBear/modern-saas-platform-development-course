// Percentage rollouts: each organization gets a stable bucket from 0 to 99 per flag.
import { createHash } from 'node:crypto'

export const bucket = (flag: string, orgId: string) =>
  createHash('sha256').update(`${flag}:${orgId}`).digest().readUInt32BE(0) % 100

export interface Flag { key: string; enabled: boolean; percent: number; allow?: string[] }

export function isOn(flag: Flag, orgId: string) {
  if (!flag.enabled) return false // the kill switch beats everything
  return flag.allow?.includes(orgId) || bucket(flag.key, orgId) < flag.percent
}
