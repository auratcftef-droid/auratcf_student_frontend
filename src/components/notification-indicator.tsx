"use client"

import { useState, useEffect } from "react"
import { Bell, User, MessageSquare, FileText, AlertTriangle, CheckCircle, Clock } from "lucide-react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import MessengerIcon from "./icons/messenger-icon"
import MessageIcon from "./MessageIcon"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Skeleton } from "@/components/ui/skeleton"
import apiClient from "@/lib/api-client"
import { useLang } from "@/components/language-provider"
import { useAuth } from "@/contexts/AuthContext"
import { useMessagingRoute } from "@/hooks/useMessagingRoute"
import { formatDistanceToNow } from "date-fns"
import { fr, enUS } from "date-fns/locale"

interface NotificationSender {
  id: string
  firstName: string
  lastName: string
  profileImage: string | null
}

interface Notification {
  id: string
  type: string
  title: string
  message: string
  isRead: boolean
  priority: string
  actionUrl?: string
  createdAt: string
  sender: NotificationSender | null
}

interface UnreadCountResponse {
  count: number
}

interface NotificationsResponse {
  notifications: Notification[]
}

interface MessagesResponse {
  messages: any[]
}

interface NotificationIndicatorProps {
  type: 'notifications' | 'messages'
}

export default function NotificationIndicator({ type }: NotificationIndicatorProps) {
  const { lang } = useLang()
  const { isAuthenticated, user } = useAuth()
  const { getMessagingRoute } = useMessagingRoute()
  const t = (fr: string, en: string) => (lang === "fr" ? fr : en)
  
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(false)
  const [isOpen, setIsOpen] = useState(false)

  useEffect(() => {
    // Only fetch if user is authenticated
    if (isAuthenticated && user) {
      // Defer API calls to avoid blocking initial page load
      const timeoutId = setTimeout(() => {
        fetchUnreadCount()
      }, 1000) // Wait 1 second after page load
      
      // Poll for new notifications every 30 seconds
      const interval = setInterval(fetchUnreadCount, 30000)
      return () => {
        clearTimeout(timeoutId)
        clearInterval(interval)
      }
    } else {
      // Clear data if not authenticated
      setNotifications([])
      setUnreadCount(0)
    }
  }, [type, isAuthenticated, user])

  useEffect(() => {
    if (isOpen) {
      fetchNotifications()
    }
  }, [isOpen, type])

  const fetchUnreadCount = async () => {
    // Don't fetch if not authenticated
    if (!isAuthenticated || !user) {
      setUnreadCount(0)
      return
    }

    try {
      const endpoint = type === 'notifications' 
        ? '/notifications/unread-count' 
        : '/messages/unread-count'
      
      const response = await apiClient.get<UnreadCountResponse>(endpoint)
      if (response.success && response.data) {
        setUnreadCount(response.data.count)
      }
    } catch (error: any) {
      console.error('Error fetching unread count:', error)
      // If it's an auth error or any error, clear the count
      setUnreadCount(0)
    }
  }

  const fetchNotifications = async () => {
    // Don't fetch if not authenticated
    if (!isAuthenticated || !user) {
      setNotifications([])
      setLoading(false)
      return
    }

    try {
      setLoading(true)
      const endpoint = type === 'notifications' 
        ? '/notifications?limit=10' 
        : '/messages?limit=10'
      
      const response = await apiClient.get<NotificationsResponse | MessagesResponse>(endpoint)
      if (response.success && response.data) {
        if (type === 'notifications') {
          // Handle different response structures
          const notificationsData = (response.data as any).notifications || 
                                   (response.data as any).data?.notifications || 
                                   []
          setNotifications(notificationsData.map((n: any) => ({
            ...n,
            isRead: n.read || n.userNotification?.status === 'READ' || n.isRead || false,
            read: n.read || n.userNotification?.status === 'READ' || n.isRead || false,
            sender: n.sender ? {
              id: n.sender.id,
              firstName: n.sender.firstName || '',
              lastName: n.sender.lastName || '',
              profileImage: n.sender.profileImage || null
            } : null
          })))
        } else {
          // Transform messages to notification format
          const messagesData = (response.data as any).messages || 
                              (response.data as any).data?.messages || 
                              []
          const messages = messagesData.map((msg: any) => ({
            id: msg.id,
            type: 'MESSAGE',
            title: `${msg.sender?.firstName || ''} ${msg.sender?.lastName || ''}`.trim() || 'Message',
            message: msg.subject || msg.content?.substring(0, 100) + '...' || '',
            isRead: msg.isRead || msg.read || false,
            read: msg.isRead || msg.read || false,
            priority: 'MEDIUM',
            actionUrl: `${getMessagingRoute()}/${msg.id}`,
            createdAt: msg.createdAt
          }))
          setNotifications(messages)
        }
      }
    } catch (error: any) {
      console.error('Error fetching notifications:', error)
      // If it's an auth error, clear notifications
      if (error.response?.status === 401) {
        setNotifications([])
      }
    } finally {
      setLoading(false)
    }
  }

  const markAsRead = async (notificationId: string) => {
    try {
      const endpoint = type === 'notifications' 
        ? `/notifications/${notificationId}/read`
        : `/messages/${notificationId}/read`
      
      await apiClient.put(endpoint)
      
      // Update local state immediately (do NOT re-fetch which overwrites with stale server data)
      setNotifications(prev => 
        prev.map(n => n.id === notificationId ? { ...n, isRead: true, read: true } : n)
      )
      
      // Decrement unread count locally for immediate UI feedback
      setUnreadCount(prev => Math.max(0, prev - 1))
    } catch (error) {
      console.error('Error marking as read:', error)
    }
  }

  const handleNotificationClick = (notification: Notification) => {
    if (!notification.isRead) {
      markAsRead(notification.id)
    }
    
    if (notification.actionUrl) {
      window.location.href = notification.actionUrl
    }
    
    setIsOpen(false)
  }

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'HIGH':
      case 'URGENT':
        return 'text-red-600'
      case 'MEDIUM':
        return 'text-blue-600'
      default:
        return 'text-gray-600'
    }
  }

  const getTypeIcon = (notificationType: string) => {
    switch (notificationType) {
      case 'MESSAGE':
        return <MessengerIcon className="w-4 h-4" />
      case 'REVIEW_REQUEST':
      case 'REVIEW_COMPLETED':
        return <Bell className="w-4 h-4" />
      default:
        return <Bell className="w-4 h-4" />
    }
  }

  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    return formatDistanceToNow(date, {
      addSuffix: true,
      locale: lang === 'fr' ? fr : enUS
    })
  }

  if (type === 'messages') {
    return (
      <div className="relative">
        <MessageIcon size="sm" variant="ghost" />
        {unreadCount > 0 && (
          <Badge 
            variant="destructive" 
            className="absolute -top-1 -right-1 h-5 w-5 rounded-full p-0 flex items-center justify-center text-xs"
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </Badge>
        )}
      </div>
    )
  }

  return (
    <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="relative">
          <Bell className="w-5 h-5" />
          {unreadCount > 0 && (
            <Badge 
              variant="destructive" 
              className="absolute -top-1 -right-1 h-5 w-5 rounded-full p-0 flex items-center justify-center text-xs"
            >
              {unreadCount > 99 ? '99+' : unreadCount}
            </Badge>
          )}
        </Button>
      </DropdownMenuTrigger>
      
      <DropdownMenuContent align="end" className="w-80">
        <DropdownMenuLabel className="flex items-center justify-between">
          <span>
            {type === 'notifications' 
              ? t("Notifications", "Notifications")
              : t("Messages", "Messages")
            }
          </span>
          {unreadCount > 0 && (
            <Badge variant="secondary" className="text-xs">
              {unreadCount} {t("non lu(s)", "unread")}
            </Badge>
          )}
        </DropdownMenuLabel>
        
        <DropdownMenuSeparator />
        
        <ScrollArea className="h-80">
          {loading ? (
            <div className="p-3 space-y-4">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="flex items-start gap-3">
                  <Skeleton className="h-10 w-10 rounded-full flex-shrink-0" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-3 w-full" />
                    <Skeleton className="h-3 w-16" />
                  </div>
                </div>
              ))}
            </div>
          ) : notifications.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <div className="mb-2">
                {type === 'notifications' ? (
                  <Bell className="w-8 h-8 mx-auto opacity-50" />
                ) : (
                  <MessengerIcon className="w-8 h-8 mx-auto opacity-50" />
                )}
              </div>
              <p className="text-sm">
                {type === 'notifications' 
                  ? t("Aucune notification", "No notifications")
                  : t("Aucun message", "No messages")
                }
              </p>
            </div>
          ) : (
            notifications.map((notification) => (
              <div
                key={notification.id}
                className={`flex items-start gap-3 p-3 cursor-pointer transition-colors hover:bg-gray-50 dark:hover:bg-gray-800/50 ${
                  !notification.isRead ? 'bg-[#e6f9ef] dark:bg-[#1a3a2a]/40 border-l-[3px] border-l-[#2ECC71]' : ''
                }`}
                onClick={() => handleNotificationClick(notification)}
              >
                <div className="relative flex-shrink-0 mt-0.5">
                  {notification.sender ? (
                    <Avatar className="h-10 w-10">
                      <AvatarImage src={notification.sender.profileImage || undefined} />
                      <AvatarFallback className="bg-gradient-to-br from-[#2ECC71] to-[#27ae60] text-white text-xs font-medium">
                        {notification.sender.firstName[0]}{notification.sender.lastName[0]}
                      </AvatarFallback>
                    </Avatar>
                  ) : (
                    <div className="h-10 w-10 rounded-full bg-[#e6f9ef] flex items-center justify-center">
                      <Bell className="h-5 w-5 text-[#2ECC71]" />
                    </div>
                  )}
                  {!notification.isRead && (
                    <span className="absolute -top-0.5 -right-0.5 w-3 h-3 bg-[#2ECC71] border-2 border-white dark:border-gray-900 rounded-full" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <h4 className={`text-sm truncate ${
                      !notification.isRead ? 'font-semibold text-gray-900 dark:text-white' : 'font-medium text-gray-700 dark:text-gray-300'
                    }`}>
                      {notification.title}
                    </h4>
                    <span className="text-[11px] text-gray-400 dark:text-gray-500 flex-shrink-0">
                      {formatDate(notification.createdAt)}
                    </span>
                  </div>
                  <p className={`text-xs line-clamp-2 mt-0.5 ${
                    !notification.isRead ? 'text-gray-600 dark:text-gray-300' : 'text-gray-400 dark:text-gray-500'
                  }`}>
                    {notification.message}
                  </p>
                </div>
              </div>
            ))
          )}
        </ScrollArea>
        
        {notifications.length > 0 && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem 
              className="text-center text-sm text-primary cursor-pointer"
              onClick={() => {
                const url = type === 'notifications' ? '/notifications' : getMessagingRoute()
                window.location.href = url
                setIsOpen(false)
              }}
            >
              {type === 'notifications' 
                ? t("Voir toutes les notifications", "View all notifications")
                : t("Voir tous les messages", "View all messages")
              }
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
