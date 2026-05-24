"use client"

import { useState, useEffect, useRef } from "react"
import { ScrollArea } from "@/components/ui/scroll-area"
import { X, Send } from "lucide-react"

interface ChatMessage {
  id: string
  senderId: string
  senderName: string
  message: string
  timestamp: Date
  isSystemMessage?: boolean
  senderProfilePicture?: string
}

interface ChatPanelProps {
  onClose: () => void
  messages?: ChatMessage[]
  currentUserId?: string
  onSendMessage?: (message: string) => void
  isConnected?: boolean
}

export function ChatPanel({ 
  onClose, 
  messages = [], 
  currentUserId,
  onSendMessage,
  isConnected = false
}: ChatPanelProps) {
  const [message, setMessage] = useState("")
  const scrollAreaRef = useRef<HTMLDivElement>(null)

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTop = scrollAreaRef.current.scrollHeight
    }
  }, [messages])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (message.trim() && onSendMessage) {
      onSendMessage(message.trim())
      setMessage("")
    }
  }

  const formatTime = (timestamp: Date | string | number) => {
    const date = new Date(timestamp)
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  }

  return (
    <div className="w-full h-full bg-[#2d2d2d] flex flex-col">
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 shrink-0">
        <div className="flex items-center gap-2">
          <h2 className="font-semibold text-white text-sm">In-call messages</h2>
          {!isConnected && (
            <div className="w-2 h-2 bg-red-500 rounded-full" title="Disconnected" />
          )}
        </div>
        <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-full text-white/60 hover:text-white hover:bg-white/10 transition-colors">
          <X className="w-4 h-4" />
        </button>
      </div>

      <ScrollArea className="flex-1 px-3 py-5" ref={scrollAreaRef}>
        <div className="space-y-3">
          {messages.length > 0 ? (
            messages.map((msg) => (
              <div key={msg.id} className={`flex gap-2.5 ${msg.senderId === currentUserId ? 'flex-row-reverse' : ''}`}>
                <div className="flex-shrink-0 self-end">
                  {msg.senderProfilePicture ? (
                    <img
                      src={msg.senderProfilePicture}
                      alt={msg.senderName}
                      className="w-7 h-7 rounded-full object-cover"
                    />
                  ) : (
                    <div className="w-7 h-7 rounded-full bg-[#1a73e8] flex items-center justify-center">
                      <span className="text-[11px] font-semibold text-white">
                        {msg.senderName.charAt(0).toUpperCase()}
                      </span>
                    </div>
                  )}
                </div>
                <div className={`max-w-[75%] ${msg.senderId === currentUserId ? 'items-end' : 'items-start'} flex flex-col gap-0.5`}>
                  {msg.senderId !== currentUserId && (
                    <span className="text-[11px] text-white/50 px-1">{msg.senderName}</span>
                  )}
                  <div className={`px-3 py-2 rounded-2xl text-sm leading-relaxed ${
                    msg.isSystemMessage
                      ? 'bg-white/8 text-white/50 italic text-xs rounded-lg'
                      : msg.senderId === currentUserId
                        ? 'bg-[#1a73e8] text-white rounded-br-sm'
                        : 'bg-[#3c3c3c] text-white rounded-bl-sm'
                  }`}>
                    {msg.message}
                  </div>
                  <span className="text-[10px] text-white/30 px-1">{formatTime(msg.timestamp)}</span>
                </div>
              </div>
            ))
          ) : (
            <div className="text-center py-12">
              <p className="text-white/40 text-xs">
                {isConnected ? "No messages yet" : "Connecting to chat..."}
              </p>
            </div>
          )}
        </div>
      </ScrollArea>

      <div className="px-3 py-3 border-t border-white/10 shrink-0">
        <form onSubmit={handleSubmit} className="flex gap-2 items-center">
          <input
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={isConnected ? "Send a message..." : "Connecting..."}
            className="flex-1 bg-[#3c3c3c] border-0 rounded-full px-4 py-2 text-sm text-white placeholder:text-white/40 outline-none focus:ring-1 focus:ring-white/20"
            disabled={!isConnected}
          />
          <button
            type="submit"
            disabled={!isConnected || !message.trim()}
            className="w-9 h-9 rounded-full bg-[#1a73e8] flex items-center justify-center text-white disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[#1557b0] transition-colors shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  )
}
