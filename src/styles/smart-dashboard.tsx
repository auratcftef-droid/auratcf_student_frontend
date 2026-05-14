// @ts-nocheck
"use client"

import React, { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import {
  TrendingUp,
  Brain,
  Target,
  Award,
  Calendar,
  BookOpen,
  Clock,
  Zap,
  Star,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  AlertCircle,
  PlayCircle
} from "lucide-react"
import { useLang } from "./language-provider"
import { useSession } from "./use-session"
import { apiClient } from "@/lib/api-client"
import Link from "next/link"

// Analytics data - will be populated from API
const analytics = {
  weeklyProgress: 0,
  improvementRate: 0,
  studyStreak: 0,
  completedTests: 0,
  averageScore: 0,
  timeStudied: "0h 0m",
  weakAreas: [],
  strongAreas: [],
  nextRecommendations: []
}

export default function SmartDashboard() {
  const { t, lang } = useLang()
  const { user, isAuthenticated } = useSession()
  const [mounted, setMounted] = useState(false)
  const [activeTab, setActiveTab] = useState<'overview' | 'analytics' | 'recommendations'>('overview')
  const [dashboardData, setDashboardData] = useState<any>(null)
  const [achievements, setAchievements] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  // Function declarations (moved before useEffect to avoid hoisting issues)
  const fetchDashboardData = async () => {
    try {
      const [dashboardResponse, achievementsResponse] = await Promise.all([
        apiClient.get('/home/dashboard').catch(() => ({ success: false, data: null })),
        apiClient.get('/achievements/recent').catch(() => ({ success: false, data: [] })) // Catch ALL errors
      ])

      if (dashboardResponse.success && dashboardResponse.data) {
        setDashboardData(dashboardResponse.data)
      }

      // Store achievements data for display - ONLY real data, NO MOCK DATA
      if (achievementsResponse.success && achievementsResponse.data && Array.isArray(achievementsResponse.data) && achievementsResponse.data.length > 0) {
        setAchievements(achievementsResponse.data.map((achievement: any) => ({
          id: achievement.id,
          title: achievement.title,
          description: achievement.description,
          icon: achievement.icon || "🏆",
          earnedAt: achievement.earnedAt,
          points: achievement.points
        })))
      } else {
        // NO MOCK DATA - empty array if API fails or no data
        setAchievements([])
      }
    } catch (error) {
      console.error('Error fetching dashboard data:', error)
      // NO MOCK DATA on error
      setAchievements([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (isAuthenticated && user) {
      // Defer dashboard data fetch to avoid blocking initial page load
      const timer = setTimeout(() => {
        fetchDashboardData()
      }, 500) // 500ms delay

      return () => clearTimeout(timer)
    }
  }, [isAuthenticated, user])

  if (!mounted) {
    return null
  }

  const tabs = [
    {
      id: 'overview' as const,
      label: lang === "fr" ? "Vue d'ensemble" : "Overview",
      icon: <BarChart3 className="h-4 w-4" />
    },
    {
      id: 'analytics' as const,
      label: lang === "fr" ? "Analytiques" : "Analytics",
      icon: <TrendingUp className="h-4 w-4" />
    },
    {
      id: 'recommendations' as const,
      label: lang === "fr" ? "Recommandations IA" : "AI Recommendations",
      icon: <Brain className="h-4 w-4" />
    }
  ]

  return (
    <section className="py-8">
      <div className="mb-6">
        <h2 className="text-2xl md:text-3xl font-bold font-[var(--font-poppins)] mb-2">
          {lang === "fr" ? "Tableau de bord intelligent" : "Smart Dashboard"}
        </h2>
        <p className="text-muted-foreground">
          {lang === "fr"
            ? "Suivez vos progrès et découvrez des recommandations personnalisées"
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

      {/* Overview Tab */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* Weekly Progress */}
          <Card className="border border-gray-200 bg-white hover:border-[#2ECC71] hover:shadow-md transition-all duration-300">
            <CardContent className="p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="p-2 bg-gray-50 rounded-lg">
                  <TrendingUp className="h-6 w-6 text-gray-900" />
                </div>
                <Badge variant="secondary" className="text-xs bg-green-50 text-green-700 hover:bg-green-100">
                  +{dashboardData?.analytics?.improvementRate || 0}%
                </Badge>
              </div>
              <h3 className="font-semibold mb-2 text-gray-700">
                {lang === "fr" ? "Progrès hebdomadaire" : "Weekly Progress"}
              </h3>
              <div className="text-2xl font-bold text-gray-900 mb-2">
                {dashboardData?.analytics?.weeklyProgress || 0}%
              </div>
              <Progress value={dashboardData?.analytics?.weeklyProgress || 0} className="h-1.5 bg-gray-100 [&>div]:bg-[#2ECC71]" />
              <p className="text-xs text-muted-foreground mt-2">
                {lang === "fr" ? "Amélioration cette semaine" : "Improvement this week"}
              </p>
            </CardContent>
          </Card>

          {/* Study Streak */}
          <Card className="border border-gray-200 bg-white hover:border-[#2ECC71] hover:shadow-md transition-all duration-300">
            <CardContent className="p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="p-2 bg-gray-50 rounded-lg">
                  <Target className="h-6 w-6 text-gray-900" />
                </div>
                <Badge variant="outline" className="text-xs border-gray-200 text-gray-600">
                  {lang === "fr" ? "Actif" : "Active"}
                </Badge>
              </div>
              <h3 className="font-semibold mb-2 text-gray-700">
                {lang === "fr" ? "Série d'étude" : "Study Streak"}
              </h3>
              <div className="text-2xl font-bold text-gray-900 mb-2">
                {dashboardData?.analytics?.studyStreak || 0} {lang === "fr" ? "jours" : "days"}
              </div>
              <p className="text-xs text-muted-foreground">
                {lang === "fr" ? "Continue comme ça!" : "Keep it up!"}
              </p>
            </CardContent>
          </Card>

          {/* Average Score */}
          <Card className="border border-gray-200 bg-white hover:border-[#2ECC71] hover:shadow-md transition-all duration-300">
            <CardContent className="p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="p-2 bg-gray-50 rounded-lg">
                  <Award className="h-6 w-6 text-gray-900" />
                </div>
                <Badge variant="secondary" className="text-xs bg-gray-100 text-gray-600">
                  TCF/TEF
                </Badge>
              </div>
              <h3 className="font-semibold mb-2 text-gray-700">
                {lang === "fr" ? "Score moyen" : "Average Score"}
              </h3>
              <div className="text-2xl font-bold text-gray-900 mb-2">
                {dashboardData?.analytics?.averageScore || 0}%
              </div>
              <p className="text-xs text-muted-foreground">
                {lang === "fr" ? "Sur les derniers tests" : "On recent tests"}
              </p>
            </CardContent>
          </Card>

          {/* Study Time */}
          <Card className="border border-gray-200 bg-white hover:border-[#2ECC71] hover:shadow-md transition-all duration-300">
            <CardContent className="p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="p-2 bg-gray-50 rounded-lg">
                  <Clock className="h-6 w-6 text-gray-900" />
                </div>
                <Badge variant="outline" className="text-xs border-gray-200 text-gray-600">
                  {lang === "fr" ? "Cette semaine" : "This week"}
                </Badge>
              </div>
              <h3 className="font-semibold mb-2 text-gray-700">
                {lang === "fr" ? "Temps d'étude" : "Study Time"}
              </h3>
              <div className="text-2xl font-bold text-gray-900 mb-2">
                {dashboardData?.analytics?.timeStudied || '0h 0m'}
              </div>
              <p className="text-xs text-muted-foreground">
                {lang === "fr" ? "Temps total investi" : "Total time invested"}
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Analytics Tab */}
      {activeTab === 'analytics' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Strengths & Weaknesses */}
          <Card className="border border-gray-200 bg-white shadow-sm hover:shadow-md transition-all duration-300">
            <CardHeader className="pb-4">
              <CardTitle className="flex items-center gap-2 text-lg font-semibold text-gray-900">
                <BarChart3 className="h-5 w-5 text-gray-500" />
                {lang === "fr" ? "Forces et faiblesses" : "Strengths & Weaknesses"}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Strong Areas */}
              <div>
                <h4 className="font-medium text-gray-900 mb-3 flex items-center gap-2 text-sm uppercase tracking-wide">
                  <CheckCircle2 className="h-4 w-4 text-[#2ECC71]" />
                  {lang === "fr" ? "Points forts" : "Strong Areas"}
                </h4>
                <div className="space-y-2">
                  {(!dashboardData?.analytics?.strongAreas || dashboardData.analytics.strongAreas.length === 0) ? (
                    <div className="text-center py-4 text-muted-foreground">
                      <p className="text-sm">{lang === "fr" ? "Aucune donnée disponible" : "No data available"}</p>
                    </div>
                  ) : (
                    dashboardData.analytics.strongAreas.map((area: string, index: number) => (
                      <div key={index} className="flex items-center justify-between p-3 bg-gray-50 border border-gray-100 rounded-lg">
                        <span className="text-sm font-medium text-gray-700">{area}</span>
                        <Badge variant="outline" className="text-xs border-green-200 text-green-700 bg-green-50">
                          85%+
                        </Badge>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Weak Areas */}
              <div>
                <h4 className="font-medium text-gray-900 mb-3 flex items-center gap-2 text-sm uppercase tracking-wide">
                  <AlertCircle className="h-4 w-4 text-gray-400" />
                  {lang === "fr" ? "À améliorer" : "Areas to Improve"}
                </h4>
                <div className="space-y-2">
                  {(!dashboardData?.analytics?.weakAreas || dashboardData.analytics.weakAreas.length === 0) ? (
                    <div className="text-center py-4 text-muted-foreground">
                      <p className="text-sm">{lang === "fr" ? "Aucune donnée disponible" : "No data available"}</p>
                    </div>
                  ) : (
                    dashboardData.analytics.weakAreas.map((area: string, index: number) => (
                      <div key={index} className="flex items-center justify-between p-3 bg-gray-50 border border-gray-100 rounded-lg">
                        <span className="text-sm font-medium text-gray-700">{area}</span>
                        <Badge variant="outline" className="text-xs border-gray-200 text-gray-600 bg-white">
                          {lang === "fr" ? "Focus" : "Focus"}
                        </Badge>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Recent Achievements */}
          <Card className="border border-gray-200 bg-white shadow-sm hover:shadow-md transition-all duration-300">
            <CardHeader className="pb-4">
              <CardTitle className="flex items-center gap-2 text-lg font-semibold text-gray-900">
                <Award className="h-5 w-5 text-gray-500" />
                {lang === "fr" ? "Réussites récentes" : "Recent Achievements"}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {achievements.length > 0 ? (
                  achievements.slice(0, 3).map((achievement) => (
                    <div key={achievement.id} className="flex items-center gap-4 p-4 border border-gray-100 hover:border-gray-200 rounded-lg transition-colors bg-white">
                      <div className="text-2xl grayscale opacity-80">{achievement.icon}</div>
                      <div className="flex-1 min-w-0">
                        <h4 className="font-medium text-sm text-gray-900 truncate">{achievement.title}</h4>
                        <p className="text-xs text-muted-foreground truncate">{achievement.description}</p>
                        <p className="text-xs text-gray-400 mt-1">
                          {new Date(achievement.earnedAt).toLocaleDateString()}
                        </p>
                      </div>
                      {achievement.points && (
                        <Badge variant="secondary" className="text-xs bg-gray-100 text-gray-700 font-mono">
                          +{achievement.points}XP
                        </Badge>
                      )}
                    </div>
                  ))
                ) : (
                  <div className="text-center py-8 text-muted-foreground">
                    <Award className="w-8 h-8 mx-auto mb-2 text-gray-300" />
                    <p className="text-sm">{lang === "fr" ? "Aucune réussite récente" : "No recent achievements"}</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* AI Recommendations Tab */}
      {activeTab === 'recommendations' && (
        <div className="space-y-6">
          <Card className="border border-gray-200 bg-white shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg font-semibold text-gray-900">
                <Brain className="h-5 w-5 text-gray-500" />
                {lang === "fr" ? "Recommandations" : "Recommendations"}
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                {lang === "fr"
                  ? "Basées sur vos performances récentes et vos objectifs d'apprentissage"
                  : "Based on your recent performance and learning goals"
                }
              </p>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4">
                {(!dashboardData?.analytics?.nextRecommendations || dashboardData.analytics.nextRecommendations.length === 0) ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Brain className="w-8 h-8 mx-auto mb-2 text-gray-300" />
                    <p className="text-sm">{lang === "fr" ? "Aucune recommandation disponible" : "No recommendations available"}</p>
                  </div>
                ) : (
                  dashboardData.analytics.nextRecommendations.map((rec: any, index: number) => (
                    <div key={index} className="flex items-center justify-between p-4 bg-white rounded-lg border border-gray-200 hover:border-[#2ECC71] transition-colors group">
                      <div className="flex items-center gap-4">
                        <div className="p-2 bg-gray-50 rounded-lg group-hover:bg-[#2ECC71]/10 transition-colors">
                          {rec.type === 'test' ? <Zap className="h-4 w-4 text-gray-600 group-hover:text-[#2ECC71]" /> :
                            rec.type === 'course' ? <BookOpen className="h-4 w-4 text-gray-600 group-hover:text-[#2ECC71]" /> :
                              <PlayCircle className="h-4 w-4 text-gray-600 group-hover:text-[#2ECC71]" />}
                        </div>
                        <div>
                          <h4 className="font-semibold text-sm text-gray-900">{rec.title}</h4>
                          <div className="flex items-center gap-2 mt-1">
                            <Badge variant="secondary" className="text-xs bg-gray-100 text-gray-600">
                              {rec.difficulty}
                            </Badge>
                            <span className="text-xs text-muted-foreground border-l border-gray-200 pl-2 ml-1">
                              {rec.time}
                            </span>
                          </div>
                        </div>
                      </div>
                      <Button size="icon" variant="ghost" className="text-gray-400 group-hover:text-[#2ECC71]">
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                    </div>
                  ))
                )}
              </div>

              <div className="mt-6 p-4 bg-gray-50 border border-gray-200 rounded-lg">
                <div className="flex items-start gap-3">
                  <Star className="h-4 w-4 text-[#2ECC71] mt-0.5 fill-current" />
                  <div>
                    <h4 className="font-semibold text-sm text-gray-900">
                      {lang === "fr" ? "Conseil du jour" : "Tip of the Day"}
                    </h4>
                    <p className="text-sm text-gray-600 mt-1">
                      {lang === "fr"
                        ? "Pratiquez l'expression orale 10 minutes par jour pour améliorer votre fluidité de 40% en 2 semaines."
                        : "Practice speaking for 10 minutes daily to improve your fluency by 40% in 2 weeks."
                      }
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </section>
  )
}
