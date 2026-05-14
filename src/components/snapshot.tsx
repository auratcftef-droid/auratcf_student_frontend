"use client"

import React, { useState, useEffect, useRef } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Award, ArrowRight, Play } from "lucide-react"
import { useLang } from "./language-provider"
import { useAuth } from "@/contexts/AuthContext"
import { apiClient } from "@/lib/api-client"
import { usePusher } from "@/hooks/usePusher"
import Link from "next/link"

interface NormalizedAchievement {
  id: string
  title: string
  description?: string
  date: string
  xp: number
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

  const dashInFlightRef = useRef(false)
  const achInFlightRef = useRef(false)
  const mountedRef = useRef(true)
  useEffect(() => () => { mountedRef.current = false }, [])

  const fetchDashboardData = async () => {
    if (dashInFlightRef.current || !user?.id) return
    dashInFlightRef.current = true
    const uid = user.id
    try {
      const response = await apiClient.get('/home/dashboard')
      if (!mountedRef.current) return
      if (response.success && response.data) {
        setDashboardData(response.data)
        writeCache(DASHBOARD_CACHE_KEY, uid, response.data)
      }
    } catch (err) {
      console.error('Dashboard fetch error:', err)
    } finally {
      dashInFlightRef.current = false
      if (mountedRef.current) setLoading(false)
    }
  }

  const fetchAchievements = async () => {
    if (achInFlightRef.current || !user?.id) return
    achInFlightRef.current = true
    const uid = user.id
    try {
      const response = await apiClient.get('/achievements/recent')
      if (!mountedRef.current) return
      if (response.success) {
        // Stale-while-revalidate: keep cached items if API returns empty momentarily
        const list = Array.isArray(response.data) ? response.data : []
        const haveCached = Array.isArray(achievementsResponse) && achievementsResponse.length > 0
        if (list.length > 0 || !haveCached) {
          setAchievementsResponse(response.data)
          writeCache(ACHIEVEMENTS_CACHE_KEY, uid, response.data)
        }
      }
    } catch (err) {
      console.error('Achievements fetch error:', err)
    } finally {
      achInFlightRef.current = false
    }
  }

  useEffect(() => {
    if (!isAuthenticated || !user) {
      setLoading(false)
      return
    }
    // Hydrate from cache instantly
    const cachedDashboard = readCache<any>(DASHBOARD_CACHE_KEY, user.id)
    const cachedAchievements = readCache<any>(ACHIEVEMENTS_CACHE_KEY, user.id)
    if (cachedDashboard) {
      setDashboardData(cachedDashboard)
      setLoading(false)
    }
    if (cachedAchievements) setAchievementsResponse(cachedAchievements)
    // Revalidate in background
    fetchDashboardData()
    fetchAchievements()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, user?.id])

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
      }))
    }
    return []
  }, [achievementsResponse, lang])

  const weeklyXP = Math.max(0, Number(dashboardData?.user?.weeklyXP) || 0)
  const xpGoal = 500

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
    <section aria-labelledby="snapshot-heading" className="py-10">
      <div className="flex items-end justify-between mb-6 gap-4">
        <div>
          <h2 id="snapshot-heading" className="text-2xl md:text-3xl font-semibold tracking-tight text-foreground">
            {lang === "fr" ? "Votre activité" : "Your activity"}
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            {lang === "fr"
              ? "Suivez vos progrès et vos dernières réussites"
              : "Track your progress and recent achievements"}
          </p>
        </div>
        <Link
          href="/achievements"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground hover:text-foreground/80 border-b border-transparent hover:border-foreground/40 transition-colors"
        >
          {lang === "fr" ? "Voir tout" : "View all"}
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <Card className="border-border/60">
        <CardContent className="p-0">
          <div className="px-6 py-5 flex items-center justify-between border-b border-border/60">
            <div className="flex items-center gap-2.5">
              <Award className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
              <h3 className="text-sm font-semibold text-foreground">
                {lang === "fr" ? "Réussites récentes" : "Recent achievements"}
              </h3>
            </div>
            <span className="text-xs font-medium text-muted-foreground tabular-nums px-2 py-0.5 rounded bg-muted/60">
              {recentAchievements.length}
            </span>
          </div>

          <div className="divide-y divide-border/60">
            {loading && recentAchievements.length === 0 ? (
              <>
                {[0, 1, 2].map(i => (
                  <div key={i} className="px-6 py-4 flex items-center gap-4">
                    <div className="size-9 rounded-md bg-muted/60 animate-pulse" />
                    <div className="flex-1 space-y-1.5">
                      <div className="h-3.5 w-1/3 bg-muted/80 rounded animate-pulse" />
                      <div className="h-3 w-1/4 bg-muted/60 rounded animate-pulse" />
                    </div>
                    <div className="h-3 w-12 bg-muted/60 rounded animate-pulse" />
                  </div>
                ))}
              </>
            ) : recentAchievements.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <div className="size-10 rounded-full bg-muted/60 flex items-center justify-center mx-auto mb-3">
                  <Award className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
                </div>
                <p className="text-sm text-muted-foreground">
                  {lang === "fr" ? "Aucune réussite récente" : "No recent achievements"}
                </p>
                <p className="text-xs text-muted-foreground/70 mt-1">
                  {lang === "fr"
                    ? "Vos prochaines réussites apparaîtront ici."
                    : "Your next achievements will appear here."}
                </p>
              </div>
            ) : (
              recentAchievements.slice(0, 5).map((achievement) => (
                <div key={achievement.id} className="px-6 py-3.5 flex items-center gap-4 hover:bg-muted/30 transition-colors">
                  <div className="size-9 rounded-md border border-border/60 flex items-center justify-center bg-muted/30 flex-shrink-0">
                    <Award className="h-4 w-4 text-foreground/80" strokeWidth={1.75} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-foreground truncate">
                      {achievement.title}
                    </div>
                    {achievement.description && (
                      <div className="text-xs text-muted-foreground truncate mt-0.5">
                        {achievement.description}
                      </div>
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-0.5 flex-shrink-0">
                    <span className="text-xs font-semibold text-foreground tabular-nums">
                      +{achievement.xp} XP
                    </span>
                    {achievement.date && (
                      <span className="text-[11px] text-muted-foreground">
                        {achievement.date}
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="px-6 py-4 border-t border-border/60 bg-muted/20">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                {lang === "fr" ? "XP cette semaine" : "Weekly XP"}
              </span>
              <span className="text-xs font-semibold text-foreground tabular-nums">
                {weeklyXP} / {xpGoal}
              </span>
            </div>
            <Progress value={Math.min(100, (weeklyXP / xpGoal) * 100)} className="h-1" />
          </div>
        </CardContent>
      </Card>
    </section>
  )
}