"use client"

import { useState, useEffect } from 'react'
import { apiClient } from '@/lib/api-client'

export interface User {
  id: string
  email: string
  firstName: string
  lastName: string
  role: 'STUDENT' | 'JUNIOR_MANAGER' | 'SENIOR_MANAGER' | 'ADMIN'
  status: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED'
  subscriptionTier: 'FREE' | 'ESSENTIAL' | 'PREMIUM' | 'PRO'
  profileImage?: string
  phone?: string
  country?: string
  createdAt: string
  updatedAt: string
}

export function useAuth() {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    checkAuthStatus()
  }, [])

  const checkAuthStatus = async () => {
    try {
      setLoading(true)
      setError(null)

      if (typeof window === 'undefined') {
        setLoading(false)
        return
      }

      // Step 1: Load user instantly from localStorage (same key AuthContext uses)
      const storedUser = localStorage.getItem('user')
      if (storedUser) {
        try {
          const parsed = JSON.parse(storedUser)
          setUser(parsed)
          setLoading(false)
          // Background verify — do NOT clear session on failure, only on explicit 401
          apiClient.get('/auth/verify').then(res => {
            if (!res.success && (res.error?.code === '401' || res.error?.code === 'UNAUTHORIZED')) {
              // Genuine rejection — clear only if no active session key exists
              const sessionKeys = ['tcf_tef_student_session', 'tcf_tef_session', 'tcf_tef_admin_session', 'tcf_tef_senior_manager_session', 'tcf_tef_junior_manager_session']
              const hasSession = sessionKeys.some(k => localStorage.getItem(k))
              if (!hasSession) {
                setUser(null)
              }
            }
          }).catch(() => {
            // Network/server error — keep session alive
          })
          return
        } catch {}
      }

      // Step 2: Try to get token from all session keys (same order as api-client)
      const sessionKeys = [
        'tcf_tef_student_session',
        'tcf_tef_admin_session',
        'tcf_tef_senior_manager_session',
        'tcf_tef_junior_manager_session',
        'tcf_tef_session',
      ]
      let accessToken: string | null = null
      for (const key of sessionKeys) {
        const raw = localStorage.getItem(key)
        if (raw) {
          try {
            const s = JSON.parse(raw)
            const t = s.accessToken || s.token
            if (t) { accessToken = t; break }
          } catch {}
        }
      }
      // Fallback to bare keys
      if (!accessToken) {
        accessToken = localStorage.getItem('access_token') || localStorage.getItem('accessToken')
      }

      if (!accessToken) {
        setUser(null)
        setLoading(false)
        return
      }

      // Step 3: Verify token and load user profile
      const response = await apiClient.get('/auth/verify')
      if (response.success) {
        // Token valid — fetch profile
        const profileRes = await apiClient.get('/users/profile')
        if (profileRes.success && profileRes.data) {
          const userData = (profileRes.data as any).user || profileRes.data
          setUser(userData)
          // Persist for future hard refreshes
          localStorage.setItem('user', JSON.stringify(userData))
        }
      }
      // On failure: api-client interceptor already handles refresh + retry
      // Do NOT clear tokens here — keep session alive
    } catch (error: any) {
      // Network/server error — keep whatever user state we have, do NOT clear tokens
      console.warn('Auth check encountered an error, keeping existing session:', error?.message)
    } finally {
      setLoading(false)
    }
  }

  const login = async (email: string, password: string) => {
    try {
      setLoading(true)
      setError(null)

      const response = await apiClient.post('/auth/login', { email, password })
      
      if (response.success && response.data) {
        const { user: userData, tokens } = response.data as any
        
        // Store tokens using consistent keys
        if (typeof window !== 'undefined') {
          localStorage.setItem('access_token', tokens.accessToken || tokens.access_token)
          localStorage.setItem('refresh_token', tokens.refreshToken || tokens.refresh_token)
          // Maintain legacy keys for compatibility
          localStorage.setItem('accessToken', tokens.accessToken || tokens.access_token)
          localStorage.setItem('refreshToken', tokens.refreshToken || tokens.refresh_token)
          // Persist user object so hard refresh can load instantly
          localStorage.setItem('user', JSON.stringify(userData))
        }
        
        setUser(userData)
        return { success: true, user: userData }
      } else {
        const errorMessage = response.error?.message || 'Login failed'
        setError(errorMessage)
        return { success: false, error: errorMessage }
      }
    } catch (error: any) {
      const errorMessage = error.response?.data?.error?.message || error.message || 'Login failed'
      setError(errorMessage)
      return { success: false, error: errorMessage }
    } finally {
      setLoading(false)
    }
  }

  const logout = async (logoutFromAllDevices = false) => {
    try {
      setLoading(true)
      setError(null)

      // Get current tokens
      const refreshToken = typeof window !== 'undefined' ? localStorage.getItem('refresh_token') : null
      
      if (refreshToken) {
        // Call appropriate logout endpoint
        if (logoutFromAllDevices) {
          await apiClient.post('/auth/logout-all')
        } else {
          await apiClient.post('/auth/logout', { refreshToken })
        }
      }
    } catch (error: any) {
      console.error('Logout error:', error)
      // Continue with local cleanup even if API call fails
    } finally {
      // Clear all local state and tokens
      setUser(null)
      setError(null)
      setLoading(false)
      
      if (typeof window !== 'undefined') {
        // Clear all auth-related data including all session keys
        const keysToRemove = [
          'accessToken', 'refreshToken', 'access_token', 'refresh_token',
          'user', 'userRole', 'managerRole',
          'tcf_tef_session', 'tcf_tef_student_session', 'tcf_tef_admin_session',
          'tcf_tef_senior_manager_session', 'tcf_tef_junior_manager_session',
        ]
        keysToRemove.forEach(k => localStorage.removeItem(k))
        // Clear cookies
        document.cookie = 'auth=; Max-Age=0; path=/'
        document.cookie = 'role=; Max-Age=0; path=/'
        document.cookie = 'user_id=; Max-Age=0; path=/'
        Object.keys(localStorage).forEach(key => {
          if (key.startsWith('user_') || key.startsWith('auth_') || key.startsWith('tcf_')) {
            localStorage.removeItem(key)
          }
        })
      }
    }
  }

  const register = async (userData: {
    email: string
    password: string
    firstName: string
    lastName: string
    phone?: string
    country?: string
  }) => {
    try {
      setLoading(true)
      setError(null)

      const response = await apiClient.post('/auth/register', userData)
      
      if (response.success && response.data) {
        const { user: newUser, tokens } = response.data as any
        
        // Store tokens
        if (typeof window !== 'undefined') {
          localStorage.setItem('access_token', tokens.accessToken || tokens.access_token)
          localStorage.setItem('refresh_token', tokens.refreshToken || tokens.refresh_token)
          localStorage.setItem('accessToken', tokens.accessToken || tokens.access_token)
          localStorage.setItem('refreshToken', tokens.refreshToken || tokens.refresh_token)
        }
        
        setUser(newUser)
        return { success: true, user: newUser }
      } else {
        const errorMessage = response.error?.message || 'Registration failed'
        setError(errorMessage)
        return { success: false, error: errorMessage }
      }
    } catch (error: any) {
      const errorMessage = error.response?.data?.error?.message || error.message || 'Registration failed'
      setError(errorMessage)
      return { success: false, error: errorMessage }
    } finally {
      setLoading(false)
    }
  }

  return {
    user,
    loading,
    error,
    login,
    logout,
    register,
    checkAuthStatus,
    isAuthenticated: loading ? undefined : !!user,
    isAdmin: user?.role === 'ADMIN',
    isManager: user?.role === 'SENIOR_MANAGER' || user?.role === 'JUNIOR_MANAGER',
    isStudent: user ? ['USER', 'STUDENT'].includes(user.role) : false,
    // Enhanced logout functionality
    logoutFromAllDevices: () => logout(true)
  }
}
