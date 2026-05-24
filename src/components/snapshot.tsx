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
import { usePusher } from "@/hooks/usePusher"
import { DashboardDataService } from "@/lib/services/dashboardDataService"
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
  fromCache?: boolean
}

// Achievement icon mapping based on title keywords - NO BACKGROUNDS, icons only
const getAchievementIcon = (title: string, type?: string) => {
  const titleLower = title.toLowerCase()
  
  // Test-related achievements
  if (titleLower.includes('test') || titleLower.includes('examen') || titleLower.includes('quiz')) {
    return { icon: Target, color: 'text-blue-500', background: 'bg-blue-500/10 border-blue-500/20' }
  }
  // Streak/series achievements
  if (titleLower.includes('serie') || titleLower.includes('streak') || titleLower.includes('jour') || titleLower.includes('day')) {
    return { icon: Flame, color: 'text-orange-500', background: 'bg-orange-500/10 border-orange-500/20' }
  }
  // Level up achievements
  if (titleLower.includes('niveau') || titleLower.includes('level') || titleLower.includes('maîtrise') || titleLower.includes('mastery')) {
    return { icon: Trophy, color: 'text-yellow-500', background: 'bg-yellow-500/10 border-yellow-500/20' }
  }
  // Listening achievements
  if (titleLower.includes('écoute') || titleLower.includes('listening') || titleLower.includes('oral')) {
    return { icon: Headphones, color: 'text-purple-500', background: 'bg-purple-500/10 border-purple-500/20' }
  }
  // Reading achievements
  if (titleLower.includes('lecture') || titleLower.includes('reading') || titleLower.includes('écrit')) {
    return { icon: BookOpen, color: 'text-green-500', background: 'bg-green-500/10 border-green-500/20' }
  }
  // Writing achievements
  if (titleLower.includes('écriture') || titleLower.includes('writing') || titleLower.includes('expression écrite')) {
    return { icon: PenTool, color: 'text-pink-500', background: 'bg-pink-500/10 border-pink-500/20' }
  }
  // Speaking achievements
  if (titleLower.includes('parler') || titleLower.includes('speaking') || titleLower.includes('conversation')) {
    return { icon: MessageCircle, color: 'text-cyan-500', background: 'bg-cyan-500/10 border-cyan-500/20' }
  }
  // Vocabulary achievements
  if (titleLower.includes('vocabulaire') || titleLower.includes('vocabulary') || titleLower.includes('mot')) {
    return { icon: BookOpen, color: 'text-indigo-500', background: 'bg-indigo-500/10 border-indigo-500/20' }
  }
  // Grammar achievements
  if (titleLower.includes('grammaire') || titleLower.includes('grammar') || titleLower.includes('conjugaison')) {
    return { icon: CheckCircle2, color: 'text-teal-500', background: 'bg-teal-500/10 border-teal-500/20' }
  }
  // Speed/Quick achievements
  if (titleLower.includes('rapide') || titleLower.includes('speed') || titleLower.includes('vite') || titleLower.includes('flash')) {
    return { icon: Zap, color: 'text-yellow-500', background: 'bg-yellow-500/10 border-yellow-500/20' }
  }
  // Perfect score achievements
  if (titleLower.includes('parfait') || titleLower.includes('perfect') || titleLower.includes('100%')) {
    return { icon: Crown, color: 'text-amber-500', background: 'bg-amber-500/10 border-amber-500/20' }
  }
  // Progress achievements
  if (titleLower.includes('progrès') || titleLower.includes('progress') || titleLower.includes('amélioration')) {
    return { icon: TrendingUp, color: 'text-emerald-500', background: 'bg-emerald-500/10 border-emerald-500/20' }
  }
  // First-time achievements
  if (titleLower.includes('premier') || titleLower.includes('first') || titleLower.includes('début')) {
    return { icon: Rocket, color: 'text-red-500', background: 'bg-red-500/10 border-red-500/20' }
  }
  // Knowledge/Wisdom achievements
  if (titleLower.includes('savant') || titleLower.includes('expert') || titleLower.includes('maître')) {
    return { icon: Lightbulb, color: 'text-amber-500', background: 'bg-amber-500/10 border-amber-500/20' }
  }
  // Premium/Special achievements
  if (titleLower.includes('premium') || titleLower.includes('élite') || titleLower.includes('diamant')) {
    return { icon: Gem, color: 'text-violet-500', background: 'bg-violet-500/10 border-violet-500/20' }
  }
  // Medal achievements
  if (titleLower.includes('médaille') || titleLower.includes('médaille')) {
    return { icon: Medal, color: 'text-yellow-600', background: 'bg-yellow-600/10 border-yellow-600/20' }
  }
  // Star achievements
  if (titleLower.includes('star') || titleLower.includes('étoile') || titleLower.includes('brillant')) {
    return { icon: Star, color: 'text-yellow-500', background: 'bg-yellow-500/10 border-yellow-500/20' }
  }
  // Time-based achievements
  if (titleLower.includes('temps') || titleLower.includes('time') || titleLower.includes('heure')) {
    return { icon: Clock, color: 'text-gray-500', background: 'bg-gray-500/10 border-gray-500/20' }
  }
  // Default
  return { icon: Award, color: 'text-emerald-500', background: 'bg-emerald-500/10 border-emerald-500/20' }
}

// Use unified cache keys from dashboardDataService
// Legacy cache keys for migration (will be cleared on first load)
const LEGACY_DASHBOARD_CACHE_KEY = "snapshot_dashboard_v2"
const LEGACY_ACHIEVEMENTS_CACHE_KEY = "snapshot_achievements_v2"

// Clear legacy cache on first load to migrate to unified cache
function clearLegacyCache(userId: string | undefined) {
  if (typeof window === "undefined" || !userId) return
  localStorage.removeItem(`${LEGACY_DASHBOARD_CACHE_KEY}_${userId}`)
  localStorage.removeItem(`${LEGACY_ACHIEVEMENTS_CACHE_KEY}_${userId}`)
}

export default function Snapshot() {
  const { lang } = useLang()
  const { isAuthenticated, user } = useAuth()
  const { pusher, isConnected } = usePusher()
  const dashboardChannelRef = useRef<any>(null)
  const [dashboardData, setDashboardData] = useState<any>(null)
  const [achievementsResponse, setAchievementsResponse] = useState<any>(null)
  const [loadingAchievements, setLoadingAchievements] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const dashInFlightRef = useRef(false)
  const achInFlightRef = useRef(false)
  const mountedRef = useRef(true)
  const requestVersionRef = useRef(0)
  useEffect(() => () => { mountedRef.current = false }, [])

  const fetchDashboardData = async (forceRefresh = false): Promise<FetchResult> => {
    if (dashInFlightRef.current || !user?.id) return { ok: false, canceled: true }
    dashInFlightRef.current = true
    const uid = user.id
    try {
      // Use unified DashboardDataService instead of direct API call
      const result = await DashboardDataService.fetchDashboardData(uid, forceRefresh)
      if (!mountedRef.current) return { ok: false }

      if (result.success && result.data) {
        setDashboardData(result.data)
        return { ok: true, fromCache: result.fromCache }
      }

      // Handle error with proper error message
      if (result.error) {
        // If we have cached data, use it
        if (dashboardData) {
          return { ok: true, fromCache: true }
        }
        // Set error message for UI
        if (result.error.type !== 'TIMEOUT' || !result.error.recoverable) {
          setError(result.error.message)
        }
        return { ok: false, canceled: result.error.type === 'TIMEOUT' }
      }

      return { ok: false }
    } catch (err: any) {
      const isTimeoutOrAbort = err.name === 'AbortError' ||
        err.code === 'ERR_CANCELED' ||
        err.code === 'ECONNABORTED'
      if (!isTimeoutOrAbort) {
        console.error('Dashboard fetch error:', err)
        setError(lang === 'fr' ? 'Erreur de chargement' : 'Loading error')
      }
      return { ok: false, canceled: isTimeoutOrAbort }
    } finally {
      dashInFlightRef.current = false
    }
  }

  const fetchAchievements = async (forceRefresh = false): Promise<FetchResult> => {
    if (achInFlightRef.current || !user?.id) return { ok: false, canceled: true }
    achInFlightRef.current = true
    const uid = user.id
    try {
      // Use unified DashboardDataService instead of direct API call
      const result = await DashboardDataService.fetchAchievements(uid, forceRefresh)
      if (!mountedRef.current) return { ok: false }

      if (result.success && result.data) {
        const achievements = Array.isArray(result.data.achievements) ? result.data.achievements : []
        const haveCached = Array.isArray(achievementsResponse) && achievementsResponse.length > 0
        if (achievements.length > 0 || !haveCached) {
          setAchievementsResponse(achievements)
        }
        return { ok: true, fromCache: result.fromCache }
      }

      // Handle error - silently fail for achievements (not critical)
      if (result.error && !achievementsResponse) {
        // Set empty array to avoid infinite loading
        setAchievementsResponse([])
      }

      return { ok: false }
    } catch (err: any) {
      if (err.name !== 'AbortError' && err.code !== 'ERR_CANCELED') {
        console.error('Achievements fetch error:', err)
      }
      // Set empty array on error to avoid infinite loading
      if (!achievementsResponse) {
        setAchievementsResponse([])
      }

      if (err.name === 'AbortError' || err.code === 'ERR_CANCELED') {
        return { ok: false, canceled: true }
      }

      return { ok: false }
    } finally {
      achInFlightRef.current = false
    }
  }

  useEffect(() => {
    const currentRequest = ++requestVersionRef.current
    let active = true

    if (!isAuthenticated || !user) {
      setLoadingAchievements(false)
      setError(null)
      return
    }

    setLoadingAchievements(true)
    setError(null)

    // Clear legacy cache on first load (migration to unified cache)
    clearLegacyCache(user.id)

    let hasCache = false
    const cachedDashboard = DashboardDataService.getCachedDashboard(user.id)
    const cachedAchievements = DashboardDataService.getCachedAchievements(user.id)

    if (cachedDashboard?.data) {
      setDashboardData(cachedDashboard.data)
      hasCache = true
    }

    if (Array.isArray(cachedAchievements?.data?.achievements)) {
      setAchievementsResponse(cachedAchievements.data.achievements)
      hasCache = true
      setLoadingAchievements(false)
    }

    fetchDashboardData(Boolean(cachedDashboard?.data))
      .then((dashboardResult) => {
        if (!active || !mountedRef.current || requestVersionRef.current !== currentRequest) {
          return
        }

        if (!dashboardResult.ok && !dashboardResult.canceled && !dashboardData && !hasCache) {
          setError(lang === 'fr' ? 'Impossible de charger le snapshot.' : 'Failed to load snapshot data.')
        }
      })
      .catch((err) => {
        if (!active || !mountedRef.current || requestVersionRef.current !== currentRequest) {
          return
        }
        if (err?.code !== 'ERR_CANCELED') {
          console.error('[Snapshot] Unexpected dashboard load error:', err)
        }
      })
    fetchAchievements(Boolean(cachedAchievements?.data))
      .then((achievementsResult) => {
        if (!active || !mountedRef.current || requestVersionRef.current !== currentRequest) {
          return
        }

        if (!achievementsResult.ok && !achievementsResult.canceled && !Array.isArray(achievementsResponse) && !hasCache) {
          setError(lang === 'fr' ? 'Impossible de charger les réussites.' : 'Failed to load achievements.')
        }
      })
      .catch((err) => {
        if (!active || !mountedRef.current || requestVersionRef.current !== currentRequest) {
          return
        }
        if (err?.code !== 'ERR_CANCELED') {
          console.error('[Snapshot] Unexpected achievements load error:', err)
        }
      })
      .finally(() => {
        if (active && mountedRef.current && requestVersionRef.current === currentRequest) {
          setLoadingAchievements(false)
        }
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
        // Unified cache is handled by DashboardDataService
      }
    })

    // Listen for achievement unlocked to invalidate achievements cache
    channel.bind('achievement-unlocked', (data: any) => {
      // Invalidate achievements cache and refresh
      DashboardDataService.invalidateOnEvent('ACHIEVEMENT_UNLOCKED', user.id)
      fetchAchievements()
    })

    // Listen for XP updates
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
    if (!Array.isArray(achievementsResponse) || achievementsResponse.length === 0) return []
    return achievementsResponse
      .filter((a: any) => a.isCompleted && !a.isLocked && a.earnedAt)
      .sort((a: any, b: any) => new Date(b.earnedAt).getTime() - new Date(a.earnedAt).getTime())
      .slice(0, 5)
      .map((a: any) => ({
        id: String(a.id),
        title: a.title,
        description: a.description,
        date: new Date(a.earnedAt).toLocaleDateString(lang === "fr" ? "fr-FR" : "en-US", { day: "2-digit", month: "short" }),
        xp: Number(a.points) || 0,
        isLocked: false,
        isCompleted: true,
        category: a.category,
        icon: a.icon,
      }))
  }, [achievementsResponse, lang])

  const totalUnlocked = React.useMemo(() => {
    if (!Array.isArray(achievementsResponse)) return 0
    return achievementsResponse.filter((a: any) => a.isCompleted && !a.isLocked).length
  }, [achievementsResponse])

  const weeklyXP = Math.max(0, Number(dashboardData?.user?.weeklyXP) || 0)
  // Remove artificial 500 limit - show actual XP earned
  const xpGoal = Math.max(500, weeklyXP * 1.2) // Dynamic goal based on actual progress
  const showSkeleton = achievementsResponse === null && loadingAchievements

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
                {showSkeleton ? "..." : `${totalUnlocked} ${lang === "fr" ? "débloquées" : "unlocked"}`}
              </span>
            </div>
          </div>

          {/* Achievements List */}
          <div className="max-h-[320px] overflow-y-auto divide-y divide-gray-100 dark:divide-gray-800">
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
                  const { icon: IconComponent, color, background } = getAchievementIcon(achievement.title, achievement.category)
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
                          <div className="size-10 rounded-xl border border-gray-200 bg-gray-100/80 dark:border-gray-800 dark:bg-gray-900/70 flex items-center justify-center">
                            <Lock className="h-4.5 w-4.5 text-gray-400" strokeWidth={1.6} />
                          </div>
                        ) : (
                          <div className={`size-10 rounded-xl border flex items-center justify-center shadow-sm ${background}`}>
                            <IconComponent className={`h-4.5 w-4.5 ${color}`} strokeWidth={1.8} />
                          </div>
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
