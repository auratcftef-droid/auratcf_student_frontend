"use client"

import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { apiClient } from '@/lib/api-client'
import { SessionManager } from '@/lib/sessionManager'
import { signInWithGoogle as firebaseSignIn } from '@/lib/firebase'
import { authService } from '@/lib/services/authService'
import { getDeviceId } from '@/lib/device-id'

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
      
      // If server is unreachable or errored (DB cold start = 503/5xx), keep existing session.
      // Only a genuine 401 means the refresh token itself is invalid.
      const errCode = response.error?.code
      const httpStatus = parseInt(errCode || '0', 10)
      const isServerOrNetworkError =
        errCode === 'NETWORK_ERROR' ||
        errCode === 'ERR_NETWORK' ||
        errCode === 'TOKEN_REFRESH_SERVER_ERROR' ||
        errCode === 'SERVICE_UNAVAILABLE' ||
        (httpStatus >= 500 && httpStatus <= 599)
      if (isServerOrNetworkError) {
        console.log('Server/network error during refresh, keeping existing session')
        return true
      }

      // Only reach here on a genuine 401 from the backend
      return false
    } catch (error: any) {
      // TOKEN_REFRESH_SERVER_ERROR = api-client detected a 5xx/network error on /auth/refresh.
      // The token may still be valid — keep the session alive rather than forcing a logout.
      if (error?.message === 'TOKEN_REFRESH_SERVER_ERROR') {
        console.log('Server/network error thrown during refresh, keeping existing session')
        return true
      }
      // Any other thrown error (e.g. TOKEN_INVALID) means the token is genuinely bad.
      console.error('Refresh token genuinely failed, logging out:', error?.message)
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

      if (!session) {
        console.log('AuthContext: No session found on initialization')
        setUser(null)
        setLoading(false)
        updateAuthCookies(null)
        return
      }

      // Use stored user or extract from session
      let userData: User
      if (storedUser) {
        userData = JSON.parse(storedUser)
      } else if (session.user) {
        userData = session.user as User
        // Persist for future hard refreshes
        localStorage.setItem('user', JSON.stringify(userData))
        console.log('AuthContext: User persisted to localStorage from session')
      } else {
        console.log('AuthContext: No user data in session or storage')
        setUser(null)
        setLoading(false)
        updateAuthCookies(null)
        return
      }

      setUser(userData)
      updateAuthCookies(userData)
      
      const tokenValid = await refreshTokenIfNeeded()
      if (tokenValid) {
        apiClient.get('/auth/verify').then(res => {
          // Only logout on explicit 401 — DB cold starts return 500, network issues
          // return non-HTTP errors. Neither should trigger a logout.
          if (!res.success && (res.error?.code === '401' || res.error?.code === 'UNAUTHORIZED')) {
            console.log('Token explicitly rejected by server (401), logging out')
            logout()
          }
        }).catch(() => {
          console.log('Verification network error, keeping session')
        })
      } else {
        console.log('Token refresh failed, logging out')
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
      setError(null)
      const result = await firebaseSignIn()

      if ((result as any).cancelled) {
        return { success: false, cancelled: true, error: 'google_popup_cancelled' } as any
      }

      if (result.success && result.user) {
        const firebaseUser = result.user
        const idToken = await firebaseUser.getIdToken()
        
        const check = await authService.checkAccountExistence(firebaseUser.email || '')
        console.log(`Account check for ${firebaseUser.email}: exists=${check.exists}`)

        const deviceId = getDeviceId()
        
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
        return { success: false, error: 'google_login_interrupted' }
      }
    } catch (error: any) {
      setError(error.message || 'Google login failed')
      return { success: false, error: error.message }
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
