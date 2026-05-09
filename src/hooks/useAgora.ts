"use client"

import { useState, useRef, useCallback, useEffect } from 'react'
import { apiClient } from '@/lib/api-client'

// Dynamic import for AgoraRTC to avoid SSR issues
let AgoraRTC: any = null
if (typeof window !== 'undefined') {
  import("agora-rtc-sdk-ng").then((module) => {
    AgoraRTC = module.default
  })
}

interface UseAgoraProps {
  channelName: string
  userId: string
  userRole: 'student' | 'tutor' | 'admin'
  onError?: (error: Error) => void
  onRemoteUserJoined?: (user: any) => void
  onRemoteUserLeft?: (user: any) => void
}

interface UseAgoraReturn {
  client: any
  localAudioTrack: any
  localVideoTrack: any
  localScreenTrack: any
  remoteVideoTrack: any
  remoteAudioTrack: any
  isConnected: boolean
  isConnecting: boolean
  join: () => Promise<void>
  leave: () => Promise<void>
  toggleMic: (enabled: boolean) => Promise<void>
  toggleVideo: (enabled: boolean) => Promise<void>
  startScreenShare: () => Promise<void>
  stopScreenShare: () => Promise<void>
}

export function useAgora({
  channelName,
  userId,
  userRole,
  onError,
  onRemoteUserJoined,
  onRemoteUserLeft
}: UseAgoraProps): UseAgoraReturn {
  const [client, setClient] = useState<any>(null)
  const [localAudioTrack, setLocalAudioTrack] = useState<any>(null)
  const [localVideoTrack, setLocalVideoTrack] = useState<any>(null)
  const [localScreenTrack, setLocalScreenTrack] = useState<any>(null)
  const [remoteVideoTrack, setRemoteVideoTrack] = useState<any>(null)
  const [remoteAudioTrack, setRemoteAudioTrack] = useState<any>(null)
  const [isConnected, setIsConnected] = useState(false)
  const [isConnecting, setIsConnecting] = useState(false)

  const clientRef = useRef<any>(null)
  const joiningRef = useRef(false)
  const joinedRef = useRef(false)

  // Cleanup function
  const cleanup = useCallback(async () => {
    try {
      if (localAudioTrack) {
        localAudioTrack.close()
        setLocalAudioTrack(null)
      }
      if (localVideoTrack) {
        localVideoTrack.close()
        setLocalVideoTrack(null)
      }
      if (localScreenTrack) {
        localScreenTrack.close()
        setLocalScreenTrack(null)
      }
      if (clientRef.current) {
        await clientRef.current.leave()
        clientRef.current.removeAllListeners()
      }
    } catch (error) {
      console.error('Cleanup error:', error)
    }
  }, [localAudioTrack, localVideoTrack, localScreenTrack])

  // Join channel
  const join = useCallback(async () => {
    if (!AgoraRTC || joiningRef.current || joinedRef.current) return

    try {
      setIsConnecting(true)
      joiningRef.current = true

      // Get token from backend
      const tokenResponse = await apiClient.post('/agora/rtc/token', {
        channelName,
        uid: userId,
        role: userRole === 'student' ? 'subscriber' : 'publisher'
      })

      if (!tokenResponse.success || !tokenResponse.data) {
        throw new Error('Failed to get Agora token')
      }

      const { token, uid: numericUid } = tokenResponse.data as { token: string; uid: number }
      const APP_ID = process.env.NEXT_PUBLIC_AGORA_APP_ID

      if (!APP_ID) {
        throw new Error('Agora App ID not configured')
      }

      // Create Agora client
      const agoraClient = AgoraRTC.createClient({ mode: 'rtc', codec: 'vp8' })
      clientRef.current = agoraClient
      setClient(agoraClient)

      // Setup event listeners
      agoraClient.on('user-published', async (user: any, mediaType: string) => {
        await agoraClient.subscribe(user, mediaType)
        if (mediaType === 'video') {
          setRemoteVideoTrack(user.videoTrack)
        }
        if (mediaType === 'audio') {
          setRemoteAudioTrack(user.audioTrack)
          user.audioTrack?.play()
        }
        onRemoteUserJoined?.(user)
      })

      agoraClient.on('user-unpublished', (user: any, mediaType: string) => {
        if (mediaType === 'video') setRemoteVideoTrack(null)
        if (mediaType === 'audio') setRemoteAudioTrack(null)
      })

      agoraClient.on('user-left', (user: any) => {
        setRemoteVideoTrack(null)
        setRemoteAudioTrack(null)
        onRemoteUserLeft?.(user)
      })

      // Join channel
      await agoraClient.join(APP_ID, channelName, token, numericUid)
      joinedRef.current = true
      joiningRef.current = false
      setIsConnected(true)

      // Auto-publish for tutors/admins
      if (userRole !== 'student') {
        try {
          const audioTrack = await AgoraRTC.createMicrophoneAudioTrack()
          const videoTrack = await AgoraRTC.createCameraVideoTrack()
          await agoraClient.publish([audioTrack, videoTrack])
          setLocalAudioTrack(audioTrack)
          setLocalVideoTrack(videoTrack)
        } catch (error) {
          console.warn('Auto-publish failed:', error)
        }
      }
    } catch (error) {
      joiningRef.current = false
      setIsConnecting(false)
      onError?.(error as Error)
      throw error
    } finally {
      setIsConnecting(false)
    }
  }, [channelName, userId, userRole, onError, onRemoteUserJoined, onRemoteUserLeft])

  // Leave channel
  const leave = useCallback(async () => {
    await cleanup()
    joinedRef.current = false
    joiningRef.current = false
    setIsConnected(false)
    setClient(null)
  }, [cleanup])

  // Toggle microphone
  const toggleMic = useCallback(async (enabled: boolean) => {
    if (!client || !isConnected) return

    try {
      if (enabled) {
        if (localAudioTrack) {
          await localAudioTrack.setMuted(false)
        } else {
          const audioTrack = await AgoraRTC.createMicrophoneAudioTrack()
          await client.publish([audioTrack])
          setLocalAudioTrack(audioTrack)
        }
      } else {
        if (localAudioTrack) {
          await localAudioTrack.setMuted(true)
        }
      }
    } catch (error) {
      console.error('Toggle mic error:', error)
      onError?.(error as Error)
    }
  }, [client, isConnected, localAudioTrack, onError])

  // Toggle video
  const toggleVideo = useCallback(async (enabled: boolean) => {
    if (!client || !isConnected) return

    try {
      if (enabled) {
        if (localVideoTrack) {
          await localVideoTrack.setMuted(false)
        } else {
          const videoTrack = await AgoraRTC.createCameraVideoTrack()
          await client.publish([videoTrack])
          setLocalVideoTrack(videoTrack)
        }
      } else {
        if (localVideoTrack) {
          await localVideoTrack.setMuted(true)
        }
      }
    } catch (error) {
      console.error('Toggle video error:', error)
      onError?.(error as Error)
    }
  }, [client, isConnected, localVideoTrack, onError])

  // Start screen share
  const startScreenShare = useCallback(async () => {
    if (!client || !isConnected) return

    try {
      const screenTrack = await AgoraRTC.createScreenVideoTrack()
      await client.publish([screenTrack])
      setLocalScreenTrack(screenTrack)

      screenTrack.on('track-ended', async () => {
        await client.unpublish([screenTrack])
        screenTrack.close()
        setLocalScreenTrack(null)
      })
    } catch (error) {
      console.error('Screen share error:', error)
      onError?.(error as Error)
    }
  }, [client, isConnected, onError])

  // Stop screen share
  const stopScreenShare = useCallback(async () => {
    if (!client || !localScreenTrack) return

    try {
      await client.unpublish([localScreenTrack])
      localScreenTrack.close()
      setLocalScreenTrack(null)
    } catch (error) {
      console.error('Stop screen share error:', error)
      onError?.(error as Error)
    }
  }, [client, localScreenTrack, onError])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      cleanup()
    }
  }, [cleanup])

  return {
    client,
    localAudioTrack,
    localVideoTrack,
    localScreenTrack,
    remoteVideoTrack,
    remoteAudioTrack,
    isConnected,
    isConnecting,
    join,
    leave,
    toggleMic,
    toggleVideo,
    startScreenShare,
    stopScreenShare
  }
}
