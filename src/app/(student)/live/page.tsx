"use client"

import { useState, useMemo, useEffect } from "react"
import PageShell from "@/components/page-shell"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Calendar, Clock, Users, Video, Lock, UserCheck, MessageCircle, Star, Crown, Shield, UserPlus, AlertCircle, ChevronDown, Check, MoreVertical, BookmarkPlus, Bell, Search, PlayCircle, XCircle, CalendarCheck2, HeadphonesIcon } from "lucide-react"
import { useLang } from "@/components/language-provider"
import { useAuth } from "@/hooks/useAuth"
import { useApi } from "@/hooks/useApi"
import { liveSessionService, type LiveSession } from "@/lib/services/liveSessionService"
import Image from "next/image"
import { useRouter } from "next/navigation"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { toast } from "sonner"
import Link from "next/link"
import { getComprehensiveProfilePictureUrl } from "@/lib/utils/profilePicture"
import apiClient from "@/lib/api-client"
import { getBackendUrl, getBackendOrigin, getSocketUrl } from '@/lib/utils/backendUrl'

const sessionTypeColors = {
  workshop: "#2ECC71",
  masterclass: "#8E44AD",
  practice: "#007BFF",
  "exam-prep": "#F39C12",
  conversation: "#E74C3C",
}

// Exact CourseCategory enum values from backend schema
const CATEGORY_FR: Record<string, string> = {
  GRAMMAR:    "Grammaire",
  LISTENING:  "Compréhension Orale",
  READING:    "Compréhension Écrite",
  VOCABULARY: "Vocabulaire",
  WRITING:    "Rédaction",
  ORAL:       "Expression Orale",
  TCF_TEF:    "TCF / TEF",
}

const CATEGORY_COLOR = { bg: 'bg-blue-100 dark:bg-blue-900/40', text: 'text-blue-700 dark:text-blue-300' }

function getCategoryLabel(category: string | undefined, lang: string): string {
  if (!category) return lang === 'fr' ? 'Général' : 'General'
  const key = category.toUpperCase().replace(/ /g, '_')
  if (lang === 'fr') return CATEGORY_FR[key] || category
  return category
}

function getCategoryColor(): { bg: string; text: string } {
  return CATEGORY_COLOR
}

export default function LivePage() {
  const { lang } = useLang()
  const { user } = useAuth()
  const router = useRouter()
  const t = (fr: string, en: string) => (lang === "fr" ? fr : en)

  // State for real API data
  const [sessions, setSessions] = useState<LiveSession[]>([])
  const [upcomingSessions, setUpcomingSessions] = useState<LiveSession[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [searchTerm, setSearchTerm] = useState("")
  const [selectedLevel, setSelectedLevel] = useState<string>("all")
  const [selectedCategory, setSelectedCategory] = useState<string>("all")
  const [showCategoryDropdown, setShowCategoryDropdown] = useState(false)
  const [showLevelDropdown, setShowLevelDropdown] = useState(false)
  const [reminderLoading, setReminderLoading] = useState<string | null>(null)
  const [currentTime, setCurrentTime] = useState(new Date())

  // Update current time every second for timers
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date())
    }, 1000)
    return () => clearInterval(timer)
  }, [])

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (showCategoryDropdown || showLevelDropdown) {
        const target = event.target as Node
        const categoryButton = document.querySelector('[data-category-dropdown]')
        const levelButton = document.querySelector('[data-level-dropdown]')

        if (categoryButton && !categoryButton.contains(target) && !(target as Element).closest('[data-category-dropdown-menu]')) {
          setShowCategoryDropdown(false)
        }
        if (levelButton && !levelButton.contains(target) && !(target as Element).closest('[data-level-dropdown-menu]')) {
          setShowLevelDropdown(false)
        }
      }
    }

    if (showCategoryDropdown || showLevelDropdown) {
      document.addEventListener('mousedown', handleClickOutside)
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [showCategoryDropdown, showLevelDropdown])

  // Compute current week Monday-Sunday bounds for API query
  const weekBounds = useMemo(() => {
    const now = new Date()
    const day = now.getDay() // 0=Sun, 1=Mon...
    const diffToMon = (day === 0 ? -6 : 1 - day)
    const mon = new Date(now)
    mon.setDate(now.getDate() + diffToMon)
    mon.setHours(0, 0, 0, 0)
    const sun = new Date(mon)
    sun.setDate(mon.getDate() + 6)
    sun.setHours(23, 59, 59, 999)
    return { from: mon.toISOString(), to: sun.toISOString() }
  }, [])

  const { data: allSessionsApi, isLoading: allSessionsLoading, mutate: mutateAll } = useApi<any>(`/live-sessions?page=1&limit=100&sortBy=date&sortOrder=asc&dateFrom=${weekBounds.from}&dateTo=${weekBounds.to}`)
  const { data: upcomingSessionsApi, isLoading: upcomingSessionsLoading, mutate: mutateUpcoming } = useApi<any>('/live-sessions/upcoming?page=1&limit=20&sortBy=date&sortOrder=asc')

  const handleRetry = () => {
    mutateAll()
    mutateUpcoming()
  }

  // Load sessions from API response — filter out already-expired sessions on load
  useEffect(() => {
    if (allSessionsApi?.success && allSessionsApi?.data) {
      const raw = Array.isArray(allSessionsApi.data)
        ? allSessionsApi.data
        : allSessionsApi.data.sessions || []
      const now = Date.now()
      const active = raw.filter((s: any) => {
        const backendStatus = (s.status || '').toUpperCase()
        if (backendStatus === 'COMPLETED' || backendStatus === 'CANCELLED') return false
        const end = new Date(s.date).getTime() + (s.duration || 60) * 60000
        return end > now
      })
      setSessions(active)
    }
  }, [allSessionsApi])

  // Purge sessions that have expired from state every minute
  useEffect(() => {
    const purge = setInterval(() => {
      const now = Date.now()
      setSessions(prev => prev.filter(s => {
        const end = new Date(s.date).getTime() + (s.duration || 60) * 60000
        return end > now
      }))
    }, 60000)
    return () => clearInterval(purge)
  }, [])

  useEffect(() => {
    if (upcomingSessionsApi?.success && upcomingSessionsApi?.data) {
      const upcomingData = Array.isArray(upcomingSessionsApi.data)
        ? upcomingSessionsApi.data
        : upcomingSessionsApi.data.sessions || []
      setUpcomingSessions(upcomingData)
    }
  }, [upcomingSessionsApi])

  useEffect(() => {
    setLoading(allSessionsLoading || upcomingSessionsLoading)
  }, [allSessionsLoading, upcomingSessionsLoading])

  // Get user subscription tier
  const userTier = user?.subscriptionTier?.toLowerCase() || 'free'

  const tierHierarchy: Record<string, string[]> = {
    free: ["FREE"],
    essential: ["FREE", "ESSENTIAL"],
    premium: ["FREE", "ESSENTIAL", "PREMIUM"],
    pro: ["FREE", "ESSENTIAL", "PREMIUM", "PRO"],
  }

  const canAccess = (sessionRequiredTier: string) => {
    return tierHierarchy[userTier]?.includes(sessionRequiredTier) || false
  }

  // Handle joining a session with subscription check
  const handleJoinSession = async (session: LiveSession) => {
    if (!user) {
      toast.error(t("Vous devez être connecté pour rejoindre une session", "You must be logged in to join a session"))
      return
    }

    // Check if already registered
    if (session.isRegistered) {
      toast.info(t("Vous êtes déjà inscrit à cette session", "You are already registered for this session"))
      // Redirect to session page
      router.push(`/live-session/${session.id}`)
      return
    }

    if (!canAccess(session.requiredTier)) {
      toast.error(t("Upgradez votre abonnement pour accéder à cette session", "Upgrade your subscription to access this session"))
      // Redirect to subscription page
      router.push("/abonnement")
      return
    }

    try {
      await liveSessionService.joinSession(session.id)
      toast.success(t("Vous avez rejoint la session avec succès!", "Successfully joined the session!"))
      // Redirect to session page
      router.push(`/live-session/${session.id}`)
    } catch (error: any) {
      console.error('Failed to join session:', error)
      if (error.response?.status === 409) {
        toast.info(t("Vous êtes déjà inscrit à cette session", "You are already registered for this session"))
        // Redirect to session page
        router.push(`/live-session/${session.id}`)
      } else {
        toast.error(error.message || t("Erreur lors de la connexion à la session", "Error joining session"))
      }
    }
  }

  // Handle setting reminder
  const handleSetReminder = async (sessionId: string, reminderTime: '5min' | '10min') => {
    if (!user) {
      toast.error(t("Vous devez être connecté pour programmer un rappel", "You must be logged in to set a reminder"))
      return
    }

    setReminderLoading(sessionId)

    try {
      // Call backend API to set reminder using apiClient
      const response = await apiClient.post('/live-sessions/reminder', {
        sessionId,
        reminderTime
      })

      if (response.success) {
        toast.success(t(
          `Rappel programmé! Vous recevrez un email ${reminderTime === '5min' ? '5 minutes' : '10 minutes'} avant la session.`,
          `Reminder set! You will receive an email ${reminderTime === '5min' ? '5 minutes' : '10 minutes'} before the session.`
        ))
      } else {
        throw new Error(response.error?.message || 'Failed to set reminder')
      }
    } catch (error: any) {
      console.error('Failed to set reminder:', error)
      toast.error(t("Erreur lors de la programmation du rappel", "Error setting reminder"))
    } finally {
      setReminderLoading(null)
    }
  }

  // Filter sessions based on search and filters, LIVE sessions always first
  const filteredSessions = useMemo(() => {
    const filtered = sessions.filter(session => {
      if (searchTerm) {
        const searchLower = searchTerm.toLowerCase()
        if (!session.title.toLowerCase().includes(searchLower) &&
          !session.description.toLowerCase().includes(searchLower)) {
          return false
        }
      }
      if (selectedLevel !== "all" && session.level !== selectedLevel) {
        return false
      }
      if (selectedCategory !== "all" && session.category !== selectedCategory) {
        return false
      }
      return true
    })

    // Sort: LIVE first (by backend status OR frontend time-based), then by date ascending
    const now = new Date()
    const isEffectivelyLive = (s: LiveSession) => {
      if ((s.status || "").toUpperCase() === "LIVE") return true
      const sessionDate = new Date(s.date)
      const sessionEnd = new Date(sessionDate.getTime() + (s.duration || 60) * 60000)
      const earlyStart = new Date(sessionDate.getTime() - 5 * 60000)
      return now >= earlyStart && now < sessionEnd
    }
    return filtered.sort((a, b) => {
      const aLive = isEffectivelyLive(a) ? 0 : 1
      const bLive = isEffectivelyLive(b) ? 0 : 1
      if (aLive !== bLive) return aLive - bLive
      return new Date(a.date).getTime() - new Date(b.date).getTime()
    })
  }, [sessions, searchTerm, selectedLevel, selectedCategory, currentTime])

  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    const today = new Date()
    const tomorrow = new Date(today)
    tomorrow.setDate(tomorrow.getDate() + 1)

    if (date.toDateString() === today.toDateString()) {
      return t("Aujourd'hui", "Today")
    } else if (date.toDateString() === tomorrow.toDateString()) {
      return t("Demain", "Tomorrow")
    } else {
      return date.toLocaleDateString(lang === "fr" ? "fr-FR" : "en-US", {
        weekday: "long",
        month: "short",
        day: "numeric",
      })
    }
  }

  const formatTime = (dateString: string) => {
    return new Date(dateString).toLocaleTimeString(lang === "fr" ? "fr-FR" : "en-US", {
      hour: "2-digit",
      minute: "2-digit",
    })
  }

  const categories = ['GRAMMAR', 'LISTENING', 'READING', 'VOCABULARY', 'WRITING', 'ORAL', 'TCF_TEF']
  const levels = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']

  const normalize = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "")

  const Chip = ({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) => (
    <button
      className={`rounded-full text-xs px-3 py-1.5 font-medium border transition-colors ${active ? "bg-primary text-primary-foreground border-primary" : "bg-secondary hover:bg-accent border-gray-200 dark:border-gray-700"
        }`}
      onClick={onClick}
      type="button"
    >
      {children}
    </button>
  )

  // Format date for display (Today, Tomorrow, or date)
  const formatDisplayDate = (dateString: string) => {
    const date = new Date(dateString)
    const today = new Date()
    const tomorrow = new Date(today)
    tomorrow.setDate(tomorrow.getDate() + 1)

    if (date.toDateString() === today.toDateString()) {
      return t("Aujourd'hui", "Today")
    } else if (date.toDateString() === tomorrow.toDateString()) {
      return t("Demain", "Tomorrow")
    } else {
      return date.toLocaleDateString(lang === "fr" ? "fr-FR" : "en-US", {
        month: "short",
        day: "numeric",
      })
    }
  }

  // Format time with EST
  const formatDisplayTime = (dateString: string) => {
    const date = new Date(dateString)
    return date.toLocaleTimeString(lang === "fr" ? "fr-FR" : "en-US", {
      hour: "2-digit",
      minute: "2-digit",
    }) + " EST"
  }

  // Get comprehensive session status (status changes to LIVE 5 minutes before start)
  const getSessionStatus = (session: LiveSession) => {
    const now = currentTime
    const sessionDate = new Date(session.date)
    const sessionEnd = new Date(sessionDate.getTime() + session.duration * 60000)
    const earlyStartTime = new Date(sessionDate.getTime() - 5 * 60000) // 5 minutes before
    const slotsLeft = session.maxParticipants - session.participantCount
    const minutesUntilStart = Math.floor((sessionDate.getTime() - now.getTime()) / 60000)

    // Check if expired
    if (now > sessionEnd) {
      return {
        type: 'expired',
        text: t("Expiré", "Expired"),
        color: "bg-gray-400/50 dark:bg-gray-600/50",
        icon: XCircle
      }
    }

    // Check if live (status changes 5 minutes before scheduled time)
    if (session.status === 'LIVE' || (now >= earlyStartTime && now < sessionEnd)) {
      return {
        type: 'live',
        text: t("LIVE", "LIVE"),
        color: "bg-[#06f957] text-black",
        icon: PlayCircle,
        pulse: true
      }
    }

    // Check if starting soon (within 15 minutes)
    if (minutesUntilStart > 0 && minutesUntilStart <= 15) {
      return {
        type: 'starting',
        text: t(`Démarre dans ${minutesUntilStart} min`, `Starts in ${minutesUntilStart} min`),
        color: "bg-orange-400/50 dark:bg-orange-600/50",
        icon: Clock
      }
    }

    // Check slots
    if (slotsLeft === 0) {
      return {
        type: 'full',
        text: t("Complet", "Full"),
        color: "bg-red-400/50 dark:bg-zinc-600/50",
        icon: XCircle
      }
    }

    if (slotsLeft <= 5) {
      return {
        type: 'limited',
        text: t(`${slotsLeft} places restantes`, `${slotsLeft} spots left`),
        color: "bg-yellow-400/50",
        icon: Users
      }
    }

    // Scheduled
    return {
      type: 'scheduled',
      text: t("Programmé", "Scheduled"),
      color: "bg-blue-400/50 dark:bg-blue-600/50",
      icon: Calendar
    }
  }

  // Get timer display for session
  const getSessionTimer = (session: LiveSession) => {
    const now = currentTime
    const sessionDate = new Date(session.date)
    const sessionEnd = new Date(sessionDate.getTime() + session.duration * 60000)
    const earlyStartTime = new Date(sessionDate.getTime() - 5 * 60000) // 5 minutes before

    // If session is live (5 min before or after start)
    if (now >= earlyStartTime && now < sessionEnd) {
      const elapsed = Math.floor((now.getTime() - earlyStartTime.getTime()) / 1000)
      const hours = Math.floor(elapsed / 3600)
      const minutes = Math.floor((elapsed % 3600) / 60)
      const seconds = elapsed % 60

      // Format with leading zeros: 00h 15m 32s
      const formattedHours = hours.toString().padStart(2, '0')
      const formattedMinutes = minutes.toString().padStart(2, '0')
      const formattedSeconds = seconds.toString().padStart(2, '0')

      return {
        type: 'active',
        text: t(
          `Active depuis ${formattedHours}h ${formattedMinutes}m ${formattedSeconds}s`,
          `Active For ${formattedHours}h ${formattedMinutes}m ${formattedSeconds}s`
        ),
        formatted: `${formattedHours}h ${formattedMinutes}m ${formattedSeconds}s`,
        hours,
        minutes,
        seconds
      }
    }

    // If session is upcoming, show countdown
    const timeUntilStart = sessionDate.getTime() - now.getTime()

    if (timeUntilStart > 0) {
      const totalSeconds = Math.floor(timeUntilStart / 1000)
      const days = Math.floor(totalSeconds / 86400)
      const hours = Math.floor((totalSeconds % 86400) / 3600)
      const minutes = Math.floor((totalSeconds % 3600) / 60)
      const seconds = totalSeconds % 60

      // Format based on time remaining
      let formatted: string
      let text: string

      if (days > 0) {
        // Show days: 02d 09h 45m
        const formattedDays = days.toString().padStart(2, '0')
        const formattedHours = hours.toString().padStart(2, '0')
        const formattedMinutes = minutes.toString().padStart(2, '0')
        formatted = `${formattedDays}d ${formattedHours}h ${formattedMinutes}m`
        text = t(
          `Démarre dans ${formattedDays}d ${formattedHours}h ${formattedMinutes}m`,
          `Starts In ${formattedDays}d ${formattedHours}h ${formattedMinutes}m`
        )
      } else if (hours > 0) {
        // Show hours and minutes: 2h 30m 05s
        const formattedHours = hours.toString().padStart(2, '0')
        const formattedMinutes = minutes.toString().padStart(2, '0')
        const formattedSeconds = seconds.toString().padStart(2, '0')
        formatted = `${formattedHours}h ${formattedMinutes}m ${formattedSeconds}s`
        text = t(
          `Démarre dans ${formattedHours}h ${formattedMinutes}m ${formattedSeconds}s`,
          `Starts In ${formattedHours}h ${formattedMinutes}m ${formattedSeconds}s`
        )
      } else {
        // Show minutes and seconds: 15m 32s
        const formattedMinutes = minutes.toString().padStart(2, '0')
        const formattedSeconds = seconds.toString().padStart(2, '0')
        formatted = `${formattedMinutes}m ${formattedSeconds}s`
        text = t(
          `Démarre dans ${formattedMinutes}m ${formattedSeconds}s`,
          `Starts In ${formattedMinutes}m ${formattedSeconds}s`
        )
      }

      return {
        type: 'starts',
        text,
        formatted,
        days,
        hours,
        minutes,
        seconds
      }
    }

    return null
  }

  // Get tutor profile image - prioritize DB profileImage, fallback to email-based avatar
  const getTutorProfileImage = (session: LiveSession) => {
    if (!session.createdBy) return null

    const tutorEmail = session.createdBy.email || ''
    const profileImage = session.createdBy.profileImage || ''

    // If profileImage exists in DB, use it directly (it's already an absolute URL from backend)
    if (profileImage && profileImage.trim() !== '') {
      // Backend saves absolute URLs, but handle both absolute and relative for safety
      if (profileImage.startsWith('http://') || profileImage.startsWith('https://')) {
        return profileImage // Already absolute URL
      } else if (profileImage.startsWith('/uploads') || profileImage.startsWith('/')) {
        // Relative URL - convert to absolute
        const backendUrl = process.env.NEXT_PUBLIC_API_URL?.replace('/api', '') || getSocketUrl()
        return `${backendUrl}${profileImage.startsWith('/') ? '' : '/'}${profileImage}`
      } else {
        // No leading slash - assume it's a relative path
        const backendUrl = process.env.NEXT_PUBLIC_API_URL?.replace('/api', '') || getSocketUrl()
        return `${backendUrl}/uploads/${profileImage}`
      }
    }

    // Fallback to email-based avatar (Gravatar, DiceBear, etc.)
    return getComprehensiveProfilePictureUrl(tutorEmail, '')
  }

  // Get weekly schedule data — uses all fetched sessions (includes LIVE + SCHEDULED), filtered to not-yet-expired
  const getWeeklySchedule = () => {
    const now = new Date()
    const day = now.getDay()
    const diffToMon = day === 0 ? -6 : 1 - day
    const weekStart = new Date(now)
    weekStart.setDate(now.getDate() + diffToMon)
    weekStart.setHours(0, 0, 0, 0)

    const weekDays = []
    for (let i = 0; i < 7; i++) {
      const d = new Date(weekStart)
      d.setDate(weekStart.getDate() + i)
      weekDays.push(d)
    }

    const allForSchedule = [...sessions, ...upcomingSessions.filter(u => !sessions.some(s => s.id === u.id))]
    const nowMs = Date.now()

    return weekDays.map(day => {
      const daySessions = allForSchedule.filter(session => {
        const backendStatus = (session.status || '').toUpperCase()
        if (backendStatus === 'COMPLETED' || backendStatus === 'CANCELLED') return false
        const sessionDate = new Date(session.date)
        const sessionEnd = sessionDate.getTime() + (session.duration || 60) * 60000
        if (sessionEnd <= nowMs) return false
        return sessionDate.toDateString() === day.toDateString()
      })
      return { day, sessions: daySessions }
    })
  }

  const weeklySchedule = getWeeklySchedule()

  // Full page loading skeleton
  if (loading && sessions.length === 0 && upcomingSessions.length === 0) {
    return (
      <PageShell>
        <div className="relative min-h-screen w-full overflow-x-hidden bg-white dark:bg-black">
          {/* Hero skeleton - full width */}
          <div className="relative overflow-hidden bg-zinc-200 dark:bg-zinc-800 animate-pulse" style={{ minHeight: '40vh' }}>
            <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-[#2ECC71]/40" />
            <div className="absolute inset-0 flex flex-col justify-end">
              <div className="max-w-[1400px] mx-auto px-6 lg:px-12 pb-16 w-full space-y-4">
                <div className="h-7 w-56 bg-black/10 dark:bg-white/10" />
                <div className="h-16 w-72 bg-black/10 dark:bg-white/10" />
                <div className="h-16 w-48 bg-black/10 dark:bg-white/10" />
                <div className="space-y-2">
                  <div className="h-4 w-full max-w-xl bg-black/5 dark:bg-white/5" />
                  <div className="h-4 w-5/6 max-w-lg bg-black/5 dark:bg-white/5" />
                </div>
                <div className="flex gap-3 pt-2">
                  <div className="h-12 w-40 bg-black/10 dark:bg-white/10" />
                  <div className="h-12 w-36 bg-black/5 dark:bg-white/5" />
                </div>
              </div>
            </div>
          </div>

          <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <main className="py-10 sm:py-12">
              {/* Search card skeleton */}
              <div className="rounded-2xl border border-black/5 dark:border-white/10 bg-white dark:bg-zinc-900/60 p-5 shadow-sm mb-12">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="h-12 bg-black/5 dark:bg-white/5 rounded-xl animate-pulse" />
                  <div className="h-12 bg-black/5 dark:bg-white/5 rounded-xl animate-pulse" />
                  <div className="h-12 bg-black/5 dark:bg-white/5 rounded-xl animate-pulse" />
                </div>
              </div>

              {/* Section title skeleton */}
              <div className="h-8 w-72 bg-black/10 dark:bg-white/10 rounded-lg animate-pulse mb-6" />

              {/* Cards skeleton */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-16">
                {[...Array(6)].map((_, i) => (
                  <div key={i} className="rounded-2xl border border-black/5 dark:border-white/10 bg-white dark:bg-zinc-900/60 p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="size-10 rounded-full bg-black/5 dark:bg-white/5 animate-pulse" />
                        <div className="space-y-1.5">
                          <div className="h-3.5 w-24 bg-black/5 dark:bg-white/5 rounded animate-pulse" />
                          <div className="h-2.5 w-16 bg-black/5 dark:bg-white/5 rounded animate-pulse" />
                        </div>
                      </div>
                      <div className="h-5 w-16 bg-black/5 dark:bg-white/5 rounded-full animate-pulse" />
                    </div>
                    <div className="h-5 w-3/4 bg-black/10 dark:bg-white/10 rounded animate-pulse" />
                    <div className="h-4 w-1/2 bg-black/5 dark:bg-white/5 rounded animate-pulse" />
                    <div className="flex gap-2">
                      <div className="h-6 w-20 bg-black/5 dark:bg-white/5 rounded-full animate-pulse" />
                      <div className="h-6 w-10 bg-black/5 dark:bg-white/5 rounded-full animate-pulse" />
                    </div>
                    <div className="h-1.5 w-full bg-black/5 dark:bg-white/5 rounded-full animate-pulse" />
                    <div className="h-11 w-full bg-black/10 dark:bg-white/10 rounded-xl animate-pulse" />
                  </div>
                ))}
              </div>
            </main>
          </div>
        </div>
      </PageShell>
    )
  }

  return (
    <PageShell>
      <div className="relative min-h-screen w-full overflow-x-hidden bg-white dark:bg-black">

        {/* Hero Section - full width outside max-w container */}
        <section className="relative overflow-hidden" style={{ minHeight: '40vh' }}>
          <Image
            src="https://images.unsplash.com/photo-1524178232363-1fb2b075b655?w=1920&q=80"
            alt={t("Sessions live en classe", "Live classroom sessions")}
            fill
            className="object-cover"
            priority
            style={{ filter: 'brightness(0.52)' }}
          />
          {/* Left green accent strip */}
          <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-[#2ECC71]" />

          <div className="absolute inset-0 flex flex-col justify-end">
            <div className="max-w-[1400px] mx-auto px-6 lg:px-12 pb-10 w-full">
              {/* Pill */}
              <div className="inline-flex items-center gap-2 bg-[#2ECC71] px-4 py-1.5 mb-5">
                <Video className="w-3.5 h-3.5 text-black" />
                <span className="text-xs font-bold uppercase tracking-[0.2em] text-black">
                  {t('Sessions en direct TCF / TEF', 'Live TCF / TEF Sessions')}
                </span>
              </div>

              <h1 className="text-4xl md:text-6xl font-black text-white uppercase tracking-tighter leading-none mb-4">
                {t('Aura', 'Aura')}<br />
                <span className="text-[#2ECC71]">{t('Live', 'Live')}</span>
              </h1>

              <p className="text-base md:text-lg text-white/80 max-w-xl mb-8 leading-relaxed">
                {t(
                  'Apprenez en direct avec des experts certifiés TCF/TEF. Posez vos questions, pratiquez en temps réel et progressez plus vite grâce à des sessions interactives conçues pour vous.',
                  'Learn live with certified TCF/TEF experts. Ask questions, practice in real time, and progress faster with interactive sessions built for you.'
                )}
              </p>

              <div className="flex flex-wrap gap-3 items-center">
                <Link
                  href="/avantages-pro"
                  className="inline-flex items-center gap-2 h-12 px-8 bg-[#2ECC71] hover:bg-[#27AE60] text-black font-bold text-sm uppercase tracking-wider transition-colors"
                  style={{ borderRadius: 0 }}
                >
                  <HeadphonesIcon className="w-4 h-4" />
                  {t('Besoin d\'un accompagnement ?', 'Need guidance?')}
                </Link>

                {sessions.length > 0 && (
                  <div className="ml-auto hidden md:flex items-center gap-3 bg-black/40 backdrop-blur-sm px-5 py-3 border border-white/20">
                    <CalendarCheck2 className="w-5 h-5 text-[#2ECC71]" />
                    <div>
                      <p className="text-xs text-white/60 uppercase tracking-wide">{t('Disponibles', 'Available')}</p>
                      <p className="text-xl font-black text-white">{sessions.length}</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <main className="py-10 sm:py-14">

            {/* Search/Filter Bar - Clean Floating Card */}
            <section id="sessions" className="relative z-20 mb-10 scroll-mt-24">
              <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/80 backdrop-blur p-4 sm:p-5 shadow-sm hover:shadow-md transition-shadow">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {/* Search Input */}
                    <label className="flex flex-col w-full">
                      <div className="flex w-full flex-1 items-stretch  h-12">
                        <div className="text-black dark:text-white flex bg-black/5 dark:bg-white/5 items-center justify-center pl-4 rounded-l-xl">
                          <Search className="w-5 h-5" />
                        </div>
                        <Input
                          className="form-input flex w-full min-w-0 flex-1 resize-none overflow-hidden rounded-r-xl text-black dark:text-white focus:outline-0 focus:ring-2 focus:ring-[#2ECC71] border-none bg-black/5 dark:bg-white/5 h-full placeholder:text-[#5f8c6e] dark:placeholder:text-gray-400 px-4 text-base font-normal leading-normal"
                          placeholder={t("Rechercher des sessions ou experts...", "Search for sessions or experts...")}
                          value={searchTerm}
                          onChange={(e) => setSearchTerm(e.target.value)}
                          style={{ fontFamily: 'Inter, sans-serif' }}
                        />
                      </div>
                    </label>

                    {/* Category Dropdown */}
                    <div className="relative">
                      <button
                        data-category-dropdown
                        onClick={() => setShowCategoryDropdown(!showCategoryDropdown)}
                        className="flex h-12 w-full items-center justify-between gap-x-2  bg-black/5 dark:bg-white/5 px-4 hover:bg-black/10 dark:hover:bg-white/10 transition-colors border border-white/30 dark:border-white/10"
                      >
                        <p className="text-black dark:text-white text-base font-medium leading-normal" style={{ fontFamily: 'Inter, sans-serif' }}>
                          {selectedCategory === "all" ? t("Catégorie", "Category") : getCategoryLabel(selectedCategory, lang)}
                        </p>
                        <ChevronDown className={`w-5 h-5 text-black dark:text-white transition-transform ${showCategoryDropdown ? 'rotate-180' : ''}`} />
                      </button>

                      {/* Category Dropdown */}
                      {showCategoryDropdown && (
                        <div data-category-dropdown-menu className="absolute top-full left-0 mt-2 w-full bg-white/90 dark:bg-background-dark/90 backdrop-blur-xl  border border-[#2ECC71]/18 dark:border-[#2ECC71]/12 shadow-xl z-50">
                          <div className="p-2">
                            <button
                              onClick={() => {
                                setSelectedCategory("all")
                                setShowCategoryDropdown(false)
                              }}
                              className={`w-full text-left px-3 py-2 text-sm transition-colors ${selectedCategory === "all"
                                ? 'bg-[#2ECC71]/20 text-[#2ECC71] font-medium'
                                : 'text-black dark:text-white hover:bg-[#2ECC71]/10'
                                }`}
                              style={{ fontFamily: 'Inter, sans-serif' }}
                            >
                              {t("Toutes", "All")}
                            </button>
                            {categories.map((cat) => (
                              <button
                                key={cat}
                                onClick={() => {
                                  setSelectedCategory(cat)
                                  setShowCategoryDropdown(false)
                                }}
                                className={`w-full text-left px-3 py-2 text-sm transition-colors ${selectedCategory === cat
                                  ? 'bg-[#2ECC71]/20 text-[#2ECC71] font-medium'
                                  : 'text-black dark:text-white hover:bg-[#2ECC71]/10'
                                  }`}
                                style={{ fontFamily: 'Inter, sans-serif' }}
                              >
                                {cat}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Level Dropdown */}
                    <div className="relative">
                      <button
                        data-level-dropdown
                        onClick={() => setShowLevelDropdown(!showLevelDropdown)}
                        className="flex h-12 w-full items-center justify-between gap-x-2  bg-black/5 dark:bg-white/5 px-4 hover:bg-black/10 dark:hover:bg-white/10 transition-colors border border-white/30 dark:border-white/10"
                      >
                        <p className="text-black dark:text-white text-base font-medium leading-normal" style={{ fontFamily: 'Inter, sans-serif' }}>
                          {selectedLevel === "all" ? t("Niveau", "Level") : selectedLevel}
                        </p>
                        <ChevronDown className={`w-5 h-5 text-black dark:text-white transition-transform ${showLevelDropdown ? 'rotate-180' : ''}`} />
                      </button>

                      {/* Level Dropdown */}
                      {showLevelDropdown && (
                        <div data-level-dropdown-menu className="absolute top-full left-0 mt-2 w-full bg-white/90 dark:bg-background-dark/90 backdrop-blur-xl  border border-[#2ECC71]/18 dark:border-[#2ECC71]/12 shadow-xl z-50">
                          <div className="p-2">
                            <button
                              onClick={() => {
                                setSelectedLevel("all")
                                setShowLevelDropdown(false)
                              }}
                              className={`w-full text-left px-3 py-2 text-sm transition-colors ${selectedLevel === "all"
                                ? 'bg-[#2ECC71]/20 text-[#2ECC71] font-medium'
                                : 'text-black dark:text-white hover:bg-[#2ECC71]/10'
                                }`}
                              style={{ fontFamily: 'Inter, sans-serif' }}
                            >
                              {t("Tous", "All")}
                            </button>
                            {levels.map((level) => (
                              <button
                                key={level}
                                onClick={() => {
                                  setSelectedLevel(level)
                                  setShowLevelDropdown(false)
                                }}
                                className={`w-full text-left px-3 py-2 text-sm transition-colors ${selectedLevel === level
                                  ? 'bg-[#2ECC71]/20 text-[#2ECC71] font-medium'
                                  : 'text-black dark:text-white hover:bg-[#2ECC71]/10'
                                  }`}
                                style={{ fontFamily: 'Inter, sans-serif' }}
                              >
                                {level}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Active filters summary */}
                  {(searchTerm || selectedCategory !== "all" || selectedLevel !== "all") && (
                    <div className="mt-3 flex items-center gap-2 flex-wrap pt-3 border-t border-slate-200 dark:border-zinc-800">
                      <span className="text-xs text-slate-500 dark:text-slate-400">{t("Filtres actifs:", "Active filters:")}</span>
                      {searchTerm && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400">
                          {searchTerm}
                          <button onClick={() => setSearchTerm("")} className="hover:text-emerald-900 dark:hover:text-emerald-300">
                            <XCircle className="h-3 w-3" />
                          </button>
                        </span>
                      )}
                      {selectedCategory !== "all" && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400">
                          {selectedCategory}
                          <button onClick={() => setSelectedCategory("all")} className="hover:text-emerald-900 dark:hover:text-emerald-300">
                            <XCircle className="h-3 w-3" />
                          </button>
                        </span>
                      )}
                      {selectedLevel !== "all" && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400">
                          {selectedLevel}
                          <button onClick={() => setSelectedLevel("all")} className="hover:text-emerald-900 dark:hover:text-emerald-300">
                            <XCircle className="h-3 w-3" />
                          </button>
                        </span>
                      )}
                    </div>
                  )}
              </div>
            </section>

            {/* Error State */}
            {error && !loading && (
              <div className="flex items-center justify-center py-12">
                <div className="flex items-center gap-3 text-red-600">
                  <AlertCircle className="h-6 w-6" />
                  <span className="text-lg">{error}</span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleRetry}
                    className="ml-4"
                  >
                    {t("Réessayer", "Retry")}
                  </Button>
                </div>
              </div>
            )}

            {/* Content - only show when not loading */}
            {!loading && !error && (
              <>
                {/* Available Live Sessions Section */}
                <div className="flex items-end justify-between gap-4 mb-6">
                  <div>
                    <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A] dark:text-white">
                      {t("Sessions Live", "Live Sessions")} <span className="text-[#06f957]">{t("Disponibles", "Available")}</span>
                    </h2>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                      {filteredSessions.length > 0
                        ? t(`${filteredSessions.length} session${filteredSessions.length > 1 ? 's' : ''} correspondant à votre recherche`, `${filteredSessions.length} session${filteredSessions.length > 1 ? 's' : ''} matching your search`)
                        : t("Découvrez nos prochaines sessions", "Discover our upcoming sessions")}
                    </p>
                  </div>
                </div>

                {/* Session Cards Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-24">
                  {loading && sessions.length === 0 ? (
                    // Skeletons for sessions
                    [...Array(6)].map((_, i) => (
                      <div key={i} className="glass-card  p-6 flex flex-col gap-6 animate-pulse">
                        <div className="flex items-center justify-between">
                          <div className="size-12 rounded-full bg-muted" />
                          <div className="h-6 w-20 bg-muted rounded-full" />
                        </div>
                        <div className="space-y-3">
                          <div className="h-6 w-3/4 bg-muted rounded" />
                          <div className="h-4 w-1/2 bg-muted rounded" />
                          <div className="h-4 w-full bg-muted rounded" />
                        </div>
                        <div className="h-10 w-full bg-muted rounded-xl" />
                      </div>
                    ))
                  ) : filteredSessions.length === 0 ? (
                    <div className="col-span-full rounded-2xl border border-dashed border-slate-300 dark:border-zinc-700 bg-slate-50/50 dark:bg-zinc-900/30 text-center py-16 px-6">
                      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm">
                        <Video className="h-6 w-6 text-slate-400" />
                      </div>
                      <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-1.5">
                        {t("Aucune session trouvée", "No sessions found")}
                      </h3>
                      <p className="text-sm text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                        {t("Essayez de modifier vos filtres ou revenez plus tard pour découvrir de nouvelles sessions.", "Try adjusting your filters or check back later for new sessions.")}
                      </p>
                      {(searchTerm || selectedCategory !== "all" || selectedLevel !== "all") && (
                        <button
                          onClick={() => { setSearchTerm(""); setSelectedCategory("all"); setSelectedLevel("all") }}
                          className="mt-5 inline-flex items-center gap-2 h-9 px-4 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-sm font-medium hover:opacity-90 transition-opacity"
                        >
                          {t("Réinitialiser les filtres", "Reset filters")}
                        </button>
                      )}
                    </div>
                  ) : (
                    filteredSessions.slice(0, 6).map((session) => {
                      const status = getSessionStatus(session)
                      const slotsPercentage = (session.participantCount / session.maxParticipants) * 100
                      const slotsLeft = session.maxParticipants - session.participantCount
                      const instructorName = session.createdBy ? `${session.createdBy.firstName} ${session.createdBy.lastName}` : t("Instructeur", "Instructor")
                      const instructorInitials = session.createdBy ? `${session.createdBy.firstName[0]}${session.createdBy.lastName[0]}` : "IN"
                      const tutorProfileImage = getTutorProfileImage(session)
                      const StatusIcon = status?.icon || Calendar

                      return (
                        <div key={session.id} className="group rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-5 flex flex-col gap-4 shadow-sm hover:shadow-lg hover:border-emerald-200 dark:hover:border-emerald-900/60 hover:-translate-y-0.5 transition-all duration-300">
                          {/* Instructor & Status */}
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <div className="relative">
                                {tutorProfileImage ? (
                                  <Image
                                    src={tutorProfileImage}
                                    alt={instructorName}
                                    width={40}
                                    height={40}
                                    className="rounded-full border-2 border-[#06f957]/30 object-cover"
                                    onError={(e) => {
                                      // Fallback to initials if image fails
                                      const target = e.target as HTMLImageElement
                                      target.style.display = 'none'
                                      const parent = target.parentElement
                                      if (parent) {
                                        parent.innerHTML = `<div class="w-10 h-10 rounded-full border-2 border-[#06f957]/30 bg-[#06f957]/20 flex items-center justify-center text-[#06f957] font-bold text-sm">${instructorInitials}</div>`
                                      }
                                    }}
                                  />
                                ) : (
                                  <div className="bg-center bg-no-repeat aspect-square bg-cover rounded-full size-10 border-2 border-[#06f957]/30 bg-[#06f957]/20 flex items-center justify-center">
                                    <span className="text-[#06f957] font-bold text-sm">{instructorInitials}</span>
                                  </div>
                                )}
                              </div>
                              <div>
                                <p className="font-bold text-sm text-[#1A1A1A] dark:text-[#E0E0E0]">{instructorName}</p>
                                <p className="text-xs text-[#555555] dark:text-[#AAAAAA]">{t("Expert", "Expert")}</p>
                              </div>
                            </div>
                            {status && (
                              <div className={`flex items-center gap-1.5 ${status.type === 'live' ? 'bg-[#06f957] text-black' : status.color} text-black dark:text-white font-bold text-xs py-1 px-3 rounded-full ${status.pulse ? 'pulse-live' : ''}`}>
                                <StatusIcon className="h-3 w-3" />
                                <span>{status.text}</span>
                              </div>
                            )}
                          </div>

                          {/* Session Title */}
                          <h3 className="text-xl font-bold text-[#1A1A1A] dark:text-[#E0E0E0]">{session.title}</h3>

                          {/* Date/Time */}
                          <div className="flex items-center gap-2 text-sm text-[#1A1A1A] dark:text-[#E0E0E0] font-medium">
                            <Calendar className="h-4 w-4" />
                            <p>{formatDisplayDate(session.date)}, {formatDisplayTime(session.date)}</p>
                          </div>

                          {/* Timer Display */}
                          {(() => {
                            const timer = getSessionTimer(session)
                            if (timer) {
                              return (
                                <div className="flex items-center gap-2 text-lg font-bold text-[#06f957]">
                                  <Clock className="h-5 w-5" />
                                  <span>{timer.type === 'active' ? t("Active depuis", "Active For") : t("Démarre dans", "Starts In")} {timer.formatted || timer.text}</span>
                                </div>
                              )
                            }
                            return null
                          })()}

                          {/* Tags */}
                          <div className="flex items-center gap-2">
                            {(() => {
                              const color = getCategoryColor()
                              return (
                                <span className={`text-xs font-semibold py-1 px-3 rounded-full ${color.bg} ${color.text}`}>
                                  {getCategoryLabel(session.category ?? undefined, lang)}
                                </span>
                              )
                            })()}
                            <span className="text-xs font-semibold py-1 px-3 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                              {session.level || t("Tous niveaux", "All levels")}
                            </span>
                          </div>

                          {/* Slots Progress */}
                          <div>
                            <div className="flex justify-between text-xs font-medium text-[#555555] dark:text-[#AAAAAA] mb-1">
                              <span>{t("Places remplies", "Slots Filled")}</span>
                              <span className={slotsLeft === 0 ? 'text-red-500 font-bold' : slotsLeft <= 5 ? 'text-yellow-500 font-bold' : ''}>
                                {session.participantCount} / {session.maxParticipants} {slotsLeft > 0 && `(${slotsLeft} ${t("restantes", "left")})`}
                              </span>
                            </div>
                            <div className="w-full bg-black/10 dark:bg-white/10 rounded-full h-1.5">
                              <div
                                className={`h-1.5 rounded-full ${slotsLeft === 0 ? 'bg-red-500' : slotsLeft <= 5 ? 'bg-yellow-500' : 'bg-[#06f957]'}`}
                                style={{ width: `${slotsPercentage}%` }}
                              ></div>
                            </div>
                          </div>

                          {/* Action Buttons */}
                          <div className="mt-2 flex items-center gap-3">
                            {status?.type === 'expired' ? (
                              <Button
                                disabled
                                className="flex-1 flex max-w-full cursor-not-allowed items-center justify-center overflow-hidden h-11 bg-gray-400/50 text-gray-600 gap-2 text-sm font-bold tracking-wide"
                              >
                                <XCircle className="h-4 w-4" />
                                {t("Session terminée", "Session Ended")}
                              </Button>
                            ) : status?.type === 'live' ? (
                              <Button
                                onClick={() => handleJoinSession(session)}
                                className="flex-1 flex max-w-full cursor-pointer items-center justify-center overflow-hidden h-11 bg-[#06f957] hover:bg-[#06f957]/90 text-black gap-2 text-sm font-bold tracking-wide transition-transform hover:scale-105"
                              >
                                <PlayCircle className="h-4 w-4" />
                                {t("Rejoindre maintenant", "Join Now")}
                              </Button>
                            ) : status?.type === 'full' ? (
                              <Button
                                disabled
                                className="flex-1 flex max-w-full cursor-not-allowed items-center justify-center overflow-hidden h-11 bg-red-400/50 text-red-700 gap-2 text-sm font-bold tracking-wide"
                              >
                                <XCircle className="h-4 w-4" />
                                {t("Complet", "Full")}
                              </Button>
                            ) : canAccess(session.requiredTier) ? (
                              <Button
                                onClick={() => handleJoinSession(session)}
                                className="flex-1 flex max-w-full cursor-pointer items-center justify-center overflow-hidden h-11 bg-[#06f957] text-black gap-2 text-sm font-bold tracking-wide transition-transform hover:scale-105"
                              >
                                {status?.type === 'starting' ? (
                                  <>
                                    <Clock className="h-4 w-4" />
                                    {t("Rejoindre bientôt", "Join Soon")}
                                  </>
                                ) : (
                                  <>
                                    <UserPlus className="h-4 w-4" />
                                    {t("S'inscrire", "Register")}
                                  </>
                                )}
                              </Button>
                            ) : (
                              <Button
                                onClick={() => {
                                  toast.error(t("Upgradez votre abonnement", "Upgrade your subscription"))
                                  router.push("/abonnement")
                                }}
                                className="flex-1 flex max-w-full cursor-pointer items-center justify-center overflow-hidden h-11 bg-[#06f957]/20 text-[#06f957] gap-2 text-sm font-bold tracking-wide transition-colors hover:bg-[#06f957]/30"
                              >
                                <Lock className="h-4 w-4" />
                                {t("Upgrade requis", "Upgrade Required")}
                              </Button>
                            )}
                            {status?.type !== 'expired' && status?.type !== 'live' && (
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <button className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center glass-chip hover:bg-white/70 dark:hover:bg-black/50 transition-colors">
                                    <MoreVertical className="h-5 w-5 text-[#1A1A1A] dark:text-[#E0E0E0]" />
                                  </button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuItem onClick={() => handleSetReminder(session.id, '5min')}>
                                    <Clock className="h-4 w-4 mr-2" />
                                    {t("5 min avant", "5 min before")}
                                  </DropdownMenuItem>
                                  <DropdownMenuItem onClick={() => handleSetReminder(session.id, '10min')}>
                                    <Clock className="h-4 w-4 mr-2" />
                                    {t("10 min avant", "10 min before")}
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            )}
                          </div>
                        </div>
                      )
                    })
                  )}
                </div>

                {/* Weekly Schedule Section */}
                <div className="mt-20">
                  <div className="flex items-end justify-between gap-4 mb-6">
                    <div>
                      <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A] dark:text-white">
                        {t("Programme", "Weekly")} <span className="text-[#06f957]">{t("Hebdomadaire", "Schedule")}</span>
                      </h2>
                      <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                        {t("Aperçu des sessions à venir cette semaine", "Overview of upcoming sessions this week")}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full glass-chip hover:bg-white/70 dark:hover:bg-black/50 transition-colors">
                        <ChevronDown className="h-5 w-5 text-[#1A1A1A] dark:text-[#E0E0E0] rotate-90" />
                      </button>
                      <button className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full glass-chip hover:bg-white/70 dark:hover:bg-black/50 transition-colors">
                        <ChevronDown className="h-5 w-5 text-[#1A1A1A] dark:text-[#E0E0E0] -rotate-90" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-6">
                    {loading && upcomingSessions.length === 0 ? (
                      // Skeletons for weekly schedule
                      [...Array(5)].map((_, i) => (
                        <div key={i} className="glass-card  p-4 flex flex-col gap-4 animate-pulse">
                          <div className="text-center pb-3 border-b border-white/30 dark:border-white/10">
                            <div className="h-5 w-20 bg-muted rounded mx-auto mb-2" />
                            <div className="h-4 w-16 bg-muted rounded mx-auto" />
                          </div>
                          <div className="space-y-3">
                            <div className="h-16 w-full bg-muted rounded" />
                            <div className="h-16 w-full bg-muted rounded" />
                          </div>
                        </div>
                      ))
                    ) : (
                      weeklySchedule.map((dayData, index) => {
                        const dayName = dayData.day.toLocaleDateString(lang === "fr" ? "fr-FR" : "en-US", { weekday: "long" })
                        const dayDate = dayData.day.toLocaleDateString(lang === "fr" ? "fr-FR" : "en-US", { month: "short", day: "numeric" })
                        const hasSessions = dayData.sessions.length > 0
                        const isToday = dayData.day.toDateString() === new Date().toDateString()

                        return (
                          <div key={index} className={`glass-card p-4 flex flex-col gap-4 h-80 ${isToday ? 'bg-[#06f957]/20 dark:bg-[#06f957]/20 border-[#06f957]/50' : ''}`}>
                            {/* Day Header */}
                            <div className={`text-center pb-3 border-b ${isToday ? 'border-[#06f957]/40 dark:border-[#06f957]/40' : 'border-white/30 dark:border-white/10'}`}>
                              <p className="font-bold text-lg text-[#1A1A1A] dark:text-[#E0E0E0]">{dayName}</p>
                              <p className="text-sm text-[#555555] dark:text-[#AAAAAA]">{dayDate}</p>
                            </div>

                            {/* Sessions */}
                            <div className="space-y-3 flex-1 min-h-0 overflow-y-auto pr-0.5" style={{ scrollbarWidth: 'thin', scrollbarColor: 'rgba(6,249,87,0.3) transparent' }}>
                              {hasSessions ? (
                                dayData.sessions.map((session) => {
                                  const sessionStatus = getSessionStatus(session)
                                  const isFull = sessionStatus?.text === t("Complet", "Full")
                                  const instructorName = session.createdBy ? `${session.createdBy.firstName} ${session.createdBy.lastName}` : t("Instructeur", "Instructor")

                                  return (
                                    <div key={session.id} className="glass-chip p-3 relative">
                                      {isFull && (
                                        <div className="absolute top-2 right-2 flex items-center gap-2 bg-red-400/50 dark:bg-zinc-600/50 text-black dark:text-white font-bold text-[10px] py-0.5 px-2 rounded-full">
                                          {t("Complet", "Full")}
                                        </div>
                                      )}
                                      <p className="text-sm font-bold text-[#1A1A1A] dark:text-[#E0E0E0] pr-16">{session.title}</p>
                                      <p className="text-xs text-[#555555] dark:text-[#AAAAAA] mt-1">
                                        {formatTime(session.date)} - {t("par", "by")} {instructorName}
                                      </p>
                                      <div className="flex items-center justify-between mt-2">
                                        {(() => {
                                          const color = getCategoryColor()
                                          return (
                                            <span className={`text-xs font-semibold py-1 px-2 rounded-full ${color.bg} ${color.text}`}>
                                              {getCategoryLabel(session.category ?? undefined, lang)}
                                            </span>
                                          )
                                        })()}
                                        <button
                                          className={`flex items-center justify-center size-7 rounded-full ${isFull ? 'bg-zinc-400/50 dark:bg-zinc-700/50 text-[#555555] dark:text-[#AAAAAA] cursor-not-allowed' : 'bg-[#06f957]/20 hover:bg-[#06f957]/30 text-[#06f957] transition-colors'}`}
                                          onClick={() => !isFull && handleSetReminder(session.id, '5min')}
                                          disabled={isFull}
                                        >
                                          <Bell className="h-4 w-4" />
                                        </button>
                                      </div>
                                    </div>
                                  )
                                })
                              ) : (
                                <div className="flex-1 flex items-center justify-center">
                                  <p className="text-center text-sm text-[#555555] dark:text-[#AAAAAA] font-medium">
                                    {t("Aucune session programmée.", "No sessions scheduled.")}
                                  </p>
                                </div>
                              )}
                            </div>
                          </div>
                        )
                      }))}
                  </div>
                </div>
              </>
            )}
          </main>
        </div>
      </div>
    </PageShell>
  )
}
