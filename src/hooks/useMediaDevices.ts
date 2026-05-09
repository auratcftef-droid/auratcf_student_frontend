"use client"

import { useState, useEffect, useCallback } from 'react'

interface UseMediaDevicesReturn {
  hasCamera: boolean
  hasMicrophone: boolean
  isMicOn: boolean
  isVideoOn: boolean
  cameraError: string | null
  microphoneError: string | null
  toggleMic: () => void
  toggleVideo: () => void
  checkDevices: () => Promise<void>
}

export function useMediaDevices(): UseMediaDevicesReturn {
  const [hasCamera, setHasCamera] = useState<boolean>(false)
  const [hasMicrophone, setHasMicrophone] = useState<boolean>(false)
  const [isMicOn, setIsMicOn] = useState(false)
  const [isVideoOn, setIsVideoOn] = useState(false)
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [microphoneError, setMicrophoneError] = useState<string | null>(null)

  const checkDevices = useCallback(async () => {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) {
        setHasCamera(false)
        setHasMicrophone(false)
        return
      }

      const devices = await navigator.mediaDevices.enumerateDevices()
      const hasVideoInput = devices.some(device => device.kind === 'videoinput')
      const hasAudioInput = devices.some(device => device.kind === 'audioinput')

      setHasCamera(hasVideoInput)
      setHasMicrophone(hasAudioInput)
    } catch (error) {
      console.error('Device detection error:', error)
      setHasCamera(false)
      setHasMicrophone(false)
    }
  }, [])

  const toggleMic = useCallback(() => {
    setIsMicOn(prev => !prev)
  }, [])

  const toggleVideo = useCallback(() => {
    setIsVideoOn(prev => !prev)
  }, [])

  // Check devices on mount
  useEffect(() => {
    checkDevices()
  }, [checkDevices])

  return {
    hasCamera,
    hasMicrophone,
    isMicOn,
    isVideoOn,
    cameraError,
    microphoneError,
    toggleMic,
    toggleVideo,
    checkDevices
  }
}
