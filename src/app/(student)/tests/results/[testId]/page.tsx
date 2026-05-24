"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { 
  CheckCircle, 
  XCircle, 
  Check,
  X,
  ChevronDown,
  Award,
  Clock,
  Target,
  Star,
  HelpCircle,
  PieChart,
  Sparkles
} from "lucide-react"
import { useLang } from "@/components/language-provider"
import { apiClient } from "@/lib/api-client"
import AuraLogo from "@/components/aura-logo"

interface TestResult {
  id: string
  testId: string
  testTitle: string
  testDescription: string
  score: number
  maxScore: number
  percentage: number
  status: string
  startedAt: string
  completedAt: string
  duration: number
  correctAnswers: number
  totalQuestions: number
  feedback?: string
  level: string
  questions: Array<{
    id: string
    questionText: string
    type: string
    options?: string[]
    correctAnswer: any
    userAnswer: any
    isCorrect: boolean
    points: number
    explanation?: string
    passage?: string | null
    section?: string | null
  }>
}

interface AIFeedback {
  score?: number | null
  feedback?: string
  advice?: string
}

export default function TestResultsPage() {
  const params = useParams()
  const router = useRouter()
  const { lang } = useLang()
  const t = (fr: string, en: string) => (lang === "fr" ? fr : en)

  const [result, setResult] = useState<TestResult | null>(null)
  const [loading, setLoading] = useState(true)
  const [tutorFeedback, setTutorFeedback] = useState<Record<string, AIFeedback>>({})
  const [expandedQuestions, setExpandedQuestions] = useState<Set<string>>(new Set([result?.questions[0]?.id || ""]))
  const [activeTab, setActiveTab] = useState<'questions' | 'analysis' | 'ai-feedback'>('questions')
  const [analysis, setAnalysis] = useState<any>(null)
  const [analysisLoading, setAnalysisLoading] = useState(false)
  const [testHistory, setTestHistory] = useState<any>(null)
  const [historyLoading, setHistoryLoading] = useState(false)

  // Tâche 3.9: Fetch test history for progression
  useEffect(() => {
    const fetchTestHistory = async () => {
      if (result?.testId && !testHistory) {
        try {
          setHistoryLoading(true)
          const historyResponse = await apiClient.get(`/tests/history?testId=${result.testId}`) as any
          if (historyResponse.success && historyResponse.data) {
            // Validate data structure
            if (historyResponse.data.attempts && Array.isArray(historyResponse.data.attempts)) {
              setTestHistory(historyResponse.data)
            } else {
              console.error('Invalid test history data structure:', historyResponse.data)
            }
          }
        } catch (error: any) {
          console.error('Error fetching test history:', error)
          // Don't set testHistory on error, leave it null
        } finally {
          setHistoryLoading(false)
        }
      }
    }
    fetchTestHistory()
  }, [result?.testId, testHistory])

  // Tâche 3.2: Fetch analysis when Analysis tab becomes active
  useEffect(() => {
    const fetchAnalysis = async () => {
      if (activeTab === 'analysis' && !analysis && params?.testId) {
        try {
          setAnalysisLoading(true)
          const attemptId = params?.testId as string
          const response = (await apiClient.get(`/tests/attempts/${attemptId}/analysis`)) as any
          
          if (response.success) {
            setAnalysis(response.data)
          }
        } catch (error) {
          console.error("Failed to fetch analysis:", error)
        } finally {
          setAnalysisLoading(false)
        }
      }
    }

    fetchAnalysis()
  }, [activeTab, analysis, params?.testId])

  useEffect(() => {
    const fetchResults = async () => {
      try {
        setLoading(true)
        const attemptId = params?.testId as string
        if (!attemptId) return
        
        const response = (await apiClient.get(`/tests/attempts/${attemptId}`)) as any
        
        if (response.success) {
          const attempt = response.data.attempt
          
          // Calculate values from the attempt data
          const totalQuestions = attempt.questions?.length || 0
          const correctAnswers = attempt.questions?.filter((qa: any) => qa.isCorrect).length || 0
          const totalPoints = attempt.questions?.reduce((sum: number, qa: any) => sum + (qa.question?.points || 0), 0) || 0
          const earnedPoints = attempt.questions?.reduce((sum: number, qa: any) => sum + (qa.isCorrect ? (qa.question?.points || 0) : 0), 0) || 0
          const percentage = totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 100) : 0
          
          // Transform the attempt data to match our TestResult interface
          const testResult: TestResult = {
            id: attempt.id,
            testId: attempt.testId,
            testTitle: attempt.test.title,
            testDescription: attempt.test.description || '',
            score: earnedPoints,
            maxScore: totalPoints,
            percentage: percentage,
            status: attempt.status,
            startedAt: attempt.startedAt,
            completedAt: attempt.completedAt || new Date().toISOString(),
            duration: attempt.timeSpent || 0,
            correctAnswers: correctAnswers,
            totalQuestions: totalQuestions,
            feedback: attempt.feedback,
            level: attempt.test.level || 'B1',
            questions: attempt.questions?.map((qa: any) => {
              // Convert user answer from index to actual text for display
              let displayUserAnswer = qa.answer;
              
              // Normalize options to array format
              let normalizedOptions: string[] = [];
              if (qa.question?.options) {
                let options = qa.question.options;
                // Handle string JSON
                if (typeof options === 'string') {
                  try {
                    options = JSON.parse(options);
                  } catch (e) {
                    options = [];
                  }
                }
                // Handle object format with choices
                if (options && typeof options === 'object' && !Array.isArray(options)) {
                  if (options.choices && Array.isArray(options.choices)) {
                    normalizedOptions = options.choices;
                  } else {
                    normalizedOptions = [];
                  }
                } else if (Array.isArray(options)) {
                  normalizedOptions = options;
                }
              }
              
              // For multiple-choice, convert index to text
              if (qa.question?.type === 'multiple-choice' && normalizedOptions.length > 0) {
                if (typeof qa.answer === 'string') {
                  const answerIndex = parseInt(qa.answer);
                  if (!isNaN(answerIndex) && normalizedOptions[answerIndex]) {
                    displayUserAnswer = normalizedOptions[answerIndex];
                  }
                } else if (typeof qa.answer === 'number' && normalizedOptions[qa.answer]) {
                  displayUserAnswer = normalizedOptions[qa.answer];
                }
              }
              
              return {
                id: qa.question?.id,
                questionText: qa.question?.questionText,
                type: qa.question?.type,
                options: normalizedOptions,
                correctAnswer: qa.question?.correctAnswer,
                userAnswer: displayUserAnswer,
                isCorrect: qa.isCorrect,
                points: qa.question?.points,
                explanation: qa.question?.explanation,
                passage: qa.question?.passage,
                section: (qa.question as any)?.section || qa.question?.category || qa.question?.type || null
              };
            }) || []
          }
          
          setResult(testResult)
          // Expand first question by default
          if (testResult.questions.length > 0) {
            setExpandedQuestions(new Set([testResult.questions[0].id]))
          }
          fetchTutorFeedback(testResult)
        }
      } catch (error) {
        console.error('Error fetching test results:', error)
      } finally {
        setLoading(false)
      }
    }

    const fetchTutorFeedback = async (data: TestResult) => {
      try {
        // Include ALL question types that need AI feedback
        const questionTypesForAI = [
          "essay", 
          "oral", 
          "short-answer", 
          "fill-in-the-blank",
          "writing",
          "WRITING",
          "task",
          "expression_orale"
        ]
        
        const questionsPayload = data.questions
          .filter(q => questionTypesForAI.includes(q.type) || q.type?.toLowerCase().includes('essay') || q.type?.toLowerCase().includes('writing'))
          .map(q => ({
            id: q.id,
            questionText: q.questionText,
            passage: q.passage,
            correctAnswer: q.correctAnswer,
            userAnswer: q.userAnswer,
            level: data.level,
            type: q.type
          }))

        if (questionsPayload.length === 0) return

        const response = await apiClient.post('/ai/student-feedback', {
          questions: questionsPayload,
          level: data.level
        })

        if (response.success && Array.isArray(response.data)) {
          const feedbackMap: Record<string, AIFeedback> = {}
          response.data.forEach((item: any) => {
            if (item.questionId && item.feedback) {
              // Backend returns JSON stringified feedback
              let parsedFeedback: AIFeedback = {}
              try {
                // Try parsing as JSON first (backend returns stringified JSON)
                const parsed = typeof item.feedback === 'string' ? JSON.parse(item.feedback) : item.feedback
                parsedFeedback = {
                  score: parsed.score !== undefined ? parsed.score : null,
                  feedback: parsed.feedback || '',
                  advice: parsed.advice || ''
                }
              } catch (e) {
                // If parsing fails, treat as plain text feedback (fallback)
                parsedFeedback = {
                  score: null,
                  feedback: typeof item.feedback === 'string' ? item.feedback : '',
                  advice: ''
                }
              }
              feedbackMap[item.questionId] = parsedFeedback
            }
          })
          setTutorFeedback(feedbackMap)
        }
      } catch (error) {
        console.error("Failed to fetch student tutor feedback:", error)
      }
    }

    if (params?.testId) {
      fetchResults()
    }
  }, [params?.testId])

  const formatTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60)
    const remainingSeconds = seconds % 60
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`
  }

  // TCF/TEF CEFR Level calculation based on percentage score
  const getCEFRLevel = (percentage: number): { level: string; description: string } => {
    // TCF Canada scale: 0-699 points mapped to CEFR levels
    // Approximate mapping from percentage to CEFR level
    if (percentage >= 86) return { level: 'C2', description: t('Maîtrise', 'Mastery') }
    if (percentage >= 72) return { level: 'C1', description: t('Avancé', 'Advanced') }
    if (percentage >= 58) return { level: 'B2', description: t('Intermédiaire supérieur', 'Upper Intermediate') }
    if (percentage >= 43) return { level: 'B1', description: t('Intermédiaire', 'Intermediate') }
    if (percentage >= 29) return { level: 'A2', description: t('Élémentaire', 'Elementary') }
    return { level: 'A1', description: t('Débutant', 'Beginner') }
  }

  const getQuestionTypeLabel = (type: string, section?: string | null) => {
    if (section) return section
    const typeMap: Record<string, string> = {
      'multiple-choice': t('Choix multiple', 'Multiple Choice'),
      'true-false': t('Vrai/Faux', 'True/False'),
      'short-answer': t('Réponse courte', 'Short Answer'),
      'essay': t('Expression écrite', 'Essay'),
      'fill-in-the-blank': t('Complétion', 'Fill in the Blank'),
      'oral': t('Expression orale', 'Oral'),
      'writing': t('Expression écrite', 'Writing'),
      'WRITING': t('Expression écrite', 'Writing'),
      'task': t('Tâche', 'Task')
    }
    return typeMap[type] || type
  }

  const toggleQuestion = (questionId: string) => {
    setExpandedQuestions(prev => {
      const newSet = new Set(prev)
      if (newSet.has(questionId)) {
        newSet.delete(questionId)
      } else {
        newSet.add(questionId)
      }
      return newSet
    })
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50">
        <div className="text-center">
          <div className="flex flex-col items-center justify-center gap-6">
            <div className="flex space-x-2">
              <div className="w-3 h-3 bg-emerald-600 rounded-full animate-bounce [animation-delay:0ms]" />
              <div className="w-3 h-3 bg-emerald-600 rounded-full animate-bounce [animation-delay:150ms]" />
              <div className="w-3 h-3 bg-emerald-600 rounded-full animate-bounce [animation-delay:300ms]" />
            </div>
            <p className="text-gray-600 font-medium">{t("Chargement des résultats...", "Loading results...")}</p>
          </div>
        </div>
      </div>
    )
  }

  if (!result) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50">
        <div className="text-center">
          <p className="text-lg text-gray-600 mb-4">{t("Résultats non trouvés", "Results not found")}</p>
          <Button onClick={() => router.back()} className="bg-gray-900 hover:bg-gray-800 text-white">
            {t("Retour", "Back")}
          </Button>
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
            {t("Retour au tableau de bord", "Back to Dashboard")}
          </Button>
        </header>

        <main className="space-y-10">
          {/* Title Section */}
          <div className="space-y-3">
            <h1 className="text-gray-900 text-3xl font-bold tracking-tight">
              {result.testTitle} {t("Résultats", "Results")}
            </h1>
            <p className="text-gray-500">
              {t("Voici un aperçu détaillé de votre performance.", "Here's a detailed breakdown of your performance.")}
            </p>
          </div>

          {/* Score Overview */}
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            <div className="flex flex-col justify-between rounded-lg border border-gray-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium uppercase tracking-wider text-gray-500">
                  {t("Score global", "Overall Score")}
                </p>
                <Award className="w-4 h-4 text-gray-600" />
              </div>
              <div className="mt-2">
                <p className={`text-3xl font-bold leading-tight ${
                  result.percentage >= 80 ? "text-green-600" : result.percentage >= 60 ? "text-yellow-600" : "text-red-600"
                }`}>
                  {result.percentage}%
                </p>
                {(() => {
                  const cefr = getCEFRLevel(result.percentage)
                  return (
                    <div className="mt-1 flex items-center gap-2">
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-gray-100 text-gray-700">
                        {cefr.level}
                      </span>
                      <span className="text-xs text-gray-500">
                        {cefr.description}
                      </span>
                    </div>
                  )
                })()}
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-lg border border-gray-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium uppercase tracking-wider text-gray-500">
                  {t("Bonnes réponses", "Correct Answers")}
                </p>
                <CheckCircle className="w-4 h-4 text-gray-600" />
              </div>
              <p className="mt-2 text-3xl font-bold leading-tight text-gray-800">
                {result.correctAnswers}/{result.totalQuestions}
              </p>
            </div>

            <div className="flex flex-col justify-between rounded-lg border border-gray-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium uppercase tracking-wider text-gray-500">
                  {t("Temps passé", "Time Spent")}
                </p>
                <Clock className="w-4 h-4 text-gray-600" />
              </div>
              <p className="mt-2 text-3xl font-bold leading-tight text-gray-800">
                {formatTime(result.duration)}
              </p>
            </div>

            <div className="flex flex-col justify-between rounded-lg border border-gray-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium uppercase tracking-wider text-gray-500">
                  {t("Points obtenus", "Points Earned")}
                </p>
                <Star className="w-4 h-4 text-gray-600" />
              </div>
              <p className="mt-2 text-3xl font-bold leading-tight text-gray-800">
                {result.score}/{result.maxScore}
              </p>
            </div>
          </div>

          {/* Tâche 3.9: Progression Section */}
          {testHistory && testHistory.progressionTrends[result.testId] && (
            <div className="rounded-lg border border-gray-200 bg-white p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-gray-900">
                  {t("Votre progression", "Your Progress")}
                </h2>
                <Link href="/tests/history">
                  <Button variant="outline" size="sm" className="text-xs">
                    {t("Voir tout l'historique", "View Full History")}
                  </Button>
                </Link>
              </div>
              
              {(() => {
                const trend = testHistory.progressionTrends[result.testId]
                return (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div className="text-center">
                        <p className="text-xs text-gray-500 mb-1">{t("Tentatives", "Attempts")}</p>
                        <p className="text-lg font-semibold text-gray-900">{trend.attempts}</p>
                      </div>
                      <div className="text-center">
                        <p className="text-xs text-gray-500 mb-1">{t("Premier score", "First Score")}</p>
                        <p className="text-lg font-semibold text-gray-900">{trend.firstScore}%</p>
                      </div>
                      <div className="text-center">
                        <p className="text-xs text-gray-500 mb-1">{t("Dernier score", "Last Score")}</p>
                        <p className="text-lg font-semibold text-gray-900">{trend.lastScore}%</p>
                      </div>
                      <div className="text-center">
                        <p className="text-xs text-gray-500 mb-1">{t("Amélioration", "Improvement")}</p>
                        <p className={`text-lg font-semibold ${
                          trend.improvement > 0 ? 'text-green-600' : 
                          trend.improvement < 0 ? 'text-red-600' : 'text-gray-600'
                        }`}>
                          {trend.improvement > 0 ? '+' : ''}{trend.improvement}%
                        </p>
                      </div>
                    </div>
                    
                    {trend.progression && trend.progression.length > 1 && (
                      <div className="pt-4 border-t border-gray-200">
                        <p className="text-xs text-gray-500 mb-3">{t("Évolution des scores", "Score Evolution")}</p>
                        <div className="flex gap-1 items-end h-20">
                          {trend.progression.map((p: any, idx: number) => {
                            const height = (p.score / 100) * 100
                            const isCurrent = idx === trend.progression.length - 1
                            return (
                              <div key={idx} className="flex-1 flex flex-col items-center gap-1">
                                <div
                                  className={`w-full rounded-t transition-all ${
                                    isCurrent 
                                      ? 'bg-[#2ECC71]' 
                                      : p.score >= 80 ? 'bg-green-500' :
                                        p.score >= 60 ? 'bg-yellow-500' : 'bg-red-500'
                                  }`}
                                  style={{ height: `${Math.max(height, 10)}%` }}
                                  title={`${new Date(p.date).toLocaleDateString()}: ${p.score}%`}
                                />
                                <span className="text-xs text-gray-500">{p.score}%</span>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )
              })()}
            </div>
          )}

          {/* Tabs */}
          <div className="w-full">
            <div className="pb-3">
              <div className="flex border-b border-gray-200 gap-6">
                <button 
                  onClick={() => setActiveTab('questions')}
                  className={`flex items-center justify-center gap-2 border-b-2 pb-3 transition-colors ${
                    activeTab === 'questions' 
                      ? 'border-b-gray-800 text-gray-800' 
                      : 'border-b-transparent text-gray-500 hover:text-gray-800'
                  }`}
                >
                  <HelpCircle className="w-4 h-4" />
                  <p className={`text-sm ${activeTab === 'questions' ? 'font-semibold' : 'font-medium'}`}>
                    {t("Questions", "Questions")}
                  </p>
                </button>
                <button 
                  onClick={() => setActiveTab('analysis')}
                  className={`flex items-center justify-center gap-2 border-b-2 pb-3 transition-colors ${
                    activeTab === 'analysis' 
                      ? 'border-b-gray-800 text-gray-800' 
                      : 'border-b-transparent text-gray-500 hover:text-gray-800'
                  }`}
                >
                  <PieChart className="w-4 h-4" />
                  <p className={`text-sm ${activeTab === 'analysis' ? 'font-semibold' : 'font-medium'}`}>
                    {t("Analyse", "Analysis")}
                  </p>
                </button>
                {result.feedback && (
                  <button 
                    onClick={() => setActiveTab('ai-feedback')}
                    className={`flex items-center justify-center gap-2 border-b-2 pb-3 transition-colors ${
                      activeTab === 'ai-feedback' 
                        ? 'border-b-gray-800 text-gray-800' 
                        : 'border-b-transparent text-gray-500 hover:text-gray-800'
                    }`}
                  >
                    <Sparkles className="w-4 h-4" />
                    <p className={`text-sm ${activeTab === 'ai-feedback' ? 'font-semibold' : 'font-medium'}`}>
                      {t("Retour IA", "AI Feedback")}
                    </p>
                  </button>
                )}
              </div>
            </div>

            {/* Tab Content */}
            {activeTab === 'questions' && (
              <div className="flex flex-col pt-8 space-y-4">
              {result.questions.map((question, index) => {
                const isExpanded = expandedQuestions.has(question.id)
                const aiFeedback = tutorFeedback[question.id]
                
                return (
                  <div key={question.id} className="rounded-lg border border-gray-200 bg-white">
                    <details 
                      className="flex flex-col group" 
                      open={isExpanded}
                      onToggle={(e) => {
                        const target = e.currentTarget
                        if (target.open) {
                          setExpandedQuestions(prev => new Set(prev).add(question.id))
                        } else {
                          setExpandedQuestions(prev => {
                            const newSet = new Set(prev)
                            newSet.delete(question.id)
                            return newSet
                          })
                        }
                      }}
                    >
                      <summary className="flex cursor-pointer items-center justify-between gap-4 p-4 list-none">
                        <div className="flex items-center gap-3">
                          <div className={`flex w-7 h-7 items-center justify-center rounded-full ${
                            question.isCorrect ? "bg-green-100" : "bg-red-100"
                          }`}>
                            {question.isCorrect ? (
                              <Check className="w-4 h-4 text-green-600" />
                            ) : (
                              <X className="w-4 h-4 text-red-600" />
                            )}
                          </div>
                          <p className="text-gray-800 text-sm font-medium">
                            {t("Question", "Question")} {index + 1}: {question.questionText ? (
                              question.questionText.length > 70 
                                ? question.questionText.substring(0, 70) + "..." 
                                : question.questionText
                            ) : getQuestionTypeLabel(question.type, question.section)}
                          </p>
                        </div>
                        <div className="text-gray-500 transition-transform duration-300 group-open:rotate-180">
                          <ChevronDown className="w-5 h-5" />
                        </div>
                      </summary>

                      <div className="px-4 pb-5 pt-4 space-y-4 border-t border-gray-200 text-sm">
                        {/* Question Text */}
                        <div className="space-y-1">
                          <p className="text-xs text-gray-500 font-medium">{t("Question", "Question")}</p>
                          <p className="text-gray-700">{question.questionText}</p>
                        </div>

                        {/* Passage if available */}
                        {question.passage && (
                          <div className="space-y-1">
                            <p className="text-xs text-gray-500 font-medium">{t("Passage", "Passage")}</p>
                            <div className="p-3 bg-gray-50 rounded border border-gray-200">
                              <p className="text-gray-700 whitespace-pre-wrap text-sm leading-relaxed">
                                {question.passage}
                              </p>
                            </div>
                          </div>
                        )}

                        {/* Multiple Choice Questions */}
                        {question.type === "multiple-choice" && question.options && Array.isArray(question.options) && question.options.length > 0 && (
                          <div className="space-y-2">
                            {question.options.map((option, optionIndex) => {
                              const isCorrectOption = optionIndex === question.correctAnswer || 
                                (typeof question.correctAnswer === 'number' && optionIndex === question.correctAnswer)
                              const isUserChoice = question.userAnswer === option || 
                                (typeof question.userAnswer === 'number' && question.userAnswer === optionIndex) ||
                                (typeof question.userAnswer === 'string' && parseInt(question.userAnswer) === optionIndex)
                              const userSelectedCorrect = isUserChoice && isCorrectOption
                              
                              return (
                                <div
                                  key={optionIndex}
                                  className={`p-3 rounded border ${
                                    isCorrectOption
                                      ? "border-gray-300 bg-gray-50"
                                      : isUserChoice
                                      ? "border-gray-300 bg-gray-50"
                                      : "border-gray-200 bg-white"
                                  }`}
                                >
                                  <div className="flex items-center gap-2">
                                    <span className="font-medium text-gray-700">{String.fromCharCode(65 + optionIndex)}.</span>
                                    <span className={`flex-1 ${isCorrectOption ? "text-gray-900 font-medium" : "text-gray-700"}`}>
                                      {option}
                                    </span>
                                    {isCorrectOption && (
                                      <CheckCircle className="w-4 h-4 text-green-600 flex-shrink-0" />
                                    )}
                                    {userSelectedCorrect && (
                                      <span className="text-xs text-green-600 font-medium">
                                        {t("(Votre réponse correcte)", "(Votre réponse correcte)")}
                                      </span>
                                    )}
                                    {isUserChoice && !isCorrectOption && (
                                      <span className="text-xs text-red-600 font-medium">
                                        {t("(Votre choix)", "(Votre choix)")}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              )
                            })}
                          </div>
                        )}

                        {/* True/False Questions */}
                        {question.type === "true-false" && (
                          <div className="space-y-2">
                            <div className={`p-3 rounded border ${
                              question.correctAnswer === "true" || question.correctAnswer === true
                                ? "border-gray-300 bg-gray-50"
                                : "border-gray-200 bg-white"
                            }`}>
                              <div className="flex items-center gap-2">
                                <span className="text-gray-700">Vrai</span>
                                {(question.correctAnswer === "true" || question.correctAnswer === true) && (
                                  <CheckCircle className="w-4 h-4 text-green-600" />
                                )}
                              </div>
                            </div>
                            <div className={`p-3 rounded border ${
                              question.correctAnswer === "false" || question.correctAnswer === false
                                ? "border-gray-300 bg-gray-50"
                                : "border-gray-200 bg-white"
                            }`}>
                              <div className="flex items-center gap-2">
                                <span className="text-gray-700">Faux</span>
                                {(question.correctAnswer === "false" || question.correctAnswer === false) && (
                                  <CheckCircle className="w-4 h-4 text-green-600" />
                                )}
                              </div>
                            </div>
                            <div className="mt-2 p-2 bg-gray-50 rounded border border-gray-200">
                              <span className="text-xs text-gray-600">
                                {t("Votre réponse:", "Your answer:")} {question.userAnswer === "true" || question.userAnswer === true ? "Vrai" : "Faux"}
                              </span>
                            </div>
                          </div>
                        )}

                        {/* Short Answer, Essay, Writing, Task Questions */}
                        {(question.type === "short-answer" || 
                          question.type === "essay" || 
                          question.type === "writing" ||
                          question.type === "WRITING" ||
                          question.type === "task" ||
                          question.type === "fill-in-the-blank") && (
                          <div className="space-y-3">
                            <div className="space-y-1">
                              <p className="text-xs text-gray-500 font-medium">
                                {question.isCorrect 
                                  ? t("Votre réponse (correcte)", "Votre réponse (correcte)")
                                  : t("Votre réponse (incorrecte)", "Votre réponse (incorrecte)")
                                }
                              </p>
                              <div className={`p-3 rounded border ${
                                question.isCorrect ? "border-gray-300 bg-gray-50" : "border-gray-200 bg-white"
                              }`}>
                                <p className={`text-gray-700 ${!question.isCorrect ? "line-through" : ""}`}>
                                  {question.userAnswer || t("Aucune réponse", "No answer")}
                                </p>
                              </div>
                            </div>
                            
                            {!question.isCorrect && question.correctAnswer && (
                              <div className="space-y-1">
                                <p className="text-xs text-gray-500 font-medium">{t("Réponse correcte", "Réponse correcte")}</p>
                                <div className="p-3 rounded border border-gray-300 bg-gray-50">
                                  <p className="text-gray-900 font-semibold">{question.correctAnswer}</p>
                                </div>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Explanation */}
                        {question.explanation && (
                          <div className="space-y-1">
                            <p className="text-xs text-gray-500 font-medium">{t("Explication", "Explication")}</p>
                            <p className="text-gray-700">{question.explanation}</p>
                          </div>
                        )}

                        {/* AI Feedback */}
                        {aiFeedback && (aiFeedback.feedback || aiFeedback.advice) && (
                          <div className="space-y-1">
                            <p className="text-xs text-gray-500 font-medium">{t("Retour du tuteur IA", "Retour du tuteur IA")}</p>
                            {aiFeedback.score !== undefined && aiFeedback.score !== null && (
                              <p className="text-xs text-gray-600 mb-1">
                                {t("Score:", "Score:")} {aiFeedback.score}/10
                              </p>
                            )}
                            {aiFeedback.feedback && (
                              <p className="text-gray-700 mb-2">{aiFeedback.feedback}</p>
                            )}
                            {aiFeedback.advice && (
                              <div className="p-2 bg-gray-50 rounded border border-gray-200">
                                <p className="text-xs text-gray-600 font-medium mb-1">{t("Conseil:", "Conseil:")}</p>
                                <p className="text-gray-700 text-sm">{aiFeedback.advice}</p>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </details>
                  </div>
                )
              })}
              </div>
            )}

            {activeTab === 'analysis' && (
              <div className="pt-8">
                {analysisLoading ? (
                  <div className="flex items-center justify-center py-12">
                    <div className="text-center">
                      <div className="flex space-x-2 justify-center mb-4">
                        <div className="w-3 h-3 bg-emerald-600 rounded-full animate-bounce [animation-delay:0ms]" />
                        <div className="w-3 h-3 bg-emerald-600 rounded-full animate-bounce [animation-delay:150ms]" />
                        <div className="w-3 h-3 bg-emerald-600 rounded-full animate-bounce [animation-delay:300ms]" />
                      </div>
                      <p className="text-gray-600">{t("Chargement de l'analyse...", "Loading analysis...")}</p>
                    </div>
                  </div>
                ) : analysis ? (
                  <div className="space-y-6">
                    {/* Tâche 3.3: Composant Analyse avec visualisations colorées */}
                    
                    {/* Score Global */}
                    <div className={`rounded-lg border-2 p-6 ${
                      analysis.overallScore >= 80 
                        ? 'border-green-500 bg-green-50' 
                        : analysis.overallScore >= 60 
                        ? 'border-yellow-500 bg-yellow-50' 
                        : 'border-red-500 bg-red-50'
                    }`}>
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-medium text-gray-600 mb-1">
                            {t("Score global", "Overall Score")}
                          </p>
                          <p className={`text-4xl font-bold ${
                            analysis.overallScore >= 80 
                              ? 'text-green-700' 
                              : analysis.overallScore >= 60 
                              ? 'text-yellow-700' 
                              : 'text-red-700'
                          }`}>
                            {analysis.overallScore}%
                          </p>
                        </div>
                        <Award className={`w-12 h-12 ${
                          analysis.overallScore >= 80 
                            ? 'text-green-600' 
                            : analysis.overallScore >= 60 
                            ? 'text-yellow-600' 
                            : 'text-red-600'
                        }`} />
                      </div>
                      <div className="mt-4 flex items-center gap-4 text-sm text-gray-600">
                        <span>{t("Réponses correctes:", "Correct answers:")} {analysis.correctAnswers}/{analysis.totalQuestions}</span>
                        <span>•</span>
                        <span>{t("Points:", "Points:")} {analysis.earnedPoints}/{analysis.totalPoints}</span>
                        <span>•</span>
                        <span>{t("Temps moyen:", "Avg time:")} {formatTime(analysis.averageTimePerQuestion)} {t("par question", "per question")}</span>
                      </div>
                    </div>

                    {/* Scores par Section */}
                    <div className="rounded-lg border border-gray-200 bg-white p-6">
                      <h3 className="text-lg font-semibold text-gray-900 mb-4">
                        {t("Performance par section", "Performance by Section")}
                      </h3>
                      <div className="space-y-4">
                        {Object.keys(analysis.sectionScores).map((section) => {
                          const sectionData = analysis.sectionScores[section]
                          const scoreColor = sectionData.score >= 70 
                            ? 'bg-green-500' 
                            : sectionData.score >= 50 
                            ? 'bg-yellow-500' 
                            : 'bg-red-500'
                          
                          return (
                            <div key={section} className="space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="text-sm font-medium text-gray-700">{getQuestionTypeLabel(section)}</span>
                                <span className={`text-sm font-semibold ${
                                  sectionData.score >= 70 
                                    ? 'text-green-700' 
                                    : sectionData.score >= 50 
                                    ? 'text-yellow-700' 
                                    : 'text-red-700'
                                }`}>
                                  {sectionData.score}%
                                </span>
                              </div>
                              <div className="w-full bg-gray-200 rounded-full h-3">
                                <div 
                                  className={`h-3 rounded-full ${scoreColor} transition-all duration-500`}
                                  style={{ width: `${sectionData.score}%` }}
                                />
                              </div>
                              <p className="text-xs text-gray-500">
                                {sectionData.correct}/{sectionData.total} {t("questions correctes", "correct questions")}
                              </p>
                            </div>
                          )
                        })}
                      </div>
                    </div>

                    {/* Forces */}
                    {analysis.strengths && analysis.strengths.length > 0 && (
                      <div className="rounded-lg border border-green-200 bg-green-50 p-6">
                        <div className="flex items-center gap-2 mb-3">
                          <CheckCircle className="w-5 h-5 text-green-600" />
                          <h3 className="text-lg font-semibold text-green-900">
                            {t("Points forts", "Strengths")}
                          </h3>
                        </div>
                        <ul className="space-y-2">
                          {analysis.strengths.map((strength: any, index: number) => (
                            <li key={index} className="flex items-center gap-2 text-green-800">
                              <Check className="w-4 h-4 text-green-600" />
                              <span className="text-sm">
                                <strong>{strength.section}</strong>: {strength.score}% ({strength.correct}/{strength.total} {t("correctes", "correct")})
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Faiblesses */}
                    {analysis.weaknesses && analysis.weaknesses.length > 0 && (
                      <div className="rounded-lg border border-red-200 bg-red-50 p-6">
                        <div className="flex items-center gap-2 mb-3">
                          <XCircle className="w-5 h-5 text-red-600" />
                          <h3 className="text-lg font-semibold text-red-900">
                            {t("Points à améliorer", "Areas for Improvement")}
                          </h3>
                        </div>
                        <ul className="space-y-2">
                          {analysis.weaknesses.map((weakness: any, index: number) => (
                            <li key={index} className="flex items-center gap-2 text-red-800">
                              <X className="w-4 h-4 text-red-600" />
                              <span className="text-sm">
                                <strong>{weakness.section}</strong>: {weakness.score}% ({weakness.correct}/{weakness.total} {t("correctes", "correct")})
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Recommandations */}
                    {analysis.recommendations && analysis.recommendations.length > 0 && (
                      <div className="rounded-lg border border-blue-200 bg-blue-50 p-6">
                        <div className="flex items-center gap-2 mb-3">
                          <Target className="w-5 h-5 text-blue-600" />
                          <h3 className="text-lg font-semibold text-blue-900">
                            {t("Recommandations", "Recommendations")}
                          </h3>
                        </div>
                        <ol className="space-y-3 list-decimal list-inside">
                          {analysis.recommendations.map((rec: string, index: number) => (
                            <li key={index} className="text-blue-800 text-sm">
                              {rec}
                            </li>
                          ))}
                        </ol>
                      </div>
                    )}

                    {/* Tâche 2.9: Heatmap des erreurs par section */}
                    {analysis.incorrectQuestionsBySection && Object.keys(analysis.incorrectQuestionsBySection).length > 0 && (
                      <div className="rounded-lg border border-gray-200 bg-white p-6">
                        <h3 className="text-lg font-semibold text-gray-900 mb-4">
                          {t("Questions mal répondues", "Incorrect Questions")}
                        </h3>
                        <div className="space-y-4">
                          {Object.keys(analysis.incorrectQuestionsBySection).map((section) => {
                            const incorrectQuestions = analysis.incorrectQuestionsBySection[section] || [];
                            if (incorrectQuestions.length === 0) return null;
                            
                            return (
                              <div key={section} className="border-l-4 border-red-500 pl-4">
                                <h4 className="font-medium text-gray-800 mb-2">
                                  {getQuestionTypeLabel(section)} ({incorrectQuestions.length} {t("erreur(s)", "error(s)")})
                                </h4>
                                <div className="space-y-2">
                                  {incorrectQuestions.slice(0, 5).map((q: any, idx: number) => (
                                    <div key={idx} className="p-3 bg-red-50 rounded border border-red-100">
                                      <p className="text-sm text-gray-700 mb-1">
                                        <strong>{t("Question", "Question")}:</strong> {q.questionText}...
                                      </p>
                                      {q.explanation && (
                                        <p className="text-xs text-gray-600 mt-1">
                                          <strong>{t("Explication", "Explanation")}:</strong> {q.explanation}
                                        </p>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Tâche 2.9: Timeline de performance (temps par question) */}
                    {analysis.timeByQuestion && analysis.timeByQuestion.length > 0 && (
                      <div className="rounded-lg border border-gray-200 bg-white p-6">
                        <h3 className="text-lg font-semibold text-gray-900 mb-4">
                          {t("Temps par question", "Time per Question")}
                        </h3>
                        <div className="space-y-2">
                          {analysis.timeByQuestion.slice(0, 10).map((q: any, idx: number) => {
                            const timePercent = (q.timeSpent / (analysis.averageTimePerQuestion || 1)) * 100;
                            const isSlow = q.timeSpent > (analysis.averageTimePerQuestion || 0) * 2;
                            
                            return (
                              <div key={idx} className="flex items-center gap-3">
                                <div className="w-32 text-xs text-gray-600 truncate">
                                  Q{idx + 1}: {q.questionText}...
                                </div>
                                <div className="flex-1 bg-gray-200 rounded-full h-4 relative">
                                  <div 
                                    className={`h-4 rounded-full transition-all ${
                                      q.isCorrect 
                                        ? isSlow ? 'bg-yellow-500' : 'bg-green-500'
                                        : 'bg-red-500'
                                    }`}
                                    style={{ width: `${Math.min(timePercent, 100)}%` }}
                                  />
                                </div>
                                <div className={`w-20 text-xs font-medium ${
                                  isSlow ? 'text-yellow-700' : 'text-gray-700'
                                }`}>
                                  {formatTime(q.timeSpent)}
                                </div>
                                {q.isCorrect ? (
                                  <CheckCircle className="w-4 h-4 text-green-600" />
                                ) : (
                                  <XCircle className="w-4 h-4 text-red-600" />
                                )}
                              </div>
                            );
                          })}
                        </div>
                        {analysis.slowQuestions && analysis.slowQuestions.length > 0 && (
                          <div className="mt-4 p-3 bg-yellow-50 rounded border border-yellow-200">
                            <p className="text-sm font-medium text-yellow-800 mb-2">
                              {t("Questions lentes", "Slow Questions")}:
                            </p>
                            <ul className="text-xs text-yellow-700 space-y-1">
                              {analysis.slowQuestions.map((q: any, idx: number) => (
                                <li key={idx}>
                                  {q.questionText}... - {formatTime(q.timeSpent)}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Tâche 2.9: Graphique de progression par section (amélioré) */}
                    {analysis.sectionScores && Object.keys(analysis.sectionScores).length > 0 && (
                      <div className="rounded-lg border border-gray-200 bg-white p-6">
                        <h3 className="text-lg font-semibold text-gray-900 mb-4">
                          {t("Analyse détaillée par section", "Detailed Section Analysis")}
                        </h3>
                        <div className="space-y-4">
                          {Object.keys(analysis.sectionScores).map((section) => {
                            const sectionData = analysis.sectionScores[section];
                            const successRate = sectionData.successRate || 0;
                            const avgTime = sectionData.averageTime || 0;
                            
                            return (
                              <div key={section} className="p-4 border border-gray-200 rounded-lg">
                                <div className="flex items-center justify-between mb-3">
                                  <h4 className="font-semibold text-gray-800">{getQuestionTypeLabel(section)}</h4>
                                  <span className={`text-lg font-bold ${
                                    sectionData.score >= 70 ? 'text-green-600' : 
                                    sectionData.score >= 50 ? 'text-yellow-600' : 'text-red-600'
                                  }`}>
                                    {sectionData.score}%
                                  </span>
                                </div>
                                
                                <div className="grid grid-cols-3 gap-4 mb-3">
                                  <div>
                                    <p className="text-xs text-gray-500">{t("Taux de réussite", "Success Rate")}</p>
                                    <p className="text-sm font-semibold text-gray-700">{successRate}%</p>
                                  </div>
                                  <div>
                                    <p className="text-xs text-gray-500">{t("Temps moyen", "Avg Time")}</p>
                                    <p className="text-sm font-semibold text-gray-700">{formatTime(avgTime)}</p>
                                  </div>
                                  <div>
                                    <p className="text-xs text-gray-500">{t("Erreurs", "Errors")}</p>
                                    <p className="text-sm font-semibold text-red-600">{sectionData.incorrectCount || 0}</p>
                                  </div>
                                </div>
                                
                                <div className="w-full bg-gray-200 rounded-full h-2">
                                  <div 
                                    className={`h-2 rounded-full transition-all ${
                                      sectionData.score >= 70 ? 'bg-green-500' : 
                                      sectionData.score >= 50 ? 'bg-yellow-500' : 'bg-red-500'
                                    }`}
                                    style={{ width: `${sectionData.score}%` }}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <p className="text-gray-600">{t("Analyse indisponible", "Analysis unavailable")}</p>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'ai-feedback' && result.feedback && (
              <div className="pt-8">
                <div className="rounded-lg border border-gray-200 bg-white p-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">
                    {t("Retour du tuteur IA", "AI Tutor Feedback")}
                  </h3>
                  <div className="prose max-w-none">
                    <p className="text-gray-700 whitespace-pre-wrap">{result.feedback}</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  )
}
