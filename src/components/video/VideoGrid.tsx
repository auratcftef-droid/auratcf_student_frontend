"use client"

import { useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'

interface VideoStream {
  id: string
  name: string
  isMuted?: boolean
  isVideoOn?: boolean
  hasHandRaised?: boolean
  isHost?: boolean
  profilePicture?: string
}

interface VideoGridProps {
  localStream?: MediaStream | null
  remoteStreams: VideoStream[]
  remoteVideoTrack?: any
  isScreenSharing?: boolean
  screenShareStream?: MediaStream | null
  className?: string
}

export function VideoGrid({
  localStream,
  remoteStreams,
  remoteVideoTrack,
  isScreenSharing,
  screenShareStream,
  className
}: VideoGridProps) {
  const localVideoRef = useRef<HTMLVideoElement>(null)
  const remoteVideoRef = useRef<HTMLDivElement>(null)
  const screenShareRef = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream
    }
  }, [localStream])

  useEffect(() => {
    if (remoteVideoRef.current && remoteVideoTrack) {
      remoteVideoTrack.play(remoteVideoRef.current)
    }
  }, [remoteVideoTrack])

  useEffect(() => {
    if (screenShareRef.current && screenShareStream) {
      screenShareRef.current.srcObject = screenShareStream
    }
  }, [screenShareStream])

  const participantCount = 1 + remoteStreams.length

  return (
    <div className={cn("flex-1 bg-black relative overflow-hidden", className)}>
      {/* Screen Share - Full screen when active */}
      {isScreenSharing && screenShareStream && (
        <div className="absolute inset-0 z-10">
          <video
            ref={screenShareRef}
            autoPlay
            playsInline
            muted
            className="w-full h-full object-contain"
          />
        </div>
      )}

      {/* Video Grid */}
      <div className={cn(
        "h-full p-4 grid gap-4",
        participantCount === 1 && "grid-cols-1",
        participantCount === 2 && "grid-cols-2",
        participantCount > 2 && "grid-cols-2 md:grid-cols-3 lg:grid-cols-4"
      )}>
        {/* Local Video */}
        <div className="relative bg-gray-900 rounded-lg overflow-hidden">
          {localStream ? (
            <video
              ref={localVideoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <div className="w-20 h-20 rounded-full bg-blue-600 flex items-center justify-center text-white text-xl">
                You
              </div>
            </div>
          )}
          <div className="absolute bottom-2 left-2 bg-black/50 text-white text-xs px-2 py-1 rounded">
            You
          </div>
        </div>

        {/* Remote Videos */}
        {remoteStreams.map((stream, index) => (
          <div
            key={stream.id || index}
            className="relative bg-gray-900 rounded-lg overflow-hidden"
          >
            {index === 0 && remoteVideoTrack ? (
              <div
                ref={index === 0 ? remoteVideoRef : null}
                className="w-full h-full"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <div className="w-20 h-20 rounded-full bg-gray-600 flex items-center justify-center text-white text-xl">
                  {stream.name?.charAt(0) || '?'}
                </div>
              </div>
            )}
            <div className="absolute bottom-2 left-2 bg-black/50 text-white text-xs px-2 py-1 rounded flex items-center gap-2">
              {stream.name}
              {stream.isHost && <span className="text-yellow-400">(Host)</span>}
              {stream.hasHandRaised && <span className="text-blue-400">✋</span>}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
