"use client"

import { useState, useEffect, useRef } from "react"
import { useLang } from "./language-provider"
import { useAuth } from "@/hooks/useAuth"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem
} from "@/components/ui/dropdown-menu"
import { useRouter } from "next/navigation"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import Link from "next/link"
import { 
  Users, 
  Calendar, 
  Clock, 
  Play, 
  Star, 
  Heart, 
  MessageCircle, 
  Share2,
  Video,
  Mic,
  Radio,
  Eye,
  Timer,
  UserCheck,
  ArrowRight,
  Sparkles
} from "lucide-react"
import { liveSessionService, type LiveSession } from "@/lib/services/liveSessionService"
import { usePusher } from "@/hooks/usePusher"

export default function LiveSessions() {
  const { lang, t } = useLang()
  const { user } = useAuth()
  const { pusher, isConnected } = usePusher()
  const [activeSessions, setActiveSessions] = useState<LiveSession[]>([])
  const [loading, setLoading] = useState(true)
  const [currentTime, setCurrentTime] = useState(new Date())
  const router = useRouter()
  const liveSessionsChannelRef = useRef<any>(null)

  const loadLiveSessions = async (forceRefresh = false) => {
    try {
      setLoading(true)

      const response = await liveSessionService.getAllSessions(
        { page: 1, limit: 10, sortBy: 'date', sortOrder: 'asc' },
        { status: 'LIVE,SCHEDULED' }
      )

      if (response.success && response.data) {
        setActiveSessions(response.data.sessions || [])
      }
    } catch (err) {
      console.error('Failed to load live sessions:', err)
    } finally {
      setLoading(false)
    }
  }

  // Load live sessions
  useEffect(() => {
    loadLiveSessions()
  }, [])

  // Pusher subscription for live session updates
  useEffect(() => {
    if (!pusher || !isConnected) return

    const channelName = 'live-sessions'
    const channel = pusher.subscribe(channelName)
    liveSessionsChannelRef.current = channel

    channel.bind('live-session-started', (data: any) => {
      loadLiveSessions(true)
    })

    channel.bind('live-session-ended', (data: any) => {
      loadLiveSessions(true)
    })

    channel.bind('live-session-scheduled', (data: any) => {
      loadLiveSessions(true)
    })

    return () => {
      channel.unbind_all()
      pusher.unsubscribe(channelName)
    }
  }, [pusher, isConnected])

  // Update current time every minute
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date())
    }, 60000)
    return () => clearInterval(timer)
  }, [])

  // Filter sessions that should be displayed (live, starting soon, or scheduled within 2 hours)
  const visibleSessions = activeSessions.filter(session => {
    if (session.status === "LIVE" || session.status === "SCHEDULED") {
      return true
    }
    return false
  })

  // Show empty state if no active sessions
  if (visibleSessions.length === 0) {
    return (
      <section id="live-sessions" className="py-8">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-red-500/10 rounded-lg">
              <Video className="h-6 w-6 text-red-500" />
            </div>
            <div>
              <h2 className="text-2xl font-bold font-[var(--font-poppins)]">
                {lang === "fr" ? "Sessions Live" : "Live Sessions"}
              </h2>
              <p className="text-sm text-muted-foreground">
                {lang === "fr" ? "Rejoignez nos experts en temps réel" : "Join our experts in real-time"}
              </p>
            </div>
          </div>
          <Link href="/live">
            <Button variant="outline" className="gap-2">
              {lang === "fr" ? "Voir tout" : "View all"}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>

        <div className="text-center py-12">
          <div className="w-16 h-16 mx-auto mb-4 bg-muted/50 rounded-full flex items-center justify-center">
            <Video className="w-8 h-8 text-muted-foreground" />
          </div>
          <h3 className="text-lg font-semibold mb-2 text-foreground">
            {lang === "fr" ? "Aucune session live" : "No live sessions"}
          </h3>
          <p className="text-muted-foreground">
            {lang === "fr" ? "Les sessions live seront bientôt disponibles" : "Live sessions will be available soon"}
          </p>
        </div>
      </section>
    )
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "LIVE":
        return (
          <Badge className="bg-red-500 text-white animate-pulse">
            <Radio className="h-3 w-3 mr-1" />
            LIVE
          </Badge>
        )
      case "SCHEDULED":
        return (
          <Badge variant="outline">
            <Calendar className="h-3 w-3 mr-1" />
            {lang === "fr" ? "Programmé" : "Scheduled"}
          </Badge>
        )
      default:
        return null
    }
  }

  const getTypeColor = (category: string) => {
    switch (category) {
      case "CONVERSATION": return "#E74C3C"
      case "GRAMMAR": return "#8E44AD" 
      case "TCF_PREP": return "#2ECC71"
      case "TEF_PREP": return "#F39C12"
      case "WORKSHOP": return "#007BFF"
      default: return "#007BFF"
    }
  }

  const getDifficultyColor = (level: string) => {
    switch (level) {
      case "A1": return "#2ECC71"
      case "A2": return "#2ECC71"
      case "B1": return "#F39C12"
      case "B2": return "#F39C12"
      case "C1": return "#E74C3C"
      case "C2": return "#E74C3C"
      default: return "#007BFF"
    }
  }

  return (
    <section id="live-sessions" className="py-8">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-red-500/10 rounded-lg">
            <Video className="h-6 w-6 text-red-500" />
          </div>
          <div>
            <h2 className="text-2xl font-bold font-[var(--font-poppins)]">
              {lang === "fr" ? "Sessions Live" : "Live Sessions"}
            </h2>
            <p className="text-sm text-muted-foreground">
              {lang === "fr" ? "Rejoignez nos experts en temps réel" : "Join our experts in real-time"}
            </p>
          </div>
        </div>
        <Link href="/live">
          <Button variant="outline" className="gap-2">
            {lang === "fr" ? "Voir tout" : "View all"}
            <ArrowRight className="h-4 w-4" />
          </Button>
        </Link>
      </div>

      <div className="grid gap-6">
        {visibleSessions.map((session) => (
          <Card key={session.id} className="overflow-hidden hover:shadow-xl transition-all duration-300 group">
            <div 
              className="absolute top-0 left-0 w-full h-1"
              style={{ backgroundColor: getTypeColor(session.category) }}
            />
            
            <CardContent className="p-6">
              <div className="flex flex-col lg:flex-row lg:items-start gap-6">
                
                {/* Session Info */}
                <div className="flex-1 space-y-4">
                  
                  {/* Header with status and badges */}
                  <div className="flex items-start justify-between">
                    <div className="space-y-2">
                      <div className="flex items-center gap-3">
                        {getStatusBadge(session.status)}
                        <Badge 
                          variant="outline"
                          style={{ 
                            borderColor: `${getDifficultyColor(session.level)}40`,
                            color: getDifficultyColor(session.level)
                          }}
                        >
                          {session.level}
                        </Badge>
                      </div>
                      
                      <h3 className="text-xl font-bold text-foreground group-hover:text-primary transition-colors">
                        {session.title}
                      </h3>
                      
                      <p className="text-muted-foreground leading-relaxed">
                        {session.description}
                      </p>
                    </div>
                  </div>

                  {/* Instructor Info */}
                  <div className="flex items-center gap-3 p-3 bg-muted/30 rounded-lg">
                    <div className="w-10 h-10 bg-gradient-to-br from-primary/20 to-primary/10 rounded-full flex items-center justify-center">
                      <UserCheck className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-foreground">
                        {session.createdBy?.firstName} {session.createdBy?.lastName}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {lang === "fr" ? "Instructeur certifié" : "Certified instructor"}
                      </p>
                    </div>
                  </div>

                  {/* Session Details Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="flex items-center gap-3 p-3 rounded-lg bg-blue-500/5 border border-blue-500/10">
                      <Clock className="h-4 w-4 text-blue-600" />
                      <div>
                        <p className="text-xs text-muted-foreground">
                          {lang === "fr" ? "Date" : "Date"}
                        </p>
                        <p className="text-sm font-medium">
                          {new Date(session.date).toLocaleDateString()}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 p-3 rounded-lg bg-green-500/5 border border-green-500/10">
                      <Users className="h-4 w-4 text-green-600" />
                      <div>
                        <p className="text-xs text-muted-foreground">
                          {lang === "fr" ? "Participants" : "Participants"}
                        </p>
                        <p className="text-sm font-medium">
                          {session.participantCount}/{session.maxParticipants}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 p-3 rounded-lg bg-purple-500/5 border border-purple-500/10">
                      <Timer className="h-4 w-4 text-purple-600" />
                      <div>
                        <p className="text-xs text-muted-foreground">
                          {lang === "fr" ? "Durée" : "Duration"}
                        </p>
                        <p className="text-sm font-medium">
                          {session.duration} min
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Tags */}
                  <div className="flex items-center gap-2 flex-wrap">
                    {session.tags.map((tag, index) => (
                      <Badge key={index} variant="secondary" className="text-xs">
                        {tag}
                      </Badge>
                    ))}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-col gap-3 lg:min-w-[200px]">
                  {session.status === "LIVE" && (
                    <Link href={`/live-session/${session.id}`}>
                      <Button 
                        className="w-full bg-red-500 hover:bg-red-600 text-white gap-2 animate-pulse"
                        size="lg"
                      >
                        <Play className="h-4 w-4" />
                        {lang === "fr" ? "Rejoindre maintenant" : "Join now"}
                      </Button>
                    </Link>
                  )}
                  
                  {session.status === "SCHEDULED" && (
                    <Link href={`/live-session/${session.id}`}>
                      <Button variant="outline" className="w-full gap-2" size="lg">
                        <Calendar className="h-4 w-4" />
                        {lang === "fr" ? "S'inscrire" : "Register"}
                      </Button>
                    </Link>
                  )}

                  <Link href={`/live-session/${session.id}/details`}>
                    <Button variant="ghost" className="w-full text-sm">
                      {lang === "fr" ? "Voir les détails" : "View details"}
                    </Button>
                  </Link>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  )
}
