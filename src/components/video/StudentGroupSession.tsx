"use client"

import { useState, useEffect, useRef, useMemo } from "react"
import { useParams, useRouter } from "next/navigation"
import { VideoGrid } from "@/components/video-grid"
import { ChatPanel } from "@/components/chat-panel"
import { Mic, MicOff, Video, VideoOff, MessageSquare, Hand, PhoneOff, Users, LogIn, XCircle, AlertCircle, X, MonitorUp } from "lucide-react"
import { useAuth } from "@/contexts/AuthContext"
import { apiClient } from "@/lib/api-client"
import { socketService } from "@/lib/services/socketService"

// Dynamic import for AgoraRTC to avoid SSR issues
let AgoraRTC: any = null
let globalAgoraClient: any = null // Singleton client instance
// Module-level guards — survive StrictMode component remounts
let globalJoining = false
let globalJoined = false
let globalInitStarted = false

if (typeof window !== 'undefined') {
  import("agora-rtc-sdk-ng").then((module) => {
    AgoraRTC = module.default
  })
}

interface LiveSession {
  id: string
  title: string
  instructor: string
  status: "SCHEDULED" | "LIVE" | "ENDED"
  startTime: Date
  endTime?: Date
  participantCount: number
  maxParticipants: number
  isRecording: boolean
  createdBy?: {
    id: string
    firstName: string
    lastName: string
    email: string
    profileImage?: string
    profilePicture?: string
  }
}

interface Participant {
  id: string
  name: string
  isMuted: boolean
  isVideoOn: boolean
  isPresenting: boolean
  hasHandRaised: boolean
  profilePicture?: string
  role?: string
}

interface ChatMessage {
  id: string
  senderId: string
  senderName: string
  message: string
  timestamp: Date
  isSystemMessage?: boolean
}

export function StudentGroupSession() {
  const params = useParams()
  const router = useRouter()
  const { user, isAuthenticated } = useAuth()
  const sessionId = params?.id as string

  const [isMicOn, setIsMicOn] = useState(false)
  const [isVideoOn, setIsVideoOn] = useState(false)
  const [isChatOpen, setIsChatOpen] = useState(false)
  const [isScreenShareOpen, setIsScreenShareOpen] = useState(false)
  const [isHandRaised, setIsHandRaised] = useState(false)
  const [session, setSession] = useState<LiveSession | null>(null)
  const [participants, setParticipants] = useState<Participant[]>([])
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([])
  const [isConnected, setIsConnected] = useState(false)
  const [unreadMessages, setUnreadMessages] = useState(0)
  const [loading, setLoading] = useState(true)
  const [isPeopleOpen, setIsPeopleOpen] = useState(false)
  const [sessionFull, setSessionFull] = useState(false)
  
  // Call state: 'in-call' | 'left' | 'ended' | 'kicked'
  const [callState, setCallState] = useState<'in-call' | 'left' | 'ended' | 'kicked'>('in-call')
  const [callStateReason, setCallStateReason] = useState<string>('')
  
  // Agora related states
  const [agoraClient, setAgoraClient] = useState<any>(null)
  const [localAudioTrack, setLocalAudioTrack] = useState<any>(null)
  const [localVideoTrack, setLocalVideoTrack] = useState<any>(null)
  const [localVideoStream, setLocalVideoStream] = useState<MediaStream | null>(null)
  const [isAgoraInitialized, setIsAgoraInitialized] = useState(false)
  const [isAgoraInitializing, setIsAgoraInitializing] = useState(false)
  // Tracks all remote users actually present in the Agora channel (with optional video track for rendering)
  const [agoraRemoteUsers, setAgoraRemoteUsers] = useState<{ uid: number; videoTrack?: any; audioTrack?: any }[]>([])
  // Tracks the remote screen share track (separate from camera track)
  const [remoteScreenShareTrack, setRemoteScreenShareTrack] = useState<any>(null)
  const [remoteScreenShareUid, setRemoteScreenShareUid] = useState<number | null>(null)
  // Socket-driven screen share state — most reliable signal from admin
  const [isRemoteScreenSharing, setIsRemoteScreenSharing] = useState(false)
  
  // Refs for cleanup
  const agoraClientRef = useRef<any>(null)
  const localAudioTrackRef = useRef<any>(null)
  const localVideoTrackRef = useRef<any>(null)
  
  // Persistent guards - survive StrictMode double-mount
  // These refs mirror the module-level globals for cleanup reference
  const initStartedRef = useRef(false)
  const joiningRef = useRef(false)
  const joinedRef = useRef(false)
  
  // Device detection states
  const [hasCamera, setHasCamera] = useState<boolean | null>(null)
  const [hasMicrophone, setHasMicrophone] = useState<boolean | null>(null)
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [microphoneError, setMicrophoneError] = useState<string | null>(null)

  // Detect available devices
  useEffect(() => {
    const detectDevices = async () => {
      try {
        if (navigator.mediaDevices && navigator.mediaDevices.enumerateDevices) {
          const devices = await navigator.mediaDevices.enumerateDevices()
          const hasVideoInput = devices.some(device => device.kind === 'videoinput')
          const hasAudioInput = devices.some(device => device.kind === 'audioinput')
          
          setHasCamera(hasVideoInput)
          setHasMicrophone(hasAudioInput)
          
          if (!hasVideoInput) {
            setCameraError("No camera device found")
          }
          if (!hasAudioInput) {
            setMicrophoneError("No microphone device found")
          }
        }
      } catch (error) {
        console.error("Failed to detect devices:", error)
        setHasCamera(false)
        setHasMicrophone(false)
        setCameraError("Failed to detect camera")
        setMicrophoneError("Failed to detect microphone")
      }
    }
    
    detectDevices()
  }, [])

  // Load session data
  useEffect(() => {
    const loadSessionData = async () => {
      if (!sessionId || !user?.id || !isAuthenticated) return

      try {
        setLoading(true)
        const response = await apiClient.get(`/live-sessions/${sessionId}`)
        
        if (response.success && response.data) {
          const sessionData = (response.data as any).session
          // Check if session is full before allowing entry
          const currentCount = sessionData._count?.participants || 0
          const maxCount = sessionData.maxParticipants || 999
          const isAlreadyRegistered = sessionData.participants?.some((p: any) => p.userId === user?.id || p.user?.id === user?.id)
          if (currentCount >= maxCount && !isAlreadyRegistered) {
            setSessionFull(true)
          }

          setSession({
            id: sessionData.id,
            title: sessionData.title || "Live Session",
            instructor: sessionData.createdBy ? `${sessionData.createdBy.firstName || ''} ${sessionData.createdBy.lastName || ''}`.trim() : "Instructor",
            status: (sessionData.status as "SCHEDULED" | "LIVE" | "ENDED") || "LIVE",
            startTime: new Date(sessionData.date),
            participantCount: currentCount,
            maxParticipants: maxCount,
            isRecording: sessionData.isRecording || false,
            createdBy: sessionData.createdBy
          })

          // Fetch participants
          const participantsResponse = await apiClient.get(`/live-sessions/${sessionId}/participants`)
          if (participantsResponse.success) {
            const participantsData = (participantsResponse.data as any[]) || []
            const currentUserId = user?.id
            const currentUserEmail = (user as any)?.email
            const mapped = participantsData
              .filter((p: any) => {
                if (currentUserId && p.id === currentUserId) return false
                if (currentUserEmail && p.email === currentUserEmail) return false
                return true
              })
              .map((p: any) => ({
                id: p.id,
                name: p.name || `${p.firstName || ''} ${p.lastName || ''}`.trim(),
                isMuted: p.isMuted || false,
                isVideoOn: p.isVideoOn || false,
                isPresenting: p.isPresenting || false,
                hasHandRaised: p.hasHandRaised || false,
                profilePicture: p.profileImage || p.profilePicture || undefined,
                role: p.role || 'STUDENT',
              }))

            setParticipants(mapped)
          }

          // Fetch chat messages
          const messagesResponse = await apiClient.get(`/live-sessions/${sessionId}/messages`)
          if (messagesResponse.success) {
            const messages = (messagesResponse.data as ChatMessage[]) || []
            const messagesWithDates = messages.map(msg => ({
              ...msg,
              timestamp: new Date(msg.timestamp)
            }))
            setChatMessages(messagesWithDates)
          }

          setIsConnected(true)
        }
      } catch (error) {
        console.error("Failed to load session data:", error)
        setIsConnected(false)
      } finally {
        setLoading(false)
      }
    }

    loadSessionData()
  }, [sessionId, user?.id, isAuthenticated])

  // Socket.IO integration for live session events
  useEffect(() => {
    if (!sessionId || !user?.id) return

    const roomId = `live-session:${sessionId}`
    let pollInterval: NodeJS.Timeout | null = null
    let joined = false

    // Initialize socket if not already connected
    if (!socketService.getConnectionStatus() && user) {
      socketService.initializeSocket(user)
    }

    // Wait for socket to be connected before joining the room
    const tryJoinRoom = () => {
      if (joined) return
      if (socketService.getConnectionStatus()) {
        socketService.joinRoom(roomId)
        joined = true
        console.log(`📡 Joined live session room: ${roomId}`)
        if (pollInterval) {
          clearInterval(pollInterval)
          pollInterval = null
        }
      }
    }

    // Try immediately
    tryJoinRoom()
    
    // Poll for socket connection if not ready yet (max 10 seconds)
    if (!joined) {
      let attempts = 0
      pollInterval = setInterval(() => {
        attempts++
        tryJoinRoom()
        if (joined || attempts >= 20) {
          if (pollInterval) {
            clearInterval(pollInterval)
            pollInterval = null
          }
          if (!joined) {
            console.warn(' Socket did not connect within 10s, live session events may not work')
          }
        }
      }, 500)
    }

    // Handle session ended by host
    const handleSessionEnded = (event: Event) => {
      const data = (event as CustomEvent).detail
      console.log('📹 Session ended event received:', data)
      setCallState('ended')
      setCallStateReason(data?.reason === 'cancelled' ? 'Session was cancelled' : 'The host ended the call')
      
      // Leave Agora
      if (agoraClientRef.current) {
        agoraClientRef.current.leave().catch(() => {})
      }
    }

    // Handle being kicked from session
    const handleSessionKicked = (event: Event) => {
      const data = (event as CustomEvent).detail
      console.log(' Kicked from session:', data)
      setCallState('kicked')
      setCallStateReason('You were removed from the call by the host')
      
      // Leave Agora
      if (agoraClientRef.current) {
        agoraClientRef.current.leave().catch(() => {})
      }
    }

    // Handle participant left (update participants list)
    const handleParticipantLeft = (event: Event) => {
      const data = (event as CustomEvent).detail
      console.log('👤 Participant left:', data)
      if (data?.userId) {
        setParticipants(prev => prev.filter(p => p.id !== data.userId))
      }
    }

    // Handle remote participant hand raise
    const handleRemoteHandRaise = (event: Event) => {
      const data = (event as CustomEvent).detail
      if (data?.userId) {
        setParticipants(prev =>
          prev.map(p => p.id === data.userId ? { ...p, hasHandRaised: !!data.raised } : p)
        )
      }
    }

    // Listen for screen share events from admin via socket
    const handleScreenShareStart = () => {
      setIsRemoteScreenSharing(true)
      setIsScreenShareOpen(true) // Auto-open panel when sharing starts
    }
    const handleScreenShareStop = () => {
      setIsRemoteScreenSharing(false)
      setRemoteScreenShareTrack(null)
      setRemoteScreenShareUid(null)
      setIsScreenShareOpen(false) // Close panel when sharing stops
    }
    const rawSocket = (socketService as any).socket
    if (rawSocket) {
      rawSocket.on('live:screen-share:start', handleScreenShareStart)
      rawSocket.on('live:screen-share:stop', handleScreenShareStop)
    }

    // Add event listeners
    window.addEventListener('live-session:ended', handleSessionEnded)
    window.addEventListener('live-session:kicked', handleSessionKicked)
    window.addEventListener('live-session:participant-left', handleParticipantLeft)
    window.addEventListener('live-session:hand-raise', handleRemoteHandRaise)

    return () => {
      // Cleanup
      if (pollInterval) clearInterval(pollInterval)
      if (joined) {
        socketService.leaveRoom(roomId)
      }
      if (rawSocket) {
        rawSocket.off('live:screen-share:start', handleScreenShareStart)
        rawSocket.off('live:screen-share:stop', handleScreenShareStop)
      }
      window.removeEventListener('live-session:ended', handleSessionEnded)
      window.removeEventListener('live-session:kicked', handleSessionKicked)
      window.removeEventListener('live-session:participant-left', handleParticipantLeft)
      window.removeEventListener('live-session:hand-raise', handleRemoteHandRaise)
    }
  }, [sessionId, user?.id])

  // Auto-refresh session data every 5 seconds
  useEffect(() => {
    if (!sessionId) return

    const refreshInterval = setInterval(async () => {
      try {
        // Refresh participants
        const participantsResponse = await apiClient.get(`/live-sessions/${sessionId}/participants`)
        if (participantsResponse.success) {
          const participantsData = (participantsResponse.data as any[]) || []
          const currentUserId = user?.id
          const currentUserEmail = (user as any)?.email
          setParticipants(
            participantsData
              .filter((p: any) => {
                if (currentUserId && p.id === currentUserId) return false
                if (currentUserEmail && p.email === currentUserEmail) return false
                return true
              })
              .map((p: any) => ({
                id: p.id,
                name: p.name || `${p.firstName || ''} ${p.lastName || ''}`.trim(),
                isMuted: p.isMuted || false,
                isVideoOn: p.isVideoOn || false,
                isPresenting: p.isPresenting || false,
                hasHandRaised: p.hasHandRaised || false,
                profilePicture: p.profileImage || p.profilePicture || undefined,
                role: p.role || 'STUDENT',
              }))
          )
        }

        // Refresh messages (only update if there are new messages)
        const messagesResponse = await apiClient.get(`/live-sessions/${sessionId}/messages`)
        if (messagesResponse.success) {
          const messages = (messagesResponse.data as ChatMessage[]) || []
          const messagesWithDates = messages.map(msg => ({
            ...msg,
            timestamp: new Date(msg.timestamp)
          }))
          // Sort by timestamp and update only if there are new messages
          messagesWithDates.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())
          setChatMessages(prev => {
            // Only update if message count changed or if we have new messages
            if (prev.length !== messagesWithDates.length) {
              return messagesWithDates
            }
            // Check if any message IDs are different
            const prevIds = new Set(prev.map(m => m.id))
            const newIds = new Set(messagesWithDates.map(m => m.id))
            if (prevIds.size !== newIds.size || [...newIds].some(id => !prevIds.has(id))) {
              return messagesWithDates
            }
            return prev
          })
        }
      } catch (error) {
        console.error("Auto-refresh failed:", error)
      }
    }, 5000) // Refresh every 5 seconds

    return () => clearInterval(refreshInterval)
  }, [sessionId, user?.id])

  // Cleanup: Leave session when component unmounts or user navigates away
  useEffect(() => {
    const handleBeforeUnload = () => {
      // Just leave socket room - no API call needed for students leaving live call
      if (sessionId) {
        socketService.leaveRoom(`live-session:${sessionId}`)
      }
    }

    const handleUnload = async () => {
      // Just disconnect from Agora - no backend /leave call needed
      if (agoraClientRef.current) {
        try {
          await agoraClientRef.current.leave()
        } catch {}
      }
    }

    // Add event listeners for page unload
    window.addEventListener('beforeunload', handleBeforeUnload)
    window.addEventListener('unload', handleUnload)

    // Cleanup function
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload)
      window.removeEventListener('unload', handleUnload)
      
      // Also call leave on component unmount
      handleUnload()
      
      // Reset all module-level globals so a true page navigation starts fresh
      if (globalAgoraClient && agoraClientRef.current === globalAgoraClient) {
        globalAgoraClient = null
        globalJoining = false
        globalJoined = false
        globalInitStarted = false
      }
    }
  }, [sessionId, user?.id])

  // Handle chat functionality
  const handleSendMessage = async (message: string) => {
    if (message.trim() && sessionId) {
      try {
        const response = await apiClient.post(`/live-sessions/${sessionId}/messages`, {
          message: message.trim()
        })
        
        if (response.success) {
          const newMessage = response.data as ChatMessage
          const messageWithDate = {
            ...newMessage,
            timestamp: new Date(newMessage.timestamp)
          }
          setChatMessages(prev => [...prev, messageWithDate])
        }
      } catch (error) {
        console.error("Failed to send message:", error)
      }
    }
  }

  // Initialize Agora RTC
  useEffect(() => {
    const initAgora = async () => {
      if (!sessionId || !user?.id || isAgoraInitialized || isAgoraInitializing || typeof window === 'undefined') return
      // Use module-level flags — these survive StrictMode component remounts
      if (globalInitStarted || globalJoining || globalJoined) {
        console.log("Agora initialization already in progress (module-level guard), skipping...")
        return
      }
      
      globalInitStarted = true
      initStartedRef.current = true

      try {
        setIsAgoraInitializing(true)
        console.log("Initializing Agora RTC for student...")
        
        if (!AgoraRTC) {
          const agoraModule = await import("agora-rtc-sdk-ng")
          AgoraRTC = agoraModule.default
        }
        
        if (AgoraRTC && AgoraRTC.onAutoplayFailed) {
          AgoraRTC.onAutoplayFailed(() => {
            console.log("Autoplay failed - user interaction required")
          })
        }

        // Use singleton pattern - only create client once
        let client = globalAgoraClient
        if (!client) {
          client = AgoraRTC.createClient({ mode: "rtc", codec: "vp8" })
          globalAgoraClient = client
          console.log("Created new Agora client")
        } else {
          console.log("Reusing existing Agora client, state:", client.connectionState)
        }
        
        setAgoraClient(client)
        agoraClientRef.current = client

        // If client is already connected or connecting, skip the join step entirely
        // This prevents "Client already in connecting/connected state" errors
        if (client.connectionState === 'CONNECTED' || client.connectionState === 'CONNECTING') {
          console.log(` Client already in ${client.connectionState} state, skipping join`)
          joinedRef.current = true
          joiningRef.current = false
          setIsAgoraInitialized(true)
          setIsAgoraInitializing(false)
          setIsConnected(true)
          return
        }

        // Compute a stable positive numeric UID from user.id string
        // This ensures: (1) same user always gets the same UID, (2) token UID matches join UID
        let numericUid = 0
        for (let i = 0; i < user.id.length; i++) {
          const char = user.id.charCodeAt(i)
          numericUid = ((numericUid << 5) - numericUid) + char
          numericUid = numericUid & numericUid
        }
        numericUid = (Math.abs(numericUid) % 2147483646) + 1 // ensure 1 to 2^31-2, never 0

        const tokenResponse = await apiClient.post(`/agora/rtc/token`, {
          channelName: sessionId,
          role: "publisher",
          uid: numericUid,
        })

        if (!tokenResponse.success || !tokenResponse.data) {
          throw new Error("Failed to get Agora RTC token")
        }

        const tokenData = tokenResponse.data as { token: string; uid: number }
        if (!tokenData.token) {
          throw new Error("No token received from server")
        }

        const { token, uid: assignedUid } = tokenData
        const APP_ID = process.env.NEXT_PUBLIC_AGORA_APP_ID

        if (!APP_ID) {
          console.warn("Agora App ID not configured")
          setIsAgoraInitialized(false)
          return
        }

        if (joinedRef.current) {
          console.log("Already joined, skipping...")
          return
        }

        // Final state check just before joining (token fetch is async, state may have changed)
        if (client.connectionState === 'CONNECTED' || client.connectionState === 'CONNECTING') {
          console.log(` Client state changed to ${client.connectionState} during token fetch, skipping join`)
          joinedRef.current = true
          setIsAgoraInitialized(true)
          setIsAgoraInitializing(false)
          setIsConnected(true)
          return
        }

        globalJoining = true
        joiningRef.current = true
        try {
          // Join with the exact same UID used to generate the token — they MUST match
          await client.join(APP_ID, sessionId, token, assignedUid)
          globalJoined = true
          joinedRef.current = true
          console.log("Agora client joined successfully with UID:", assignedUid)
          setIsAgoraInitialized(true)
          setIsAgoraInitializing(false)
          setIsConnected(true)
        } catch (joinError: any) {
          // Gracefully handle StrictMode-induced aborts
          if (joinError?.code === 'OPERATION_ABORTED' || joinError?.message?.includes('cancel token canceled')) {
            console.log(" Join cancelled (likely StrictMode re-run), ignoring")
            return
          }
          // "Already in connecting/connected state" - treat as success
          if (joinError?.message?.includes('already in connecting/connected state') || joinError?.code === 'INVALID_OPERATION') {
            console.log(" Client already joined elsewhere, treating as success")
            globalJoined = true
            joinedRef.current = true
            setIsAgoraInitialized(true)
            setIsAgoraInitializing(false)
            setIsConnected(true)
            return
          }
          // On real failure reset module flags so next attempt can retry
          globalInitStarted = false
          throw joinError
        } finally {
          globalJoining = false
          joiningRef.current = false
        }

        // Track any user who enters/leaves the Agora channel
        client.on("user-joined", (user: any) => {
          setAgoraRemoteUsers(prev => prev.find(u => u.uid === user.uid) ? prev : [...prev, { uid: user.uid }])
        })
        client.on("user-left", (user: any) => {
          setAgoraRemoteUsers(prev => prev.filter(u => u.uid !== user.uid))
        })

        // Handle remote media — subscribe and store tracks in React state for rendering
        client.on("user-published", async (user: any, mediaType: any) => {
          console.log("Remote user published:", user.uid, mediaType)
          // Ensure tile exists before subscribe completes
          setAgoraRemoteUsers(prev => prev.find(u => u.uid === user.uid) ? prev : [...prev, { uid: user.uid }])
          try {
            await client.subscribe(user, mediaType)
            if (mediaType === "video") {
              const track = user.videoTrack
              // Detect screen share: browser labels screen capture tracks with 'screen'
              const rawLabel: string = track?.getMediaStreamTrack?.()?.label || ''
              const isScreenTrack = rawLabel.toLowerCase().includes('screen') ||
                rawLabel.toLowerCase().includes('window') ||
                rawLabel.toLowerCase().includes('tab') ||
                rawLabel.toLowerCase().includes('entire')
              if (isScreenTrack) {
                setRemoteScreenShareTrack(track)
                setRemoteScreenShareUid(user.uid)
              } else {
                setAgoraRemoteUsers(prev => prev.map(u =>
                  u.uid === user.uid ? { ...u, videoTrack: track } : u
                ))
              }
            }
            if (mediaType === "audio" && user.audioTrack) {
              user.audioTrack.play()
              setAgoraRemoteUsers(prev => prev.map(u =>
                u.uid === user.uid ? { ...u, audioTrack: user.audioTrack } : u
              ))
            }
          } catch (error) {
            console.error("Failed to handle remote user:", error)
          }
        })

        client.on("user-unpublished", (user: any, mediaType: any) => {
          console.log("Remote user unpublished:", user.uid, mediaType)
          if (mediaType === "video") {
            // Clear screen share if it was from this user
            setRemoteScreenShareUid(prev => {
              if (prev === user.uid) {
                setRemoteScreenShareTrack(null)
                return null
              }
              return prev
            })
          }
          // Keep tile — clear only the track, user is still in channel
          setAgoraRemoteUsers(prev => prev.map(u => u.uid === user.uid ? {
            ...u,
            videoTrack: mediaType === "video" ? undefined : u.videoTrack,
            audioTrack: mediaType === "audio" ? undefined : u.audioTrack,
          } : u))
        })
        
        // Handle existing users already in channel at join time
        const existingUsers = client.remoteUsers || []
        for (const remoteUser of existingUsers) {
          setAgoraRemoteUsers(prev => prev.find(u => u.uid === remoteUser.uid) ? prev : [...prev, { uid: remoteUser.uid }])
          try {
            if (remoteUser.hasAudio) {
              await client.subscribe(remoteUser, "audio")
              if (remoteUser.audioTrack) remoteUser.audioTrack.play()
            }
          } catch (error) {
            console.error("Failed to subscribe to existing user:", error)
          }
        }

      } catch (error) {
        console.error("Failed to initialize Agora:", error)
        initStartedRef.current = false
        joiningRef.current = false
        joinedRef.current = false
        setIsAgoraInitialized(false)
        setIsAgoraInitializing(false)
      }
    }

    const timer = setTimeout(initAgora, 500)
    
    return () => {
      clearTimeout(timer)
      // Don't cleanup Agora on dependency changes - only on true unmount/session change
      // This prevents losing connection during hard refresh while auth loads
    }
  }, [sessionId, user?.id, isAgoraInitialized, isAgoraInitializing, isAuthenticated])

  // Handle participant management
  const handleMuteToggle = async () => {
    try {
      if (!AgoraRTC || !agoraClientRef.current || !isAgoraInitialized) {
        console.warn("Agora not initialized, cannot toggle microphone")
        return
      }
      
      if (!isMicOn && !localAudioTrackRef.current) {
        // Create audio track
        const audioTrack = await AgoraRTC.createMicrophoneAudioTrack()
        localAudioTrackRef.current = audioTrack
        setLocalAudioTrack(audioTrack)
        if (agoraClientRef.current.connectionState === 'CONNECTED') {
          await agoraClientRef.current.publish([audioTrack])
          console.log(" Student microphone track published")
        }
        setIsMicOn(true)
      } else if (localAudioTrackRef.current) {
        // Toggle mute
        await localAudioTrackRef.current.setMuted(isMicOn)
        setIsMicOn(!isMicOn)
        console.log("Student microphone toggled:", !isMicOn)
      }
    } catch (error: any) {
      console.error("Failed to toggle microphone:", error)
      if (error.code !== 'DEVICE_NOT_FOUND') {
        // Only show error if it's not a device not found error
        alert(`Failed to toggle microphone: ${error.message || error}`)
      }
    }
  }

  const handleVideoToggle = async () => {
    try {
      if (!AgoraRTC || !agoraClientRef.current || !isAgoraInitialized) {
        console.warn("Agora not initialized, cannot toggle video")
        return
      }
      
      if (!isVideoOn && !localVideoTrackRef.current) {
        // Create video track
        const videoTrack = await AgoraRTC.createCameraVideoTrack()
        localVideoTrackRef.current = videoTrack
        setLocalVideoTrack(videoTrack)
        
        // Create MediaStream from track for preview
        if (videoTrack.getMediaStreamTrack) {
          const stream = new MediaStream([videoTrack.getMediaStreamTrack()])
          setLocalVideoStream(stream)
        }
        
        if (agoraClientRef.current.connectionState === 'CONNECTED') {
          await agoraClientRef.current.publish([videoTrack])
          console.log(" Student video track published")
        }
        setIsVideoOn(true)
      } else if (localVideoTrackRef.current) {
        // Toggle video
        await localVideoTrackRef.current.setMuted(isVideoOn)
        setIsVideoOn(!isVideoOn)
        console.log("Student video toggled:", !isVideoOn)
      }
    } catch (error: any) {
      console.error("Failed to toggle video:", error)
      if (error.code !== 'DEVICE_NOT_FOUND') {
        // Only show error if it's not a device not found error
        alert(`Failed to toggle video: ${error.message || error}`)
      }
    }
  }

  const handleHandRaise = () => {
    const newHandRaiseState = !isHandRaised
    setIsHandRaised(newHandRaiseState)
    // Notify other participants via socket
    if (sessionId) {
      socketService.joinRoom(`live-session:${sessionId}`) // ensure in room
      // emit hand raise state via socket if connected
      if (socketService.getConnectionStatus()) {
        const socket = (socketService as any).socket
        if (socket) {
          socket.emit('live-session:hand-raise', {
            sessionId,
            userId: user?.id,
            raised: newHandRaiseState
          })
        }
      }
    }
  }

  const handleLeaveSession = () => {
    // Just disconnect locally - no backend /leave call for live sessions
    // The /leave endpoint is only for unregistering from scheduled sessions before they start
    if (sessionId) {
      socketService.leaveRoom(`live-session:${sessionId}`)
    }
    if (agoraClientRef.current) {
      agoraClientRef.current.leave().catch(() => {})
    }

    // Show "You left" overlay instead of redirecting
    setCallState('left')
    setCallStateReason('You left the call')
  }

  const handleRejoin = async () => {
    // Simply reset call state - user is still registered, just rejoin the call
    setCallState('in-call')
    
    // Re-join socket room
    if (sessionId) {
      socketService.joinRoom(`live-session:${sessionId}`)
    }
  }

  const handleGoToLiveSessions = () => {
    router.push('/live')
  }

  const displayName = user ? `${(user as any).firstName || ''} ${(user as any).lastName || ''}`.trim() || 'You' : 'You'
  const localProfilePicture = (user as any)?.profilePicture || (user as any)?.profileImage || undefined

  // Compute own Agora UID to exclude self from remote list
  const myAgoraUid = useMemo(() => {
    if (!user?.id) return 0
    let h = 0
    for (let i = 0; i < user.id.length; i++) {
      h = ((h << 5) - h) + user.id.charCodeAt(i)
      h = h & h
    }
    return (Math.abs(h) % 2147483646) + 1
  }, [user?.id])

  // Build set of UIDs already represented in DB participants list
  const participantUidSet = useMemo(() => {
    const set = new Set<number>()
    participants.forEach(p => {
      let h = 0
      for (let i = 0; i < p.id.length; i++) {
        h = ((h << 5) - h) + p.id.charCodeAt(i)
        h = h & h
      }
      set.add((Math.abs(h) % 2147483646) + 1)
    })
    return set
  }, [participants])

  // Build a map: hashed numeric UID -> participant info (same pattern as admin section)
  const uidToParticipant = useMemo(() => {
    const map = new Map<number, { name: string; profilePicture?: string }>()
    participants.forEach(p => {
      let h = 0
      for (let i = 0; i < p.id.length; i++) {
        h = ((h << 5) - h) + p.id.charCodeAt(i)
        h = h & h
      }
      const uid = (Math.abs(h) % 2147483646) + 1
      map.set(uid, { name: p.name, profilePicture: p.profilePicture })
    })
    
    // Also add session creator (admin/instructor) so their info shows when they join via Agora
    if (session?.createdBy?.id) {
      let h = 0
      for (let i = 0; i < session.createdBy.id.length; i++) {
        h = ((h << 5) - h) + session.createdBy.id.charCodeAt(i)
        h = h & h
      }
      const creatorUid = (Math.abs(h) % 2147483646) + 1
      const creatorName = `${session.createdBy.firstName || ''} ${session.createdBy.lastName || ''}`.trim() || 'Instructor'
      map.set(creatorUid, { 
        name: creatorName, 
        profilePicture: session.createdBy.profileImage || session.createdBy.profilePicture 
      })
    }
    
    return map
  }, [participants, session?.createdBy])

  // Only show participants who have actually joined the Agora call
  const mergedParticipants = useMemo(() => {
    // Filter participants to only include those who are actually in the Agora call
    const actualParticipants = participants.filter(p => {
      // Check if this participant has a corresponding Agora user
      return agoraRemoteUsers.some(u => {
        let h = 0
        for (let i = 0; i < p.id.length; i++) {
          h = ((h << 5) - h) + p.id.charCodeAt(i)
          h = h & h
        }
        const participantUid = (Math.abs(h) % 2147483646) + 1
        return participantUid === u.uid
      })
    })
    
    // Add Agora-only users who are actually in the call but not in DB participants
    // This catches admin/instructor users who joined via Agora directly
    const agoraOnly = agoraRemoteUsers
      .filter(u => {
        // Exclude current user
        if (u.uid === myAgoraUid) return false
        
        // Check if this Agora user is already in the actual participants list
        const alreadyInParticipants = actualParticipants.some(p => {
          let h = 0
          for (let i = 0; i < p.id.length; i++) {
            h = ((h << 5) - h) + p.id.charCodeAt(i)
            h = h & h
          }
          const participantUid = (Math.abs(h) % 2147483646) + 1
          return participantUid === u.uid
        })
        
        return !alreadyInParticipants
      })
      .map(u => {
        // Try to get user info from uidToParticipant mapping
        const userInfo = uidToParticipant.get(u.uid)
        return {
          id: `agora-${u.uid}`,
          name: userInfo?.name || `User ${u.uid}`,
          isMuted: false, // Don't assume muted - we don't know actual mute state from Agora
          isVideoOn: !!u.videoTrack,
          isPresenting: false,
          hasHandRaised: false,
          profilePicture: userInfo?.profilePicture,
          videoTrack: u.videoTrack,
          role: 'ADMIN' as const, // Agora-only users are typically hosts/admins
        }
      })
    
    return [...actualParticipants, ...agoraOnly]
  }, [participants, agoraRemoteUsers, myAgoraUid, uidToParticipant])

  if (sessionFull) {
    return (
      <div className="h-screen w-screen bg-[#202124] flex items-center justify-center">
        <div className="text-center max-w-sm px-6">
          <div className="mb-6 flex justify-center">
            <div className="w-20 h-20 rounded-full bg-[#ea4335]/20 flex items-center justify-center">
              <Users className="w-10 h-10 text-[#ea4335]" />
            </div>
          </div>
          <h2 className="text-white text-2xl font-semibold mb-3">Session complète</h2>
          <p className="text-white/60 text-sm mb-2">
            Cette session a atteint sa capacité maximale de <span className="text-white font-medium">{session?.maxParticipants} participants</span>.
          </p>
          <p className="text-white/40 text-xs mb-8">
            Vous ne pouvez pas rejoindre cette session pour le moment. Veuillez contacter l'instructeur ou revenir plus tard.
          </p>
          <button
            onClick={handleGoToLiveSessions}
            className="inline-flex items-center gap-2 px-6 py-3 bg-[#3c3c3c] hover:bg-[#4a4a4a] text-white rounded-full font-medium transition-colors text-sm"
          >
            Retour aux sessions
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="h-screen w-screen bg-[#202124] overflow-hidden relative flex flex-col">

      {/* Minimal top bar */}
      <div className="absolute top-0 inset-x-0 z-20 flex items-center justify-between px-4 py-3 bg-gradient-to-b from-black/60 to-transparent pointer-events-none">
        <div className="flex items-center gap-2 pointer-events-auto">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-white font-medium text-sm">{session?.title || 'Live Session'}</span>
          {session?.instructor && (
            <span className="text-white/50 text-xs hidden sm:inline">· {session.instructor}</span>
          )}
        </div>
        <div className="flex items-center gap-2 pointer-events-auto">
          {session?.isRecording && (
            <span className="flex items-center gap-1.5 text-xs text-red-400 bg-black/40 rounded-full px-2.5 py-1">
              <span className="w-1.5 h-1.5 rounded-full bg-red-400 animate-pulse" />
              REC
            </span>
          )}
          <span className="text-xs text-white/60 bg-black/40 rounded-full px-2.5 py-1">
            {mergedParticipants.length + 1} in call
          </span>
        </div>
      </div>

      {/* Video grid — fills entire screen */}
      <div className="flex-1 min-h-0">
        <VideoGrid
          role="student"
          participants={mergedParticipants}
          localVideoStream={localVideoStream}
          isVideoOn={isVideoOn}
          hasCamera={hasCamera}
          cameraError={cameraError}
          localUserName={displayName}
          localProfilePicture={localProfilePicture}
          screenShareTrack={null}
          isScreenSharing={false}
        />
      </div>

      {/* Floating side panels — positioned absolute so they overlay the video */}
      {isChatOpen && (
        <div className="absolute top-20 right-0 bottom-[88px] w-[400px] z-30 p-3">
          <div className="w-full h-full rounded-2xl overflow-hidden shadow-2xl">
            <ChatPanel
              onClose={() => setIsChatOpen(false)}
              messages={chatMessages}
              currentUserId={user?.id}
              onSendMessage={handleSendMessage}
              isConnected={isConnected}
            />
          </div>
        </div>
      )}

      {isPeopleOpen && (
        <div className="absolute top-20 right-0 bottom-[88px] w-[400px] z-30 p-3">
          <div className="w-full h-full rounded-2xl bg-[#2d2d2d] flex flex-col shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 shrink-0">
              <span className="text-white font-semibold text-sm">People ({mergedParticipants.length + 1})</span>
              <button onClick={() => setIsPeopleOpen(false)} className="w-8 h-8 flex items-center justify-center rounded-full text-white/60 hover:text-white hover:bg-white/10 transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-1">
              {/* Self entry */}
              <div className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-white/5">
                {localProfilePicture ? (
                  <img src={localProfilePicture} alt={displayName} className="w-9 h-9 rounded-full object-cover flex-shrink-0" />
                ) : (
                  <div className="w-9 h-9 rounded-full bg-[#1a73e8] flex items-center justify-center text-white text-xs font-semibold flex-shrink-0">
                    {displayName.charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <span className="text-white text-sm font-medium block truncate">{displayName}</span>
                  <span className="text-[10px] text-white/40">You</span>
                </div>
              </div>
              {/* All other participants */}
              {mergedParticipants.map((p) => {
                const isHost = p.role === 'ADMIN' || p.role === 'SENIOR_MANAGER' || p.role === 'JUNIOR_MANAGER'
                const roleLabel = p.role === 'ADMIN' ? 'Admin' : p.role === 'SENIOR_MANAGER' || p.role === 'JUNIOR_MANAGER' ? 'Instructor' : 'Student'
                const avatarColor = isHost ? 'bg-[#1a73e8]' : 'bg-[#0f9d58]'
                return (
                  <div key={p.id} className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-white/5">
                    {p.profilePicture ? (
                      <img src={p.profilePicture} alt={p.name} className="w-9 h-9 rounded-full object-cover flex-shrink-0" />
                    ) : (
                      <div className={`w-9 h-9 rounded-full ${avatarColor} flex items-center justify-center text-white text-xs font-semibold flex-shrink-0`}>
                        {p.name.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <span className="text-white text-sm font-medium block truncate">{p.name}</span>
                      <span className="text-[10px] text-white/40">{roleLabel}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      {p.isMuted && <MicOff className="w-3.5 h-3.5 text-white/40" />}
                      {p.hasHandRaised && <span className="text-xs">&#9995;</span>}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {/* Screen Share panel — separate toggleable panel like admin */}
      {isScreenShareOpen && (remoteScreenShareTrack || isRemoteScreenSharing) && (
        <div className="absolute top-20 right-0 bottom-[88px] w-[600px] z-30 p-3">
          <div className="w-full h-full rounded-2xl bg-[#111] flex flex-col shadow-2xl overflow-hidden border border-white/10">
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 shrink-0">
              <span className="text-white font-semibold text-sm">Screen Share</span>
              <button onClick={() => setIsScreenShareOpen(false)} className="w-8 h-8 flex items-center justify-center rounded-full text-white/60 hover:text-white hover:bg-white/10 transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-hidden p-2">
              <video
                ref={(ref) => {
                  if (ref && remoteScreenShareTrack) {
                    remoteScreenShareTrack.play(ref)
                  }
                }}
                className="w-full h-full object-contain rounded-lg"
                autoPlay
                playsInline
              />
            </div>
          </div>
        </div>
      )}

      {/* Bottom control bar — Google Meet pill style */}
      <div className="absolute bottom-0 inset-x-0 z-20 flex items-center justify-center px-4 py-4 bg-gradient-to-t from-black/70 to-transparent">
        <div className="flex items-center gap-2">

          {/* Mic */}
          <button
            onClick={handleMuteToggle}
            title={isMicOn ? 'Mute' : 'Unmute'}
            className={`relative w-14 h-14 rounded-full flex items-center justify-center transition-all duration-150 shadow-lg ${
              isMicOn
                ? 'bg-[#3c3c3c] hover:bg-[#4a4a4a] text-white'
                : 'bg-[#ea4335] hover:bg-[#d93025] text-white'
            }`}
          >
            {isMicOn ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
            {hasMicrophone === false && (
              <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 bg-yellow-400 rounded-full text-black text-[8px] flex items-center justify-center font-bold">!</span>
            )}
          </button>

          {/* Camera */}
          <button
            onClick={handleVideoToggle}
            title={isVideoOn ? 'Stop video' : 'Start video'}
            className={`relative w-14 h-14 rounded-full flex items-center justify-center transition-all duration-150 shadow-lg ${
              isVideoOn
                ? 'bg-[#3c3c3c] hover:bg-[#4a4a4a] text-white'
                : 'bg-[#ea4335] hover:bg-[#d93025] text-white'
            }`}
          >
            {isVideoOn ? <Video className="w-5 h-5" /> : <VideoOff className="w-5 h-5" />}
            {hasCamera === false && (
              <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 bg-yellow-400 rounded-full text-black text-[8px] flex items-center justify-center font-bold">!</span>
            )}
          </button>

          {/* Raise hand */}
          <button
            onClick={handleHandRaise}
            title={isHandRaised ? 'Lower hand' : 'Raise hand'}
            className={`w-14 h-14 rounded-full flex items-center justify-center transition-all duration-150 shadow-lg ${
              isHandRaised
                ? 'bg-[#ffa500] hover:bg-[#e69400] text-white'
                : 'bg-[#3c3c3c] hover:bg-[#4a4a4a] text-white'
            }`}
          >
            <Hand className="w-5 h-5" />
          </button>

          {/* Chat */}
          <button
            onClick={() => { setIsChatOpen(!isChatOpen); setIsPeopleOpen(false); setIsScreenShareOpen(false) }}
            title="Chat"
            className={`relative w-14 h-14 rounded-full flex items-center justify-center transition-all duration-150 shadow-lg ${
              isChatOpen
                ? 'bg-white/20 text-white'
                : 'bg-[#3c3c3c] hover:bg-[#4a4a4a] text-white'
            }`}
          >
            <MessageSquare className="w-5 h-5" />
            {unreadMessages > 0 && (
              <span className="absolute top-1 right-1 w-4 h-4 bg-[#ea4335] text-white text-[9px] rounded-full flex items-center justify-center font-bold">
                {unreadMessages}
              </span>
            )}
          </button>

          {/* People */}
          <button
            onClick={() => { setIsPeopleOpen(!isPeopleOpen); setIsChatOpen(false); setIsScreenShareOpen(false) }}
            title="People"
            className={`w-14 h-14 rounded-full flex items-center justify-center transition-all duration-150 shadow-lg ${
              isPeopleOpen
                ? 'bg-white/20 text-white'
                : 'bg-[#3c3c3c] hover:bg-[#4a4a4a] text-white'
            }`}
          >
            <Users className="w-5 h-5" />
          </button>

          {/* Screen Share - only shows when someone is sharing */}
          {(remoteScreenShareTrack || isRemoteScreenSharing) && (
            <button
              onClick={() => { setIsScreenShareOpen(!isScreenShareOpen); setIsChatOpen(false); setIsPeopleOpen(false) }}
              title="View Screen Share"
              className={`w-14 h-14 rounded-full flex items-center justify-center transition-all duration-150 shadow-lg ${
                isScreenShareOpen
                  ? 'bg-[#1a73e8] hover:bg-[#1557b0] text-white'
                  : 'bg-[#3c3c3c] hover:bg-[#4a4a4a] text-white'
              }`}
            >
              <MonitorUp className="w-5 h-5" />
            </button>
          )}

          {/* Divider */}
          <div className="w-px h-8 bg-white/20 mx-1" />

          {/* Leave */}
          <button
            onClick={handleLeaveSession}
            title="Leave call"
            className="w-14 h-14 rounded-full bg-[#ea4335] hover:bg-[#d93025] text-white flex items-center justify-center transition-all duration-150 shadow-lg"
          >
            <PhoneOff className="w-5 h-5" />
          </button>

        </div>
      </div>

      {/* Call State Overlay - shown when left, ended, or kicked */}
      {callState !== 'in-call' && (
        <div className="absolute inset-0 z-50 bg-black/90 flex items-center justify-center">
          <div className="text-center max-w-md px-6">
            {/* Icon */}
            <div className="mb-6 flex justify-center">
              {callState === 'left' && (
                <div className="w-20 h-20 rounded-full bg-[#3c3c3c] flex items-center justify-center">
                  <LogIn className="w-10 h-10 text-white" />
                </div>
              )}
              {callState === 'ended' && (
                <div className="w-20 h-20 rounded-full bg-[#1a73e8] flex items-center justify-center">
                  <XCircle className="w-10 h-10 text-white" />
                </div>
              )}
              {callState === 'kicked' && (
                <div className="w-20 h-20 rounded-full bg-[#ea4335] flex items-center justify-center">
                  <AlertCircle className="w-10 h-10 text-white" />
                </div>
              )}
            </div>

            {/* Title */}
            <h2 className="text-white text-2xl font-semibold mb-2">
              {callState === 'left' && 'You left the call'}
              {callState === 'ended' && 'The call has ended'}
              {callState === 'kicked' && 'You were removed'}
            </h2>

            {/* Reason */}
            {callStateReason && (
              <p className="text-white/60 text-sm mb-8">{callStateReason}</p>
            )}

            {/* Buttons */}
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              {callState === 'left' && (
                <button
                  onClick={handleRejoin}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-[#1a73e8] hover:bg-[#1557b0] text-white rounded-full font-medium transition-colors"
                >
                  <LogIn className="w-5 h-5" />
                  Rejoin
                </button>
              )}
              
              <button
                onClick={handleGoToLiveSessions}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-[#3c3c3c] hover:bg-[#4a4a4a] text-white rounded-full font-medium transition-colors"
              >
                Return to Live Sessions
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
