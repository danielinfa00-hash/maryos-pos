import { supabase, isSupabaseConfigured } from '../supabase/client'
import { getLocalTable, insertLocal, generateId } from './localStorage'

export async function recordAudit(action, entityType, entityId, details = {}, userId = null) {
  const record = { action, entity_type: entityType, entity_id: entityId || null, details, user_id: userId, created_at: new Date().toISOString() }
  if (isSupabaseConfigured) {
    const { error } = await supabase.from('audit_logs').insert(record)
    if (error) console.warn('No se pudo guardar auditoría:', error.message)
    return record
  }
  return insertLocal('audit_logs', { ...record, id: generateId('audit') })
}

export async function fetchAuditLogs(limit = 100) {
  if (isSupabaseConfigured) {
    const { data } = await supabase.from('audit_logs').select('*, users(full_name)').order('created_at', { ascending: false }).limit(limit)
    return data || []
  }
  const users = getLocalTable('users')
  return getLocalTable('audit_logs').sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, limit).map((log) => ({ ...log, users: users.find((u) => u.id === log.user_id) }))
}
