import { supabase, isSupabaseConfigured, handleSupabaseError } from '../supabase/client'
import { getLocalTable, insertLocal, updateLocal, deleteLocal } from './localStorage'

export async function hashPin(pin) {
  const bytes = new TextEncoder().encode(String(pin))
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('')
}

export async function verifyPin(user, pin) {
  if (!user) return false
  // Compatibilidad con usuarios creados antes de incorporar el acceso por PIN.
  // El PIN temporal deja de aplicar en cuanto se guarda uno desde Configuración.
  if (!user.pin_hash) return String(pin) === '1234'
  return user.pin_hash === await hashPin(pin)
}

export async function fetchUsers() {
  if (isSupabaseConfigured) {
    const { data, error } = await supabase.from('users').select('*').order('full_name')
    if (error) handleSupabaseError(error, 'fetchUsers')
    return data || []
  }
  return getLocalTable('users')
}

export async function fetchCurrentUser(id) {
  if (isSupabaseConfigured) {
    const { data, error } = await supabase.from('users').select('*').eq('id', id).maybeSingle()
    if (error) handleSupabaseError(error, 'fetchCurrentUser')
    return data
  }
  return getLocalTable('users').find((user) => user.id === id) || null
}

export async function createUser(user) {
  const record = { ...user, id: user.id || crypto.randomUUID(), permissions: user.permissions || {}, is_active: true }
  if (isSupabaseConfigured) {
    const { data, error } = await supabase.from('users').insert(record).select().single()
    if (error) handleSupabaseError(error, 'createUser')
    return data
  }
  return insertLocal('users', record)
}

export async function updateUser(id, updates) {
  if (isSupabaseConfigured) {
    const { data, error } = await supabase.from('users').update(updates).eq('id', id).select().single()
    if (error) handleSupabaseError(error, 'updateUser')
    return data
  }
  return updateLocal('users', id, updates)
}

export async function deleteUser(id) {
  if (isSupabaseConfigured) {
    const { error } = await supabase.from('users').delete().eq('id', id)
    if (error) handleSupabaseError(error, 'deleteUser')
    return
  }
  deleteLocal('users', id)
}
