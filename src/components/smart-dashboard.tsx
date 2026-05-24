"use client"

import React, { useState, useEffect, useRef } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Skeleton } from "@/components/ui/skeleton"
import {
  TrendingUp,
  Brain,
  Zap,
  BarChart3,
  CheckCircle2,
  AlertCircle,
  Wallet,
  Target,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
  Clock,
  ChevronRight,
  Sparkles
} from "lucide-react"
import { useLang } from "./language-provider"
import { useSession } from "./use-session"
import { DashboardDataService } from "@/lib/services/dashboardDataService"
import Link from "next/link"
import { usePusher } from "@/hooks/usePusher"

// --- Helper Components ---

const CircularProgress = ({ value, size = 48, strokeWidth = 4, color = "#2ECC71" }: { value: number; size?: number; strokeWidth?: number; color?: string }) => {
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (value / 100) * circumference
  const center = size / 2
  return (
    <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
      <circle cx={center} cy={center} r={radius} stroke="currentColor" strokeWidth={strokeWidth} fill="transparent" className="text-gray-100 dark:text-gray-700" />
      <circle cx={center} cy={center} r={radius} stroke={color} strokeWidth={strokeWidth} fill="transparent" strokeDasharray={circumference} strokeDashoffset={offset} strokeLinecap="round" className="transition-all duration-700 ease-out" />
      <text
        x={center}
        y={center}
        dy="0.3em"
        textAnchor="middle"
        transform={`rotate(90, ${center}, ${center})`}
        style={{ fontSize: size > 40 ? 12 : 10, fontWeight: 700 }}
        className="fill-current"
      >
        {value}%
      </text>
    </svg>
  )
}

const TrendIndicator = ({ trend }: { trend: 'up' | 'down' | 'stable' }) => {
  if (trend === 'up') return <span className="flex items-center gap-0.5 text-[11px] text-[#2ECC71] font-medium"><ArrowUpRight className="h-3 w-3" />+</span>
  if (trend === 'down') return <span className="flex items-center gap-0.5 text-[11px] text-red-500 font-medium"><ArrowDownRight className="h-3 w-3" />-</span>
  return <span className="flex items-center gap-0.5 text-[11px] text-gray-400 font-medium"><Minus className="h-3 w-3" /></span>
}

const PriorityBadge = ({ priority }: { priority: 'high' | 'medium' }) => (
  <Badge className={`text-[10px] uppercase tracking-wider ${priority === 'high' ? 'bg-red-50 text-red-700 border-red-200 dark:bg-red-900/20 dark:text-red-400 dark:border-red-800' : 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/20 dark:text-amber-400 dark:border-amber-800'}`} variant="outline">
    {priority === 'high' ? 'PRIORITE HAUTE' : 'PRIORITE MOYENNE'}
  </Badge>
)

// --- Skeleton Loaders ---

const OverviewCardSkeleton = () => (
  <Card className="border border-gray-200 dark:border-gray-800 bg-card">
    <CardContent className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <Skeleton className="h-10 w-10 rounded-lg" />
        <Skeleton className="h-5 w-16 rounded-full" />
      </div>
      <Skeleton className="h-4 w-3/4" />
      <Skeleton className="h-8 w-1/2" />
      <Skeleton className="h-1.5 w-full rounded-full" />
      <Skeleton className="h-3 w-1/2" />
    </CardContent>
  </Card>
)

const StrengthCardSkeleton = () => (
  <div className="p-4 bg-card border border-gray-100 dark:border-gray-800 rounded-xl space-y-3">
    <div className="flex items-center gap-3">
      <Skeleton className="h-12 w-12 rounded-full" />
      <div className="space-y-2 flex-1">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-3 w-16" />
      </div>
    </div>
  </div>
)

// --- Main Component ---

export default function SmartDashboard() {
  const { lang } = useLang()
  const { user, isAuthenticated } = useSession()
  const [mounted, setMounted] = useState(false)
  const [activeTab, setActiveTab] = useState<'overview' | 'analytics' | 'recommendations'>('overview')
  const [dashboardData, setDashboardData] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const { pusher, isConnected } = usePusher()
  const dashboardChannelRef = useRef<any>(null)

  useEffect(() => {
    setMounted(true)
  }, [])

  const fetchDashboardData = async (forceRefresh = false) => {
    if (!user?.id) return
    try {
      const result = await DashboardDataService.fetchDashboardData(user.id, forceRefresh)
      if (result.success && result.data) {
        setDashboardData(result.data)
      } else if (result.error) {
        console.error('Dashboard fetch error:', result.error.message)
      }
    } catch (err) {
      console.error('Dashboard fetch error:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!isAuthenticated || !user) return
    fetchDashboardData()
  }, [isAuthenticated, user])

  // Pusher subscription for real-time dashboard updates
  useEffect(() => {
    if (!pusher || !isConnected || !user) return

    const channelName = `private-${user.id}`
    const channel = pusher.subscribe(channelName)
    dashboardChannelRef.current = channel

    // Listen for dashboard updates
    channel.bind('dashboard-updated', (data: any) => {
      console.log('Dashboard update received via Pusher:', data)
      if (data.dashboardData) {
        setDashboardData(data.dashboardData)
        // Unified cache is handled by DashboardDataService
      }
    })

    // Listen for achievement unlocked
    channel.bind('achievement-unlocked', () => {
      // Invalidate and refresh
      fetchDashboardData(true)
    })

    // Listen for XP updates
    channel.bind('xp-updated', (data: any) => {
      console.log('XP update received via Pusher:', data)
      if (dashboardData) {
        setDashboardData({
          ...dashboardData,
          user: {
            ...dashboardData.user,
            totalXP: data.totalXP || dashboardData.user.totalXP,
            weeklyXP: data.weeklyXP || dashboardData.user.weeklyXP,
            monthlyXP: data.monthlyXP || dashboardData.user.monthlyXP
          }
        })
      }
    })

    // Listen for study session updates
    channel.bind('study-session-updated', (data: any) => {
      console.log('Study session update received via Pusher:', data)
      fetchDashboardData(true) // Force refresh on session updates
    })

    return () => {
      channel.unbind_all()
      pusher.unsubscribe(channelName)
    }
  }, [pusher, isConnected, user, dashboardData])

  if (!mounted) return null

  const analytics = dashboardData?.analytics
  const profile = dashboardData?.learningProfile
  const subUsage = dashboardData?.subscriptionUsage

  const tabs = [
    { id: 'overview' as const, label: lang === "fr" ? "Vue d'ensemble" : "Overview", icon: <BarChart3 className="h-4 w-4" /> },
    { id: 'analytics' as const, label: lang === "fr" ? "Analytiques" : "Analytics", icon: <TrendingUp className="h-4 w-4" /> },
    { id: 'recommendations' as const, label: lang === "fr" ? "Recommandations IA" : "AI Recommendations", icon: <Brain className="h-4 w-4" /> }
  ]

  // --- Overview Tab Content ---

  const OverviewTab = () => {
    if (loading) {
      return (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <OverviewCardSkeleton /><OverviewCardSkeleton /><OverviewCardSkeleton /><OverviewCardSkeleton />
        </div>
      )
    }

    const tier = subUsage?.tier || 'FREE'
    const isFree = tier === 'FREE'
    const resetDate = subUsage?.resetDate ? new Date(subUsage.resetDate).toLocaleDateString() : '...'

    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {/* Weekly Progress */}
        <Card className="border border-gray-200 dark:border-gray-800 bg-card hover:border-[#2ECC71] hover:shadow-md transition-all duration-300">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="p-2 bg-gray-50 dark:bg-gray-800 rounded-lg">
                <TrendingUp className="h-6 w-6 text-muted-foreground" />
              </div>
              <Badge variant="secondary" className="text-xs bg-green-50 text-green-700 dark:bg-green-900/30 dark:text-green-400">
                +{analytics?.improvementRate || 0}%
              </Badge>
            </div>
            <h3 className="font-semibold mb-2 text-gray-700 dark:text-gray-300 text-sm">
              {lang === "fr" ? "Progres hebdomadaire" : "Weekly Progress"}
            </h3>
            <div className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
              {analytics?.weeklyProgress || 0}%
            </div>
            <Progress value={analytics?.weeklyProgress || 0} className="h-1.5 bg-gray-100 dark:bg-gray-800 [&>div]:bg-[#2ECC71]" />
            <p className="text-xs text-muted-foreground mt-2">
              {lang === "fr" ? "Seances d'etude cette semaine" : "Study sessions this week"}
            </p>
          </CardContent>
        </Card>

        {/* Subscription */}
        <Card className="border border-gray-200 dark:border-gray-800 bg-card hover:border-gray-400 dark:hover:border-gray-600 hover:shadow-md transition-all duration-300">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="p-2 bg-gray-50 dark:bg-gray-800 rounded-lg">
                <Wallet className="h-6 w-6 text-muted-foreground" />
              </div>
              <Badge variant="outline" className="text-xs border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300">
                {lang === "fr" ? "Abonnement" : "Subscription"}
              </Badge>
            </div>
            <h3 className="font-semibold mb-2 text-gray-700 dark:text-gray-300 text-sm">
              {lang === "fr" ? "Abonnement souscrit" : "Subscription Enrolled"}
            </h3>
            <div className="text-2xl font-bold text-gray-900 dark:text-white mb-1">
              {isFree ? (lang === 'fr' ? 'Gratuit' : 'Free') : tier}
            </div>
            <div className="pt-3 border-t border-gray-100 dark:border-gray-800 mt-3">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Clock className="h-3.5 w-3.5" />
                <span>{lang === 'fr' ? 'Reinitialisation le :' : 'Resets on:'} {resetDate}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Average Score */}
        <Card className="border border-gray-200 dark:border-gray-800 bg-card hover:border-gray-400 dark:hover:border-gray-600 hover:shadow-md transition-all duration-300">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="p-2 bg-gray-50 dark:bg-gray-800 rounded-lg">
                <Target className="h-6 w-6 text-muted-foreground" />
              </div>
              <Badge variant="secondary" className="text-xs bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300">
                {profile?.overallLevel || 'A1'}
              </Badge>
            </div>
            <h3 className="font-semibold mb-2 text-gray-700 dark:text-gray-300 text-sm">
              {lang === "fr" ? "Score moyen" : "Average Score"}
            </h3>
            <div className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
              {analytics?.averageScore || 0}%
            </div>
            <p className="text-xs text-muted-foreground">
              {lang === "fr" ? `Sur ${analytics?.completedTests || 0} tests complets` : `Across ${analytics?.completedTests || 0} completed tests`}
            </p>
          </CardContent>
        </Card>

        {/* Detailed Usage */}
        <Card className="border border-gray-200 dark:border-gray-800 bg-card hover:border-gray-400 dark:hover:border-gray-600 hover:shadow-md transition-all duration-300">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="p-2 bg-gray-50 dark:bg-gray-800 rounded-lg">
                <Zap className="h-6 w-6 text-muted-foreground" />
              </div>
              <Badge variant="outline" className="text-xs border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300">
                {lang === "fr" ? "Statistiques" : "Statistics"}
              </Badge>
            </div>
            <h3 className="font-semibold mb-2 text-gray-700 dark:text-gray-300 text-sm">
              {lang === "fr" ? "Utilisation detaillee" : "Detailed Usage"}
            </h3>
            <div className="space-y-2.5 mt-3">
              {subUsage ? (
                [
                  { label: lang === "fr" ? "Tests TCF/TEF" : "TCF/TEF Tests", used: subUsage.usage?.tcfTef?.used ?? 0, limit: subUsage.usage?.tcfTef?.limit },
                  { label: lang === "fr" ? "Classes Live" : "Live Classes", used: subUsage.usage?.liveSessions?.used ?? 0, limit: subUsage.usage?.liveSessions?.limit },
                  { label: lang === "fr" ? "Tests Pratique" : "Practice Tests", used: subUsage.usage?.tests?.used ?? 0, limit: subUsage.usage?.tests?.limit },
                  { label: lang === "fr" ? "Sim. Immigration" : "Immigration Sim", used: subUsage.usage?.immigration?.used ?? 0, limit: subUsage.usage?.immigration?.limit },
                  { label: lang === "fr" ? "Sim. Vocale" : "Voice Sim", used: subUsage.usage?.voice?.used ?? 0, limit: subUsage.usage?.voice?.limit },
                  { label: lang === "fr" ? "Messages IA" : "AI Messages", used: subUsage.usage?.aiMessages?.used ?? 0, limit: subUsage.usage?.aiMessages?.limit },
                ].map((stat, idx) => (
                  <div key={idx} className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground text-xs">{stat.label}</span>
                    <span className="font-semibold text-gray-900 dark:text-white text-xs">
                      {stat.used} <span className="text-[10px] font-normal text-muted-foreground">/ {stat.limit === null ? '∞' : stat.limit}</span>
                    </span>
                  </div>
                ))
              ) : (
                <div className="text-xs text-muted-foreground text-center py-2">{lang === 'fr' ? 'Chargement...' : 'Loading...'}</div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  // --- Analytics Tab Content ---

  const AnalyticsTab = () => {
    if (loading) {
      return (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <StrengthCardSkeleton /><StrengthCardSkeleton /><StrengthCardSkeleton />
          </div>
          <Skeleton className="h-32 w-full rounded-xl" />
        </div>
      )
    }

    const hasData = profile && (profile.strongAreas.length > 0 || profile.weakAreas.length > 0)

    if (!hasData) {
      return (
        <Card className="border border-gray-200 dark:border-gray-800 bg-card">
          <CardContent className="p-12 text-center">
            <BarChart3 className="h-10 w-10 mx-auto mb-4 text-gray-300 dark:text-gray-600" />
            <h3 className="font-semibold text-gray-900 dark:text-white mb-2">
              {lang === 'fr' ? 'Commencez votre premier test' : 'Start your first test'}
            </h3>
            <p className="text-sm text-muted-foreground max-w-md mx-auto mb-6">
              {lang === 'fr'
                ? "Completez des tests et des simulations pour decouvrir votre profil d'apprentissage complet avec forces, faiblesses et recommandations personnalisees."
                : "Complete tests and simulations to discover your full learning profile with strengths, weaknesses, and personalized recommendations."}
            </p>
            <Link href="/tests">
              <Button className="bg-[#2ECC71] hover:bg-[#27ae60] text-white">
                {lang === 'fr' ? 'Explorer les tests' : 'Explore Tests'}
                <ChevronRight className="h-4 w-4 ml-1" />
              </Button>
            </Link>
          </CardContent>
        </Card>
      )
    }

    return (
      <div className="space-y-6">
        {/* Strong Areas */}
        {profile.strongAreas.length > 0 && (
          <div>
            <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2 uppercase tracking-wide">
              <CheckCircle2 className="h-4 w-4 text-[#2ECC71]" />
              {lang === "fr" ? "Points forts" : "Strong Areas"}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {profile.strongAreas.map((area: any, index: number) => (
                <div
                  key={index}
                  className="p-4 bg-card border border-gray-100 dark:border-gray-800 rounded-xl hover:shadow-md transition-all duration-300 group border-l-4 border-l-[#2ECC71]"
                >
                  <div className="flex items-center gap-4">
                    <CircularProgress value={area.score} size={52} strokeWidth={5} color="#2ECC71" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <h4 className="font-semibold text-sm text-gray-900 dark:text-white truncate">{area.category}</h4>
                        <TrendIndicator trend={area.trend} />
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {area.testsCount} {lang === 'fr' ? 'tests' : 'tests'}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Weak Areas */}
        {profile.weakAreas.length > 0 && (
          <div>
            <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2 uppercase tracking-wide">
              <AlertCircle className="h-4 w-4 text-amber-500" />
              {lang === "fr" ? "A ameliorer" : "Areas to Improve"}
            </h3>
            <div className="space-y-3">
              {profile.weakAreas.map((area: any, index: number) => (
                <div
                  key={index}
                  className="p-4 bg-card border border-gray-100 dark:border-gray-800 rounded-xl hover:shadow-md transition-all duration-300 border-l-4 border-l-amber-500"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                    <div className="flex items-center gap-4 flex-1">
                      <CircularProgress value={area.score} size={44} strokeWidth={4} color={area.priority === 'high' ? '#ef4444' : '#f59e0b'} />
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="font-semibold text-sm text-gray-900 dark:text-white">{area.category}</h4>
                          <PriorityBadge priority={area.priority} />
                          <TrendIndicator trend={area.trend} />
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">
                          {area.testsCount} {lang === 'fr' ? 'tests complets' : 'completed tests'} &middot; {lang === 'fr' ? 'Score moyen' : 'Avg score'} {area.score}%
                        </p>
                      </div>
                    </div>
                    <p className="text-xs text-gray-600 dark:text-gray-400 sm:max-w-[280px]">
                      {area.priority === 'high'
                        ? (lang === 'fr' ? `Concentrez-vous sur les exercices de ${area.category}. Votre score est significativement en dessous de l'objectif.` : `Focus on ${area.category} exercises. Your score is significantly below target.`)
                        : (lang === 'fr' ? `Quelques exercices supplementaires en ${area.category} vous aideront a atteindre les 70%.` : `A few more ${area.category} exercises will help you reach 70%.`)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Moderate Areas */}
        {profile.moderateAreas && profile.moderateAreas.length > 0 && (
          <div>
            <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2 uppercase tracking-wide">
              <BarChart3 className="h-4 w-4 text-blue-500" />
              {lang === "fr" ? "En progression" : "Improving"}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {profile.moderateAreas.map((area: any, index: number) => (
                <div
                  key={index}
                  className="p-4 bg-card border border-gray-100 dark:border-gray-800 rounded-xl border-l-4 border-l-blue-400"
                >
                  <div className="flex items-center gap-3">
                    <CircularProgress value={area.score} size={40} strokeWidth={4} color="#60a5fa" />
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-medium text-sm text-gray-900 dark:text-white">{area.category}</h4>
                        <TrendIndicator trend={area.trend} />
                      </div>
                      <p className="text-[11px] text-muted-foreground">{area.testsCount} {lang === 'fr' ? 'tests' : 'tests'}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    )
  }

  // --- Recommendations Tab Content ---

  const RecommendationsTab = () => {
    if (loading) {
      return (
        <div className="space-y-4">
          <Skeleton className="h-32 w-full rounded-xl" />
          <Skeleton className="h-32 w-full rounded-xl" />
          <Skeleton className="h-32 w-full rounded-xl" />
        </div>
      )
    }

    const recs = profile?.aiRecommendations || []
    const hasRecs = recs.length > 0

    if (!hasRecs) {
      return (
        <Card className="border border-gray-200 dark:border-gray-800 bg-card">
          <CardContent className="p-12 text-center">
            <Brain className="h-10 w-10 mx-auto mb-4 text-gray-300 dark:text-gray-600" />
            <h3 className="font-semibold text-gray-900 dark:text-white mb-2">
              {lang === 'fr' ? 'Recommandations personnalisees IA' : 'AI Personalized Recommendations'}
            </h3>
            <p className="text-sm text-muted-foreground max-w-md mx-auto mb-6">
              {lang === 'fr'
                ? "Prenez votre premier test ou faites une simulation pour recevoir des recommandations personalisees generees par notre coach IA."
                : "Take your first test or do a simulation to receive personalized recommendations generated by our AI coach."}
            </p>
            <div className="flex gap-3 justify-center">
              <Link href="/tests">
                <Button variant="outline" className="border-gray-300 dark:border-gray-700">
                  {lang === 'fr' ? 'Les tests' : 'Tests'}
                </Button>
              </Link>
              <Link href="/tcf-tef-simulation">
                <Button className="bg-[#2ECC71] hover:bg-[#27ae60] text-white">
                  {lang === 'fr' ? 'Simulation TCF/TEF' : 'TCF/TEF Simulation'}
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      )
    }

    const priorityConfig: Record<string, { border: string; bg: string; badge: string; label: string }> = {
      high: { border: 'border-l-red-500', bg: 'bg-red-50/50 dark:bg-red-900/10', badge: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-900/20 dark:text-red-400 dark:border-red-800', label: lang === 'fr' ? 'PRIORITE HAUTE' : 'HIGH PRIORITY' },
      medium: { border: 'border-l-amber-500', bg: 'bg-amber-50/50 dark:bg-amber-900/10', badge: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/20 dark:text-amber-400 dark:border-amber-800', label: lang === 'fr' ? 'PRIORITE MOYENNE' : 'MEDIUM PRIORITY' },
      low: { border: 'border-l-[#2ECC71]', bg: 'bg-green-50/50 dark:bg-green-900/10', badge: 'bg-green-50 text-green-700 border-green-200 dark:bg-green-900/20 dark:text-green-400 dark:border-green-800', label: lang === 'fr' ? 'CONSOLIDER' : 'CONSOLIDATE' }
    }

    return (
      <div className="space-y-6">
        {recs.map((rec: any, index: number) => {
          const cfg = priorityConfig[rec.priority] || priorityConfig.medium
          return (
            <Card key={index} className={`border border-gray-200 dark:border-gray-800 bg-card rounded-xl border-l-4 ${cfg.border} hover:shadow-md transition-all duration-300 overflow-hidden`}>
              <CardContent className="p-5">
                <div className="flex flex-col gap-4">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className={`text-[10px] uppercase tracking-wider ${cfg.badge}`}>
                        {cfg.label}
                      </Badge>
                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {rec.estimatedTime}
                      </span>
                    </div>
                  </div>

                  <div>
                    <h4 className="font-semibold text-base text-gray-900 dark:text-white mb-1">{rec.title}</h4>
                    <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">{rec.description}</p>
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary" className="text-xs bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 capitalize">
                        {rec.targetCategory?.toLowerCase()}
                      </Badge>
                      <span className="text-[11px] text-muted-foreground italic">
                        {rec.reasoning}
                      </span>
                    </div>
                    <Button size="sm" className="bg-[#2ECC71] hover:bg-[#27ae60] text-white text-xs h-8">
                      {lang === 'fr' ? 'Commencer' : 'Start'}
                      <ChevronRight className="h-3.5 w-3.5 ml-0.5" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          )
        })}

        {/* AI Coach Quote */}
        {profile?.encouragement && (
          <Card className="border border-gray-200 dark:border-gray-800 bg-gradient-to-br from-gray-50 to-white dark:from-gray-900 dark:to-gray-800/50">
            <CardContent className="p-6">
              <div className="flex items-start gap-4">
                <div className="p-2 bg-[#2ECC71]/10 rounded-lg shrink-0">
                  <Sparkles className="h-5 w-5 text-[#2ECC71]" />
                </div>
                <div>
                  <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed italic">
                    &ldquo;{profile.encouragement}&rdquo;
                  </p>
                  <p className="text-xs text-muted-foreground mt-2 font-medium">
                    — Coach IA AURA
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    )
  }

  return (
    <section className="py-8">
      <div className="mb-6">
        <h2 className="text-2xl md:text-3xl font-bold font-[var(--font-poppins)] mb-2">
          {lang === "fr" ? "Tableau de bord intelligent" : "Smart Dashboard"}
        </h2>
        <p className="text-muted-foreground">
          {lang === "fr"
            ? "Suivez vos progres et decouvrez des recommandations personalisees"
            : "Track your progress and discover personalized recommendations"
          }
        </p>
      </div>

      {/* Tab Navigation */}
      <div className="flex flex-wrap gap-2 mb-6 p-1 bg-muted rounded-lg">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all ${activeTab === tab.id
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground hover:bg-background/50"
              }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'overview' && <OverviewTab />}
      {activeTab === 'analytics' && <AnalyticsTab />}
      {activeTab === 'recommendations' && <RecommendationsTab />}
    </section>
  )
}
