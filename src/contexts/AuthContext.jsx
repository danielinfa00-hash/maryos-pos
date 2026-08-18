import { createContext, useContext, useEffect, useState } from 'react'
import * as authService from '../services/authService'
import { supabase, isSupabaseConfigured } from '../supabase/client'
import { hasPermission } from '../utils/permissions'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [users, setUsers] = useState([])
  const [currentUser, setCurrentUser] = useState(null)
  const [loading, setLoading] = useState(true)

  const loadProfile = async (authUser) => {
    if (!authUser) {
      setCurrentUser(null)
      setUsers([])
      return null
    }

    const profile = await authService.fetchCurrentUser(authUser.id)
    let users = profile ? [profile] : []
    try {
      users = await authService.fetchUsers()
    } catch (error) {
      console.warn('No se pudo cargar la lista de usuarios:', error)
    }
    setCurrentUser(profile?.is_active ? profile : null)
    setUsers(users)
    return profile
  }

  const refreshUsers = async () => {
    if (!isSupabaseConfigured) {
      const users = await authService.fetchUsers()
      setUsers(users)
      const savedId = localStorage.getItem('maryos_current_user')
      setCurrentUser(users.find((user) => user.id === savedId && user.is_active) || null)
      return users
    }

    const { data: { user } } = await supabase.auth.getUser()
    return loadProfile(user)
  }

  useEffect(() => {
    let mounted = true
    const initialize = async () => {
      try {
        await refreshUsers()
      } catch (error) {
        console.error('No se pudo cargar la sesión:', error)
        if (mounted) {
          setCurrentUser(null)
          setUsers([])
        }
      } finally {
        if (mounted) setLoading(false)
      }
    }

    initialize()
    if (!isSupabaseConfigured) return () => { mounted = false }

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      loadProfile(session?.user).catch((error) => console.error('No se pudo actualizar la sesión:', error))
    })
    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [])

  const selectUser = (id) => {
    const user = users.find((item) => item.id === id && item.is_active)
    if (user) {
      setCurrentUser(user)
      localStorage.setItem('maryos_current_user', user.id)
    }
  }

  const login = async (email, password) => {
    if (isSupabaseConfigured) {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) throw error
      const profile = await loadProfile(data.user)
      if (!profile) {
        await supabase.auth.signOut()
        throw new Error('La cuenta existe, pero falta su perfil en Supabase. Ejecuta auth_profile_setup.sql en el SQL Editor.')
      }
      if (!profile.is_active) {
        await supabase.auth.signOut()
        throw new Error('Tu usuario no está activo. Contacta al administrador.')
      }
      return profile
    }

    const id = email
    const pin = password
    const user = users.find((item) => item.id === id && item.is_active)
    if (!user || !(await authService.verifyPin(user, pin))) throw new Error('Usuario o PIN incorrecto')
    selectUser(id)
    return user
  }

  const logout = async () => {
    if (isSupabaseConfigured) {
      const { error } = await supabase.auth.signOut()
      if (error) throw error
      setCurrentUser(null)
      setUsers([])
      return
    }
    localStorage.removeItem('maryos_current_user')
    setCurrentUser(null)
  }

  return <AuthContext.Provider value={{ users, currentUser, loading, login, logout, refreshUsers, can: (key) => hasPermission(currentUser, key) }}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth debe usarse dentro de AuthProvider')
  return context
}
