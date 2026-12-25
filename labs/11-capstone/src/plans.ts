export type Plan = 'free' | 'team'
export const PLANS = {
  free: { monitors: 2, auditLog: false },
  team: { monitors: 50, auditLog: true },
} as const satisfies Record<Plan, { monitors: number; auditLog: boolean }>

export type Role = 'viewer' | 'member' | 'owner'
export type Permission = 'monitor:read' | 'monitor:write' | 'audit:read' | 'billing:manage'
const PERMISSIONS: Record<Role, readonly Permission[]> = {
  viewer: ['monitor:read'],
  member: ['monitor:read', 'monitor:write'],
  owner: ['monitor:read', 'monitor:write', 'audit:read', 'billing:manage'],
}
export const can = (role: Role, permission: Permission) => PERMISSIONS[role].includes(permission)
