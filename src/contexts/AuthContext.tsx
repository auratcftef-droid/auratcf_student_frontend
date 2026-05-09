"use client"

import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { apiClient } from '@/lib/api-client'
import { SessionManager } from '@/lib/sessionManager'

export interface User {
  id: string
  email: string
  firstName: string
  lastName: string
  role: 'USER' | 'STUDENT' | 'JUNIOR_MANAGER' | 'SENIOR_MANAGER' | 'ADMIN'
  status: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED'
  subscriptionTier: 'FREE' | 'ESSENTIAL' | 'PREMIUM' | 'PRO'
  profileImage?: string
  phone?: string
  country?: string
  createdAt: string
  updatedAt: string
}

interface AuthContextType {
  user: User | null
  loading: boolean
  error: string | null
  mounted: boolean
  login: (email: string, password: string) => Promise<{ success: boolean; user?: User; error?: string }>
  signInWithGoogle: () => Promise<{ success: boolean; user?: User; error?: string }>
  logout: (logoutFromAllDevices?: boolean) => Promise<void>
  register: (userData: any) => Promise<{ success: boolean; user?: User; message?: string; error?: string }>
  checkAuthStatus: () => Promise<void>
  isAuthenticated: boolean
  isAdmin: boolean
  isManager: boolean
  isStudent: boolean
  hasRole: (roles: string[]) => boolean
  hasSubscriptionTier: (tiers: string[]) => boolean
  logoutFromAllDevices: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}

interface AuthProviderProps {
  children: ReactNode
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [mounted, setMounted] = useState(false)
  const router = useRouter()

  useEffect(() => {
    setMounted(true)

    const handleRedirectResult = async () => {
      try {
        const { getRedirectResult } = await import('firebase/auth')
        const { auth } = await import('@/lib/firebase')
        const result = await getRedirectResult(auth)

        if (result && result.user) {
          const idToken = await result.user.getIdToken()
          const response = await apiClient.post<any>('/auth/social/google', {
            idToken,
            email: result.user.email,
            firstName: result.user.displayName?.split(' ')[0] || '',
            lastName: result.user.displayName?.split(' ').slice(1).join(' ') || '',
            profileImage: result.user.photoURL
          })

          if (response.success && response.data) {
            const { user: userData, tokens } = response.data
            const sessionData = {
              user: userData,
              accessToken: tokens.accessToken,
              refreshToken: tokens.refreshToken,
              expiresAt: Date.now() + (15 * 60 * 1000),
              lastActivity: Date.now()
            }

            setUser(userData)
            updateAuthCookies(userData)
            await SessionManager.saveSession(sessionData)
            router.push('/home')
          }
        }
      } catch (error) {
        console.error('Error handling Google redirect result:', error)
      }
    }

    handleRedirectResult()
    checkAuthStatus()
    const cleanup = SessionManager.setupSessionMonitoring()
    return () => { if (cleanup) cleanup() }
  }, [])

  const updateAuthCookies = (userData: User | null) => {
    if (typeof document === 'undefined') return
    if (userData) {
      const maxAge = 60 * 60 * 24 * 7;
      document.cookie = `auth=1; path=/; max-age=${maxAge}; SameSite=Lax`;
      document.cookie = `role=${userData.role}; path=/; max-age=${maxAge}; SameSite=Lax`;
      document.cookie = `user_id=${userData.id}; path=/; max-age=${maxAge}; SameSite=Lax`;
      if (['USER', 'STUDENT'].includes(userData.role)) {
        document.cookie = `hasAccount=1; path=/; max-age=${maxAge}; SameSite=Lax`;
      }
    } else {
      document.cookie = 'auth=; Max-Age=0; path=/; SameSite=Lax'
      document.cookie = 'role=; Max-Age=0; path=/; SameSite=Lax'
      document.cookie = 'user_id=; Max-Age=0; path=/; SameSite=Lax'
      document.cookie = 'hasAccount=; Max-Age=0; path=/; SameSite=Lax'
    }
  }

  const refreshTokenIfNeeded = async (): Promise<boolean> => {
    try {
      const session = SessionManager.getCurrentSession()
      if (!session || !session.refreshToken) return false
      const expiresIn = (session.expiresAt || 0) - Date.now()
      if (expiresIn > 5 * 60 * 1000) return true

      const response = await apiClient.post<{tokens: {accessToken: string, refreshToken: string}}>('/auth/refresh', {
        refreshToken: session.refreshToken
      })

      if (response.success && response.data?.tokens) {
        const newSession = {
          ...session,
          accessToken: response.data.tokens.accessToken,
          refreshToken: response.data.tokens.refreshToken || session.refreshToken,
          expiresAt: Date.now() + (15 * 60 * 1000),
          lastActivity: Date.now()
        }
        await SessionManager.saveSession(newSession)
        return true
      }
      
      // If server is unreachable, don't return false (which triggers logout)
      if (response.error?.code === 'NETWORK_ERROR' || response.error?.code === 'ERR_NETWORK') {
        console.log('📡 Network error during refresh, keeping existing session')
        return true // Optimistically assume valid so we don't logout
      }

      return false
    } catch (error: any) {
      console.error('Refresh token error:', error)
      return false
    }

  }

  const checkAuthStatus = async () => {
    try {
      setError(null)
      if (typeof window === 'undefined') {
        setLoading(false)
        return
      }

      const storedUser = localStorage.getItem('user')
      const session = await SessionManager.initializeSession()

      if (!session || !storedUser) {
        console.log('AuthContext: No session or user data found on initialization')
        setUser(null)
        setLoading(false)
        updateAuthCookies(null)
        return
      }

      const userData = JSON.parse(storedUser)
      setUser(userData)
      updateAuthCookies(userData)
      
      const tokenValid = await refreshTokenIfNeeded()
      if (tokenValid) {
        apiClient.get('/auth/verify').then(res => {
          // Only logout if the server explicitly says the token is invalid (401)
          // If the server is unreachable (success=false but not 401), keep the session
          if (!res.success && res.error?.code !== 'NETWORK_ERROR' && res.error?.code !== 'ERR_NETWORK') {
            console.log('🔒 Verification failed, logging out')
            logout()
          }
        }).catch(() => {
          // Generic catch for network-level failures in axios that didn't reach interceptor logic
          console.log('📡 Verification network error, keeping session')
        })
      } else {
        console.log('🔒 Token refresh failed, logging out')
        await logout()
      }

    } catch (error) {
      setUser(null)
    } finally {
      setLoading(false)
    }
  }

  const login = async (email: string, password: string) => {
    try {
      setLoading(true)
      setError(null)
      const response = await apiClient.login(email, password)

      if (response.success && response.data) {
        const { user: userData, tokens } = response.data as any
        const sessionData = {
          user: userData,
          accessToken: tokens.accessToken,
          refreshToken: tokens.refreshToken,
          expiresAt: Date.now() + (15 * 60 * 1000),
          lastActivity: Date.now()
        }
        setUser(userData)
        updateAuthCookies(userData)
        await SessionManager.saveSession(sessionData)
        return { success: true, user: userData }
      } else {
        const message = response.error?.message || 'Login failed'
        setError(message)
        return { success: false, error: message }
      }
    } catch (error: any) {
      const message = error.response?.data?.error?.message || error.message || 'Login failed'
      setError(message)
      return { success: false, error: message }
    } finally {
      setLoading(false)
    }
  }

  const signInWithGoogle = async () => {
    try {
      setLoading(true)
      setError(null)
      const { signInWithGoogle: firebaseSignIn } = await import('@/lib/firebase')
      const { authService } = await import('@/lib/services/authService')
      const result = await firebaseSignIn()

      if (result.success && result.user) {
        const firebaseUser = result.user
        const idToken = await firebaseUser.getIdToken()
        
        // 1. Pre-check account existence (as requested)
        const check = await authService.checkAccountExistence(firebaseUser.email || '')
        console.log(`🔍 Account check for ${firebaseUser.email}: exists=${check.exists}`)

        const { getDeviceId } = await import('@/lib/device-id')
        const deviceId = getDeviceId()
        
        // 2. Authenticate/Register with backend
        const response = await apiClient.post<any>('/auth/social/google', {
          idToken,
          email: firebaseUser.email,
          firstName: firebaseUser.displayName?.split(' ')[0] || '',
          lastName: firebaseUser.displayName?.split(' ').slice(1).join(' ') || '',
          profileImage: firebaseUser.photoURL,
          role: 'STUDENT',
          deviceId
        })

        if (response.success && response.data) {
          const { user: userData, tokens } = response.data
          const sessionData = {
            user: userData,
            accessToken: tokens.accessToken,
            refreshToken: tokens.refreshToken,
            expiresAt: Date.now() + (15 * 60 * 1000),
            lastActivity: Date.now()
          }
          setUser(userData)
          updateAuthCookies(userData)
          apiClient.setTokens(tokens)
          await SessionManager.saveSession(sessionData)
          return { success: true, user: userData }
        } else {
          const message = response.error?.message || 'Google authentication failed at backend'
          setError(message)
          return { success: false, error: message }
        }
      } else {
        return { success: false, error: 'Firebase authentication failed' }
      }
    } catch (error: any) {
      setError(error.message || 'Google login failed')
      return { success: false, error: error.message }
    } finally {
      setLoading(false)
    }
  }

  const logout = async (logoutFromAllDevices = false) => {
    try {
      setLoading(true)
      const session = SessionManager.getCurrentSession()
      if (session?.refreshToken) {
        if (logoutFromAllDevices) {
          await apiClient.post('/auth/logout-all')
        } else {
          await apiClient.post('/auth/logout', { refreshToken: session.refreshToken })
        }
      }
    } catch (error) {
      console.error('Logout error:', error)
    } finally {
      const role = user?.role || 'STUDENT'
      await SessionManager.clearSession()
      setUser(null)
      setError(null)
      updateAuthCookies(null)
      setLoading(false)

      if (typeof window !== 'undefined') {
        if (role === 'ADMIN') window.location.href = '/admin/login'
        else if (role === 'SENIOR_MANAGER' || role === 'JUNIOR_MANAGER') window.location.href = '/manager'
        else window.location.href = '/connexion'
      }
    }
  }

  const register = async (userData: any) => {
    try {
      setLoading(true)
      setError(null)
      const response = await apiClient.register(userData)

      if (response.success && response.data?.user && response.data?.tokens) {
        const { user: newUser, tokens } = response.data as any
        const sessionData = {
          user: newUser,
          accessToken: tokens.accessToken,
          refreshToken: tokens.refreshToken,
          expiresAt: Date.now() + (15 * 60 * 1000),
          lastActivity: Date.now()
        }
        await SessionManager.saveSession(sessionData)
        setUser(newUser)
        updateAuthCookies(newUser)
        return { success: true, user: newUser }
      } else {
        const message = response.error?.message || 'Registration failed'
        setError(message)
        return { success: false, error: message }
      }
    } catch (error: any) {
      const message = error.response?.data?.error?.message || error.message || 'Registration failed'
      setError(message)
      return { success: false, error: message }
    } finally {
      setLoading(false)
    }
  }

  const hasRole = (roles: string[]) => user ? roles.includes(user.role) : false
  const hasSubscriptionTier = (tiers: string[]) => user ? tiers.includes(user.subscriptionTier) : false

  const value: AuthContextType = {
    user,
    loading,
    error,
    mounted,
    login,
    signInWithGoogle,
    logout,
    register,
    checkAuthStatus,
    isAuthenticated: !!user,
    isAdmin: user?.role === 'ADMIN',
    isManager: user?.role === 'SENIOR_MANAGER' || user?.role === 'JUNIOR_MANAGER',
    isStudent: user ? ['USER', 'STUDENT'].includes(user.role) : false,
    hasRole,
    hasSubscriptionTier,
    logoutFromAllDevices: () => logout(true)
  }

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}
