import { USER_ROLE } from './constants'

export function hasRole(user, role) { return Boolean(user && user.role === role) }
export function isAdmin(user) { return hasRole(user, USER_ROLE.ADMIN) }
export function isCashier(user) { return hasRole(user, USER_ROLE.GENERAL) || hasRole(user, 'cajero') }
export function hasPermission(user, permission) {
  if (!user?.is_active) return false
  if (isAdmin(user)) return true
  if (Array.isArray(permission)) return permission.some((key) => hasPermission(user, key))
  return Boolean(user.permissions?.[permission])
}
export function canAccessRoute(user, permission) { return hasPermission(user, permission) }
export const PERMISSIONS = {
  manageInventory: (user) => hasPermission(user, 'inventory'),
  manageSettings: (user) => hasPermission(user, ['products', 'users']),
  viewStats: (user) => hasPermission(user, 'statistics'),
  manageTables: (user) => hasPermission(user, 'tables'),
  processSales: (user) => hasPermission(user, 'tables'),
  manageCash: (user) => hasPermission(user, 'cash'),
}
