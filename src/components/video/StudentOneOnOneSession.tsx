"use client"

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/hooks/useAuth'
import { VideoGrid } from '@/components/video-grid'
import { ChatPanel } from '@/components/chat-panel'
import { apiClient } from '@/lib/api-client'
import { Mic, MicOff, Video, VideoOff, PhoneOff, MessageSquare, MonitorUp } from 'lucide-react'
import { cn } from '@/lib/utils'

interface OneOnOneSessionProps {
  contactId?: string
  contactName?: string
  sessionId?: string
  onEndCall: () => void
}

interface Participant {
  id: string
  name: string
  isMuted: boolean
  isVideoOn: boolean
  isPresenting: boolean
  hasHandRaised: boolean
  profilePicture?: string
}

interface ChatMessage {
  id: string
  senderId: string
  senderName: string
  message: string
  timestamp: Date
}

export function StudentOneOnOneSession({
  contactId,
  contactName,
  sessionId,
  onEndCall
}: OneOnOneSessionProps) {
  const { user } = useAuth()
  const channelName = sessionId || contactId || 'default'

  const [participants] = useState<Participant[]>([])
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [isChatOpen, setIsChatOpen] = useState(false)
  const [isMicOn, setIsMicOn] = useState(false)
  const [isVideoOn, setIsVideoOn] = useState(false)
  const [isScreenSharing, setIsScreenSharing] = useState(false)

  // Handle send message
  const handleSendMessage = async (message: string) => {
    const newMessage: ChatMessage = {
      id: Date.now().toString(),
      senderId: user?.id || '',
      senderName: `${user?.firstName || ''} ${user?.lastName || ''}`.trim() || 'You',
      message,
      timestamp: new Date()
    }
    setMessages(prev => [...prev, newMessage])
  }

  return (
    <div className="fixed inset-0 bg-[hsl(var(--background))] z-50 flex flex-col overflow-hidden">
      {/* Professional Header */}
      <div className="bg-[hsl(var(--background))]/90 backdrop-blur-lg border-b border-white/10 p-4 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-blue-700 rounded-full flex items-center justify-center shadow-lg shadow-blue-500/25">
            <span className="text-lg font-bold text-white">{(contactName || 'U')[0]}</span>
          </div>
          <div>
            <h2 className="text-xl font-bold text-white">Call with {contactName || 'Unknown'}</h2>
            <p className="text-sm text-green-400 flex items-center gap-1">
              <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
              Connected
            </p>
          </div>
        </div>
      </div>

      {/* Video Area */}
      <div className="flex-1 flex overflow-hidden">
        <div className="flex-1 flex flex-col">
          <VideoGrid
            role="student"
            participants={participants}
            isScreenSharing={isScreenSharing}
            isVideoOn={isVideoOn}
          />

          {/* Professional Control Bar */}
          <div className="bg-[hsl(var(--background))]/80 backdrop-blur-lg border-t border-white/10 p-6">
            <div className="max-w-4xl mx-auto flex items-center justify-center gap-6">
              {/* Mic Button */}
              <div className="relative">
                <button
                  onClick={() => setIsMicOn(!isMicOn)}
                  className={cn(
                    "w-14 h-14 rounded-full flex items-center justify-center transition-all duration-300 hover:scale-110 hover:shadow-lg",
                    isMicOn 
                      ? "bg-green-600 hover:bg-green-700 shadow-green-500/25 shadow-lg" 
                      : "bg-red-600 hover:bg-red-700 shadow-red-500/25 shadow-lg"
                  )}
                >
                  {isMicOn ? <Mic className="w-6 h-6 text-white" /> : <MicOff className="w-6 h-6 text-white" />}
                </button>
              </div>

              {/* Video Button */}
              <div className="relative">
                <button
                  onClick={() => setIsVideoOn(!isVideoOn)}
                  className={cn(
                    "w-14 h-14 rounded-full flex items-center justify-center transition-all duration-300 hover:scale-110 hover:shadow-lg",
                    isVideoOn 
                      ? "bg-green-600 hover:bg-green-700 shadow-green-500/25 shadow-lg" 
                      : "bg-red-600 hover:bg-red-700 shadow-red-500/25 shadow-lg"
                  )}
                >
                  {isVideoOn ? <Video className="w-6 h-6 text-white" /> : <VideoOff className="w-6 h-6 text-white" />}
                </button>
              </div>

              {/* Screen Share */}
              <button
                onClick={() => setIsScreenSharing(!isScreenSharing)}
                className={cn(
                  "w-14 h-14 rounded-full flex items-center justify-center transition-all duration-300 hover:scale-110 hover:shadow-lg backdrop-blur-sm",
                  isScreenSharing 
                    ? "bg-blue-600 hover:bg-blue-700 shadow-blue-500/25 shadow-lg" 
                    : "bg-white/10 hover:bg-white/20 border border-white/20"
                )}
              >
                <MonitorUp className="w-6 h-6 text-white" />
              </button>

              {/* Chat */}
              <button
                onClick={() => setIsChatOpen(!isChatOpen)}
                className={cn(
                  "w-14 h-14 rounded-full flex items-center justify-center transition-all duration-300 hover:scale-110 hover:shadow-lg backdrop-blur-sm relative",
                  isChatOpen 
                    ? "bg-black hover:bg-black/80 border border-white/30 shadow-lg" 
                    : "bg-white/10 hover:bg-white/20 border border-white/20"
                )}
              >
                <MessageSquare className="w-6 h-6 text-white" />
                {messages.length > 0 && (
                  <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs w-5 h-5 rounded-full flex items-center justify-center font-bold">
                    {messages.length}
                  </span>
                )}
              </button>

              {/* End Call */}
              <button
                onClick={onEndCall}
                className="w-14 h-14 rounded-full bg-red-600 hover:bg-red-700 flex items-center justify-center transition-all duration-300 hover:scale-110 shadow-red-500/25 shadow-lg"
              >
                <PhoneOff className="w-6 h-6 text-white" />
              </button>
            </div>
          </div>
        </div>

        {isChatOpen && (
          <div className="w-80 bg-[hsl(var(--background))]/90 backdrop-blur-lg border-l border-white/10">
            <ChatPanel
              messages={messages}
              currentUserId={user?.id}
              onSendMessage={handleSendMessage}
              onClose={() => setIsChatOpen(false)}
            />
          </div>
        )}
      </div>
    </div>
  )
}
