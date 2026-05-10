"use client"

import { useState } from 'react'
import { signInWithPopup, GoogleAuthProvider } from 'firebase/auth'
import { auth } from '@/lib/firebase'
import { useAuth } from '@/contexts/AuthContext'
import { Button } from '@/components/ui/button'
import { Loader2 } from 'lucide-react'
import { getBackendUrl, getBackendOrigin, getSocketUrl } from '@/lib/utils/backendUrl'

interface GoogleAuthButtonProps {
  onSuccess?: () => void
  onError?: (error: string) => void
  className?: string
  children?: React.ReactNode
}

export default function GoogleAuthButton({ 
  onSuccess, 
  onError, 
  className = "",
  children 
}: GoogleAuthButtonProps) {
  const [loading, setLoading] = useState(false)
  const { login } = useAuth()

  const handleGoogleSignIn = async () => {
    try {
      setLoading(true)
      
      // Create Google provider
      const provider = new GoogleAuthProvider()
      provider.addScope('email')
      provider.addScope('profile')
      
      // Sign in with popup
      const result = await signInWithPopup(auth, provider)
      const user = result.user
      
      // Get ID token
      const idToken = await user.getIdToken()
      
      // Extract user info from Firebase user
      const email = user.email || ''
      const displayName = user.displayName || ''
      const nameParts = displayName.split(' ').filter(part => part.trim().length > 0)
      // If no display name, use email prefix as fallback
      const firstName = nameParts[0] || email.split('@')[0] || 'User'
      const lastName = nameParts.slice(1).join(' ') || ''
      const profileImage = user.photoURL || undefined
      
      // Get API URL - check both client and server side
      const apiUrl = typeof window !== 'undefined'
        ? (window as any).__NEXT_PUBLIC_API_URL__ || process.env.NEXT_PUBLIC_API_URL || getBackendUrl()
        : process.env.NEXT_PUBLIC_API_URL || getBackendUrl()
      
      console.log('🔍 Google Auth - API URL:', apiUrl)
      console.log('🔍 Google Auth - Sending request to:', `${apiUrl}/auth/social/google`)
      
      // Send to backend for verification and user creation
      const response = await fetch(`${apiUrl}/auth/social/google`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ 
          idToken,
          email,
          firstName,
          lastName,
          profileImage
        })
      })
      
      if (!response.ok) {
        const errorText = await response.text()
        console.error('❌ Google Auth - Backend error:', response.status, errorText)
        throw new Error(`Backend error: ${response.status} - ${errorText}`)
      }
      
      const data = await response.json()
      console.log('✅ Google Auth - Backend response:', data)
      
      if (data.success && data.data) {
        // Store tokens if provided
        if (data.data.tokens) {
          if (typeof window !== 'undefined') {
            localStorage.setItem('access_token', data.data.tokens.accessToken)
            localStorage.setItem('refresh_token', data.data.tokens.refreshToken)
            // Keep legacy keys for compatibility during transition
            localStorage.setItem('accessToken', data.data.tokens.accessToken)
            localStorage.setItem('refreshToken', data.data.tokens.refreshToken)
            
            if (data.data.user) {
              const userStr = JSON.stringify(data.data.user)
              localStorage.setItem('user', userStr)
              // Also store in session-specific keys if needed
              const role = data.data.user.role?.toLowerCase() || 'user'
              localStorage.setItem(`tcf_tef_${role}_session`, JSON.stringify({
                user: data.data.user,
                accessToken: data.data.tokens.accessToken,
                refreshToken: data.data.tokens.refreshToken,
                lastActivity: Date.now()
              }))
            }
          }
        }
        
        // Use the existing login function to set the user state
        await login(user.email || '', '') // Empty password for social auth
        
        onSuccess?.()
      } else {
        const errorMsg = data.error?.message || data.message || data.error || 'Google authentication failed'
        console.error('❌ Google Auth - Failed:', errorMsg)
        throw new Error(errorMsg)
      }
    } catch (error: any) {
      console.error('Google sign-in error:', error)
      const errorMessage = error.message || 'Google authentication failed'
      onError?.(errorMessage)
    } finally {
      setLoading(false)
    }
  }

  return (
    <Button
      onClick={handleGoogleSignIn}
      disabled={loading}
      variant="outline"
      className={`w-full flex items-center justify-center gap-2 ${className}`}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <svg className="h-4 w-4" viewBox="0 0 24 24">
          <path
            fill="currentColor"
            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
          />
          <path
            fill="currentColor"
            d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
          />
          <path
            fill="currentColor"
            d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
          />
          <path
            fill="currentColor"
            d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
          />
        </svg>
      )}
      {children || (loading ? 'Signing in...' : 'Continue with Google')}
    </Button>
  )
}
