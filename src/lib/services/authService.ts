/**
 * Enhanced Authentication Service with Google Auth Integration
 * Handles both traditional and social media authentication
 */

import { apiClient } from '../api-client'
import { signInWithGoogle, signOutUser, getFirebaseErrorMessage } from '../firebase'
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth'
import { auth } from '../firebase'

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
  city?: string
  bio?: string
  lastLoginAt?: string
  emailVerifiedAt?: string
  createdAt: string
  updatedAt: string
}

export interface AuthTokens {
  accessToken: string
  refreshToken: string
}

export interface AuthResponse {
  success: boolean
  message?: string
  data?: {
    user: User
    tokens: AuthTokens
    firebaseUid?: string
    isNewUser?: boolean
  }
  error?: {
    message: string
    code?: string
    field?: string
  }
}

export interface LoginCredentials {
  email: string
  password: string
}

export interface RegisterData {
  email: string
  password: string
  firstName: string
  lastName: string
  phone?: string
  country?: string
}

class AuthService {
  private currentUser: User | null = null
  private authStateListeners: ((user: User | null) => void)[] = []

  constructor() {
    // Listen to Firebase auth state changes for Google Auth
    onAuthStateChanged(auth, (firebaseUser) => {
      if (firebaseUser && !this.currentUser) {
        // Handle Firebase user state change
        this.handleFirebaseAuthStateChange(firebaseUser)
      }
    })
  }

  /**
   * Check if a student account exists by email
   */
  async checkAccountExistence(email: string): Promise<{ exists: boolean; loginMethod?: 'GOOGLE' | 'PASSWORD' }> {
    try {
      const response = await apiClient.get<any>(`/auth/check-account?email=${encodeURIComponent(email)}`)
      if (response.success && response.data) {
        return { 
          exists: response.data.exists, 
          loginMethod: response.data.loginMethod 
        }
      }
      return { exists: false }
    } catch (error) {
      return { exists: false }
    }
  }

  /**
   * Traditional email/password login
   */
  async login(credentials: LoginCredentials): Promise<AuthResponse> {
    try {
      // Align with ApiClient's ApiResponse shape
      const response = await apiClient.post<{ user: User; tokens: AuthTokens }>(
        '/auth/login',
        credentials
      )

      if (response.success && response.data) {
        const { user, tokens } = response.data

        this.currentUser = user
        this.notifyAuthStateListeners(this.currentUser)

        // Store tokens using consistent keys
        if (typeof window !== 'undefined') {
          localStorage.setItem('access_token', tokens.accessToken)
          localStorage.setItem('refresh_token', tokens.refreshToken)
          localStorage.setItem('user', JSON.stringify(user))
          
          // Legacy keys for backward compatibility (optional but safer for now)
          localStorage.setItem('accessToken', tokens.accessToken)
          localStorage.setItem('refreshToken', tokens.refreshToken)
        }

        return { success: true, data: { user, tokens } }
      }

      return {
        success: false,
        error: {
          message: response.error?.message || 'Erreur de connexion',
          code: response.error?.code || 'LOGIN_ERROR'
        }
      }
    } catch (error: any) {
      console.error('Login error:', error)
      return {
        success: false,
        error: {
          message: this.getErrorMessage(error),
          code: error.response?.data?.error?.code || 'LOGIN_ERROR'
        }
      }
    }
  }

  /**
   * Traditional email/password registration
   */
  async register(data: RegisterData): Promise<AuthResponse> {
    try {
      // Backend now returns { success: true, message: "..." } with no user/tokens to prevent account enumeration.
      const response = await apiClient.post<any>(
        '/auth/register',
        data
      )

      if (response.success) {
        return { success: true, message: response.message }
      }

      return {
        success: false,
        error: {
          message: response.error?.message || 'Registration error',
          code: response.error?.code || 'REGISTRATION_ERROR'
        }
      }
    } catch (error: any) {
      console.error('Registration error:', error)
      return {
        success: false,
        error: {
          message: this.getErrorMessage(error),
          code: error.response?.data?.error?.code || 'REGISTRATION_ERROR'
        }
      }
    }
  }

  /**
   * Google Sign In (Students Only)
   */
  async signInWithGoogle(): Promise<AuthResponse> {
    try {
      // Step 1: Authenticate with Firebase using redirect
      // This will navigate away from the page
      const { signInWithGoogle: firebaseSignIn } = await import('../firebase')
      const firebaseResult = await firebaseSignIn()

      if (!firebaseResult.success) {
        return {
          success: false,
          error: {
            message: getFirebaseErrorMessage(firebaseResult.error?.code || 'default'),
            code: firebaseResult.error?.code || 'GOOGLE_AUTH_ERROR'
          }
        }
      }

      // Redirect initiated successfully
      return { success: true } as AuthResponse
    } catch (error: any) {
      console.error('Google sign-in error:', error)
      await signOutUser()
      return {
        success: false,
        error: {
          message: this.getErrorMessage(error),
          code: error.response?.data?.error?.code || 'GOOGLE_AUTH_ERROR'
        }
      }
    }
  }

  /**
   * Admin/Manager Login (JWT Only)
   */
  async adminLogin(credentials: LoginCredentials): Promise<AuthResponse> {
    try {
      const response = await apiClient.post<AuthResponse>('/auth/login', credentials)

      if (response.success && response.data && response.data.data) {
        // Verify role is admin or manager
        const userRole = response.data.data.user.role
        if (!['ADMIN', 'SENIOR_MANAGER', 'JUNIOR_MANAGER'].includes(userRole)) {
          return {
            success: false,
            error: {
              message: 'Accès refusé. Cette page est réservée aux administrateurs et gestionnaires.',
              code: 'ACCESS_DENIED'
            }
          }
        }

        this.currentUser = response.data.data.user
        this.notifyAuthStateListeners(this.currentUser)

        // Store tokens using consistent keys
        if (typeof window !== 'undefined') {
          localStorage.setItem('access_token', response.data.data.tokens.accessToken)
          localStorage.setItem('refresh_token', response.data.data.tokens.refreshToken)
          localStorage.setItem('user', JSON.stringify(response.data.data.user))
          
          // Legacy keys
          localStorage.setItem('accessToken', response.data.data.tokens.accessToken)
          localStorage.setItem('refreshToken', response.data.data.tokens.refreshToken)
        }
      }

      return response.data || { success: false, error: { message: 'No data received' } }
    } catch (error: any) {
      console.error('Admin login error:', error)
      return {
        success: false,
        error: {
          message: this.getErrorMessage(error),
          code: error.response?.data?.error?.code || 'ADMIN_LOGIN_ERROR'
        }
      }
    }
  }

  /**
   * Logout
   */
  async logout(): Promise<void> {
    try {
      // Sign out from Firebase if signed in
      await signOutUser()

      // Clear local storage
      if (typeof window !== 'undefined') {
        localStorage.removeItem('access_token')
        localStorage.removeItem('refresh_token')
        localStorage.removeItem('accessToken')
        localStorage.removeItem('refreshToken')
        localStorage.removeItem('user')
      }

      // Clear current user
      this.currentUser = null
      this.notifyAuthStateListeners(null)

      // Call backend logout
      await apiClient.post('/auth/logout')
    } catch (error) {
      console.error('Logout error:', error)
    }
  }

  /**
   * Get all active sessions (devices)
   */
  async getSessions(): Promise<any> {
    return apiClient.get('/auth/sessions')
  }

  /**
   * Revoke a specific session
   */
  async revokeSession(sessionId: string): Promise<any> {
    return apiClient.delete(`/auth/sessions/${sessionId}`)
  }

  /**
   * Get current user
   */
  getCurrentUser(): User | null {
    if (this.currentUser) {
      return this.currentUser
    }

    // Try to get from localStorage
    if (typeof window !== 'undefined') {
      const storedUser = localStorage.getItem('user')
      if (storedUser) {
        try {
          this.currentUser = JSON.parse(storedUser)
          return this.currentUser
        } catch (error) {
          console.error('Error parsing stored user:', error)
        }
      }
    }

    return null
  }

  /**
   * Check if user is authenticated
   */
  isAuthenticated(): boolean {
    return this.getCurrentUser() !== null
  }

  /**
   * Check if user has specific role
   */
  hasRole(role: string): boolean {
    const user = this.getCurrentUser()
    return user?.role === role
  }

  /**
   * Check if user is student
   */
  isStudent(): boolean {
    const user = this.getCurrentUser()
    return user ? ['USER', 'STUDENT'].includes(user.role) : false
  }

  /**
   * Check if user is admin or manager
   */
  isAdminOrManager(): boolean {
    const user = this.getCurrentUser()
    return user ? ['ADMIN', 'SENIOR_MANAGER', 'JUNIOR_MANAGER'].includes(user.role) : false
  }

  /**
   * Add auth state listener
   */
  onAuthStateChange(callback: (user: User | null) => void): () => void {
    this.authStateListeners.push(callback)

    // Return unsubscribe function
    return () => {
      const index = this.authStateListeners.indexOf(callback)
      if (index > -1) {
        this.authStateListeners.splice(index, 1)
      }
    }
  }

  /**
   * Handle Firebase auth state change
   */
  private async handleFirebaseAuthStateChange(firebaseUser: FirebaseUser) {
    // This is called when Firebase detects auth state change
    // We don't automatically log in here, just handle the state
    console.log('Firebase auth state changed:', firebaseUser.email)
  }

  /**
   * Notify auth state listeners
   */
  private notifyAuthStateListeners(user: User | null) {
    this.authStateListeners.forEach(callback => callback(user))
  }

  /**
   * Get error message
   */
  private getErrorMessage(error: any): string {
    if (error.response?.data?.error?.message) {
      return error.response.data.error.message
    }

    if (error.message) {
      return error.message
    }

    return 'Une erreur inattendue s\'est produite. Veuillez réessayer.'
  }
}

export const authService = new AuthService()
export default authService
