// Authorization in one place: roles map to permissions, code asks for permissions.
export const ROLES = ['viewer', 'member', 'admin', 'owner'] as const
export type Role = (typeof ROLES)[number]
export type Permission =
  | 'monitor:read' | 'monitor:write' | 'member:read' | 'member:invite' | 'member:manage' | 'billing:manage' | 'org:delete'

const VIEWER: Permission[] = ['monitor:read', 'member:read']
const MEMBER: Permission[] = [...VIEWER, 'monitor:write']
const ADMIN: Permission[] = [...MEMBER, 'member:invite', 'member:manage']
const OWNER: Permission[] = [...ADMIN, 'billing:manage', 'org:delete']
export const PERMISSIONS: Record<Role, readonly Permission[]> = { viewer: VIEWER, member: MEMBER, admin: ADMIN, owner: OWNER }

export const can = (role: Role, permission: Permission) => PERMISSIONS[role].includes(permission)
export const rank = (role: Role) => ROLES.indexOf(role)
/** You can only hand out, or act on, roles up to your own. Stops an admin from minting an owner. */
export const canAssign = (actor: Role, target: Role) => can(actor, 'member:manage') && rank(target) <= rank(actor)
