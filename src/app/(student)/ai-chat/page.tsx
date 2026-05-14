"use client"

import { useState, useEffect, useRef, useMemo, useCallback } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { useAuth } from "@/hooks/useAuth"
import { useLang } from "@/components/language-provider"
import { useApi } from "@/hooks/useApi"
import apiClient from "@/lib/api-client"
import { toast } from "sonner"
import { motion, AnimatePresence } from "framer-motion"
import { Send, Search, History, Plus, Trash2, Mic } from "lucide-react"
import Image from "next/image"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { getComprehensiveProfilePictureUrl } from "@/lib/utils/profilePicture"
import { getBackendUrl, getBackendOrigin, getSocketUrl } from '@/lib/utils/backendUrl'

interface ChatMessage {
  id?: string
  role: 'user' | 'assistant'
  content: string
  timestamp?: string
  chatId?: string
}

interface Conversation {
  id: string
  title: string
  lastMessage: string
  lastMessageRole: 'user' | 'assistant'
  timestamp: string
  createdAt?: string
  updatedAt?: string
}

export default function AIChatPage() {
  const { user, isAuthenticated, loading: authLoading } = useAuth()
  const { lang } = useLang()
  const router = useRouter()
  const searchParams = useSearchParams()
  const t = (fr: string, en: string) => (lang === "fr" ? fr : en)

  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [currentMessage, setCurrentMessage] = useState("")
  const [loading, setLoading] = useState(false)
  const [isTyping, setIsTyping] = useState(false)
  const [currentChatId, setCurrentChatId] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState("")
  const [questionBankContext, setQuestionBankContext] = useState<any[]>([])
  const [questionBankLoading, setQuestionBankLoading] = useState(false)
  const [showMobileMenu, setShowMobileMenu] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowMobileMenu(false)
      }
    }

    if (showMobileMenu) {
      document.addEventListener('mousedown', handleClickOutside)
      return () => document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [showMobileMenu])
  
  // SWR for fast data fetching
  const { data: apiStatusRes } = useApi<{
    modelName?: string; hasApiKeys?: boolean; availableKeys?: number; totalKeys?: number;
    status?: string; apiTest?: any; usageStatus?: any[];
  }>('/ai-chat/api-status')
  
  const { data: historyRes, mutate: revalidateHistory, isLoading: historyLoading } = useApi('/ai-chat/history?limit=20')

  const apiStatus = apiStatusRes || null

  const conversations = useMemo<Conversation[]>(() => {
    if (!historyRes) return []
    // useApi returns full response: { success, data, message }
    const historyData = Array.isArray(historyRes)
      ? historyRes
      : Array.isArray((historyRes as any)?.data)
        ? (historyRes as any).data
        : (historyRes as any)?.conversations || []

    return historyData.map((conv: any) => {
      const messages = conv.messages || []
      const lastMsg = messages[messages.length - 1]
      const lastMessage = lastMsg?.content || conv.title || ''
      const lastMessageRole = lastMsg?.role || 'assistant'

      return {
        id: conv.id || conv.chatId || '',
        title: conv.title || lastMessage.substring(0, 50) || t("Nouvelle conversation", "New conversation"),
        lastMessage: lastMessage,
        lastMessageRole: lastMessageRole as 'user' | 'assistant',
        timestamp: conv.updatedAt || conv.createdAt || new Date().toISOString(),
        createdAt: conv.createdAt,
        updatedAt: conv.updatedAt
      }
    })
  }, [historyRes, lang])

  const messagesEndRef = useRef<HTMLDivElement>(null)
  const chatContainerRef = useRef<HTMLDivElement>(null)
  const initializedRef = useRef(false)

  // Scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isTyping])

  // Helper for profile picture URL
  const getProfileImageUrl = useCallback((userData: any) => {
    const profileImage = userData?.profileImage || userData?.profilePicture || ''
    if (profileImage && profileImage.trim() !== '') {
      if (profileImage.startsWith('http://') || profileImage.startsWith('https://')) {
        return profileImage
      }
      const backendUrl = process.env.NEXT_PUBLIC_API_URL?.replace('/api', '') || getSocketUrl()
      return `${backendUrl}${profileImage.startsWith('/') ? '' : '/'}${profileImage}`
    }
    return getComprehensiveProfilePictureUrl(userData?.email || '', '')
  }, [])

  // Load conversation messages
  const loadConversation = async (chatId: string) => {
    try {
      setLoading(true)
      const response = await apiClient.get(`/ai-chat/session/${chatId}`)
      
      if (response.success && response.data) {
        const chatData = response.data as any
        const chatMessages = chatData.messages || []
        
        const transformedMessages: ChatMessage[] = chatMessages.map((msg: any) => {
          let role: 'user' | 'assistant' = 'assistant'
          if (msg.role === 'USER' || msg.role === 'user' || msg.sender === 'user') {
            role = 'user'
          }
          
          return {
            id: msg.id,
            role,
            content: msg.content || msg.message || '',
            timestamp: msg.timestamp || msg.createdAt,
            chatId: chatId
          }
        })
        
        setMessages(transformedMessages)
        setCurrentChatId(chatId)
        router.replace(`/ai-chat?chatId=${chatId}`, { scroll: false })
      }
    } catch (error: any) {
      console.error('Error loading conversation:', error)
      toast.error(t("Erreur lors du chargement", "Error loading"))
    } finally {
      setLoading(false)
    }
  }

  // Load first/URL conversation
  useEffect(() => {
    if (!isAuthenticated || initializedRef.current || conversations.length === 0) return
    
    initializedRef.current = true
    const chatIdFromUrl = searchParams.get('chatId')
    
    if (chatIdFromUrl) {
      const exists = conversations.some(c => c.id === chatIdFromUrl)
      if (exists) loadConversation(chatIdFromUrl)
    } else if (!currentChatId) {
      const mostRecent = [...conversations].sort((a, b) => 
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      )[0]
      if (mostRecent) loadConversation(mostRecent.id)
    }
  }, [conversations, isAuthenticated, searchParams])

  // Prefetch context
  useEffect(() => {
    const prefetchContext = async () => {
      if (!isAuthenticated) return
      try {
        setQuestionBankLoading(true)
        const res = await apiClient.get('/ai/assistant/context', { limit: 10 })
        if (res.success && res.data) {
          setQuestionBankContext(Array.isArray(res.data) ? res.data : (res.data as any)?.data || [])
        }
      } catch (e) {
        console.log('Prefetch failed')
      } finally {
        setQuestionBankLoading(false)
      }
    }
    prefetchContext()
  }, [isAuthenticated])

  // Send message
  const sendMessage = async () => {
    if (!currentMessage.trim() || loading || isTyping) return

    const messageToSend = currentMessage.trim()
    const userMessage: ChatMessage = {
      role: 'user',
      content: messageToSend,
      timestamp: new Date().toISOString()
    }

    setMessages(prev => [...prev, userMessage])
    setCurrentMessage("")
    setIsTyping(true)
    setLoading(true)

    const aiMessageId = `ai-${Date.now()}`
    const placeholder: ChatMessage = {
      id: aiMessageId,
      role: 'assistant',
      content: '',
      timestamp: new Date().toISOString(),
      chatId: currentChatId || undefined
    }
    setMessages(prev => [...prev, placeholder])

    try {
      let fullResponse = ''
      setLoading(true) // Start send button spinner
      
      await apiClient.streamMessage({
        message: messageToSend,
        chatId: currentChatId || undefined,
        context: {
          userLevel: (user as any)?.currentLevel || 'BASIC',
          language: lang || 'fr',
          previousMessages: messages.slice(-5).map(m => ({ role: m.role, content: m.content })),
          questionBank: questionBankContext,
          skipGreeting: messages.length > 0 || (messages.length === 0 && currentChatId !== null)
        },
        onToken: (token) => {
          if (fullResponse === '') {
            setLoading(false) // First token! Stop the spinner
          }
          fullResponse += token
          setMessages(prev => prev.map(msg => 
            msg.id === aiMessageId ? { ...msg, content: fullResponse } : msg
          ))
        },
        onComplete: (returnedChatId) => {
          setIsTyping(false)
          setLoading(false)
          if (returnedChatId && returnedChatId !== currentChatId) {
            setCurrentChatId(returnedChatId)
            router.replace(`/ai-chat?chatId=${returnedChatId}`, { scroll: false })
          }
          revalidateHistory()
        },
        onError: (err) => {
          console.error('Stream error:', err)
          toast.error(t("Erreur de génération", "Generation error"))
          setIsTyping(false)
          setLoading(false)
          setMessages(prev => prev.filter(msg => msg.id !== aiMessageId || msg.content !== ''))
        }
      })
    } catch (error) {
      console.error('Send error:', error)
      setIsTyping(false)
      setLoading(false)
      setMessages(prev => prev.filter(msg => msg.id !== aiMessageId))
    }
  }

  const startNewChat = () => {
    setMessages([])
    setCurrentChatId(null)
    setCurrentMessage("")
    router.replace('/ai-chat', { scroll: false })
  }

  const formatTimestamp = (ts: string) => {
    const date = new Date(ts)
    const diff = Date.now() - date.getTime()
    const mins = Math.floor(diff / 60000)
    if (mins < 60) return `${mins}m ${t("ago", "ago")}`
    const hours = Math.floor(diff / 3600000)
    if (hours < 24) return `${hours}h ${t("ago", "ago")}`
    return date.toLocaleDateString(lang === "fr" ? "fr-FR" : "en-US", { day: 'numeric', month: 'short' })
  }

  const filteredConversations = conversations.filter(conv =>
    conv.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    conv.lastMessage.toLowerCase().includes(searchQuery.toLowerCase())
  )

  if (!authLoading && !isAuthenticated) {
    router.push('/connexion')
    return null
  }

  return (
    <div className="relative flex h-screen min-h-screen w-full flex-col bg-background-light dark:bg-background-dark overflow-hidden">
      <style jsx global>{`
        .glassmorphism {
          background: rgba(255, 255, 255, 0.25);
          backdrop-filter: blur(10px);
          border: 1px solid rgba(255, 255, 255, 0.18);
        }
        .dark .glassmorphism {
          background: rgba(15, 35, 22, 0.25);
          backdrop-filter: blur(10px);
          border: 1px solid rgba(15, 35, 22, 0.18);
        }
        .no-outline, .no-outline:focus, .no-outline:active, .no-outline:focus-visible {
          outline: none !important;
          box-shadow: none !important;
          border: none !important;
        }
        .chat-background {
          background-color: #efeae2;
          background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='100%25' height='100%25'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.65' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.08'/%3E%3C/svg%3E");
          background-repeat: repeat;
          background-size: 256px 256px;
          opacity: 0.6;
          position: absolute;
          inset: 0;
          z-index: 0;
          pointer-events: none;
        }
        .dark .chat-background {
          background-color: #0f1419;
          background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='100%25' height='100%25'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.65' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.06'/%3E%3C/svg%3E");
          opacity: 0.4;
        }
      `}</style>
      
      <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />

      <div className="flex flex-col md:flex-row h-full w-full p-2 md:p-4 gap-2 md:gap-4">
        {/* Sidebar - Desktop always visible, Mobile hidden */}
        <aside className="flex flex-col w-full md:max-w-xs h-full rounded-xl glassmorphism hidden md:flex">
          <div className="flex flex-col h-full p-4 gap-6">
            <div className="flex items-center gap-3">
              {user && (
                <>
                  <Avatar className="size-12 shrink-0 border-2 border-[#2ECC71]/30">
                    <AvatarImage src={getProfileImageUrl(user)} alt="User" />
                    <AvatarFallback className="bg-emerald-500 text-black font-bold">
                      {user.firstName?.[0] || user.email?.[0] || 'U'}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex flex-col min-w-0 flex-1">
                    <h1 className="text-[#111111] dark:text-white text-base font-medium truncate">
                      {user.firstName ? `${user.firstName} ${user.lastName || ''}` : user.email?.split('@')[0]}
                    </h1>
                    <p className="text-[#5f8c6e] dark:text-gray-400 text-sm truncate">{user.email}</p>
                  </div>
                </>
              )}
            </div>

            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#5f8c6e]" />
              <Input
                className="pl-10 rounded-full border-none glassmorphism bg-transparent focus-visible:ring-1 focus-visible:ring-emerald-500"
                placeholder={t("Rechercher...", "Search...")}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <div className="flex items-center gap-2 px-2 text-[#111111] dark:text-white font-medium text-sm">
              <History className="w-4 h-4" /> {t("Historique", "History")}
            </div>

            <div className="flex-1 overflow-y-auto pr-1 space-y-2">
              {historyLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="h-16 rounded-lg glassmorphism animate-pulse" />
                ))
              ) : filteredConversations.length === 0 ? (
                <div className="text-center py-8 text-sm text-[#5f8c6e]">{t("Pas de conversations", "No conversations")}</div>
              ) : (
                filteredConversations.map((conv) => (
                  <div
                    key={conv.id}
                    onClick={() => loadConversation(conv.id)}
                    className={`p-3 rounded-lg glassmorphism cursor-pointer transition-all hover:bg-emerald-500/10 group relative ${
                      currentChatId === conv.id ? 'bg-emerald-500/20 border-emerald-500/30' : ''
                    }`}
                  >
                    <div className="flex justify-between items-start mb-1">
                      <h3 className="text-sm font-medium truncate pr-6 text-[#111111] dark:text-white">{conv.title}</h3>
                      <span className="text-[10px] text-[#5f8c6e]">{formatTimestamp(conv.timestamp)}</span>
                    </div>
                    <p className="text-xs text-[#5f8c6e] truncate">
                      {conv.lastMessageRole === 'assistant' ? 'AI: ' : 'You: '}{conv.lastMessage}
                    </p>
                    <button
                      onClick={async (e) => {
                        e.stopPropagation()
                        if (confirm(t("Supprimer?", "Delete?"))) {
                          const res = await apiClient.delete(`/ai-chat/session/${conv.id}`)
                          if (res.success) {
                            revalidateHistory()
                            if (currentChatId === conv.id) startNewChat()
                          }
                        }
                      }}
                      className="absolute right-2 bottom-2 p-1 text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </aside>

        {/* Main Chat */}
        <main className="flex-1 flex flex-col h-full rounded-xl glassmorphism overflow-hidden">
          <header className="p-4 border-b border-black/10 dark:border-white/10 flex justify-between items-center bg-white/5 relative">
            <div className="flex items-center gap-3">
              <div className="relative w-10 h-10 rounded-full overflow-hidden border-2 border-emerald-500/30">
                <Image
                  src="https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100&h=100&fit=crop"
                  alt="Aura AI"
                  fill
                  className="object-cover"
                />
              </div>
              <div>
                <h2 className="font-bold text-[#111111] dark:text-white">Aura <span className="text-emerald-500">AI</span></h2>
                <div className="flex items-center gap-1.5">
                  <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="text-[10px] text-[#5f8c6e] uppercase tracking-wider font-semibold">Online</span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                onClick={() => setShowMobileMenu(!showMobileMenu)}
                size="sm"
                className="md:hidden rounded-full bg-emerald-500 hover:bg-emerald-600 text-black p-2"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </Button>
              <Button onClick={startNewChat} size="sm" className="hidden md:block rounded-full bg-emerald-500 hover:bg-emerald-600 text-black px-4">
                <Plus className="w-4 h-4 mr-1" /> {t("Nouveau", "New")}
              </Button>
            </div>
          </header>

          {/* Mobile Dropdown Menu */}
          {showMobileMenu && (
            <div ref={dropdownRef} className="md:hidden absolute top-full right-0 w-80 max-w-[90vw] bg-white dark:bg-[#1e2d24] rounded-b-xl shadow-2xl border border-emerald-500/20 z-[100] p-4 mt-1">
              <Button
                onClick={() => {
                  startNewChat()
                  setShowMobileMenu(false)
                }}
                size="sm"
                className="w-full rounded-full bg-emerald-500 hover:bg-emerald-600 text-black px-4 mb-4"
              >
                <Plus className="w-4 h-4 mr-1" /> {t("Nouveau", "New")}
              </Button>
              <div className="relative mb-4">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#5f8c6e]" />
                <Input
                  className="pl-10 rounded-full border-none glassmorphism bg-transparent focus-visible:ring-1 focus-visible:ring-emerald-500"
                  placeholder={t("Rechercher...", "Search...")}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              <div className="flex items-center gap-2 px-2 text-[#111111] dark:text-white font-medium text-sm mb-3">
                <History className="w-4 h-4" /> {t("Historique", "History")}
              </div>
              <div className="max-h-64 overflow-y-auto space-y-2">
                {historyLoading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <div key={i} className="h-16 rounded-lg glassmorphism animate-pulse" />
                  ))
                ) : filteredConversations.length === 0 ? (
                  <div className="text-center py-8 text-sm text-[#5f8c6e]">{t("Pas de conversations", "No conversations")}</div>
                ) : (
                  filteredConversations.map((conv) => (
                    <div
                      key={conv.id}
                      onClick={() => {
                        loadConversation(conv.id)
                        setShowMobileMenu(false)
                      }}
                      className={`p-3 rounded-lg glassmorphism cursor-pointer transition-all hover:bg-emerald-500/10 ${
                        currentChatId === conv.id ? 'bg-emerald-500/20 border-emerald-500/30' : ''
                      }`}
                    >
                      <div className="flex justify-between items-start mb-1">
                        <h3 className="text-sm font-medium truncate pr-6 text-[#111111] dark:text-white">{conv.title}</h3>
                        <span className="text-[10px] text-[#5f8c6e]">{formatTimestamp(conv.timestamp)}</span>
                      </div>
                      <p className="text-xs text-[#5f8c6e] truncate">
                        {conv.lastMessageRole === 'assistant' ? 'AI: ' : 'You: '}{conv.lastMessage}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          <div ref={chatContainerRef} className="flex-1 overflow-y-auto p-4 space-y-4 bg-black/5 dark:bg-emerald-950/20 relative">
            <div className="chat-background" />

            <div className="relative z-10 w-full space-y-4">
              {messages.length === 0 && !loading && (
              <div className="h-full flex flex-col items-center justify-center text-center p-8 opacity-50">
                <div className="w-16 h-16 rounded-full bg-emerald-500/20 flex items-center justify-center mb-4">
                  <Image src="https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100&h=100&fit=crop" alt="AI" width={40} height={40} className="rounded-full" />
                </div>
                <h3 className="font-bold text-lg mb-2">{t("Comment puis-je vous aider aujourd'hui?", "How can I help you today?")}</h3>
                <p className="text-sm max-w-xs">{t("Posez-moi des questions sur le TCF/TEF ou pratiquez votre français.", "Ask me about TCF/TEF or practice your French.")}</p>
              </div>
            )}
            
              <AnimatePresence>
              {messages.filter(msg => msg.role !== 'assistant' || msg.content !== '').map((msg, i) => (
                <motion.div
                  key={msg.id || i}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`flex items-end gap-2 ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}
                >
                  <Avatar className="size-8 shrink-0 border border-emerald-500/20 mb-1">
                    {msg.role === 'user' ? (
                      <>
                        <AvatarImage src={getProfileImageUrl(user)} />
                        <AvatarFallback className="bg-emerald-500 text-[10px] font-bold">
                          {user?.firstName?.[0] || 'U'}
                        </AvatarFallback>
                      </>
                    ) : (
                      <>
                        <AvatarImage src="https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100&h=100&fit=crop" />
                        <AvatarFallback className="bg-emerald-500 text-[10px] font-bold">AI</AvatarFallback>
                      </>
                    )}
                  </Avatar>

                  <div className={`max-w-[75%] md:max-w-[70%] p-3 rounded-2xl shadow-sm ${
                    msg.role === 'user'
                      ? 'bg-emerald-500 text-black rounded-tr-none'
                      : 'bg-white dark:bg-[#1e2d24] text-[#111111] dark:text-white rounded-tl-none border border-emerald-500/10'
                  }`}>
                    <p className="text-sm whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                    {msg.timestamp && (
                      <span className="text-[9px] mt-1 block opacity-50 text-right">
                        {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    )}
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
            
            {isTyping && messages[messages.length - 1]?.content === '' && (
              <div className="flex items-end gap-2">
                <Avatar className="size-8 shrink-0 border border-emerald-500/20 mb-1">
                  <AvatarImage src="https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100&h=100&fit=crop" />
                  <AvatarFallback className="bg-emerald-500 text-[10px] font-bold">AI</AvatarFallback>
                </Avatar>
                <div className="bg-white dark:bg-[#1e2d24] p-3 rounded-2xl rounded-tl-none border border-emerald-500/10 flex gap-1">
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-bounce" />
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-bounce [animation-delay:0.2s]" />
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-bounce [animation-delay:0.4s]" />
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
            </div>
          </div>
          <div className="p-4 bg-white/5 backdrop-blur-md">
            <div className="max-w-4xl mx-auto flex items-center gap-3">
              <div className="flex-1 bg-white/5 dark:bg-black/30 rounded-3xl px-4 py-2.5 flex items-center gap-2 border border-transparent focus-within:bg-white/10 dark:focus-within:bg-black/40 transition-all shadow-inner">
                <Input
                  className="bg-transparent border-none focus-visible:ring-0 p-0 text-sm h-8 no-outline"
                  placeholder={t("Écrire un message...", "Write a message...")}
                  value={currentMessage}
                  onChange={(e) => setCurrentMessage(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && sendMessage()}
                  disabled={loading || isTyping}
                />
              </div>
              <Button
                onClick={sendMessage}
                disabled={loading || isTyping}
                className={`rounded-full size-12 p-0 transition-transform duration-200 active:scale-95 cursor-pointer no-outline ${
                  currentMessage.trim()
                    ? 'bg-[#25D366] hover:bg-[#128C7E] text-white shadow-lg'
                    : 'bg-transparent hover:bg-black/5 dark:hover:bg-white/5 text-[#25D366] dark:text-[#25D366]'
                }`}
              >
                {currentMessage.trim() ? (
                  <Send className="w-5 h-5 ml-1 fill-current" />
                ) : (
                  <Mic className="w-6 h-6" />
                )}
              </Button>
            </div>
          </div>
        </main>
      </div>

      <style jsx global>{`
        .chat-background {
          position: absolute;
          inset: 0;
          background-image: url('/chat-bg.png');
          background-repeat: repeat;
          background-size: 400px;
          opacity: 0.05;
          pointer-events: none;
          z-index: 0;
        }
        .dark .chat-background {
          opacity: 0.03;
          filter: invert(1);
        }
        .no-outline {
          outline: none !important;
          box-shadow: none !important;
        }
        .no-outline:focus {
          outline: none !important;
          box-shadow: none !important;
        }
      `}</style>
    </div>
  )
}
