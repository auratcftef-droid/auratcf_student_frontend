"use client"

import { Mic, MicOff, Video, VideoOff, PhoneOff, MessageSquare, Hand, MonitorUp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface CallControlsProps {
  isMicOn: boolean
  isVideoOn: boolean
  hasHandRaised?: boolean
  isConnected: boolean
  isConnecting: boolean
  onToggleMic: () => void
  onToggleVideo: () => void
  onToggleChat?: () => void
  onRaiseHand?: () => void
  onToggleScreenShare?: () => void
  onEndCall: () => void
}

export function CallControls({
  isMicOn,
  isVideoOn,
  hasHandRaised,
  isConnected,
  isConnecting,
  onToggleMic,
  onToggleVideo,
  onToggleChat,
  onRaiseHand,
  onToggleScreenShare,
  onEndCall
}: CallControlsProps) {
  return (
    <div className="flex items-center justify-center gap-3 p-4 bg-gray-900">
      <Button
        variant="ghost"
        size="icon"
        onClick={onToggleMic}
        disabled={isConnecting}
        className={cn(
          "w-12 h-12 rounded-full",
          isMicOn ? "bg-gray-700 hover:bg-gray-600" : "bg-red-600 hover:bg-red-700"
        )}
      >
        {isMicOn ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
      </Button>

      <Button
        variant="ghost"
        size="icon"
        onClick={onToggleVideo}
        disabled={isConnecting}
        className={cn(
          "w-12 h-12 rounded-full",
          isVideoOn ? "bg-gray-700 hover:bg-gray-600" : "bg-red-600 hover:bg-red-700"
        )}
      >
        {isVideoOn ? <Video className="w-5 h-5" /> : <VideoOff className="w-5 h-5" />}
      </Button>

      {onToggleScreenShare && (
        <Button
          variant="ghost"
          size="icon"
          onClick={onToggleScreenShare}
          disabled={isConnecting}
          className="w-12 h-12 rounded-full bg-gray-700 hover:bg-gray-600"
        >
          <MonitorUp className="w-5 h-5" />
        </Button>
      )}

      {onToggleChat && (
        <Button
          variant="ghost"
          size="icon"
          onClick={onToggleChat}
          className="w-12 h-12 rounded-full bg-gray-700 hover:bg-gray-600"
        >
          <MessageSquare className="w-5 h-5" />
        </Button>
      )}

      {onRaiseHand && (
        <Button
          variant="ghost"
          size="icon"
          onClick={onRaiseHand}
          className={cn(
            "w-12 h-12 rounded-full",
            hasHandRaised ? "bg-blue-600 hover:bg-blue-700" : "bg-gray-700 hover:bg-gray-600"
          )}
        >
          <Hand className={cn("w-5 h-5", hasHandRaised && "animate-pulse")} />
        </Button>
      )}

      <Button
        variant="ghost"
        size="icon"
        onClick={onEndCall}
        className="w-12 h-12 rounded-full bg-red-600 hover:bg-red-700"
      >
        <PhoneOff className="w-5 h-5" />
      </Button>
    </div>
  )
}
