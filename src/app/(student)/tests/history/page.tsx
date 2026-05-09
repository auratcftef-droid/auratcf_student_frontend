"use client"

import { useState, useEffect, useMemo } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { 
  Calendar, 
  TrendingUp, 
  Award, 
  Clock,
  ArrowRight,
  Filter,
  Search
} from "lucide-react"
import { useLang } from "@/components/language-provider"
import { apiClient } from "@/lib/api-client"
import AuraLogo from "@/components/aura-logo"
import Link from "next/link"

interface HistoryAttempt {
  attemptId: string
  testId: string
  testTitle: string
  testCategory: string
  testLevel: string
  score: number
  date: string
  earnedPoints: number
  totalPoints: number
  correctAnswers: number
  totalQuestions: number
  duration: number
}

interface ProgressionTrend {
  attempts: number
  firstScore: number
  lastScore: number
  improvement: number
  trend: 'improving' | 'declining' | 'stable'
  averageScore: number
  bestScore: number
  progression: Array<{ date: Date | string; score: number }>
}

interface HistoryData {
  attempts: HistoryAttempt[]
  statistics: {
    totalAttempts: number
    averageScore: number
    bestScore: number
    successRate: number
    averageProgression: number
    totalTests: number
  }
  progressionTrends: Record<string, ProgressionTrend>
  sectionProgress: Array<{
    section: string
    scores: number[]
    average: number
    trend: string
  }>
}

export default function TestHistoryPage() {
  const router = useRouter()
  const { lang } = useLang()
  const t = (fr: string, en: string) => (lang === "fr" ? fr : en)

  const [history, setHistory] = useState<HistoryData | null>(null)
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedTest, setSelectedTest] = useState<string>("all")
  const [selectedCategory, setSelectedCategory] = useState<string>("all")
  const [sortBy, setSortBy] = useState<'date' | 'score' | 'test'>('date')

  useEffect(() => {
    const fetchHistory = async () => {
      try {
        setLoading(true)
        const response = await apiClient.get('/tests/history') as any
        
        if (response.success && response.data) {
          // Validate data structure
          if (response.data.attempts && Array.isArray(response.data.attempts)) {
            setHistory(response.data)
          } else {
            console.error('Invalid history data structure:', response.data)
            setHistory({
              attempts: [],
              statistics: {
                totalAttempts: 0,
                averageScore: 0,
                bestScore: 0,
                successRate: 0,
                averageProgression: 0,
                totalTests: 0
              },
              progressionTrends: {},
              sectionProgress: []
            })
          }
        } else {
          // Set empty history if no data
          setHistory({
            attempts: [],
            statistics: {
              totalAttempts: 0,
              averageScore: 0,
              bestScore: 0,
              successRate: 0,
              averageProgression: 0,
              totalTests: 0
            },
            progressionTrends: {},
            sectionProgress: []
          })
        }
      } catch (error: any) {
        console.error('Error fetching test history:', error)
        // Set empty history on error
        setHistory({
          attempts: [],
          statistics: {
            totalAttempts: 0,
            averageScore: 0,
            bestScore: 0,
            successRate: 0,
            averageProgression: 0,
            totalTests: 0
          },
          progressionTrends: {},
          sectionProgress: []
        })
      } finally {
        setLoading(false)
      }
    }

    fetchHistory()
  }, [])

  const formatTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60)
    const remainingSeconds = seconds % 60
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`
  }

  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    return date.toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  // Filter and sort attempts
  const filteredAttempts = useMemo(() => {
    if (!history) return []

    let filtered = history.attempts

    // Search filter
    if (searchQuery) {
      filtered = filtered.filter(a => 
        a.testTitle.toLowerCase().includes(searchQuery.toLowerCase())
      )
    }

    // Test filter
    if (selectedTest !== 'all') {
      filtered = filtered.filter(a => a.testId === selectedTest)
    }

    // Category filter
    if (selectedCategory !== 'all') {
      filtered = filtered.filter(a => a.testCategory === selectedCategory)
    }

    // Sort
    filtered.sort((a, b) => {
      if (sortBy === 'date') {
        return new Date(b.date).getTime() - new Date(a.date).getTime()
      } else if (sortBy === 'score') {
        return b.score - a.score
      } else {
        return a.testTitle.localeCompare(b.testTitle)
      }
    })

    return filtered
  }, [history, searchQuery, selectedTest, selectedCategory, sortBy])

  // Get unique tests for filter
  const uniqueTests = useMemo(() => {
    if (!history) return []
    const testMap = new Map()
    history.attempts.forEach(a => {
      if (!testMap.has(a.testId)) {
        testMap.set(a.testId, { id: a.testId, title: a.testTitle })
      }
    })
    return Array.from(testMap.values())
  }, [history])

  // Get unique categories for filter
  const uniqueCategories = useMemo(() => {
    if (!history) return []
    return Array.from(new Set(history.attempts.map(a => a.testCategory)))
  }, [history])

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50">
        <div className="text-center">
          <div className="flex flex-col items-center justify-center gap-4">
            <div className="w-8 h-8 border-4 border-emerald-600/20 border-t-emerald-600 rounded-full animate-spin mx-auto" />
            <p className="text-gray-600">{t("Chargement de l'historique...", "Loading history...")}</p>
          </div>
        </div>
      </div>
    )
  }

  if (!history || history.attempts.length === 0) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12">
          <header className="flex items-center justify-between border-b border-gray-200 pb-4 mb-8">
            <div className="flex items-center gap-3">
              <AuraLogo className="h-44 w-auto" width={1270} height={380} style={{ marginLeft: "-12px" }} />
            </div>
            <Button 
              onClick={() => router.push('/tests')} 
              className="bg-[#2ECC71] hover:bg-[#27c066] text-black text-sm font-medium h-9 px-4"
            >
              {t("Retour aux tests", "Back to Tests")}
            </Button>
          </header>

          <div className="text-center py-16">
            <p className="text-gray-600 text-lg mb-4">
              {t("Aucun résultat trouvé", "No results found")}
            </p>
            <Button 
              onClick={() => router.push('/tests')}
              className="bg-[#2ECC71] hover:bg-[#27c066] text-black"
            >
              {t("Commencer un test", "Start a test")}
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12">
        {/* Header */}
        <header className="flex items-center justify-between border-b border-gray-200 pb-4 mb-8">
          <div className="flex items-center gap-3">
            <AuraLogo className="h-44 w-auto" width={1270} height={380} style={{ marginLeft: "-12px" }} />
          </div>
          <Button 
            onClick={() => router.push('/tests')} 
            className="bg-[#2ECC71] hover:bg-[#27c066] text-black text-sm font-medium h-9 px-4"
          >
            {t("Retour aux tests", "Back to Tests")}
          </Button>
        </header>

        <main className="space-y-10">
          {/* Title Section */}
          <div className="space-y-3">
            <h1 className="text-gray-900 text-3xl font-bold tracking-tight">
              {t("Historique des résultats", "Test Results History")}
            </h1>
            <p className="text-gray-500">
              {t("Consultez tous vos résultats et suivez votre progression dans le temps.", "Review all your results and track your progress over time.")}
            </p>
          </div>

          {/* Statistics Overview */}
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            <div className="flex flex-col justify-between rounded-lg border border-gray-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium uppercase tracking-wider text-gray-500">
                  {t("Tests complétés", "Tests Completed")}
                </p>
                <Award className="w-4 h-4 text-gray-600" />
              </div>
              <p className="mt-2 text-3xl font-bold leading-tight text-gray-800">
                {history.statistics.totalAttempts}
              </p>
            </div>

            <div className="flex flex-col justify-between rounded-lg border border-gray-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium uppercase tracking-wider text-gray-500">
                  {t("Score moyen", "Average Score")}
                </p>
                <TrendingUp className="w-4 h-4 text-gray-600" />
              </div>
              <p className={`mt-2 text-3xl font-bold leading-tight ${
                history.statistics.averageScore >= 80 ? "text-green-600" : 
                history.statistics.averageScore >= 60 ? "text-yellow-600" : "text-red-600"
              }`}>
                {history.statistics.averageScore}%
              </p>
            </div>

            <div className="flex flex-col justify-between rounded-lg border border-gray-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium uppercase tracking-wider text-gray-500">
                  {t("Meilleur score", "Best Score")}
                </p>
                <Award className="w-4 h-4 text-gray-600" />
              </div>
              <p className={`mt-2 text-3xl font-bold leading-tight ${
                history.statistics.bestScore >= 80 ? "text-green-600" : 
                history.statistics.bestScore >= 60 ? "text-yellow-600" : "text-red-600"
              }`}>
                {history.statistics.bestScore}%
              </p>
            </div>

            <div className="flex flex-col justify-between rounded-lg border border-gray-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium uppercase tracking-wider text-gray-500">
                  {t("Taux de réussite", "Success Rate")}
                </p>
                <TrendingUp className="w-4 h-4 text-gray-600" />
              </div>
              <p className={`mt-2 text-3xl font-bold leading-tight ${
                history.statistics.successRate >= 70 ? "text-green-600" : 
                history.statistics.successRate >= 50 ? "text-yellow-600" : "text-red-600"
              }`}>
                {history.statistics.successRate}%
              </p>
            </div>
          </div>

          {/* Filters Section */}
          <div className="rounded-lg border border-gray-200 bg-white p-6">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="text-xs font-medium text-gray-500 mb-2 block">
                  {t("Rechercher", "Search")}
                </label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <Input
                    placeholder={t("Nom du test...", "Test name...")}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-9 h-9 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-gray-500 mb-2 block">
                  {t("Test", "Test")}
                </label>
                <Select value={selectedTest} onValueChange={setSelectedTest}>
                  <SelectTrigger className="h-9 text-sm">
                    <SelectValue placeholder={t("Tous les tests", "All tests")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t("Tous les tests", "All tests")}</SelectItem>
                    {uniqueTests.map(test => (
                      <SelectItem key={test.id} value={test.id}>
                        {test.title.length > 40 ? test.title.substring(0, 40) + '...' : test.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="text-xs font-medium text-gray-500 mb-2 block">
                  {t("Catégorie", "Category")}
                </label>
                <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                  <SelectTrigger className="h-9 text-sm">
                    <SelectValue placeholder={t("Toutes", "All")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t("Toutes", "All")}</SelectItem>
                    {uniqueCategories.map(cat => (
                      <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="text-xs font-medium text-gray-500 mb-2 block">
                  {t("Trier par", "Sort by")}
                </label>
                <Select value={sortBy} onValueChange={(v: any) => setSortBy(v)}>
                  <SelectTrigger className="h-9 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="date">{t("Date (récent)", "Date (recent)")}</SelectItem>
                    <SelectItem value="score">{t("Score (élevé)", "Score (high)")}</SelectItem>
                    <SelectItem value="test">{t("Nom du test", "Test name")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          {/* Progression Trends - Tâche 3.5: Comparaison des tentatives */}
          {Object.keys(history.progressionTrends).length > 0 && (
            <div className="rounded-lg border border-gray-200 bg-white p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">
                {t("Progression par test", "Progress by Test")}
              </h2>
              <div className="space-y-4">
                {Object.entries(history.progressionTrends).slice(0, 5).map(([testId, trend]: [string, any]) => {
                  const testTitle = history.attempts.find(a => a.testId === testId)?.testTitle || 'Test'
                  return (
                    <div key={testId} className="border-l-4 border-gray-300 pl-4 py-2">
                      <div className="flex items-center justify-between mb-2">
                        <h3 className="font-medium text-gray-800 text-sm">
                          {testTitle.length > 60 ? testTitle.substring(0, 60) + '...' : testTitle}
                        </h3>
                        <span className={`text-xs font-medium px-2 py-1 rounded ${
                          trend.trend === 'improving' ? 'bg-green-100 text-green-700' :
                          trend.trend === 'declining' ? 'bg-red-100 text-red-700' :
                          'bg-gray-100 text-gray-700'
                        }`}>
                          {trend.trend === 'improving' ? '↑' : trend.trend === 'declining' ? '↓' : '→'} {trend.improvement > 0 ? '+' : ''}{trend.improvement}%
                        </span>
                      </div>
                      <div className="flex items-center gap-4 text-xs text-gray-600">
                        <span>{t("Tentatives", "Attempts")}: {trend.attempts}</span>
                        <span>{t("Premier", "First")}: {trend.firstScore}%</span>
                        <span>{t("Dernier", "Last")}: {trend.lastScore}%</span>
                        <span>{t("Meilleur", "Best")}: {trend.bestScore}%</span>
                        <span>{t("Moyenne", "Average")}: {trend.averageScore}%</span>
                      </div>
                      {/* Simple progression bar */}
                      <div className="mt-2 flex gap-1">
                        {trend.progression.slice(0, 10).map((p: any, idx: number) => (
                          <div
                            key={idx}
                            className={`h-2 flex-1 rounded ${
                              p.score >= 80 ? 'bg-green-500' :
                              p.score >= 60 ? 'bg-yellow-500' : 'bg-red-500'
                            }`}
                            title={`${formatDate(p.date)}: ${p.score}%`}
                          />
                        ))}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* Attempts List */}
          <div className="space-y-4">
            <h2 className="text-lg font-semibold text-gray-900">
              {t("Tous les résultats", "All Results")} ({filteredAttempts.length})
            </h2>
            
            {filteredAttempts.length === 0 ? (
              <div className="text-center py-12 bg-white rounded-lg border border-gray-200">
                <p className="text-gray-600">{t("Aucun résultat ne correspond aux filtres", "No results match the filters")}</p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredAttempts.map((attempt) => (
                  <Link
                    key={attempt.attemptId}
                    href={`/tests/results/${attempt.attemptId}`}
                    className="block"
                  >
                    <div className="rounded-lg border border-gray-200 bg-white p-5 hover:border-gray-300 hover:shadow-sm transition-all">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2">
                            <h3 className="font-semibold text-gray-900 text-base">
                              {attempt.testTitle}
                            </h3>
                            <span className="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded">
                              {attempt.testLevel}
                            </span>
                            <span className="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded">
                              {attempt.testCategory}
                            </span>
                          </div>
                          
                          <div className="flex items-center gap-6 text-sm text-gray-600">
                            <div className="flex items-center gap-1">
                              <Calendar className="w-4 h-4" />
                              <span>{formatDate(attempt.date)}</span>
                            </div>
                            <div className="flex items-center gap-1">
                              <Clock className="w-4 h-4" />
                              <span>{formatTime(attempt.duration)}</span>
                            </div>
                            <span>
                              {attempt.correctAnswers}/{attempt.totalQuestions} {t("correctes", "correct")}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-4">
                          <div className="text-right">
                            <p className={`text-2xl font-bold ${
                              attempt.score >= 80 ? "text-green-600" : 
                              attempt.score >= 60 ? "text-yellow-600" : "text-red-600"
                            }`}>
                              {attempt.score}%
                            </p>
                            <p className="text-xs text-gray-500">
                              {attempt.earnedPoints}/{attempt.totalPoints} {t("points", "points")}
                            </p>
                          </div>
                          <ArrowRight className="w-5 h-5 text-gray-400" />
                        </div>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  )
}

