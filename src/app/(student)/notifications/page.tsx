"use client"

import { useState, useEffect } from "react"
import PageShell from "@/components/page-shell"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  Bell,
  Search,
  CheckCircle,
  AlertCircle,
  Info,
  Trash2,
  MessageSquare,
  Mail,
  X
} from "lucide-react"
import { useLang } from "@/components/language-provider"
import { apiClient } from "@/lib/api-client"
import { toast } from "sonner"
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
  title: string
  message: string
  type: 'info' | 'success' | 'warning' | 'error'
  createdAt: string
  read: boolean
  sender: NotificationSender | null
}

export default function NotificationsPage() {
  const { lang, t } = useLang()
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")

  useEffect(() => {
    fetchNotifications()
  }, [])

  const fetchNotifications = async () => {
    try {
      setLoading(true)
      const response = await apiClient.get('/notifications?limit=50')
      // apiClient.get() returns ApiResponse<T> = { success, data, message }
      // So response is already { success, data, message }
      if (response.success && response.data) {
        // Check if data has notifications array
        const notificationsData = (response.data as any).notifications || 
                                  (response.data as any).data?.notifications || 
                                  []
        // Normalize notification structure
        setNotifications(notificationsData.map((n: any) => ({
          id: n.id,
          title: n.title || '',
          message: n.message || '',
          type: (n.type || 'info').toLowerCase(),
          createdAt: n.createdAt || n.notification?.createdAt || new Date().toISOString(),
          read: n.read || n.userNotification?.status === 'READ' || n.isRead || false,
          sender: n.sender ? {
            id: n.sender.id,
            firstName: n.sender.firstName || '',
            lastName: n.sender.lastName || '',
            profileImage: n.sender.profileImage || null
          } : null
        })))
      } else {
        console.warn('Notifications response missing data:', response)
        setNotifications([])
      }
    } catch (error) {
      console.error('Error fetching notifications:', error)
      toast.error(t("Erreur lors du chargement", "Error loading notifications"))
      setNotifications([])
    } finally {
      setLoading(false)
    }
  }

  const markAsRead = async (notificationId: string) => {
    try {
      await apiClient.put(`/notifications/${notificationId}/read`)
      // Update local state only (do NOT re-fetch which overwrites with stale server data)
      setNotifications(prev => 
        prev.map(n => n.id === notificationId ? { ...n, read: true } : n)
      )
      toast.success(t("Marqué comme lu", "Marked as read"))
    } catch (error) {
      console.error('Error marking notification as read:', error)
      toast.error(t("Erreur", "Error"))
    }
  }

  const deleteNotification = async (notificationId: string) => {
    try {
      await apiClient.delete(`/notifications/${notificationId}/user`)
      setNotifications(prev => prev.filter(n => n.id !== notificationId))
      toast.success(t("Notification supprimée", "Notification deleted"))
    } catch (error) {
      console.error('Error deleting notification:', error)
      toast.error(t("Erreur", "Error"))
    }
  }

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case 'success':
        return (
          <div className="h-10 w-10 rounded-full bg-green-100 flex items-center justify-center">
            <CheckCircle className="h-5 w-5 text-green-600" />
          </div>
        )
      case 'warning':
        return (
          <div className="h-10 w-10 rounded-full bg-amber-100 flex items-center justify-center">
            <AlertCircle className="h-5 w-5 text-amber-600" />
          </div>
        )
      case 'error':
        return (
          <div className="h-10 w-10 rounded-full bg-red-100 flex items-center justify-center">
            <AlertCircle className="h-5 w-5 text-red-600" />
          </div>
        )
      case 'message':
        return (
          <div className="h-10 w-10 rounded-full bg-[#e6f9ef] flex items-center justify-center">
            <MessageSquare className="h-5 w-5 text-[#2ECC71]" />
          </div>
        )
      default:
        return (
          <div className="h-10 w-10 rounded-full bg-[#e6f9ef] flex items-center justify-center">
            <Bell className="h-5 w-5 text-[#2ECC71]" />
          </div>
        )
    }
  }

  const filteredNotifications = notifications.filter(notification =>
    notification.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    notification.message.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const unreadCount = notifications.filter(n => !n.read).length

  if (loading) {
    return (
      <PageShell>
        <div className="container mx-auto px-4 py-8 max-w-4xl">
          <div className="flex items-center gap-3 mb-8">
            <Bell className="h-8 w-8 text-[#2ECC71]" />
            <div>
              <h1 className="text-3xl font-bold text-foreground">
                {t("Notifications", "Notifications")}
              </h1>
              <p className="text-muted-foreground">
                {t("Gérez vos notifications", "Manage your notifications")}
              </p>
            </div>
          </div>
          <div className="space-y-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <Card key={i}>
                <CardContent className="p-6">
                  <div className="flex items-start gap-4">
                    <Skeleton className="h-10 w-10 rounded-full flex-shrink-0" />
                    <div className="flex-1 space-y-3">
                      <Skeleton className="h-5 w-3/4" />
                      <Skeleton className="h-4 w-full" />
                      <Skeleton className="h-3 w-24" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </PageShell>
    )
  }

  return (
    <PageShell>
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-[#e6f9ef] flex items-center justify-center">
              <Bell className="h-5 w-5 text-[#2ECC71]" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-foreground">
                {t("Notifications", "Notifications")}
              </h1>
              <p className="text-muted-foreground">
                {t("Gérez vos notifications", "Manage your notifications")}
              </p>
            </div>
          </div>
          {unreadCount > 0 && (
            <Badge className="bg-[#2ECC71] text-white hover:bg-[#27ae60]">
              {unreadCount} {t("non lues", "unread")}
            </Badge>
          )}
        </div>

        {/* Search */}
        <div className="mb-6">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder={t("Rechercher des notifications...", "Search notifications...")}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
        </div>

        {/* Notifications List */}
        <div className="space-y-4">
          {filteredNotifications.length === 0 ? (
            <Card>
              <CardContent className="flex items-center justify-center py-12">
                <div className="text-center">
                  <Bell className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-medium text-foreground mb-2">
                    {t("Aucune notification", "No notifications")}
                  </h3>
                  <p className="text-muted-foreground">
                    {searchQuery 
                      ? t("Aucune notification trouvée", "No notifications found")
                      : t("Vous n'avez aucune notification", "You have no notifications")
                    }
                  </p>
                </div>
              </CardContent>
            </Card>
          ) : (
            filteredNotifications.map((notification) => (
              <Card key={notification.id} className={`transition-all hover:shadow-md ${
                !notification.read 
                  ? 'border-l-4 border-l-[#2ECC71] bg-[#f0fdf4] dark:bg-[#1a3a2a]/20' 
                  : ''
              }`}>
                <CardContent className="p-5">
                  <div className="flex items-start gap-4">
                    {notification.sender ? (
                      <div className="relative flex-shrink-0">
                        <Avatar className="h-10 w-10">
                          <AvatarImage src={notification.sender.profileImage || undefined} />
                          <AvatarFallback className="bg-gradient-to-br from-[#2ECC71] to-[#27ae60] text-white text-xs font-medium">
                            {notification.sender.firstName[0]}{notification.sender.lastName[0]}
                          </AvatarFallback>
                        </Avatar>
                        {!notification.read && (
                          <span className="absolute -top-0.5 -right-0.5 w-3 h-3 bg-[#2ECC71] border-2 border-white dark:border-gray-900 rounded-full" />
                        )}
                      </div>
                    ) : (
                      getNotificationIcon(notification.type)
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className={`truncate ${
                          !notification.read 
                            ? 'font-bold text-gray-900 dark:text-white' 
                            : 'font-semibold text-gray-700 dark:text-gray-300'
                        }`}>
                          {notification.title}
                        </h3>
                        <span className="text-xs text-gray-400 dark:text-gray-500 flex-shrink-0">
                          {formatDistanceToNow(new Date(notification.createdAt), {
                            addSuffix: true,
                            locale: lang === 'fr' ? fr : enUS
                          })}
                        </span>
                      </div>
                      <p className={`text-sm mt-1 leading-relaxed ${
                        !notification.read 
                          ? 'text-gray-600 dark:text-gray-300' 
                          : 'text-gray-500 dark:text-gray-400'
                      }`}>
                        {notification.message}
                      </p>
                      <div className="flex items-center gap-2 mt-3">
                        {!notification.read && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => markAsRead(notification.id)}
                            className="text-xs text-[#2ECC71] hover:text-[#27ae60] hover:bg-[#e6f9ef] h-8 px-3"
                          >
                            <CheckCircle className="h-3.5 w-3.5 mr-1" />
                            {t("Marquer comme lu", "Mark as read")}
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => deleteNotification(notification.id)}
                          className="text-gray-400 hover:text-red-600 hover:bg-red-50 h-8 px-3"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </div>
    </PageShell>
  )
}
