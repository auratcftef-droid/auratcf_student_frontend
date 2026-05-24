"use client"

import { User, MicOff, Monitor } from "lucide-react"
import { cn } from "@/lib/utils"
import { memo, useRef, useEffect } from "react"

interface Participant {
  id: string
  name: string
  isMuted: boolean
  isVideoOn: boolean
  isPresenting: boolean
  hasHandRaised: boolean
  profilePicture?: string
  videoTrack?: any
}

interface VideoGridProps {
  role: "student" | "tutor"
  participants?: Participant[]
  screenShareStream?: MediaStream | null
  screenShareTrack?: any
  isScreenSharing?: boolean
  localVideoStream?: MediaStream | null
  isVideoOn?: boolean
  hasCamera?: boolean | null
  cameraError?: string | null
  localUserName?: string
  localProfilePicture?: string
}

function getInitials(name: string) {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2)
}

const AVATAR_COLORS = [
  "bg-[#1a73e8]",
  "bg-[#0f9d58]",
  "bg-[#f4511e]",
  "bg-[#8430ce]",
  "bg-[#e37400]",
  "bg-[#00838f]",
]

function avatarColor(name: string) {
  let hash = 0
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash)
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length]
}

const VideoTile = memo(
  ({
    name,
    isMuted,
    isVideoOn,
    hasHandRaised,
    isPresenting,
    isSelf,
    videoStream,
    agoraVideoTrack,
    profilePicture,
    isSpeaking,
  }: {
    name: string
    isMuted: boolean
    isVideoOn: boolean
    hasHandRaised?: boolean
    isPresenting?: boolean
    isSelf?: boolean
    videoStream?: MediaStream | null
    agoraVideoTrack?: any
    profilePicture?: string
    isSpeaking?: boolean
  }) => {
    const videoRef = useRef<HTMLVideoElement>(null)
    const agoraContainerRef = useRef<HTMLDivElement>(null)

    useEffect(() => {
      if (videoRef.current && videoStream && isVideoOn) {
        videoRef.current.srcObject = videoStream
        videoRef.current.play().catch(() => {})
      }
    }, [videoStream, isVideoOn])

    useEffect(() => {
      const container = agoraContainerRef.current
      if (!container) return
      if (agoraVideoTrack) {
        // Stop any previously playing track on this container first
        try { agoraVideoTrack.stop() } catch {}
        agoraVideoTrack.play(container)
        return () => { try { agoraVideoTrack.stop() } catch {} }
      }
    }, [agoraVideoTrack])

    const hasAgoraVideo = !!agoraVideoTrack
    const hasLocalVideo = !hasAgoraVideo && isVideoOn && !!videoStream

    return (
      <div
        className={cn(
          "relative w-full h-full rounded-2xl overflow-hidden bg-[#1e1e1e] transition-all duration-200",
          isSpeaking && "ring-4 ring-[#1a73e8] ring-offset-0",
          isPresenting && "ring-4 ring-[#1a73e8] ring-offset-0",
        )}
      >
        {/* Always-mounted Agora container — stable DOM ref for track transitions */}
        <div
          ref={agoraContainerRef}
          className="w-full h-full"
          style={{ display: hasAgoraVideo ? 'block' : 'none' }}
        />
        {hasLocalVideo ? (
          <video
            ref={videoRef}
            autoPlay
            muted={isSelf}
            playsInline
            className="w-full h-full object-cover"
          />
        ) : !hasAgoraVideo ? (
          <div className="absolute inset-0 flex items-center justify-center">
            {profilePicture ? (
              <img
                src={profilePicture}
                alt={name}
                className="w-20 h-20 rounded-full object-cover"
              />
            ) : (
              <div
                className={cn(
                  "w-20 h-20 rounded-full flex items-center justify-center text-white text-2xl font-semibold select-none",
                  avatarColor(name),
                )}
              >
                {getInitials(name)}
              </div>
            )}
          </div>
        ) : null}

        {/* Bottom-left: name + hand raised */}
        <div className="absolute bottom-3 left-3 flex items-center gap-2">
          <span className="text-white text-[13px] font-medium drop-shadow-md leading-none bg-black/40 px-2 py-1 rounded-md">
            {isSelf ? `${name} (You)` : name}
          </span>
          {hasHandRaised && (
            <div className="w-7 h-7 rounded-full bg-[#ffa500] flex items-center justify-center shadow-lg animate-pulse">
              <span className="text-base leading-none">&#9995;</span>
            </div>
          )}
        </div>

        {/* Bottom-right: mic off indicator */}
        {isMuted && (
          <div className="absolute bottom-3 right-3 w-7 h-7 rounded-full bg-[#ea4335] flex items-center justify-center shadow">
            <MicOff className="w-3.5 h-3.5 text-white" />
          </div>
        )}

        {/* Presenting badge */}
        {isPresenting && (
          <div className="absolute top-3 left-3 bg-[#1a73e8] text-white text-xs font-semibold px-2.5 py-1 rounded-full shadow">
            Presenting
          </div>
        )}
      </div>
    )
  }
)

VideoTile.displayName = "VideoTile"

function gridClass(count: number): string {
  if (count === 1) return "grid-cols-1 grid-rows-1"
  if (count === 2) return "grid-cols-2 grid-rows-1"
  if (count === 3) return "grid-cols-3 grid-rows-1"
  if (count === 4) return "grid-cols-2 grid-rows-2"
  if (count <= 6) return "grid-cols-3 grid-rows-2"
  if (count <= 9) return "grid-cols-3 grid-rows-3"
  return "grid-cols-4 grid-rows-3"
}

function ScreenSharePanel({ stream, track }: { stream?: MediaStream | null; track?: any }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const agoraRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream
      videoRef.current.play().catch(() => {})
    }
  }, [stream])

  useEffect(() => {
    const container = agoraRef.current
    if (!container || !track) return
    try { track.stop() } catch {}
    track.play(container)
    return () => { try { track.stop() } catch {} }
  }, [track])

  return (
    <div className="relative w-full h-full rounded-2xl overflow-hidden bg-black">
      <div
        ref={agoraRef}
        className="w-full h-full"
        style={{ display: track ? 'block' : 'none' }}
      />
      {!track && stream && (
        <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-contain" />
      )}
      <div className="absolute top-3 left-3 flex items-center gap-2 bg-[#1a73e8] text-white text-xs font-semibold px-3 py-1.5 rounded-full shadow">
        <Monitor className="w-3.5 h-3.5" />
        Partage d'ecran
      </div>
    </div>
  )
}

export function VideoGrid({
  role,
  participants = [],
  screenShareStream,
  screenShareTrack,
  isScreenSharing,
  localVideoStream,
  isVideoOn,
  hasCamera,
  cameraError,
  localUserName = "You",
  localProfilePicture,
}: VideoGridProps) {
  const localTile = {
    id: "local",
    name: localUserName,
    isMuted: false,
    isVideoOn: !!isVideoOn,
    isPresenting: false,
    hasHandRaised: false,
    profilePicture: localProfilePicture,
  }

  const allTiles = [localTile, ...participants]
  const count = allTiles.length

  const hasScreenShare = isScreenSharing && (screenShareStream || screenShareTrack)

  // Google Meet layout: screen share ~65% left + scrollable participant strip right
  if (hasScreenShare) {
    return (
      <div className="w-full h-full bg-[#111] flex gap-2 p-3">
        {/* Main screen share area — 65% width */}
        <div className="h-full" style={{ width: '65%', flexShrink: 0 }}>
          <ScreenSharePanel stream={screenShareStream} track={screenShareTrack} />
        </div>

        {/* Participant strip — remaining 35%, scrollable, handles 60+ students */}
        <div className="flex-1 min-w-0 h-full flex flex-col gap-2 overflow-y-auto pr-1">
          {/* Local tile */}
          <div className="relative w-full flex-shrink-0" style={{ paddingBottom: '56.25%' }}>
            <div className="absolute inset-0">
              <VideoTile
                name={localTile.name}
                isMuted={localTile.isMuted}
                isVideoOn={localTile.isVideoOn}
                profilePicture={localTile.profilePicture}
                isSelf
                videoStream={localVideoStream}
              />
            </div>
          </div>
          {/* Remote participant tiles */}
          {participants.map((p) => (
            <div key={p.id} className="relative w-full flex-shrink-0" style={{ paddingBottom: '56.25%' }}>
              <div className="absolute inset-0">
                <VideoTile
                  name={p.name}
                  isMuted={p.isMuted}
                  isVideoOn={p.isVideoOn}
                  isPresenting={p.isPresenting}
                  hasHandRaised={p.hasHandRaised}
                  profilePicture={p.profilePicture}
                  agoraVideoTrack={p.videoTrack}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (count === 0) {
    return (
      <div className="w-full h-full bg-[#111] flex items-center justify-center">
        <div className="text-center">
          <div className="w-24 h-24 rounded-full bg-[#2a2a2a] flex items-center justify-center mx-auto mb-4">
            <User className="w-12 h-12 text-white/40" />
          </div>
          <p className="text-white/50 text-sm">Waiting for participants...</p>
        </div>
      </div>
    )
  }

  if (count === 1) {
    return (
      <div className="w-full h-full bg-[#111] flex items-center justify-center p-4">
        <div className="w-full max-w-3xl">
          <div className="relative w-full" style={{ paddingBottom: '56.25%' }}>
            <div className="absolute inset-0">
              <VideoTile
                name={localTile.name}
                isMuted={localTile.isMuted}
                isVideoOn={localTile.isVideoOn}
                profilePicture={localTile.profilePicture}
                isSelf
                videoStream={localVideoStream}
              />
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (count === 2) {
    return (
      <div className="w-full h-full bg-[#111] flex items-center justify-center gap-3 p-4">
        <div className="flex-1 min-w-0">
          <div className="relative w-full" style={{ paddingBottom: '56.25%' }}>
            <div className="absolute inset-0">
              <VideoTile
                name={localTile.name}
                isMuted={localTile.isMuted}
                isVideoOn={localTile.isVideoOn}
                profilePicture={localTile.profilePicture}
                isSelf
                videoStream={localVideoStream}
              />
            </div>
          </div>
        </div>
        <div className="flex-1 min-w-0">
          <div className="relative w-full" style={{ paddingBottom: '56.25%' }}>
            <div className="absolute inset-0">
              <VideoTile
                name={participants[0].name}
                isMuted={participants[0].isMuted}
                isVideoOn={participants[0].isVideoOn}
                isPresenting={participants[0].isPresenting}
                hasHandRaised={participants[0].hasHandRaised}
                profilePicture={participants[0].profilePicture}
                agoraVideoTrack={participants[0].videoTrack}
              />
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="w-full h-full bg-[#111] p-3 flex items-center justify-center">
      <div className={cn("grid gap-3 w-full", gridClass(count))} style={{ maxHeight: '100%' }}>
        <div className="relative w-full" style={{ paddingBottom: '56.25%' }}>
          <div className="absolute inset-0">
            <VideoTile
              name={localTile.name}
              isMuted={localTile.isMuted}
              isVideoOn={localTile.isVideoOn}
              profilePicture={localTile.profilePicture}
              isSelf
              videoStream={localVideoStream}
            />
          </div>
        </div>
        {participants.map((p) => (
          <div key={p.id} className="relative w-full" style={{ paddingBottom: '56.25%' }}>
            <div className="absolute inset-0">
              <VideoTile
                name={p.name}
                isMuted={p.isMuted}
                isVideoOn={p.isVideoOn}
                isPresenting={p.isPresenting}
                hasHandRaised={p.hasHandRaised}
                profilePicture={p.profilePicture}
                agoraVideoTrack={p.videoTrack}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
