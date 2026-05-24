"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { useLang } from "./language-provider"
import { useAuth } from "@/contexts/AuthContext"
import { Button } from "@/components/ui/button"
import { useRouter } from "next/navigation"
import { Badge } from "@/components/ui/badge"
import Link from "next/link"
import Image from "next/image"
import useEmblaCarousel from "embla-carousel-react"
import { 
  Users, 
  Calendar, 
  Clock, 
  Play, 
  Video,
  Timer,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  XCircle,
  PlayCircle,
  Camera
} from "lucide-react"
import { type LiveSession } from "@/lib/services/liveSessionService"
import { usePusher } from "@/hooks/usePusher"
import { HomePageDataService } from "@/lib/services/homePageDataService"
import { getComprehensiveProfilePictureUrl } from "@/lib/utils/profilePicture"

export default function LiveSessions() {
  const { lang } = useLang()
  const t = (fr: string, en: string) => lang === "fr" ? fr : en
  const { user } = useAuth()
  const { pusher, isConnected } = usePusher()
  const [activeSessions, setActiveSessions] = useState<LiveSession[]>([])
  const [recentSessions, setRecentSessions] = useState<LiveSession[]>([])
  const [loading, setLoading] = useState(true)
  const [currentTime, setCurrentTime] = useState(new Date())
  const router = useRouter()
  const liveSessionsChannelRef = useRef<any>(null)
  const mountedRef = useRef(true)
  useEffect(() => () => { mountedRef.current = false }, [])

  // Embla carousel setup
  const [emblaRef, emblaApi] = useEmblaCarousel({
    align: "start",
    slidesToScroll: 1,
    containScroll: "trimSnaps",
    loop: false,
  })
  const [canScrollPrev, setCanScrollPrev] = useState(false)
  const [canScrollNext, setCanScrollNext] = useState(false)

  const onSelect = useCallback(() => {
    if (!emblaApi) return
    setCanScrollPrev(emblaApi.canScrollPrev())
    setCanScrollNext(emblaApi.canScrollNext())
  }, [emblaApi])

  useEffect(() => {
    if (!emblaApi) return
    onSelect()
    emblaApi.on("select", onSelect)
    emblaApi.on("reInit", onSelect)
    return () => {
      emblaApi.off("select", onSelect)
      emblaApi.off("reInit", onSelect)
    }
  }, [emblaApi, onSelect])

  const scrollPrev = useCallback(() => emblaApi?.scrollPrev(), [emblaApi])
  const scrollNext = useCallback(() => emblaApi?.scrollNext(), [emblaApi])

  // Update current time every minute
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 60000)
    return () => clearInterval(timer)
  }, [])

  const loadLiveSessions = async (forceRefresh = false) => {
    if (!user?.id) {
      if (mountedRef.current) setLoading(false)
      return
    }

    try {
      if (mountedRef.current && activeSessions.length === 0 && recentSessions.length === 0) {
        setLoading(true)
      }
      const result = await HomePageDataService.fetchHomeLiveSessions(user.id, forceRefresh)

      if (!mountedRef.current) return

      if (result.success && result.data) {
        setActiveSessions(result.data.active)
        setRecentSessions(result.data.recent)
      }
    } catch (err) {
      console.error('Failed to load live sessions:', err)
    } finally {
      if (mountedRef.current) setLoading(false)
    }
  }

  // Load live sessions
  useEffect(() => {
    if (!user?.id) {
      setLoading(false)
      return
    }
    const cached = HomePageDataService.getCachedLiveSessions(user.id)
    if (cached?.data) {
      setActiveSessions(cached.data.active)
      setRecentSessions(cached.data.recent)
      setLoading(false)
    }
    loadLiveSessions(Boolean(cached?.data))
  }, [user?.id])

  // Pusher subscription
  useEffect(() => {
    if (!pusher || !isConnected) return

    const channelName = 'live-sessions'
    const channel = pusher.subscribe(channelName)
    liveSessionsChannelRef.current = channel

    const refreshSessions = () => {
      HomePageDataService.clearLiveSessionsCache(user?.id)
      loadLiveSessions(true)
    }

    channel.bind('live-session-started', refreshSessions)
    channel.bind('live-session-ended', refreshSessions)
    channel.bind('live-session-scheduled', refreshSessions)

    return () => {
      channel.unbind('live-session-started', refreshSessions)
      channel.unbind('live-session-ended', refreshSessions)
      channel.unbind('live-session-scheduled', refreshSessions)
      pusher.unsubscribe(channelName)
    }
  }, [pusher, isConnected, user?.id])

  // Filter sessions - only show LIVE (ongoing) sessions on home page
  const visibleSessions = activeSessions.filter(session => {
    const status = session.status?.toUpperCase()
    const sessionDate = new Date(session.date)
    const sessionEnd = new Date(sessionDate.getTime() + (session.duration || 60) * 60000)
    const earlyStartTime = new Date(sessionDate.getTime() - 5 * 60000)
    const now = currentTime

    const isEffectivelyLive = now >= earlyStartTime && now < sessionEnd
    const isNotCompleted = status !== "COMPLETED" && status !== "CANCELLED"

    return (status === "LIVE" || isEffectivelyLive) && isNotCompleted
  })

  const getSessionStatus = (session: LiveSession) => {
    const now = currentTime
    const sessionDate = new Date(session.date)
    const sessionEnd = new Date(sessionDate.getTime() + (session.duration || 60) * 60000)
    const earlyStartTime = new Date(sessionDate.getTime() - 5 * 60000)
    const slotsLeft = session.maxParticipants - session.participantCount

    if (now > sessionEnd) {
      return {
        type: 'expired' as const,
        text: t("Expiré", "Expired"),
        color: "bg-gray-400/50",
        icon: XCircle
      }
    }

    if (session.status === 'LIVE' || (now >= earlyStartTime && now < sessionEnd)) {
      return {
        type: 'live' as const,
        text: "LIVE",
        color: "bg-[#06f957] text-black",
        icon: PlayCircle,
        pulse: true
      }
    }

    if (slotsLeft === 0) {
      return {
        type: 'full' as const,
        text: t("Complet", "Full"),
        color: "bg-red-400/50",
        icon: XCircle
      }
    }

    if (slotsLeft <= 5) {
      return {
        type: 'limited' as const,
        text: t(`${slotsLeft} places`, `${slotsLeft} spots`),
        color: "bg-yellow-400/50",
        icon: Users
      }
    }

    return {
      type: 'scheduled' as const,
      text: t("Programmé", "Scheduled"),
      color: "bg-blue-400/50",
      icon: Calendar
    }
  }

  const getTutorProfileImage = (session: LiveSession) => {
    if (!session.createdBy) return null
    const tutorEmail = session.createdBy.email || ''
    const profileImage = session.createdBy.profileImage || ''
    if (profileImage && profileImage.trim() !== '') {
      if (profileImage.startsWith('http://') || profileImage.startsWith('https://')) {
        return profileImage
      }
    }
    return getComprehensiveProfilePictureUrl(tutorEmail, '')
  }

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

  const formatDisplayTime = (dateString: string) => {
    const date = new Date(dateString)
    return date.toLocaleTimeString(lang === "fr" ? "fr-FR" : "en-US", {
      hour: "2-digit",
      minute: "2-digit",
    }) + " EST"
  }

  const getCategoryLabel = (category: string | null | undefined) => {
    if (!category) return "Général"
    const labels: Record<string, string> = {
      GRAMMAR: "Grammaire",
      LISTENING: "Compréhension Orale",
      READING: "Compréhension Écrite",
      VOCABULARY: "Vocabulaire",
      WRITING: "Rédaction",
      ORAL: "Expression Orale",
      TCF_TEF: "TCF / TEF",
      CONVERSATION: "Conversation",
      WORKSHOP: "Atelier",
      TCF_PREP: "Prépa TCF",
      TEF_PREP: "Prépa TEF",
    }
    return labels[category.toUpperCase()] || category
  }

  const getCategoryColor = () => {
    return { bg: 'bg-blue-100 dark:bg-blue-900/40', text: 'text-blue-700 dark:text-blue-300' }
  }

  // Loading skeleton
  if (loading) {
    return (
      <section id="live-sessions" className="py-8">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-red-500/10 rounded-lg">
              <Video className="h-6 w-6 text-red-500" />
            </div>
            <div>
              <h2 className="text-2xl font-bold">
                {t("Sessions Live", "Live Sessions")}
              </h2>
              <p className="text-sm text-muted-foreground">
                {t("Rejoignez nos experts en temps réel", "Join our experts in real-time")}
              </p>
            </div>
          </div>
          <Link href="/live">
            <Button variant="outline" className="gap-2">
              {t("Voir tout", "View all")}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
        <div className="flex gap-4 overflow-hidden">
          {[1, 2, 3].map(i => (
            <div key={i} className="min-w-[340px] h-[280px] rounded-2xl bg-muted/40 animate-pulse" />
          ))}
        </div>
      </section>
    )
  }

  // Empty state
  if (visibleSessions.length === 0) {
    return (
      <section id="live-sessions" className="py-8">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-red-500/10 rounded-lg">
              <Video className="h-6 w-6 text-red-500" />
            </div>
            <div>
              <h2 className="text-2xl font-bold">
                {t("Sessions Live", "Live Sessions")}
              </h2>
              <p className="text-sm text-muted-foreground">
                {t("Rejoignez nos experts en temps réel", "Join our experts in real-time")}
              </p>
            </div>
          </div>
          <Link href="/live">
            <Button variant="outline" className="gap-2">
              {t("Voir tout", "View all")}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>

        {/* Empty State with Camera Icon */}
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900/50 p-8 text-center">
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-red-50 dark:bg-red-900/20">
            <Camera className="h-8 w-8 text-red-500" />
          </div>
          <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-2">
            {t("Aucune session en cours", "No ongoing sessions")}
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-sm mx-auto mb-6">
            {t("Revenez plus tard ou consultez le calendrier pour découvrir les prochaines sessions live avec nos experts.", "Check back later or view the schedule to discover upcoming live sessions with our experts.")}
          </p>
          <Link href="/live">
            <Button className="bg-emerald-500 hover:bg-emerald-600 text-white gap-2">
              <Calendar className="h-4 w-4" />
              {t("Rejoindre une session", "Join a session")}
            </Button>
          </Link>
        </div>

      </section>
    )
  }

  return (
    <section id="live-sessions" className="py-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-red-500/10 rounded-lg">
            <Video className="h-6 w-6 text-red-500" />
          </div>
          <div>
            <h2 className="text-2xl font-bold">
              {t("Sessions Live", "Live Sessions")}
            </h2>
            <p className="text-sm text-muted-foreground">
              {t("Rejoignez nos experts en temps réel", "Join our experts in real-time")}
            </p>
          </div>
        </div>
        <Link href="/live">
          <Button variant="outline" className="gap-2">
            {t("Voir tout", "View all")}
            <ArrowRight className="h-4 w-4" />
          </Button>
        </Link>
      </div>

      {/* Carousel */}
      <div className="relative">
        {/* Navigation Buttons */}
        {visibleSessions.length > 1 && (
          <>
            <button
              onClick={scrollPrev}
              disabled={!canScrollPrev}
              className="absolute -left-4 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 shadow-md flex items-center justify-center disabled:opacity-0 disabled:pointer-events-none transition-opacity"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              onClick={scrollNext}
              disabled={!canScrollNext}
              className="absolute -right-4 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 shadow-md flex items-center justify-center disabled:opacity-0 disabled:pointer-events-none transition-opacity"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        )}

        {/* Carousel Container */}
        <div className="overflow-hidden" ref={emblaRef}>
          <div className="flex gap-4">
            {visibleSessions.map((session) => {
              const status = getSessionStatus(session)
              const slotsPercentage = (session.participantCount / session.maxParticipants) * 100
              const slotsLeft = session.maxParticipants - session.participantCount
              const instructorName = session.createdBy ? `${session.createdBy.firstName} ${session.createdBy.lastName}` : t("Instructeur", "Instructor")
              const instructorInitials = session.createdBy ? `${session.createdBy.firstName[0]}${session.createdBy.lastName[0]}` : "IN"
              const tutorProfileImage = getTutorProfileImage(session)
              const StatusIcon = status?.icon || Calendar
              const color = getCategoryColor()

              return (
                <div 
                  key={session.id} 
                  className="min-w-[340px] max-w-[340px] flex-shrink-0"
                >
                  <div className="group rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-5 flex flex-col gap-4 shadow-sm hover:shadow-lg hover:border-emerald-200 dark:hover:border-emerald-900/60 hover:-translate-y-0.5 transition-all duration-300 h-full">
                    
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
                                const target = e.target as HTMLImageElement
                                target.style.display = 'none'
                                const parent = target.parentElement
                                if (parent) {
                                  parent.innerHTML = `<div class="w-10 h-10 rounded-full border-2 border-[#06f957]/30 bg-[#06f957]/20 flex items-center justify-center text-[#06f957] font-bold text-sm">${instructorInitials}</div>`
                                }
                              }}
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-full border-2 border-[#06f957]/30 bg-[#06f957]/20 flex items-center justify-center">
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
                        <div className={`flex items-center gap-1.5 ${status.type === 'live' ? 'bg-[#06f957] text-black' : status.color} text-black dark:text-white font-bold text-xs py-1 px-3 rounded-full ${status.pulse ? 'animate-pulse' : ''}`}>
                          <StatusIcon className="h-3 w-3" />
                          <span>{status.text}</span>
                        </div>
                      )}
                    </div>

                    {/* Session Title */}
                    <h3 className="text-lg font-bold text-[#1A1A1A] dark:text-[#E0E0E0] line-clamp-2">{session.title}</h3>

                    {/* Date/Time */}
                    <div className="flex items-center gap-2 text-sm text-[#1A1A1A] dark:text-[#E0E0E0] font-medium">
                      <Calendar className="h-4 w-4" />
                      <p>{formatDisplayDate(session.date)}, {formatDisplayTime(session.date)}</p>
                    </div>

                    {/* Tags */}
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`text-xs font-semibold py-1 px-3 rounded-full ${color.bg} ${color.text}`}>
                        {getCategoryLabel(session.category)}
                      </span>
                      <span className="text-xs font-semibold py-1 px-3 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                        {session.level || t("Tous niveaux", "All levels")}
                      </span>
                    </div>

                    {/* Slots Progress */}
                    <div>
                      <div className="flex justify-between text-xs font-medium text-[#555555] dark:text-[#AAAAAA] mb-1">
                        <span>{t("Places", "Slots")}</span>
                        <span className={slotsLeft === 0 ? 'text-red-500 font-bold' : slotsLeft <= 5 ? 'text-yellow-500 font-bold' : ''}>
                          {session.participantCount}/{session.maxParticipants}
                        </span>
                      </div>
                      <div className="w-full bg-black/10 dark:bg-white/10 rounded-full h-1.5">
                        <div
                          className={`h-1.5 rounded-full ${slotsLeft === 0 ? 'bg-red-500' : slotsLeft <= 5 ? 'bg-yellow-500' : 'bg-[#06f957]'}`}
                          style={{ width: `${slotsPercentage}%` }}
                        />
                      </div>
                    </div>

                    {/* Duration & Participants Info */}
                    <div className="flex items-center gap-4 text-xs text-muted-foreground">
                      <div className="flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        <span>{session.duration} min</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" />
                        <span>{slotsLeft > 0 ? `${slotsLeft} ${t("restantes", "left")}` : t("Complet", "Full")}</span>
                      </div>
                    </div>

                    {/* Action Button - Join Now (only active when session is live) */}
                    <div className="mt-auto pt-2">
                      {status.type === 'live' ? (
                        <Link href={`/live-session/${session.id}`} className="block w-full">
                          <Button 
                            className="w-full bg-emerald-500 hover:bg-emerald-600 text-white gap-2"
                            size="default"
                          >
                            <Play className="h-4 w-4" />
                            {t("Rejoindre maintenant", "Join now")}
                          </Button>
                        </Link>
                      ) : (
                        <Button 
                          className="w-full bg-emerald-500/40 text-white/70 gap-2 cursor-not-allowed"
                          size="default"
                          disabled
                        >
                          <Play className="h-4 w-4" />
                          {t("Rejoindre maintenant", "Join now")}
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>

    </section>
  )
}
