"use client"

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useAuth } from '@/contexts/AuthContext'
import { useLanguage } from '@/components/language-provider'
import { usePusher } from '@/hooks/usePusher'
import { messageService, Message, Contact } from '@/lib/services/messageService'
import { apiClient } from '@/lib/api-client'
import { toast } from 'sonner'
import EmojiPicker from '@/components/EmojiPicker'
import VoiceRecorder from '@/components/VoiceRecorder'
import { 
  Send, 
  Search, 
  MoreVertical, 
  Phone, 
  Video, 
  Paperclip, 
  Smile, 
  ArrowLeft,
  MessageCircle,
  MessageSquare,
  Store,
  Users,
  Clock,
  Check,
  CheckCheck,
  Reply,
  Trash2,
  Edit3,
  Mic,
  Image,
  File,
  X,
  PhoneOff,
  Info,
  Bell,
  UserCircle,
  Lock,
  ChevronDown,
  Camera,
  Edit,
  Settings,
  Archive,
  GraduationCap,
  BookOpen,
  UsersRound,
  Presentation
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { formatDistanceToNow, format, isSameDay } from 'date-fns'
import { fr, enUS } from 'date-fns/locale'
import { getBackendOrigin } from '@/lib/utils/backendUrl'

export default function StudentMessagesPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { user } = useAuth()
  const { t } = useLanguage()
  
  // Core state
  const [contacts, setContacts] = useState<Contact[]>([])
  const [selectedContact, setSelectedContact] = useState<Contact | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [newMessage, setNewMessage] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isSending, setIsSending] = useState(false)
  const [isTransitioning, setIsTransitioning] = useState(false)
  
  // UI state
  const [showEmojiPicker, setShowEmojiPicker] = useState(false)
  const [isPlaying, setIsPlaying] = useState(false)
  const [isTyping, setIsTyping] = useState(false)
  const [typingTimeout, setTypingTimeout] = useState<NodeJS.Timeout | null>(null)
  const [localTypingUsers, setLocalTypingUsers] = useState<Set<string>>(new Set())
  const [replyingTo, setReplyingTo] = useState<Message | null>(null)
  const [editingMessage, setEditingMessage] = useState<string | null>(null)
  
  // Note: Incoming call notifications are now handled globally by GlobalCallNotification component
  const [contextMenu, setContextMenu] = useState<{
    isOpen: boolean;
    messageId: string;
    position: { x: number; y: number };
    isOwnMessage: boolean;
  }>({
    isOpen: false,
    messageId: '',
    position: { x: 0, y: 0 },
    isOwnMessage: false
  })
  
  // Student-specific tabs: Tous, Étudiants, Tuteurs, Communauté
  type StudentTabType = 'tous' | 'etudiants' | 'tuteurs' | 'communaute'
  const [activeTab, setActiveTab] = useState<StudentTabType>('tous')
  
  // Refs
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const processedContactRef = useRef<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  
  // Pusher integration - Using local typing state to avoid conflicts
  const { 
    isConnected,
    onlineUsers,
    sendTypingIndicator,
    subscribeToPresence,
    pusher 
  } = usePusher()

  // Function to render messages with markdown formatting and clickable links
  const renderMessageWithLinks = useCallback((content: string) => {
    // Enhanced URL regex to catch more URL patterns
    const urlRegex = /(https?:\/\/[^\s<]+|www\.[^\s<]+|[^\s<]+\.[a-z]{2,}[^\s<]*)/gi
    
    // Split content by URLs while preserving them
    const parts = content.split(urlRegex)
    
    return parts.map((part, index) => {
      // Check if this part is a URL
      if (urlRegex.test(part)) {
        let url = part
        // Add protocol if missing
        if (!url.startsWith('http')) {
          url = `https://${url}`
        }
        
        return (
          <a
            key={index}
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-500 hover:text-blue-600 underline font-medium break-all cursor-pointer bg-blue-50 dark:bg-blue-900/20 px-1 py-0.5 rounded border-b-2 border-blue-300 hover:border-blue-500 transition-colors"
            onClick={(e) => {
              e.preventDefault()
              window.open(url, '_blank')
            }}
          >
            {part}
          </a>
        )
      } else {
        // Process markdown formatting for non-URL parts
        let processedContent = part
          // Convert **text** to bold
          .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
          // Convert *text* to italic
          .replace(/\*(.*?)\*/g, '<em>$1</em>')
          // Convert line breaks
          .replace(/\n/g, '<br>')
        
      return (
        <span 
          key={index}
            dangerouslySetInnerHTML={{ __html: processedContent }}
          />
        )
      }
    })
  }, [])

  // Scroll to bottom with smooth animation
  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [])

  // Filter contacts based on active tab and search
  const filteredContacts = useMemo(() => {
    let filtered = contacts

    // Filter by tab
    if (activeTab === 'etudiants') {
      filtered = filtered.filter(contact => contact.role === 'STUDENT')
    } else if (activeTab === 'tuteurs') {
      filtered = filtered.filter(contact => 
        contact.role === 'ADMIN' || 
        contact.role === 'SENIOR_MANAGER' || 
        contact.role === 'JUNIOR_MANAGER'
      )
    } else if (activeTab === 'communaute') {
      filtered = filtered.filter(contact => 
        contact.role === 'ADMIN' || 
        contact.role === 'SENIOR_MANAGER'
      )
    }

    // Filter by search query
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase()
      filtered = filtered.filter(contact => 
        contact.firstName?.toLowerCase().includes(query) ||
        contact.lastName?.toLowerCase().includes(query) ||
        contact.email?.toLowerCase().includes(query)
      )
    }

    return filtered
  }, [contacts, activeTab, searchQuery])

  // Update online status from Pusher - ENHANCED with better debugging
  useEffect(() => {
    if (onlineUsers) {
      console.log('🟢 Online users updated in StudentMessagesPage:', Array.from(onlineUsers))
      setContacts(prevContacts => {
        const updatedContacts = prevContacts.map(contact => {
          // FIXED: Enhanced status check for managers/admins (same as backend logic)
          const isManagerOrAdmin = contact.role === 'ADMIN' || contact.role === 'SENIOR_MANAGER' || contact.role === 'JUNIOR_MANAGER'
          const pusherOnline = onlineUsers.has(contact.id)
          const statusOnline = isManagerOrAdmin
            ? (contact.status === 'ONLINE' || contact.status === 'ACTIVE')
            : (contact.status === 'ONLINE')
          const isOnline = pusherOnline || statusOnline
          
          console.log(`👤 ${contact.firstName} ${contact.lastName} (${contact.id}): ${isOnline ? 'ONLINE' : 'OFFLINE'} - Pusher: ${pusherOnline}, Status: ${contact.status}, Role: ${contact.role}, Manager: ${isManagerOrAdmin}`)
          return {
            ...contact,
            isOnline,
            lastSeen: isOnline ? 'En ligne' : 'Hors ligne'
          }
        })
        console.log('📝 Updated contacts with online status:', updatedContacts.map(c => ({ name: `${c.firstName} ${c.lastName}`, id: c.id, isOnline: c.isOnline, status: c.status })))
        return updatedContacts
      })
      
      // Also update selected contact immediately when online users change
      setSelectedContact(prevSelected => {
        if (!prevSelected) return null
        
        // FIXED: Enhanced status check for managers/admins (same as backend logic)
        const isManagerOrAdmin = prevSelected.role === 'ADMIN' || prevSelected.role === 'SENIOR_MANAGER' || prevSelected.role === 'JUNIOR_MANAGER'
        const pusherOnline = onlineUsers.has(prevSelected.id)
        const statusOnline = isManagerOrAdmin
          ? (prevSelected.status === 'ONLINE' || prevSelected.status === 'ACTIVE')
          : (prevSelected.status === 'ONLINE')
        const isOnline = pusherOnline || statusOnline
        
        console.log(`🎯 HEADER STATUS UPDATE: ${prevSelected.firstName}`)
        console.log(`   - Pusher Online: ${pusherOnline}`)
        console.log(`   - Status: ${prevSelected.status}, Role: ${prevSelected.role}, Manager: ${isManagerOrAdmin}`)
        console.log(`   - Status Online: ${statusOnline}`)
        console.log(`   - Final Result: ${isOnline ? 'ONLINE' : 'OFFLINE'}`)
        console.log(`   - Will show: ${isOnline ? 'En ligne' : 'Hors ligne'}`)
        return {
          ...prevSelected,
          isOnline,
          lastSeen: isOnline ? 'En ligne' : 'Hors ligne'
        }
      })
    } else {
      console.log('❌ No online users data available')
    }
  }, [onlineUsers])

  // Simplified selected contact status update - now handled in onlineUsers effect above

  // Subscribe to presence and private channel for typing indicators
  useEffect(() => {
    if (isConnected && pusher && subscribeToPresence && user?.id) {
      console.log('🟢 Attempting to subscribe to presence channel...')
      subscribeToPresence()
      
      // Subscribe to user's private channel for typing indicators and new messages
      console.log('🟢 Subscribing to private channel for typing indicators:', `private-${user.id}`)
      const privateChannel = pusher.subscribe(`private-${user.id}`)
      
      // Wait for subscription to be authorized before binding events
      privateChannel.bind('pusher:subscription_succeeded', () => {
        console.log('✅ Private channel subscription succeeded, binding events...')
        
        // Listen for new messages from Pusher
        privateChannel.bind('new-message', (data: { message: any }) => {
          console.log('📨 NEW MESSAGE RECEIVED VIA PUSHER:', data.message)
          
          if (data.message && selectedContact && 
              (data.message.senderId === selectedContact.id || data.message.receiverId === selectedContact.id)) {
            const pusherMessage: Message = {
              ...data.message,
              id: data.message.id || `pusher-${Date.now()}`,
              senderId: data.message.senderId,
              receiverId: data.message.receiverId,
              content: data.message.content || '',
              timestamp: data.message.timestamp || data.message.createdAt || new Date().toISOString(),
              createdAt: data.message.createdAt || data.message.timestamp || new Date().toISOString(),
              isRead: data.message.isRead || false,
              read: data.message.read || false,
              delivered: data.message.delivered !== false,
              conversationId: data.message.conversationId || `${data.message.senderId}-${data.message.receiverId}`,
              sender: data.message.sender || {
                id: data.message.senderId,
                firstName: selectedContact.firstName,
                lastName: selectedContact.lastName,
                email: selectedContact.email || '',
                role: selectedContact.role || 'ADMIN'
              },
              receiver: data.message.receiver || {
                id: user.id,
                firstName: user.firstName || '',
                lastName: user.lastName || '',
                email: user.email || '',
                role: user.role || 'STUDENT'
              }
            }
            
            // Prevent duplicates - FIXED: Add to end (bottom) like WhatsApp
            setMessages(prev => {
              const exists = prev.some(m => m.id === pusherMessage.id)
              if (exists) {
                console.log('⚠️ Pusher message already exists, skipping duplicate:', pusherMessage.id)
                return prev
              }
              console.log('✅ Adding Pusher message to UI (bottom):', pusherMessage.id, pusherMessage.content.substring(0, 50))
              
              // Add to end and sort to ensure correct order
              const newMessages = [...prev, pusherMessage]
              return newMessages.sort((a, b) => {
                const timeA = new Date(a.createdAt || a.timestamp || 0).getTime()
                const timeB = new Date(b.createdAt || b.timestamp || 0).getTime()
                return timeA - timeB // Ascending: oldest first, newest last
              })
            })
            
            // Update contact list
            setContacts(prev => {
              const contactIndex = prev.findIndex(c => c.id === selectedContact.id)
              if (contactIndex >= 0) {
                const updated = [...prev]
                updated[contactIndex] = {
                  ...updated[contactIndex],
                  lastMessageTime: pusherMessage.createdAt,
                  lastMessageContent: pusherMessage.content,
                  unreadCount: pusherMessage.senderId === selectedContact.id ? (updated[contactIndex].unreadCount + 1) : 0
                }
                // Move to top
                const [contact] = updated.splice(contactIndex, 1)
                return [contact, ...updated]
              }
              return prev
            })
            
            scrollToBottom()
          }
        })
        
        // Listen for typing indicators from other users
        privateChannel.bind('typing', (data: { senderId: string; isTyping: boolean }) => {
          console.log('👥 TYPING INDICATOR RECEIVED:', {
            senderId: data.senderId,
            isTyping: data.isTyping,
            selectedContactId: selectedContact?.id,
            willShow: selectedContact && data.senderId === selectedContact.id
          })
          
          if (data.isTyping) {
            setLocalTypingUsers(prev => {
              const newSet = new Set(prev)
              newSet.add(data.senderId)
              console.log('✍️ TYPING STARTED - User:', data.senderId, 'Total typing:', newSet.size, 'Set contents:', Array.from(newSet))
              return newSet
            })
          } else {
            setLocalTypingUsers(prev => {
              const newSet = new Set(prev)
              newSet.delete(data.senderId)
              console.log('⌨️ TYPING STOPPED - User:', data.senderId, 'Total typing:', newSet.size)
              return newSet
            })
          }
        })
      })
      
      // Also bind events immediately (in case subscription already succeeded)
      // Listen for new messages
      privateChannel.bind('new-message', (data: { message: any }) => {
        console.log('📨 NEW MESSAGE RECEIVED VIA PUSHER (direct):', data.message)
        
        if (data.message && selectedContact && 
            (data.message.senderId === selectedContact.id || data.message.receiverId === selectedContact.id)) {
          const pusherMessage: Message = {
            ...data.message,
            id: data.message.id || `pusher-${Date.now()}`,
            senderId: data.message.senderId,
            receiverId: data.message.receiverId,
            content: data.message.content || '',
            timestamp: data.message.timestamp || data.message.createdAt || new Date().toISOString(),
            createdAt: data.message.createdAt || data.message.timestamp || new Date().toISOString(),
            isRead: data.message.isRead || false,
            read: data.message.read || false,
            delivered: data.message.delivered !== false,
            conversationId: data.message.conversationId || `${data.message.senderId}-${data.message.receiverId}`,
            sender: data.message.sender || {
              id: data.message.senderId,
              firstName: selectedContact.firstName,
              lastName: selectedContact.lastName,
              email: selectedContact.email || '',
              role: selectedContact.role || 'ADMIN'
            },
            receiver: data.message.receiver || {
              id: user.id,
              firstName: user.firstName || '',
              lastName: user.lastName || '',
              email: user.email || '',
              role: user.role || 'STUDENT'
            }
          }
          
          // Prevent duplicates - FIXED: Add to end (bottom) like WhatsApp
          setMessages(prev => {
            const exists = prev.some(m => m.id === pusherMessage.id)
            if (exists) {
              console.log('⚠️ Pusher message already exists (direct), skipping duplicate:', pusherMessage.id)
              return prev
            }
            console.log('✅ Adding Pusher message to UI (direct, bottom):', pusherMessage.id, pusherMessage.content.substring(0, 50))
            
            // Add to end and sort to ensure correct order
            const newMessages = [...prev, pusherMessage]
            return newMessages.sort((a, b) => {
              const timeA = new Date(a.createdAt || a.timestamp || 0).getTime()
              const timeB = new Date(b.createdAt || b.timestamp || 0).getTime()
              return timeA - timeB // Ascending: oldest first, newest last
            })
          })
          
          scrollToBottom()
        }
      })
      
      // Also bind typing events immediately (in case subscription already succeeded)
      privateChannel.bind('typing', (data: { senderId: string; isTyping: boolean }) => {
        console.log('👥 TYPING INDICATOR RECEIVED (direct):', {
          senderId: data.senderId,
          isTyping: data.isTyping,
          selectedContactId: selectedContact?.id,
          willShow: selectedContact && data.senderId === selectedContact.id
        })
        
        if (data.isTyping) {
          setLocalTypingUsers(prev => {
            const newSet = new Set(prev)
            newSet.add(data.senderId)
            console.log('✍️ TYPING STARTED (direct) - User:', data.senderId, 'Total typing:', newSet.size, 'Set contents:', Array.from(newSet))
            return newSet
          })
        } else {
          setLocalTypingUsers(prev => {
            const newSet = new Set(prev)
            newSet.delete(data.senderId)
            console.log('⌨️ TYPING STOPPED (direct) - User:', data.senderId, 'Total typing:', newSet.size)
            return newSet
          })
        }
      })
      
      // Note: video-call-incoming events are now handled by GlobalCallNotification component
      // This listener is kept for backward compatibility but the global component handles it
      
      // Log subscription errors
      privateChannel.bind('pusher:subscription_error', (error: any) => {
        console.error('❌ Private channel subscription error:', error)
      })

      // Cleanup on unmount
      return () => {
        try {
          privateChannel.unbind('new-message')
          privateChannel.unbind('typing')
          pusher.unsubscribe(`private-${user.id}`)
        } catch (e) {
          console.warn('Error cleaning up private channel:', e)
        }
      }
    }
  }, [isConnected, pusher, subscribeToPresence, user?.id, selectedContact?.id, scrollToBottom, contacts])

  // Fetch student's conversations (WhatsApp-style: only actual conversations)
  const fetchContacts = useCallback(async () => {
    try {
      setIsLoading(true)
      
      // For students: Only fetch contacts they've actually messaged with
      const response = await messageService.getContacts()
      if (response.success && response.data) {
        console.log('📨 Student contacts:', response.data)
        
        // Transform and filter contacts
        const transformedContacts = response.data
          .filter((contact: any) => contact.id !== user?.id) // Remove self
          .map((contact: any) => ({
            id: contact.id,
            firstName: contact.firstName || '',
            lastName: contact.lastName || '',
            email: contact.email || '',
            role: contact.role || 'STUDENT',
            profileImage: contact.profileImage || '',
            status: contact.status || 'OFFLINE', // Include status property
            lastMessageTime: contact.lastMessageTime || new Date().toISOString(),
            lastMessageContent: contact.lastMessageContent || '',
            unreadCount: contact.unreadCount || 0,
            isOnline: (() => {
              const isManagerOrAdmin = contact.role === 'ADMIN' || contact.role === 'SENIOR_MANAGER' || contact.role === 'JUNIOR_MANAGER'
              const pusherOnline = onlineUsers?.has(contact.id) || false
              const statusOnline = isManagerOrAdmin
                ? (contact.status === 'ONLINE' || contact.status === 'ACTIVE')
                : (contact.status === 'ONLINE')
              return pusherOnline || statusOnline
            })(),
            lastSeen: (() => {
              const isManagerOrAdmin = contact.role === 'ADMIN' || contact.role === 'SENIOR_MANAGER' || contact.role === 'JUNIOR_MANAGER'
              const pusherOnline = onlineUsers?.has(contact.id) || false
              const statusOnline = isManagerOrAdmin
                ? (contact.status === 'ONLINE' || contact.status === 'ACTIVE')
                : (contact.status === 'ONLINE')
              return (pusherOnline || statusOnline) ? 'En ligne' : 'Hors ligne'
            })()
          }))
        
        setContacts(transformedContacts)
      }
    } catch (error) {
      console.error('Failed to fetch contacts:', error)
    } finally {
      setIsLoading(false)
    }
  }, [user?.id, onlineUsers])

  // Fetch messages for specific contact
  const fetchMessages = useCallback(async (contactId: string) => {
    try {
      const response = await messageService.getMessages(contactId)
      if (response.success && response.data) {
        const messagesData = Array.isArray(response.data) ? response.data : []
        
        // FIXED: Sort messages by timestamp ascending (oldest first, newest last - WhatsApp style)
        const sortedMessages = messagesData.sort((a, b) => {
          const timeA = new Date(a.createdAt || a.timestamp || 0).getTime()
          const timeB = new Date(b.createdAt || b.timestamp || 0).getTime()
          return timeA - timeB // Ascending order: oldest first, newest last
        })
        
        setMessages(sortedMessages)
        setTimeout(scrollToBottom, 100) // Delay for smooth transition
      } else {
        setMessages([])
      }
    } catch (error) {
      console.error('Failed to fetch messages:', error)
      setMessages([])
    }
  }, [scrollToBottom])

  // Send message
  const sendMessage = useCallback(async () => {
    if (!newMessage.trim() || !selectedContact || !user?.id || isSending) return

    const messageContent = newMessage.trim()
    setIsSending(true)
    setNewMessage('')
    setReplyingTo(null) // Clear reply state

    try {
      const result = await messageService.sendMessage({
        receiverId: selectedContact.id,
        content: messageContent,
        type: 'text',
        replyToId: replyingTo?.id
      })

      if (result.success && result.data) {
        const sentMessage = result.data
        
        // Ensure message has all required fields with proper structure
        const completeMessage: Message = {
          id: sentMessage.id || `temp-${Date.now()}`,
          senderId: sentMessage.senderId || user.id,
          receiverId: sentMessage.receiverId || selectedContact.id,
        content: messageContent,
          type: sentMessage.type || 'text',
          timestamp: sentMessage.timestamp || sentMessage.createdAt || new Date().toISOString(),
          createdAt: sentMessage.createdAt || sentMessage.timestamp || new Date().toISOString(),
          updatedAt: sentMessage.updatedAt || sentMessage.createdAt || new Date().toISOString(),
        isRead: false,
        read: false,
          delivered: sentMessage.delivered !== false,
          conversationId: sentMessage.conversationId || `${user.id}-${selectedContact.id}`,
          sender: sentMessage.sender || (sentMessage as any).sender || {
          id: user.id,
          firstName: user.firstName || '',
          lastName: user.lastName || '',
          email: user.email || '',
            role: user.role || 'STUDENT',
            avatar: user.profileImage || undefined
        },
          receiver: sentMessage.receiver || (sentMessage as any).receiver || {
          id: selectedContact.id,
          firstName: selectedContact.firstName,
          lastName: selectedContact.lastName,
            email: selectedContact.email || '',
            role: selectedContact.role || 'ADMIN',
            avatar: selectedContact.profileImage || undefined
          },
          // Include other fields that might be present
          ...(sentMessage.replyToId && { replyToId: sentMessage.replyToId }),
          ...(sentMessage.parentId && { parentId: sentMessage.parentId }),
          ...(sentMessage.attachments && { attachments: sentMessage.attachments })
        }
        
        // Add message to UI - prevent duplicates by checking ID
        // FIXED: New messages go to the END (bottom) - WhatsApp style
        setMessages(prev => {
          const exists = prev.some(m => m.id === completeMessage.id)
          if (exists) {
            console.log('⚠️ Message already exists, skipping duplicate:', completeMessage.id)
            return prev
          }
          console.log('✅ Adding sent message to UI (bottom):', completeMessage.id, completeMessage.content.substring(0, 50))
          
          // Add to end and sort to ensure correct order
          const newMessages = [...prev, completeMessage]
          return newMessages.sort((a, b) => {
            const timeA = new Date(a.createdAt || a.timestamp || 0).getTime()
            const timeB = new Date(b.createdAt || b.timestamp || 0).getTime()
            return timeA - timeB // Ascending: oldest first, newest last
          })
        })
        
        // Update contact list - move conversation to top
        setContacts(prev => {
          const contactIndex = prev.findIndex(c => c.id === selectedContact.id)
          if (contactIndex >= 0) {
            const updated = [...prev]
            updated[contactIndex] = {
              ...updated[contactIndex],
              lastMessageTime: completeMessage.createdAt || new Date().toISOString(),
              lastMessageContent: messageContent,
              unreadCount: 0
            }
            // Move to top
            const [contact] = updated.splice(contactIndex, 1)
            return [contact, ...updated]
          }
          return prev
        })

        // Note: Don't refresh immediately to avoid duplicate messages
        // Pusher will handle real-time updates, or we'll get it on next contact selection

        scrollToBottom()
      } else {
        toast.error(t("Erreur lors de l'envoi du message", "Error sending message"))
      }
    } catch (error: any) {
      console.error('Error sending message:', error)
      toast.error(t("Erreur lors de l'envoi du message", "Error sending message"))
    } finally {
      setIsSending(false)
    }
  }, [newMessage, selectedContact, user?.id, isSending, replyingTo, scrollToBottom, t])

  // Note: Incoming call handlers are now in GlobalCallNotification component

  // Handle contact selection with smooth transition
  const handleContactSelect = useCallback((contact: Contact) => {
    if (selectedContact?.id === contact.id) return // Already selected
    
    setIsTransitioning(true)
    setSelectedContact(contact)
    
    // Clear states
    setMessages([])
    setReplyingTo(null)
    setEditingMessage(null)
    setContextMenu(prev => ({ ...prev, isOpen: false }))
    
    fetchMessages(contact.id).then(() => {
      setIsTransitioning(false)
    })
    
    // Mark as read
    setContacts(prev => prev.map(c => 
      c.id === contact.id ? { ...c, unreadCount: 0 } : c
    ))
  }, [selectedContact?.id, fetchMessages])

  // Add new contact from URL parameter (when messaging from marketplace)
  const addContactFromTutor = useCallback(async (tutorId: string) => {
    try {
      // Fetch tutor info from marketplace
      const tutorsResponse = await apiClient.get('/marketplace/tutors')
      if (!tutorsResponse.success || !tutorsResponse.data) {
        console.error('Failed to fetch tutors')
        return null
      }
      
      const tutors = Array.isArray(tutorsResponse.data) ? tutorsResponse.data : []
      const tutor = tutors.find((t: any) => t.id === tutorId)
      
      if (!tutor) {
        console.error('Tutor not found')
        return null
      }
      
      // Create new contact
      const newContact: Contact = {
        id: tutor.id,
        firstName: tutor.firstName || tutor.name?.split(' ')[0] || '',
        lastName: tutor.lastName || tutor.name?.split(' ').slice(1).join(' ') || '',
        email: tutor.email || '',
        role: tutor.role || 'ADMIN',
        profileImage: tutor.profilePicture || tutor.profileImage || '',
        status: tutor.status || 'OFFLINE', // Include status property
        lastMessageTime: new Date().toISOString(),
        lastMessageContent: '',
        unreadCount: 0,
        isOnline: (() => {
          const isManagerOrAdmin = tutor.role === 'ADMIN' || tutor.role === 'SENIOR_MANAGER' || tutor.role === 'JUNIOR_MANAGER'
          const pusherOnline = onlineUsers?.has(tutor.id) || false
          const statusOnline = isManagerOrAdmin
            ? (tutor.status === 'ONLINE' || tutor.status === 'ACTIVE')
            : (tutor.status === 'ONLINE')
          return pusherOnline || statusOnline
        })(),
        lastSeen: (() => {
          const isManagerOrAdmin = tutor.role === 'ADMIN' || tutor.role === 'SENIOR_MANAGER' || tutor.role === 'JUNIOR_MANAGER'
          const pusherOnline = onlineUsers?.has(tutor.id) || false
          const statusOnline = isManagerOrAdmin
            ? (tutor.status === 'ONLINE' || tutor.status === 'ACTIVE')
            : (tutor.status === 'ONLINE')
          return (pusherOnline || statusOnline) ? 'En ligne' : 'Hors ligne'
        })()
      }
      
      console.log('✅ Creating new contact:', newContact.firstName, newContact.lastName)
      
      // Add to contacts if not exists
      setContacts(prev => {
        const exists = prev.find(c => c.id === newContact.id)
        return exists ? prev : [newContact, ...prev]
      })
      
      return newContact
    } catch (error: any) {
      console.error('Error adding contact from tutor:', error)
      return null
    }
  }, [onlineUsers])

  // Handle URL contact parameter
  useEffect(() => {
    const contactId = searchParams?.get('contact')
    if (!contactId) {
      processedContactRef.current = null
        return
      }

    // Avoid re-processing same contact
    if (processedContactRef.current === contactId && selectedContact?.id === contactId) {
      return
    }
    
    // Check if contact exists
    const existingContact = contacts.find(c => c.id === contactId)
    if (existingContact) {
      if (selectedContact?.id !== contactId) {
        console.log('📧 Selecting existing contact:', existingContact.firstName, existingContact.lastName)
        processedContactRef.current = contactId
        handleContactSelect(existingContact)
      }
      return
    }
    
    // Contact not found - add from tutor info
    const addContact = async () => {
      const newContact = await addContactFromTutor(contactId)
      if (newContact) {
        processedContactRef.current = contactId
        handleContactSelect(newContact)
      }
    }
    
    addContact()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams?.get('contact')])

  // Load contacts on mount
  // Fetch contacts on mount only - prevent infinite loop
  useEffect(() => {
    fetchContacts()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []) // Only run once on mount

  // Auto-scroll when messages change
  useEffect(() => {
        scrollToBottom()
  }, [messages, scrollToBottom])

  // Handle Enter key
  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleTyping(false) // Stop typing when sending
      sendMessage()
    }
    // Allow Shift+Enter for new lines (default behavior)
  }

  // Handle input change with typing indicator
  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value
    setNewMessage(value)
    
    // Auto-resize textarea
    const textarea = e.target
    textarea.style.height = 'auto'
    textarea.style.height = Math.min(textarea.scrollHeight, 120) + 'px'
    
    // Send typing indicator if user is typing
    if (value.length > 0) {
      handleTyping(true)
      } else {
      handleTyping(false)
    }
  }

  // Handle emoji selection
  const handleEmojiSelect = useCallback((emoji: string) => {
    setNewMessage(prev => prev + emoji)
    setShowEmojiPicker(false)
  }, [])

  // Handle voice message
  const handleSendVoiceMessage = useCallback(async (audioBlob: Blob) => {
    if (!selectedContact || !user?.id) return

    try {
      // TODO: Implement voice message upload
      toast.info("Message vocal à venir")
    } catch (error: any) {
      console.error('Error sending voice message:', error)
      toast.error("Erreur lors de l'envoi du message vocal")
    }
  }, [selectedContact, user?.id])

  // Handle typing indicators with debouncing
  const handleTyping = useCallback((isCurrentlyTyping: boolean) => {
    if (!selectedContact || !sendTypingIndicator) return

    // Clear existing timeout
    if (typingTimeout) {
      clearTimeout(typingTimeout)
    }

    if (isCurrentlyTyping) {
      // Send typing indicator immediately
      console.log('🟢 Sending typing indicator to:', selectedContact.id)
      sendTypingIndicator(selectedContact.id, true)
      setIsTyping(true)
      
      // Set timeout to stop typing indicator after 3 seconds
      const timeout = setTimeout(() => {
        console.log('⏰ Auto-stopping typing indicator for:', selectedContact.id)
        sendTypingIndicator(selectedContact.id, false)
        setIsTyping(false)
      }, 3000)
      
      setTypingTimeout(timeout)
    } else {
      // Send stop typing indicator immediately
      console.log('🔴 Stopping typing indicator for:', selectedContact.id)
      sendTypingIndicator(selectedContact.id, false)
      setIsTyping(false)
    }
  }, [selectedContact, sendTypingIndicator, typingTimeout])

  // Handle file upload
  const handleFileUpload = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file && selectedContact) {
      // TODO: Implement file upload logic
      toast.info("Fonctionnalité de fichier à venir")
    }
  }, [selectedContact])

  // Handle message context menu
  const handleMessageRightClick = useCallback((e: React.MouseEvent, message: Message) => {
    e.preventDefault()
    setContextMenu({
      isOpen: true,
      messageId: message.id,
      position: { x: e.clientX, y: e.clientY },
      isOwnMessage: message.senderId === user?.id
    })
  }, [user?.id])

  // Handle reply
  const handleReply = useCallback((messageId: string) => {
    const message = messages.find(m => m.id === messageId)
    if (message) {
      setReplyingTo(message)
      setContextMenu(prev => ({ ...prev, isOpen: false }))
    }
  }, [messages])

  // Handle delete
  const handleDelete = useCallback(async (messageId: string) => {
    try {
      const result = await messageService.deleteMessage(messageId)
      if (result.success) {
        setMessages(prev => prev.filter(m => m.id !== messageId))
        toast.success("Message supprimé")
      }
    } catch (error) {
      toast.error("Erreur lors de la suppression")
    }
    setContextMenu(prev => ({ ...prev, isOpen: false }))
  }, [])

  // Helper function to get profile image URL - FIXED double uploads issue
  const getProfileImageUrl = (profileImage: string | null | undefined) => {
    if (!profileImage) return ''
    if (profileImage.startsWith('http')) return profileImage
    
    // Fix double "uploads/" issue
    let cleanPath = profileImage.replace(/^\/+/, '') // Remove leading slashes
    if (cleanPath.startsWith('uploads/')) {
      // If it already has uploads/ prefix, don't add another one
      return `${getBackendOrigin()}/${cleanPath}`
      } else {
      // If it doesn't have uploads/ prefix, add it
      return `${getBackendOrigin()}/uploads/${cleanPath}`
    }
  }

  // Format message timestamp - only show time since date separators display the date
  const formatMessageTime = (timestamp: string) => {
    const date = new Date(timestamp)
    return format(date, 'HH:mm')
  }

  // Get message status icon
  const getMessageStatusIcon = (message: Message) => {
    if (message.senderId !== user?.id) return null
    
    if (message.read) {
      return <CheckCheck className="h-3 w-3 text-blue-400" />
    } else if (message.delivered) {
      return <CheckCheck className="h-3 w-3 text-gray-400" />
            } else {
      return <Check className="h-3 w-3 text-gray-400" />
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen bg-background">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-emerald-600/20 border-t-emerald-600 rounded-full animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">{t('Chargement des messages...', 'Loading messages...')}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex h-screen bg-[#f0f2f5] dark:bg-[#1c1e21]">
      {/* FAR LEFT ICON COLUMN - filter tabs as icons with tooltips */}
      <div className="w-[72px] flex-shrink-0 bg-white dark:bg-[#242526] flex flex-col items-center h-full mr-3 py-4">
        <div className="flex-1 flex flex-col items-center justify-center gap-3">
          {[
            { key: 'tous', icon: MessageCircle, label: t('Tous', 'All') },
            { key: 'etudiants', icon: GraduationCap, label: t('Étudiants', 'Students') },
            { key: 'tuteurs', icon: Presentation, label: t('Tuteurs', 'Tutors') },
            { key: 'communaute', icon: UsersRound, label: t('Communauté', 'Community') },
          ].map(({ key, icon: Icon, label }) => (
            <div key={key} className="relative group">
              <button
                onClick={() => setActiveTab(key as StudentTabType)}
                className={`relative w-11 h-11 rounded-full flex items-center justify-center transition-colors ${
                  activeTab === key
                    ? 'bg-[#e6f9ef] dark:bg-[#1a3a2a]'
                    : 'hover:bg-gray-100 dark:hover:bg-gray-700'
                }`}
              >
                <Icon className={`h-5 w-5 ${activeTab === key ? 'text-[#2ECC71]' : 'text-gray-500 dark:text-gray-400'}`} />
                {key === 'tous' && contacts.filter(c => c.unreadCount > 0).length > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-[#2ECC71] rounded-full text-[9px] text-white flex items-center justify-center font-bold">
                    {contacts.filter(c => c.unreadCount > 0).length}
                  </span>
                )}
              </button>
              {/* Tooltip */}
              <div className="absolute left-full ml-2 top-1/2 -translate-y-1/2 px-2 py-1 bg-gray-900 dark:bg-gray-700 text-white text-xs rounded whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity z-50">
                {label}
              </div>
            </div>
          ))}
        </div>
        {/* User avatar pinned at bottom */}
        <div className="mt-auto">
          <Avatar className="w-9 h-9 cursor-pointer hover:opacity-80 transition-opacity">
            <AvatarImage src={user?.profileImage ? getProfileImageUrl(user.profileImage) : ''} />
            <AvatarFallback className="bg-gradient-to-br from-blue-400 to-purple-500 text-white text-sm">
              {user?.firstName?.charAt(0)}{user?.lastName?.charAt(0)}
            </AvatarFallback>
          </Avatar>
        </div>
      </div>

      {/* LEFT SIDEBAR */}
<div className="w-[380px] flex-shrink-0 bg-white dark:bg-[#242526] flex flex-col h-[calc(100vh-24px)] rounded-2xl overflow-hidden my-3 mr-3">
        {/* Header */}
        <div className="px-4 pt-6 pb-4 flex items-center justify-between">
          <h1 className="text-3xl font-extrabold text-gray-900 dark:text-white">Messages</h1>
          <div className="flex items-center gap-1">
            <button className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">
              <Settings className="h-5 w-5 text-gray-600 dark:text-gray-300" />
            </button>
            <button className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">
              <Edit className="h-5 w-5 text-gray-600 dark:text-gray-300" />
            </button>
          </div>
        </div>

        {/* Search */}
        <div className="px-4 pb-4 pt-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 h-4 w-4" />
            <input
              type="text"
              placeholder={t('Rechercher dans Messenger', 'Search Messenger')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-[#f0f2f5] dark:bg-[#3a3b3c] rounded-full text-sm text-gray-900 dark:text-white placeholder:text-gray-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Chats Section Header */}
        <div className="px-4 pb-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">Chats</h2>
        </div>


        {/* Contacts List - Messenger card style */}
        <div className="flex-1 overflow-y-auto">
          {filteredContacts.length === 0 ? (
            <div className="text-center py-12 px-4">
              <MessageCircle className="w-12 h-12 text-gray-400 mx-auto mb-3" />
              <p className="text-gray-600 dark:text-gray-400 text-sm">
                {searchQuery ? t('Aucun résultat', 'No results') : t('Aucune conversation', 'No conversations')}
              </p>
            </div>
          ) : (
            <div className="flex flex-col px-2 pt-1 gap-3">
              {filteredContacts.map((contact) => (
                <div
                  key={contact.id}
                  onClick={() => handleContactSelect(contact)}
                  className={`flex items-center gap-3 px-3 py-1 rounded-2xl cursor-pointer transition-all ${
                    selectedContact?.id === contact.id
                      ? 'bg-[#f0f2f5] dark:bg-[#3a3b3c]'
                      : 'hover:bg-[#f0f2f5] dark:hover:bg-[#3a3b3c]/60'
                  }`}
                >
                  <div className="relative flex-shrink-0">
                    <Avatar className="w-12 h-12">
                      <AvatarImage src={getProfileImageUrl(contact.profileImage)} alt={`${contact.firstName} ${contact.lastName}`} />
                      <AvatarFallback className="bg-gradient-to-br from-blue-400 to-purple-500 text-white text-base">
                        {contact.firstName.charAt(0)}{contact.lastName.charAt(0)}
                      </AvatarFallback>
                    </Avatar>
                    <div className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-white dark:border-[#242526] ${
                      contact.isOnline ? 'bg-green-500' : 'bg-gray-400'
                    }`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <p className={`text-[15px] truncate ${contact.unreadCount > 0 ? 'font-bold text-gray-900 dark:text-white' : 'font-semibold text-gray-900 dark:text-white'}`}>
                        {contact.firstName} {contact.lastName}
                      </p>
                      {contact.lastMessageTime && (
                        <span className={`text-xs flex-shrink-0 ml-1 ${contact.unreadCount > 0 ? 'text-[#2ECC71] font-semibold' : 'text-gray-500 dark:text-gray-400'}`}>
                          {formatDistanceToNow(new Date(contact.lastMessageTime), { addSuffix: false, locale: fr })}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between mt-0.5">
                      <p className={`text-sm truncate ${contact.unreadCount > 0 ? 'font-semibold text-gray-900 dark:text-white' : 'text-gray-500 dark:text-gray-400'}`}>
                        {contact.lastMessageContent || t('Aucun message', 'No message')}
                      </p>
                      {contact.unreadCount > 0 && (
                        <span className="ml-2 flex-shrink-0 w-5 h-5 bg-[#2ECC71] rounded-full flex items-center justify-center text-[11px] font-bold text-white">
                          {contact.unreadCount}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Main Chat Area */}
     <div className="flex-1 flex flex-col h-[calc(100vh-24px)] bg-white dark:bg-[#242526] rounded-2xl overflow-hidden my-3 ml-3 mr-3">
        {selectedContact ? (
          <>
            {/* Chat Header - Messenger Style */}
            <div className="h-16 px-4 flex items-center justify-between border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-[#242526] flex-shrink-0">
              <div className="flex items-center gap-3">
                <div className="relative">
                  <Avatar className="w-10 h-10">
                    <AvatarImage src={getProfileImageUrl(selectedContact.profileImage)} alt={`${selectedContact.firstName} ${selectedContact.lastName}`} />
                    <AvatarFallback className="bg-gradient-to-br from-blue-400 to-purple-500 text-white">
                      {selectedContact.firstName.charAt(0)}{selectedContact.lastName.charAt(0)}
                    </AvatarFallback>
                  </Avatar>
                  <div className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white dark:border-[#242526] ${
                    selectedContact.isOnline ? 'bg-green-500' : 'bg-gray-400'
                  }`} />
                </div>
                <div>
                  <p className="font-semibold text-gray-900 dark:text-white">
                    {selectedContact.firstName} {selectedContact.lastName}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    {localTypingUsers.has(selectedContact.id) ? (
                      <span className="text-[#2ECC71]">{t('écrit...', 'typing...')}</span>
                    ) : selectedContact.isOnline ? (
                      t('En ligne', 'Online')
                    ) : (
                      selectedContact.lastSeen || t('Hors ligne', 'Offline')
                    )}
                  </p>
                </div>
              </div>
            </div>

            {/* Reply Bar */}
            {replyingTo && (
              <div className="p-3 bg-blue-50 dark:bg-blue-900/20 border-b border-blue-200 dark:border-blue-700 flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Reply className="h-4 w-4 text-blue-600" />
                  <div>
                    <p className="text-sm font-medium text-blue-900 dark:text-blue-100">
                      Répondre à {replyingTo.sender?.firstName}
                    </p>
                    <p className="text-xs text-blue-700 dark:text-blue-300 truncate max-w-xs">
                      {replyingTo.content}
                    </p>
                  </div>
                </div>
                <Button 
                  variant="ghost" 
                  size="sm" 
                  onClick={() => setReplyingTo(null)}
                  className="text-blue-600 hover:text-blue-800"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            )}

            {/* Messages Area - Messenger Style */}
            <div className={`flex-1 overflow-y-auto px-6 py-4 space-y-1 bg-white dark:bg-[#242526] transition-opacity duration-200 ${
              isTransitioning ? 'opacity-50' : 'opacity-100'
            }`}>
              {messages.length === 0 ? (
                <div className="flex items-center justify-center h-full">
                  <div className="text-center">
                    <MessageCircle className="w-16 h-16 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
                    <p className="text-gray-500 dark:text-gray-400 text-sm">{t('Aucun message. Commencez la conversation!', 'No messages yet. Start the conversation!')}</p>
                  </div>
                </div>
              ) : (
                messages.map((message, index) => {
                  const showDateSeparator = index === 0 || !isSameDay(
                    new Date(message.timestamp || message.createdAt),
                    new Date(messages[index - 1].timestamp || messages[index - 1].createdAt)
                  )
                  return (
                    <React.Fragment key={message.id}>
                      {showDateSeparator && (
                        <div className="flex justify-center my-4">
                          <span className="text-xs text-gray-500 dark:text-gray-400">
                            {format(new Date(message.timestamp || message.createdAt), 'MMM d, yyyy, h:mm a')}
                          </span>
                        </div>
                      )}
                      <div
                        className={`flex items-end gap-2 ${message.senderId === user?.id ? 'justify-end' : 'justify-start'}`}
                      >
                    {message.senderId !== user?.id && (
                      <Avatar className="w-7 h-7 flex-shrink-0 mb-1">
                        <AvatarImage src={getProfileImageUrl(selectedContact.profileImage)} />
                        <AvatarFallback className="bg-gradient-to-br from-blue-400 to-purple-500 text-white text-xs">
                          {selectedContact.firstName.charAt(0)}
                        </AvatarFallback>
                      </Avatar>
                    )}
                    <div
                      onContextMenu={(e) => handleMessageRightClick(e, message)}
                      className={`max-w-[65%] px-4 py-2 rounded-[18px] text-[15px] leading-snug ${
                        message.senderId === user?.id
                          ? 'bg-[#2ECC71] text-white rounded-br-[4px]'
                          : 'bg-[#e4e6eb] dark:bg-[#3a3b3c] text-gray-900 dark:text-white rounded-bl-[4px]'
                      }`}
                    >
                      {message.replyTo && (
                        <div className={`text-xs p-2 mb-1 rounded border-l-2 ${
                          message.senderId === user?.id
                            ? 'bg-[#006cd6] border-white/30 text-white/90'
                            : 'bg-white/60 dark:bg-gray-600 border-gray-400'
                        }`}>
                          <p className="font-medium">{message.replyTo.sender.firstName}</p>
                          <p className="opacity-75 truncate">{message.replyTo.content}</p>
                        </div>
                      )}
                      <div className="break-words">{renderMessageWithLinks(message.content)}</div>
                      <div className={`flex items-center justify-end gap-1 mt-1 text-[11px] ${
                        message.senderId === user?.id ? 'text-white/70' : 'text-gray-400'
                      }`}>
                        <span>{formatMessageTime(message.timestamp || message.createdAt)}</span>
                        {getMessageStatusIcon(message)}
                      </div>
                    </div>
                  </div>
                </React.Fragment>
              )})
            )}
              
              {/* Typing Indicator */}
              {(() => {
                const shouldShow = selectedContact && localTypingUsers.has(selectedContact.id)
                console.log('🔍 TYPING INDICATOR CHECK:', {
                  selectedContactId: selectedContact?.id,
                  selectedContactName: selectedContact?.firstName,
                  localTypingUsers: Array.from(localTypingUsers),
                  hasTypingUser: selectedContact ? localTypingUsers.has(selectedContact.id) : false,
                  shouldShow
                })
                return shouldShow ? (
                  <div className="flex justify-start">
                    <div className="bg-gray-200 dark:bg-gray-700  px-4 py-2 max-w-xs">
                      <div className="flex items-center space-x-1">
                      <div className="flex space-x-1">
                          <div className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                          <div className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                          <div className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                      </div>
                        <span className="text-xs text-gray-500 ml-2">
                          {selectedContact.firstName} écrit...
                        </span>
                    </div>
                  </div>
                </div>
                ) : null
              })()}
              
              <div ref={messagesEndRef} />
            </div>

            {/* Message Input - Messenger Style */}
            <div className="px-4 py-3 bg-white dark:bg-[#242526] border-t border-gray-200 dark:border-gray-700 flex-shrink-0">
              <div className="flex items-end gap-2">
                <div className="flex items-center gap-1">
                  <button className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors" onClick={() => fileInputRef.current?.click()}>
                    <Paperclip className="h-5 w-5 text-[#2ECC71]" />
                  </button>
                  <input ref={fileInputRef} type="file" className="hidden" onChange={handleFileUpload} accept="image/*,video/*,audio/*,.pdf,.doc,.docx" />
                  <button className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">
                    <Camera className="h-5 w-5 text-[#2ECC71]" />
                  </button>
                </div>
                <div className="flex-1 relative">
                  <textarea
                    ref={textareaRef}
                    placeholder="Aa"
                    value={newMessage}
                    onChange={handleInputChange}
                    onKeyDown={handleKeyPress}
                    disabled={isSending}
                    rows={1}
                    className="w-full pl-4 pr-10 py-2.5 bg-[#f0f2f5] dark:bg-[#3a3b3c] rounded-3xl text-[15px] text-gray-900 dark:text-white placeholder:text-gray-500 focus:outline-none focus:ring-0 focus:border-transparent resize-none overflow-hidden"
                    style={{ minHeight: '42px', maxHeight: '120px' }}
                  />
                  <button
                    onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 hover:bg-gray-200 dark:hover:bg-gray-600 rounded-full transition-colors"
                  >
                    <Smile className="h-5 w-5 text-[#2ECC71]" />
                  </button>
                  {showEmojiPicker && (
                    <div className="absolute bottom-full right-0 mb-2 z-50">
                      <EmojiPicker onEmojiSelect={handleEmojiSelect} onClose={() => setShowEmojiPicker(false)} isOpen={showEmojiPicker} />
                    </div>
                  )}
                </div>
                {newMessage.trim() ? (
                  <button
                    onClick={sendMessage}
                    disabled={isSending}
                    className="p-2.5 bg-[#0084ff] hover:bg-[#0073e6] disabled:opacity-50 rounded-full transition-colors flex-shrink-0"
                  >
                    {isSending ? (
                      <div className="w-5 h-5 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                    ) : (
                      <Send className="h-5 w-5 text-white" />
                    )}
                  </button>
                ) : (
                  <VoiceRecorder onSendVoiceMessage={handleSendVoiceMessage} disabled={isSending} />
                )}
              </div>
            </div>
          </>
        ) : (
          /* No conversation selected */
          <div className="flex-1 flex items-center justify-center bg-[#f0f2f5] dark:bg-[#1c1e21]">
            <div className="text-center">
              <div className="w-20 h-20 rounded-full bg-[#e4e6eb] dark:bg-[#3a3b3c] flex items-center justify-center mx-auto mb-4">
                <MessageCircle className="w-10 h-10 text-gray-500 dark:text-gray-400" />
              </div>
              <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-1">
                {t('Vos messages', 'Your messages')}
              </h3>
              <p className="text-gray-500 dark:text-gray-400 text-sm">
                {t('Sélectionnez une conversation pour commencer', 'Select a conversation to start')}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Context Menu - Messenger Style */}
      {contextMenu.isOpen && (
        <div
          className="fixed bg-white dark:bg-[#242526] shadow-xl border border-gray-200 dark:border-gray-700 rounded-xl py-1 z-50 min-w-[160px]"
          style={{ left: contextMenu.position.x, top: contextMenu.position.y }}
          onClick={() => setContextMenu(prev => ({ ...prev, isOpen: false }))}
        >
          <button
            className="w-full flex items-center gap-3 px-4 py-2.5 text-left text-gray-900 dark:text-white hover:bg-gray-100 dark:hover:bg-[#3a3b3c] transition-colors text-sm"
            onClick={() => handleReply(contextMenu.messageId)}
          >
            <Reply className="h-4 w-4" />
            {t('Répondre', 'Reply')}
          </button>
          {contextMenu.isOwnMessage && (
            <button
              className="w-full flex items-center gap-3 px-4 py-2.5 text-left text-red-500 hover:bg-gray-100 dark:hover:bg-[#3a3b3c] transition-colors text-sm"
              onClick={() => handleDelete(contextMenu.messageId)}
            >
              <Trash2 className="h-4 w-4" />
              {t('Supprimer', 'Delete')}
            </button>
          )}
        </div>
      )}
      
      {/* Note: Incoming call notifications are now handled globally by GlobalCallNotification component */}
    </div>
  )
}