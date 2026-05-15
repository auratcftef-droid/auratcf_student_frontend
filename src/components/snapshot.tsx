"use client"

import React, { useState, useEffect, useRef } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { 
  Award, 
  ArrowRight, 
  Play, 
  Trophy, 
  Star, 
  Target, 
  Flame, 
  Zap, 
  BookOpen, 
  Headphones, 
  PenTool, 
  MessageCircle,
  CheckCircle2,
  TrendingUp,
  Calendar,
  Clock,
  Medal,
  Crown,
  Gem,
  Rocket,
  Lightbulb,
  Sparkles,
  Lock
} from "lucide-react"
import { useLang } from "./language-provider"
import { useAuth } from "@/contexts/AuthContext"
import { apiClient } from "@/lib/api-client"
import { usePusher } from "@/hooks/usePusher"
import Link from "next/link"
import { motion, AnimatePresence } from "framer-motion"

interface NormalizedAchievement {
  id: string
  title: string
  description?: string
  date: string
  xp: number
  type?: string
  icon?: string
  isLocked?: boolean
  isCompleted?: boolean
  category?: string
}

interface FetchResult {
  ok: boolean
  canceled?: boolean
}

// Achievement icon mapping based on title keywords - NO BACKGROUNDS, icons only
const getAchievementIcon = (title: string, type?: string) => {
  const titleLower = title.toLowerCase()
  
  // Test-related achievements
  if (titleLower.includes('test') || titleLower.includes('examen') || titleLower.includes('quiz')) {
    return { icon: Target, color: 'text-blue-500' }
  }
  // Streak/series achievements
  if (titleLower.includes('serie') || titleLower.includes('streak') || titleLower.includes('jour') || titleLower.includes('day')) {
    return { icon: Flame, color: 'text-orange-500' }
  }
  // Level up achievements
  if (titleLower.includes('niveau') || titleLower.includes('level') || titleLower.includes('maîtrise') || titleLower.includes('mastery')) {
    return { icon: Trophy, color: 'text-yellow-500' }
  }
  // Listening achievements
  if (titleLower.includes('écoute') || titleLower.includes('listening') || titleLower.includes('oral')) {
    return { icon: Headphones, color: 'text-purple-500' }
  }
  // Reading achievements
  if (titleLower.includes('lecture') || titleLower.includes('reading') || titleLower.includes('écrit')) {
    return { icon: BookOpen, color: 'text-green-500' }
  }
  // Writing achievements
  if (titleLower.includes('écriture') || titleLower.includes('writing') || titleLower.includes('expression écrite')) {
    return { icon: PenTool, color: 'text-pink-500' }
  }
  // Speaking achievements
  if (titleLower.includes('parler') || titleLower.includes('speaking') || titleLower.includes('conversation')) {
    return { icon: MessageCircle, color: 'text-cyan-500' }
  }
  // Vocabulary achievements
  if (titleLower.includes('vocabulaire') || titleLower.includes('vocabulary') || titleLower.includes('mot')) {
    return { icon: BookOpen, color: 'text-indigo-500' }
  }
  // Grammar achievements
  if (titleLower.includes('grammaire') || titleLower.includes('grammar') || titleLower.includes('conjugaison')) {
    return { icon: CheckCircle2, color: 'text-teal-500' }
  }
  // Speed/Quick achievements
  if (titleLower.includes('rapide') || titleLower.includes('speed') || titleLower.includes('vite') || titleLower.includes('flash')) {
    return { icon: Zap, color: 'text-yellow-500' }
  }
  // Perfect score achievements
  if (titleLower.includes('parfait') || titleLower.includes('perfect') || titleLower.includes('100%')) {
    return { icon: Crown, color: 'text-amber-500' }
  }
  // Progress achievements
  if (titleLower.includes('progrès') || titleLower.includes('progress') || titleLower.includes('amélioration')) {
    return { icon: TrendingUp, color: 'text-emerald-500' }
  }
  // First-time achievements
  if (titleLower.includes('premier') || titleLower.includes('first') || titleLower.includes('début')) {
    return { icon: Rocket, color: 'text-red-500' }
  }
  // Knowledge/Wisdom achievements
  if (titleLower.includes('savant') || titleLower.includes('expert') || titleLower.includes('maître')) {
    return { icon: Lightbulb, color: 'text-amber-500' }
  }
  // Premium/Special achievements
  if (titleLower.includes('premium') || titleLower.includes('élite') || titleLower.includes('diamant')) {
    return { icon: Gem, color: 'text-violet-500' }
  }
  // Medal achievements
  if (titleLower.includes('médaille') || titleLower.includes('médaille')) {
    return { icon: Medal, color: 'text-yellow-600' }
  }
  // Star achievements
  if (titleLower.includes('star') || titleLower.includes('étoile') || titleLower.includes('brillant')) {
    return { icon: Star, color: 'text-yellow-500' }
  }
  // Time-based achievements
  if (titleLower.includes('temps') || titleLower.includes('time') || titleLower.includes('heure')) {
    return { icon: Clock, color: 'text-gray-500' }
  }
  // Default
  return { icon: Award, color: 'text-emerald-500' }
}

const DASHBOARD_CACHE_KEY = "snapshot_dashboard_v2"
const ACHIEVEMENTS_CACHE_KEY = "snapshot_achievements_v2"
const CACHE_TTL = 10 * 60 * 1000

function readCache<T>(key: string, userId: string | undefined): T | null {
  try {
    if (typeof window === "undefined" || !userId) return null
    const raw = localStorage.getItem(`${key}_${userId}`)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed?.timestamp || Date.now() - parsed.timestamp > CACHE_TTL) return null
    return parsed.data as T
  } catch { return null }
}

function writeCache(key: string, userId: string | undefined, data: any) {
  try {
    if (typeof window === "undefined" || !userId) return
    localStorage.setItem(`${key}_${userId}`, JSON.stringify({ data, timestamp: Date.now() }))
  } catch { /* ignore quota errors */ }
}

export default function Snapshot() {
  const { lang } = useLang()
  const { isAuthenticated, user } = useAuth()
  const { pusher, isConnected } = usePusher()
  const dashboardChannelRef = useRef<any>(null)
  const [dashboardData, setDashboardData] = useState<any>(null)
  const [achievementsResponse, setAchievementsResponse] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const dashInFlightRef = useRef(false)
  const achInFlightRef = useRef(false)
  const mountedRef = useRef(true)
  const requestVersionRef = useRef(0)
  useEffect(() => () => { mountedRef.current = false }, [])

  // Helper to create API request with Axios timeout (15s default)
  const fetchWithTimeout = async (url: string, timeoutMs = 15000) => {
    return apiClient.get(url, { timeout: timeoutMs })
  }

  const fetchDashboardData = async (): Promise<FetchResult> => {
    if (dashInFlightRef.current || !user?.id) return { ok: false, canceled: true }
    dashInFlightRef.current = true
    const uid = user.id
    try {
      const response = await fetchWithTimeout('/home/dashboard', 15000)
      if (!mountedRef.current) return { ok: false }

      if (!response.success && response.error?.code === 'ERR_CANCELED') {
        return { ok: false, canceled: true }
      }

      if (response.success && response.data) {
        setDashboardData(response.data)
        writeCache(DASHBOARD_CACHE_KEY, uid, response.data)
        return { ok: true }
      }

      const cached = readCache(DASHBOARD_CACHE_KEY, uid)
      if (cached) {
        setDashboardData(cached)
        return { ok: true }
      }

      return { ok: false }
    } catch (err: any) {
      // Only log non-abort errors
      if (err.name !== 'AbortError' && err.code !== 'ERR_CANCELED') {
        console.error('Dashboard fetch error:', err)
      }
      // Use cached data if available on error
      const cached = readCache(DASHBOARD_CACHE_KEY, uid)
      if (cached && !dashboardData) {
        setDashboardData(cached)
        return { ok: true }
      }

      if (err.name === 'AbortError' || err.code === 'ERR_CANCELED') {
        return { ok: false, canceled: true }
      }

      return { ok: false }
    } finally {
      dashInFlightRef.current = false
    }
  }

  const fetchAchievements = async (): Promise<FetchResult> => {
    if (achInFlightRef.current || !user?.id) return { ok: false, canceled: true }
    achInFlightRef.current = true
    const uid = user.id
    try {
      const response = await fetchWithTimeout('/achievements/recent', 15000)
      if (!mountedRef.current) return { ok: false }

      if (!response.success && response.error?.code === 'ERR_CANCELED') {
        return { ok: false, canceled: true }
      }

      if (response.success) {
        const list = Array.isArray(response.data) ? response.data : []
        const haveCached = Array.isArray(achievementsResponse) && achievementsResponse.length > 0
        if (list.length > 0 || !haveCached) {
          setAchievementsResponse(response.data)
          writeCache(ACHIEVEMENTS_CACHE_KEY, uid, response.data)
        }
        return { ok: true }
      }

      const cached = readCache(ACHIEVEMENTS_CACHE_KEY, uid)
      if (cached && Array.isArray(cached) && cached.length > 0) {
        setAchievementsResponse(cached)
        return { ok: true }
      }

      return { ok: false }
    } catch (err: any) {
      // Only log non-abort errors
      if (err.name !== 'AbortError' && err.code !== 'ERR_CANCELED') {
        console.error('Achievements fetch error:', err)
      }
      // Use cached data if available on error
      const cached = readCache(ACHIEVEMENTS_CACHE_KEY, uid)
      if (cached && !achievementsResponse) {
        setAchievementsResponse(cached)
        return { ok: true }
      }

      if (err.name === 'AbortError' || err.code === 'ERR_CANCELED') {
        return { ok: false, canceled: true }
      }

      return { ok: false }
    } finally {
      achInFlightRef.current = false
    }
  }

  // Unified loading state management
  useEffect(() => {
    const currentRequest = ++requestVersionRef.current
    let active = true

    if (!isAuthenticated || !user) {
      setLoading(false)
      setLoaded(true)
      setError(null)
      return
    }

    setLoading(true)
    setLoaded(false)
    setError(null)

    // Hydrate from cache instantly for fast UI
    const cachedDashboard = readCache<any>(DASHBOARD_CACHE_KEY, user.id)
    const cachedAchievements = readCache<any>(ACHIEVEMENTS_CACHE_KEY, user.id)
    
    let hasCache = false
    if (cachedDashboard) {
      setDashboardData(cachedDashboard)
      hasCache = true
    }
    // Only use cached achievements if it's a non-empty array (avoid stale empty cache)
    if (cachedAchievements && Array.isArray(cachedAchievements) && cachedAchievements.length > 0) {
      setAchievementsResponse(cachedAchievements)
      hasCache = true
    }
    
    // If we have cache, render immediately while revalidating in background
    if (hasCache) {
      setLoading(false)
      setLoaded(true)
    }

    const load = async () => {
      const [dashboardResult, achievementsResult] = await Promise.all([
        fetchDashboardData(),
        fetchAchievements(),
      ])

      if (!active || !mountedRef.current || requestVersionRef.current !== currentRequest) {
        return
      }

      const anyFailed = !dashboardResult.ok || !achievementsResult.ok
      const allCanceled = Boolean(dashboardResult.canceled) && Boolean(achievementsResult.canceled)

      if (anyFailed && !allCanceled && !hasCache) {
        setError(lang === 'fr' ? 'Impossible de charger le snapshot.' : 'Failed to load snapshot data.')
      }

      setLoading(false)
      setLoaded(true)
    }

    load().catch((err) => {
      if (!active || !mountedRef.current || requestVersionRef.current !== currentRequest) {
        return
      }
      if (err?.code !== 'ERR_CANCELED') {
        console.error('[Snapshot] Unexpected load error:', err)
        setError(lang === 'fr' ? 'Impossible de charger le snapshot.' : 'Failed to load snapshot data.')
      }
      setLoading(false)
      setLoaded(true)
    })

    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, user?.id, lang])

  useEffect(() => {
    if (!pusher || !isConnected || !user) return
    const channelName = `private-${user.id}`
    const channel = pusher.subscribe(channelName)
    dashboardChannelRef.current = channel

    channel.bind('dashboard-updated', (data: any) => {
      if (data?.dashboardData) {
        setDashboardData(data.dashboardData)
        writeCache(DASHBOARD_CACHE_KEY, user.id, data.dashboardData)
      }
    })

    channel.bind('xp-updated', (data: any) => {
      setDashboardData((prev: any) => {
        if (!prev) return prev
        const next = {
          ...prev,
          user: {
            ...prev.user,
            totalXP: data.totalXP ?? prev.user?.totalXP,
            weeklyXP: data.weeklyXP ?? prev.user?.weeklyXP,
            monthlyXP: data.monthlyXP ?? prev.user?.monthlyXP,
          },
        }
        writeCache(DASHBOARD_CACHE_KEY, user.id, next)
        return next
      })
    })

    channel.bind('achievement:unlocked', () => fetchAchievements())

    return () => {
      channel.unbind_all()
      pusher.unsubscribe(channelName)
    }
  }, [pusher, isConnected, user])

  const recentAchievements: NormalizedAchievement[] = React.useMemo(() => {
    if (Array.isArray(achievementsResponse) && achievementsResponse.length > 0) {
      return achievementsResponse.map((a: any) => ({
        id: String(a.id),
        title: a.title,
        description: a.description,
        date: a.earnedAt
          ? new Date(a.earnedAt).toLocaleDateString(lang === "fr" ? "fr-FR" : "en-US", { day: "2-digit", month: "short" })
          : "",
        xp: Number(a.points) || 0,
        isLocked: a.isLocked || false,
        isCompleted: a.isCompleted || false,
        category: a.category,
      }))
    }
    return []
  }, [achievementsResponse, lang])

  const weeklyXP = Math.max(0, Number(dashboardData?.user?.weeklyXP) || 0)
  // Remove artificial 500 limit - show actual XP earned
  const xpGoal = Math.max(500, weeklyXP * 1.2) // Dynamic goal based on actual progress
  const showSkeleton = !loaded && loading

  if (!isAuthenticated) {
    return (
      <section aria-labelledby="snapshot-title" className="py-6">
        <h2 id="snapshot-title" className="sr-only">Snapshot</h2>
        <Card className="border-border/60">
          <CardContent className="p-6 flex items-center justify-between gap-4">
            <div>
              <h3 className="font-semibold text-base text-foreground">
                {lang === "fr" ? "Prêt à commencer ?" : "Ready to start?"}
              </h3>
              <p className="text-sm text-muted-foreground mt-1">
                {lang === "fr"
                  ? "Commencez un exercice rapide pour lancer votre progression."
                  : "Start a quick drill to kick off your progress."}
              </p>
            </div>
            <Link
              href="/test-niveau"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-foreground text-background text-sm font-medium hover:bg-foreground/90 transition-colors"
            >
              <Play className="h-3.5 w-3.5" />
              {lang === "fr" ? "Démarrer" : "Quick start"}
            </Link>
          </CardContent>
        </Card>
      </section>
    )
  }

  return (
    <section aria-labelledby="snapshot-heading" className="py-8">
      {/* Section Header */}
      <div className="flex items-end justify-between mb-5 gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Sparkles className="h-5 w-5 text-emerald-500" />
            <h2 id="snapshot-heading" className="text-xl md:text-2xl font-bold text-foreground">
              {lang === "fr" ? "Votre activité" : "Your activity"}
            </h2>
          </div>
          <p className="text-sm text-muted-foreground">
            {lang === "fr"
              ? "Suivez vos progrès et vos dernières réussites"
              : "Track your progress and recent achievements"}
          </p>
        </div>
        <Link
          href="/achievements"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-600 hover:text-emerald-700 transition-colors group"
        >
          {lang === "fr" ? "Voir tout" : "View all"}
          <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-0.5 transition-transform" />
        </Link>
      </div>

      {/* Modern Activity Card */}
      <Card className="border border-gray-200 dark:border-gray-800 shadow-sm overflow-hidden">
        <CardContent className="p-0">
          {/* Achievements Header */}
          <div className="px-5 py-4 border-b border-gray-100 dark:border-gray-800 bg-gradient-to-r from-gray-50/50 to-transparent dark:from-gray-900/50">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Trophy className="h-4 w-4 text-amber-500" />
                <h3 className="text-sm font-semibold text-foreground">
                  {lang === "fr" ? "Réussites récentes" : "Recent achievements"}
                </h3>
              </div>
              <span className="text-xs font-medium text-muted-foreground bg-gray-100 dark:bg-gray-800 px-2 py-0.5 rounded-full">
                {recentAchievements.length} {lang === "fr" ? "au total" : "total"}
              </span>
            </div>
          </div>

          {/* Achievements List */}
          <div className="divide-y divide-gray-100 dark:divide-gray-800">
            <AnimatePresence mode="wait">
              {showSkeleton && recentAchievements.length === 0 ? (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                >
                  {[0, 1, 2].map(i => (
                    <div key={i} className="px-5 py-3.5 flex items-center gap-3">
                      <div className="size-10 rounded-lg bg-gray-100 dark:bg-gray-800 animate-pulse" />
                      <div className="flex-1 space-y-2">
                        <div className="h-3.5 w-1/3 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
                        <div className="h-2.5 w-1/4 bg-gray-100 dark:bg-gray-800 rounded animate-pulse" />
                      </div>
                      <div className="h-3 w-10 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
                    </div>
                  ))}
                </motion.div>
              ) : error && recentAchievements.length === 0 ? (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="px-5 py-10 text-center"
                >
                  <div className="size-14 rounded-full bg-gradient-to-br from-red-100 to-orange-100 dark:from-red-900/30 dark:to-orange-900/30 flex items-center justify-center mx-auto mb-4">
                    <Trophy className="h-6 w-6 text-red-500" />
                  </div>
                  <p className="text-sm font-medium text-foreground mb-1">
                    {lang === "fr" ? "Impossible de charger les réussites" : "Could not load achievements"}
                  </p>
                  <p className="text-xs text-muted-foreground max-w-[250px] mx-auto">
                    {error}
                  </p>
                </motion.div>
              ) : recentAchievements.length === 0 ? (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="px-5 py-10 text-center"
                >
                  <div className="size-14 rounded-full bg-gradient-to-br from-amber-100 to-orange-100 dark:from-amber-900/30 dark:to-orange-900/30 flex items-center justify-center mx-auto mb-4">
                    <Trophy className="h-6 w-6 text-amber-500" />
                  </div>
                  <p className="text-sm font-medium text-foreground mb-1">
                    {lang === "fr" ? "Aucune réussite récente" : "No recent achievements"}
                  </p>
                  <p className="text-xs text-muted-foreground max-w-[200px] mx-auto">
                    {lang === "fr"
                      ? "Complétez des tests et des exercices pour débloquer vos premiers succès !"
                      : "Complete tests and exercises to unlock your first achievements!"}
                  </p>
                  <Link href="/tests" className="inline-block mt-4">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 hover:text-emerald-700">
                      {lang === "fr" ? "Commencer un test" : "Start a test"}
                      <ArrowRight className="h-3 w-3" />
                    </span>
                  </Link>
                </motion.div>
              ) : (
                recentAchievements.slice(0, 5).map((achievement, index) => {
                  const { icon: IconComponent, color } = getAchievementIcon(achievement.title, achievement.category)
                  const isLocked = achievement.isLocked
                  return (
                    <motion.div
                      key={achievement.id}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.05 }}
                      className={`px-5 py-3.5 flex items-center gap-3 transition-colors group ${
                        isLocked ? 'opacity-60 bg-gray-50/50 dark:bg-gray-900/30' : 'hover:bg-gray-50 dark:hover:bg-gray-900/50'
                      }`}
                    >
                      {/* Achievement Icon */}
                      <div className={`flex-shrink-0 ${isLocked ? '' : 'group-hover:scale-105 transition-transform'}`}>
                        {isLocked ? (
                          <Lock className="h-5 w-5 text-gray-400" strokeWidth={1.5} />
                        ) : (
                          <IconComponent className={`h-5 w-5 ${color}`} strokeWidth={1.5} />
                        )}
                      </div>
                      
                      {/* Achievement Info */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className={`text-sm font-semibold truncate ${
                            isLocked ? 'text-muted-foreground' : 'text-foreground'
                          }`}>
                            {achievement.title}
                          </span>
                          {isLocked && (
                            <span className="text-[10px] text-gray-400 bg-gray-200 dark:bg-gray-700 px-1.5 py-0.5 rounded">
                              {lang === "fr" ? "Verrouillé" : "Locked"}
                            </span>
                          )}
                        </div>
                        {achievement.description ? (
                          <div className="text-xs text-muted-foreground truncate">
                            {achievement.description}
                          </div>
                        ) : (
                          <div className="text-xs text-muted-foreground">
                            {isLocked 
                              ? (lang === "fr" ? "Complétez les objectifs pour débloquer" : "Complete objectives to unlock")
                              : (lang === "fr" ? "Succès débloqué !" : "Achievement unlocked!")
                            }
                          </div>
                        )}
                      </div>
                      
                      {/* XP and Date */}
                      <div className="flex flex-col items-end gap-0.5 flex-shrink-0">
                        <span className={`text-xs font-bold tabular-nums flex items-center gap-0.5 ${
                          isLocked ? 'text-gray-400' : 'text-emerald-600'
                        }`}>
                          {!isLocked && <Zap className="h-3 w-3" />}
                          {isLocked ? (
                            <span className="text-gray-400">+{achievement.xp}</span>
                          ) : (
                            <>+{achievement.xp}</>
                          )}
                        </span>
                        {!isLocked && achievement.date && (
                          <span className="text-[10px] text-muted-foreground">
                            {achievement.date}
                          </span>
                        )}
                      </div>
                    </motion.div>
                  )
                })
              )}
            </AnimatePresence>
          </div>

          {/* Weekly XP Progress - No Limit */}
          <div className="px-5 py-4 border-t border-gray-100 dark:border-gray-800 bg-gradient-to-r from-emerald-50/50 to-transparent dark:from-emerald-900/20">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Zap className="h-4 w-4 text-emerald-500" />
                <span className="text-xs font-semibold text-foreground uppercase tracking-wide">
                  {lang === "fr" ? "Points XP cette semaine" : "Weekly XP Points"}
                </span>
              </div>
              <span className="text-sm font-bold text-emerald-600 tabular-nums">
                {weeklyXP.toLocaleString()} XP
              </span>
            </div>
            {/* Show progress bar only if there's XP */}
            {weeklyXP > 0 && (
              <div className="relative">
                <Progress 
                  value={Math.min(100, (weeklyXP / Math.max(weeklyXP * 1.2, 500)) * 100)} 
                  className="h-2 bg-gray-100 dark:bg-gray-800"
                />
                <p className="text-[10px] text-muted-foreground mt-1.5">
                  {lang === "fr" 
                    ? "Continuez votre série pour gagner encore plus de points !"
                    : "Keep up your streak to earn even more points!"}
                </p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </section>
  )
}