import { describe, expect, it } from 'vitest'
import { hasPermission, hasRole, isAdmin } from '../utils/permissions'

describe('permissions', () => {
  it('valida el rol del usuario', () => {
    expect(hasRole({ role: 'administrador' }, 'administrador')).toBe(true)
    expect(hasRole(null, 'administrador')).toBe(false)
    expect(isAdmin({ role: 'general' })).toBe(false)
  })

  it('administrador tiene acceso completo', () => {
    expect(hasPermission({ role: 'administrador', is_active: true }, 'users')).toBe(true)
  })

  it('usuario general respeta permisos y estado', () => {
    const user = { role: 'general', is_active: true, permissions: { tables: true } }
    expect(hasPermission(user, 'tables')).toBe(true)
    expect(hasPermission(user, 'users')).toBe(false)
    expect(hasPermission({ ...user, is_active: false }, 'tables')).toBe(false)
  })
})
