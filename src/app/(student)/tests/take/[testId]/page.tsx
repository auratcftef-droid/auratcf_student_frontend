"use client"

import React, { useState, useEffect } from "react"
import dynamic from "next/dynamic"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useLang } from "@/components/language-provider"
import { apiClient } from "@/lib/api-client"
import {
  ChevronLeft,
  ChevronRight,
  Send,
  X,
  Clock,
  AlertTriangle,
  CheckCircle,
  Volume2,
  Flag,
  ChevronDown,
  ChevronUp,
  MoreVertical,
  Type,
  BookOpen,
} from "lucide-react"
const UniversalContentViewer = dynamic(() => import("@/components/universal-content-viewer"), {
  loading: () => <div className="w-full h-32 bg-muted animate-pulse rounded-md" />,
})

const AudioRecorder = dynamic(() => import("@/components/audio-recorder"), {
  ssr: false,
  loading: () => <div className="w-full h-24 bg-muted animate-pulse rounded-md" />,
})

const ExamModeIndicator = dynamic(() => import("@/components/exam-mode-indicator"), {
  loading: () => <div className="h-6" />,
})

interface Question {
  id: string
  text: string
  type: string
  options?: string[]
  correctAnswer?: string
  audioUrl?: string
  videoUrl?: string
  imageUrl?: string
  allowPause?: boolean
  allowRewind?: boolean
  timeLimit?: number
  passage?: string | null
  fileUrl?: string | null
  minWords?: number | null
  maxWords?: number | null
  writingType?: string | null
  section?: string | null
  questionText?: string
  questionTextEn?: string
}

interface TestData {
  id: string
  title: string
  description: string
  duration: number
  questions: Question[]
  fileUrl?: string
  category?: string
}

const PASSAGE_WORDS_PER_PAGE = 1000

// helper functions for passages
const getPassagePages = (passage?: string | null): string[] => {
  if (!passage) return []
  const words = passage.split(/\s+/)
  const pages: string[] = []
  for (let i = 0; i < words.length; i += PASSAGE_WORDS_PER_PAGE) {
    pages.push(words.slice(i, i + PASSAGE_WORDS_PER_PAGE).join(" "))
  }
  return pages
}

const getTotalPassagePages = (passage?: string | null): number => {
  const pages = getPassagePages(passage)
  return Math.max(1, pages.length || 1)
}

const getPassagePage = (passage: string | null | undefined, page: number): string => {
  if (!passage) return ""
  const pages = getPassagePages(passage)
  return pages[page - 1] || passage
}

// simple word counter
const countWords = (text: string): number =>
  text.split(/\s+/).filter((w) => w.length > 0).length

export default function TakeTestPage() {
  const { lang } = useLang()
  const t = (fr: string, en: string) => (lang === "fr" ? fr : en)
  const params = useParams()
  const router = useRouter()
  const testId = params?.testId as string

  const [test, setTest] = useState<TestData | null>(null)
  const [loading, setLoading] = useState(true)
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [showConfirmEnd, setShowConfirmEnd] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitSuccess, setSubmitSuccess] = useState(false)
  const [timeLeft, setTimeLeft] = useState<number | null>(null)
  const [testStarted, setTestStarted] = useState(false)
  const [timeWarning, setTimeWarning] = useState(false)
  const [markedForReview, setMarkedForReview] = useState<Set<string>>(new Set())
  const [showTimer, setShowTimer] = useState(false)
  const [showQuestionList, setShowQuestionList] = useState(false)
  const [audioPlayed, setAudioPlayed] = useState<Set<string>>(new Set())
  const [videoPlayed, setVideoPlayed] = useState<Set<string>>(new Set())
  const [passagePage, setPassagePage] = useState<number>(1)

  // answer history
  const [answerHistory, setAnswerHistory] = useState<Record<string, string[]>>({})

  // annotations
  const [annotations, setAnnotations] = useState<Record<string, any[]>>({})
  const [showAnnotationPanel, setShowAnnotationPanel] = useState(false)

  // line reader
  const [lineReaderActive, setLineReaderActive] = useState(false)
  const [currentLineIndex, setCurrentLineIndex] = useState<number | null>(null)

  // review screen
  const [showReviewScreen, setShowReviewScreen] = useState(false)

  // autosave
  const [lastSaved, setLastSaved] = useState<Date | null>(null)

  // Protection et temps
  const [testStartTime, setTestStartTime] = useState<Date | null>(null)
  const [timerStopped, setTimerStopped] = useState(false)
  const [attemptId, setAttemptId] = useState<string | null>(null)

  // Removed per-writing-task timers - using main test timer only

  // reset passage page on question change
  useEffect(() => {
    setPassagePage(1)
  }, [currentQuestionIndex])

  // fetch test
  useEffect(() => {
    if (!testId) return

    const fetchTest = async () => {
      try {
        setLoading(true)
        const testResponse = await apiClient.get(`/tests/${testId}`)
        if ((testResponse as any).success) {
          const testData = (testResponse as any).data.test as TestData
          
          // Check for duplicate questions
          if (testData.questions) {
            const questionIds = testData.questions.map((q: any) => q.id)
            const uniqueIds = new Set(questionIds)
            if (questionIds.length !== uniqueIds.size) {
              console.warn("⚠️ Duplicate questions detected!", {
                total: questionIds.length,
                unique: uniqueIds.size,
                duplicates: questionIds.filter((id: string, index: number) => questionIds.indexOf(id) !== index)
              })
            }
            
            // Check for duplicate passages
            const passages = testData.questions
              .filter((q: any) => q.passage)
              .map((q: any) => ({ id: q.id, passage: q.passage?.substring(0, 200) }))
            const passageMap = new Map()
            passages.forEach((p: any) => {
              const key = p.passage?.trim().toLowerCase()
              if (key) {
                if (!passageMap.has(key)) {
                  passageMap.set(key, [])
                }
                passageMap.get(key).push(p.id)
              }
            })
            const duplicatePassages = Array.from(passageMap.entries())
              .filter(([_, ids]: [string, string[]]) => ids.length > 1)
            if (duplicatePassages.length > 0) {
              console.warn("⚠️ Duplicate passages detected!", duplicatePassages)
            }
          }
          
          setTest(testData)
          if (testData.duration) {
            setTimeLeft(testData.duration * 60)
          }
        }
      } catch (error) {
        console.error("Error loading test:", error)
      } finally {
        setLoading(false)
      }
    }

    fetchTest()
  }, [testId])

  // timer effect - ARRÊTÉ quand timerStopped est true
  useEffect(() => {
    if (!testStarted || timeLeft === null || timerStopped) return

    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev === null || prev <= 0) {
          handleSubmitTest()
          return 0
        }
        return prev - 1
      })
    }, 1000)

    return () => clearInterval(timer)
  }, [testStarted, timeLeft, timerStopped])

  // time warning
  useEffect(() => {
    if (timeLeft !== null && timeLeft <= 300 && timeLeft > 0) {
      setTimeWarning(true)
    } else {
      setTimeWarning(false)
    }
  }, [timeLeft])

  const handleAnswerChange = (questionId: string, answer: string) => {
    console.log("Answer changed:", { questionId, answer, currentAnswers: answers })

    // track history
    setAnswerHistory((prev) => {
      const history = prev[questionId] || []
      const currentAnswer = answers[questionId]
      if (currentAnswer && currentAnswer !== answer) {
        return { ...prev, [questionId]: [...history, currentAnswer] }
      }
      return prev
    })

    setAnswers((prev) => ({ ...prev, [questionId]: answer }))
  }

  // option eliminator
  // save draft (localStorage + optional backend)
  const saveDraftAnswers = async () => {
    if (!testId || !testStarted) return
    try {
      localStorage.setItem(
        `test-draft-${testId}`,
        JSON.stringify({
          answers,
          annotations,
          timestamp: new Date().toISOString(),
        })
      )

      // Backend draft save disabled - endpoint doesn't exist
      // Drafts are already saved to localStorage which is sufficient
      // const attemptId = localStorage.getItem(`test-attempt-${testId}`)
      // if (attemptId) {
      //   await apiClient
      //     .put(`/tests/${testId}/draft`, {
      //       attemptId,
      //       answers,
      //     })
      //     .catch((error: any) => {
      //       // Silently ignore 404 and other backend draft errors
      //       // Drafts are already saved to localStorage
      //       if (error?.response?.status !== 404) {
      //         console.warn('Draft save failed (non-critical):', error)
      //       }
      //     })
      // }

      setLastSaved(new Date())
    } catch (error) {
      console.error("Error saving draft:", error)
    }
  }

  // load draft on mount (after testStarted)
  useEffect(() => {
    if (!testId || !testStarted) return

    const draftData = localStorage.getItem(`test-draft-${testId}`)
    if (draftData) {
      try {
        const draft = JSON.parse(draftData)
        if (draft.answers) setAnswers(draft.answers)
        if (draft.annotations) setAnnotations(draft.annotations)
      } catch (error) {
        console.error("Error loading draft:", error)
      }
    }
  }, [testId, testStarted])

  // autosave interval - sauvegarde plus fréquente (toutes les 10 secondes)
  useEffect(() => {
    if (!testStarted || !testId) return

    const interval = setInterval(() => {
      saveDraftAnswers()
    }, 10000) // Sauvegarde toutes les 10 secondes au lieu de 30

    return () => clearInterval(interval)
  }, [testStarted, testId, answers, annotations])

  // Protection contre rafraîchissement et navigation
  useEffect(() => {
    if (!testStarted) return

    // Sauvegarder l'état du test dans localStorage
    const testState = {
      testId,
      testStarted: true,
      startTime: testStartTime?.toISOString(),
      timeLeft,
      answers,
      annotations,
      currentQuestionIndex,
      attemptId
    }
    localStorage.setItem(`test-state-${testId}`, JSON.stringify(testState))

    // Protection contre navigation/fermeture
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      // Sauvegarder avant de quitter
      saveDraftAnswers()
      
      // Avertir l'utilisateur
      e.preventDefault()
      e.returnValue = t(
        "Vous êtes en train de passer un test. Si vous quittez cette page, votre progression sera sauvegardée mais vous ne pourrez pas continuer le test.",
        "You are taking a test. If you leave this page, your progress will be saved but you won't be able to continue the test."
      )
      return e.returnValue
    }

    // Protection contre rafraîchissement (F5, Ctrl+R, etc.)
    const handleKeyDown = (e: KeyboardEvent) => {
      // Bloquer F5 et Ctrl+R
      if (e.key === 'F5' || (e.ctrlKey && e.key === 'r')) {
        e.preventDefault()
        alert(t(
          "Le rafraîchissement n'est pas autorisé pendant un test. Vos réponses sont sauvegardées automatiquement.",
          "Refreshing is not allowed during a test. Your answers are automatically saved."
        ))
        return false
      }
      // Bloquer Ctrl+Shift+R (hard refresh)
      if (e.ctrlKey && e.shiftKey && e.key === 'R') {
        e.preventDefault()
        return false
      }
    }

    // window.addEventListener('beforeunload', handleBeforeUnload)
    // window.addEventListener('keydown', handleKeyDown)

    // return () => {
    //   window.removeEventListener('beforeunload', handleBeforeUnload)
    //   window.removeEventListener('keydown', handleKeyDown)
    // }
  }, [testStarted, testId, testStartTime, timeLeft, answers, annotations, currentQuestionIndex, attemptId])

  // Restauration du test après rafraîchissement (si autorisé)
  useEffect(() => {
    if (!testId || testStarted) return

    const savedState = localStorage.getItem(`test-state-${testId}`)
    if (savedState) {
      try {
        const state = JSON.parse(savedState)
        if (state.testStarted && state.startTime) {
          // Vérifier si le test a été commencé récemment (moins de 24h)
          const startTime = new Date(state.startTime)
          const now = new Date()
          const hoursElapsed = (now.getTime() - startTime.getTime()) / (1000 * 60 * 60)
          
          if (hoursElapsed < 24) {
            // Restaurer l'état
            setTestStarted(true)
            setTestStartTime(startTime)
            setTimeLeft(state.timeLeft)
            setAnswers(state.answers || {})
            setAnnotations(state.annotations || {})
            setCurrentQuestionIndex(state.currentQuestionIndex || 0)
            if (state.attemptId) setAttemptId(state.attemptId)
            
            // Calculer le temps restant basé sur le temps écoulé
            if (test?.duration && state.timeLeft) {
              const elapsedSeconds = Math.floor((now.getTime() - startTime.getTime()) / 1000)
              const totalSeconds = test.duration * 60
              const remaining = Math.max(0, totalSeconds - elapsedSeconds)
              setTimeLeft(remaining)
            }
          } else {
            // Test trop ancien, nettoyer
            localStorage.removeItem(`test-state-${testId}`)
            localStorage.removeItem(`test-draft-${testId}`)
          }
        }
      } catch (error) {
        console.error('Error restoring test state:', error)
      }
    }
  }, [testId, test])

  // Removed per-writing-task timers - using main test timer only

  const toggleMarkForReview = (questionId: string) => {
    setMarkedForReview((prev) => {
      const next = new Set(prev)
      if (next.has(questionId)) next.delete(questionId)
      else next.add(questionId)
      return next
    })
  }

  const getQuestionStatus = (index: number) => {
    const question = test?.questions[index]
    if (!question) return "unanswered"
    const hasAnswer = answers[question.id]
    const isMarked = markedForReview.has(question.id)

    if (hasAnswer && isMarked) return "answered-marked"
    if (hasAnswer) return "answered"
    if (isMarked) return "marked"
    return "unanswered"
  }


  const startTest = async () => {
    try {
      // Créer l'attempt avant de démarrer
      const startResponse = await apiClient.post(`/tests/${testId}/start`)
      if ((startResponse as any).success) {
        const newAttemptId = (startResponse as any).data.attemptId
        setAttemptId(newAttemptId)
        localStorage.setItem(`test-attempt-${testId}`, newAttemptId)
        
        // Démarrer le test avec l'heure de début
        setTestStartTime(new Date())
        setTestStarted(true)
        
        // Sauvegarder l'état initial
        const testState = {
          testId,
          testStarted: true,
          startTime: new Date().toISOString(),
          timeLeft: test?.duration ? test.duration * 60 : null,
          answers: {},
          annotations: {},
          currentQuestionIndex: 0,
          attemptId: newAttemptId
        }
        localStorage.setItem(`test-state-${testId}`, JSON.stringify(testState))
      }
    } catch (error) {
      console.error('Error starting test:', error)
      alert(t(
        "Erreur lors du démarrage du test. Veuillez réessayer.",
        "Error starting test. Please try again."
      ))
    }
  }

  const formatTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    const secs = seconds % 60

    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, "0")}:${secs
        .toString()
        .padStart(2, "0")}`
    }
    return `${minutes}:${secs.toString().padStart(2, "0")}`
  }

  const handleSubmitTest = () => {
    // ARRÊTER LE TIMER immédiatement
    setTimerStopped(true)
    setShowReviewScreen(true)
  }

  const confirmSubmitTest = async () => {
    try {
      setSubmitting(true)
      setShowReviewScreen(false)
      
      // S'assurer que le timer est arrêté
      setTimerStopped(true)

      if (test && test.category === "WRITING") {
        for (const question of test.questions) {
          if (question.minWords && question.maxWords) {
            const answer = answers[question.id] || ""
            const wordCount = countWords(answer)
            if (wordCount < question.minWords) {
              alert(
                `Question ${test.questions.indexOf(question) + 1}: Minimum ${
                  question.minWords
                } mots requis. Vous avez écrit ${wordCount} mots.`
              )
              setSubmitting(false)
              setTimerStopped(false) // Réactiver le timer si on annule
              return
            }
            if (wordCount > question.maxWords) {
              alert(
                `Question ${test.questions.indexOf(question) + 1}: Maximum ${
                  question.maxWords
                } mots autorisés. Vous avez écrit ${wordCount} mots.`
              )
              setSubmitting(false)
              setTimerStopped(false) // Réactiver le timer si on annule
              return
            }
          }
        }
      }

      // Utiliser l'attemptId existant ou en créer un nouveau
      let finalAttemptId = attemptId
      if (!finalAttemptId) {
        const startResponse = await apiClient.post(`/tests/${testId}/start`)
        if ((startResponse as any).success) {
          finalAttemptId = (startResponse as any).data.attemptId
          setAttemptId(finalAttemptId)
        } else {
          throw new Error('Failed to start test attempt')
        }
      }

      // Calculer le temps exact pris par l'étudiant
      let timeSpent = 0
      if (testStartTime) {
        const endTime = new Date()
        timeSpent = Math.floor((endTime.getTime() - testStartTime.getTime()) / 1000) // en secondes
      } else if (test?.duration && timeLeft !== null) {
        // Fallback: calculer à partir du temps restant
        const totalTime = test.duration * 60
        timeSpent = totalTime - timeLeft
      }

      const answersToSubmit = Object.entries(answers).map(([questionId, answer]) => ({
        questionId,
        answer,
        timeSpent: 0 // Le temps par question n'est pas suivi individuellement pour l'instant
      }))

      console.log("Submitting answers:", {
        attemptId: finalAttemptId,
        answers: answersToSubmit,
        answersCount: answersToSubmit.length,
        answersDetails: answersToSubmit.map(a => ({ questionId: a.questionId, answer: a.answer, answerType: typeof a.answer, answerLength: a.answer?.length || 0 })),
        timeSpent, // Temps total en secondes
        timeSpentFormatted: `${Math.floor(timeSpent / 60)}:${(timeSpent % 60).toString().padStart(2, '0')}`
      })

      const response = await apiClient.post(`/tests/submit`, {
        attemptId: finalAttemptId,
        answers: answersToSubmit,
        timeSpent // Envoyer le temps exact
      })

      if ((response as any).success) {
        // Nettoyer toutes les sauvegardes locales
        localStorage.removeItem(`test-draft-${testId}`)
        localStorage.removeItem(`test-state-${testId}`)
        localStorage.removeItem(`test-attempt-${testId}`)
        
        // Show loading overlay before redirect
        setSubmitSuccess(true)
        console.log("Test submitted successfully, redirecting to:", `/tests/results/${finalAttemptId}`)
        
        // Small delay to show loading animation
        setTimeout(() => {
          router.push(`/tests/results/${finalAttemptId}`)
        }, 1500)
      }
    } catch (error: any) {
      console.error("Error submitting test:", error)
      // Réactiver le timer en cas d'erreur
      setTimerStopped(false)
      alert(t(
        "Erreur lors de la soumission du test. Veuillez réessayer. Vos réponses sont sauvegardées.",
        "Error submitting test. Please try again. Your answers are saved."
      ))
    } finally {
      setSubmitting(false)
    }
  }

  // Submission success loading overlay - shows 3-dot animation before redirect
  // This must come BEFORE the loading check to take precedence
  if (submitSuccess) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-emerald-50">
        <div className="text-center">
          <div className="flex flex-col items-center justify-center gap-6">
            <div className="flex space-x-2">
              <div className="w-4 h-4 bg-emerald-600 rounded-full animate-bounce [animation-delay:0ms]" />
              <div className="w-4 h-4 bg-emerald-600 rounded-full animate-bounce [animation-delay:150ms]" />
              <div className="w-4 h-4 bg-emerald-600 rounded-full animate-bounce [animation-delay:300ms]" />
            </div>
            <div className="space-y-2">
              <p className="text-gray-800 font-semibold text-lg">{t("Correction en cours...", "Grading in progress...")}</p>
              <p className="text-gray-600 text-sm">{t("Vos reponses sont en cours d'evaluation", "Your answers are being evaluated")}</p>
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-emerald-600/20 border-t-emerald-600 rounded-full animate-spin mx-auto mb-4" />
          <p>{t("Chargement du test...", "Loading test...")}</p>
        </div>
      </div>
    )
  }

  if (!test) {
    console.log("No test data available")
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <p className="text-lg text-muted-foreground mb-4">
            {t("Test non trouvé", "Test not found")}
          </p>
          <Button onClick={() => router.back()}>{t("Retour", "Back")}</Button>
        </div>
      </div>
    )
  }

  if (!test.questions || test.questions.length === 0) {
    console.log("No questions available:", { questions: test.questions, testId: test.id })
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <p className="text-lg text-muted-foreground mb-4">
            {t("Ce test n'a pas encore de questions", "This test has no questions yet")}
          </p>
          <p className="text-sm text-muted-foreground mb-4">
            {t(
              "Veuillez contacter l'administrateur pour ajouter des questions à ce test",
              "Please contact the administrator to add questions to this test"
            )}
          </p>
          <Button onClick={() => router.back()}>{t("Retour", "Back")}</Button>
        </div>
      </div>
    )
  }

  const currentQuestion = test.questions[currentQuestionIndex] || test.questions[0]
  const isCurrentWritingQuestion =
    test.category === "WRITING" ||
    currentQuestion.type === "essay" ||
    currentQuestion.type === "short-answer"
  const currentWritingAnswer = answers[currentQuestion.id] || ""
  const currentWritingWordCount = isCurrentWritingQuestion
    ? countWords(currentWritingAnswer)
    : 0

  const hasStrictWordLimits =
    test.category === "WRITING" &&
    typeof currentQuestion.minWords === "number" &&
    typeof currentQuestion.maxWords === "number" &&
    currentQuestion.minWords > 0 &&
    currentQuestion.maxWords > 0

  const isWritingWordCountInvalid =
    isCurrentWritingQuestion &&
    hasStrictWordLimits &&
    (currentWritingWordCount < (currentQuestion.minWords as number) ||
      currentWritingWordCount > (currentQuestion.maxWords as number))

  const preventAdvancingDueToWritingLimits = isWritingWordCountInvalid

  // derived word-count validation message
  let writingWordCountMessage: React.ReactNode = null
  if (
    test.category === "WRITING" &&
    currentQuestion.minWords &&
    currentQuestion.maxWords
  ) {
    const wc = countWords(answers[currentQuestion.id] || "")
    if (wc < currentQuestion.minWords) {
      writingWordCountMessage = (
        <span className="text-orange-600 text-xs font-medium">
          Minimum {currentQuestion.minWords} mots requis
        </span>
      )
    } else if (wc > currentQuestion.maxWords) {
      writingWordCountMessage = (
        <span className="text-red-600 text-xs font-medium">
          Maximum {currentQuestion.maxWords} mots autorisés
        </span>
      )
    } else {
      writingWordCountMessage = (
        <span className="text-green-600 text-xs font-medium">
          Nombre de mots valide
        </span>
      )
    }
  }


  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-white border-b border-gray-200">
        <div className="px-6 py-3">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-4">
              <div>
                <h1 className="text-lg font-semibold text-gray-900">
                  {t("Section 1, Module 1", "Section 1, Module 1")}: {test.title}
                </h1>
                <button className="text-sm text-gray-600 hover:text-gray-900 flex items-center gap-1 mt-1">
                  {t("Directions", "Directions")}
                  <ChevronDown className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex flex-col items-center">
              {timeLeft !== null && testStarted && showTimer && (
                <>
                  <div
                    className={`text-2xl font-semibold ${
                      timeWarning ? "text-red-600" : "text-gray-900"
                    }`}
                  >
                    {formatTime(timeLeft)}
                  </div>
                  <button
                    onClick={() => setShowTimer(false)}
                    className="text-xs text-gray-600 hover:text-gray-900 mt-1"
                  >
                    {t("Masquer", "Masquer")}
                  </button>
                </>
              )}
              {!showTimer && (
                <button
                  onClick={() => setShowTimer(true)}
                  className="text-xs text-gray-600 hover:text-gray-900"
                >
                  {t("Afficher le timer", "Afficher le timer")}
                </button>
              )}
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => setLineReaderActive(!lineReaderActive)}
                className={`text-sm flex items-center gap-1 transition-colors ${
                  lineReaderActive
                    ? "text-blue-600 font-semibold"
                    : "text-gray-600 hover:text-gray-900"
                }`}
                title="Ligne par ligne"
              >
                <BookOpen className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Progress bar */}
          <div className="flex gap-1 h-1">
            {test.questions.map((_, index) => {
              const status = getQuestionStatus(index)
              let bgColor = "bg-gray-300"
              if (status === "answered") bgColor = "bg-blue-500"
              else if (status === "marked") bgColor = "bg-yellow-500"
              else if (status === "answered-marked") bgColor = "bg-green-500"

              return (
                <div
                  key={index}
                  className={`flex-1 ${bgColor} rounded-full`}
                  style={{ height: "4px" }}
                />
              )
            })}
          </div>
        </div>
      </header>

      {/* Main */}
      <div className="max-w-7xl mx-auto px-4 py-8">
        {!testStarted ? (
          <div className="max-w-4xl mx-auto">
            <Card className="p-8 text-center">
              <div className="mb-6">
                <h1 className="text-3xl font-bold mb-4">{test.title}</h1>
                <p className="text-lg text-muted-foreground mb-6">{test.description}</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                  <Clock className="h-8 w-8 mx-auto mb-2 text-blue-600" />
                  <h3 className="font-semibold mb-1">{t("Durée", "Duration")}</h3>
                  <p className="text-sm text-muted-foreground">
                    {test.duration
                      ? `${test.duration} ${t("minutes", "minutes")}`
                      : t("Pas de limite de temps", "No time limit")}
                  </p>
                </div>

                <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg">
                  <CheckCircle className="h-8 w-8 mx-auto mb-2 text-green-600" />
                  <h3 className="font-semibold mb-1">{t("Questions", "Questions")}</h3>
                  <p className="text-sm text-muted-foreground">
                    {test.questions.length} {t("questions", "questions")}
                  </p>
                </div>

                <div className="p-4 bg-purple-50 dark:bg-purple-900/20 rounded-lg">
                  <AlertTriangle className="h-8 w-8 mx-auto mb-2 text-purple-600" />
                  <h3 className="font-semibold mb-1">{t("Instructions", "Instructions")}</h3>
                  <p className="text-sm text-muted-foreground">
                    {t(
                      "Lisez attentivement chaque question",
                      "Read each question carefully"
                    )}
                  </p>
                </div>
              </div>

              <Button
                onClick={startTest}
                size="lg"
                className="bg-green-600 hover:bg-green-700 text-white px-8 py-3"
              >
                <CheckCircle className="h-5 w-5 mr-2" />
                {t("Commencer le test", "Start the test")}
              </Button>
            </Card>
          </div>
        ) : (
          <div className="flex h-[calc(100vh-120px)]">
            {/* Left pane (passage / media) */}
            <div className="flex-1 border-r border-gray-200 overflow-y-auto bg-white">
              <div className="p-6">
                {/* Test-level PDF for READING */}
                {test.fileUrl && test.category === "READING" && (
                  <div className="mb-6">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-sm font-semibold text-gray-900">
                        Document à lire (Compréhension écrite)
                      </h3>
                      <button className="text-gray-600 hover:text-gray-900">
                        <Type className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="border border-gray-200 rounded-lg overflow-hidden bg-gray-50">
                      <iframe
                        src={`${test.fileUrl}#toolbar=1`}
                        className="w-full h-[600px]"
                        title="Reading comprehension document"
                        style={{ border: "none" }}
                      />
                    </div>
                    <p className="text-xs text-gray-500 mt-2">
                      Lisez attentivement le document ci-dessus, puis répondez aux questions
                      à droite.
                    </p>
                  </div>
                )}

                {/* Question-level PDF for WRITING */}
                {currentQuestion?.fileUrl && test.category === "WRITING" && (
                  <div className="mb-6">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-sm font-semibold text-gray-900">
                        Document de référence
                      </h3>
                    </div>
                    <div className="border border-gray-200 rounded-lg overflow-hidden bg-gray-50">
                      <iframe
                        src={`${currentQuestion.fileUrl}#toolbar=1`}
                        className="w-full h-[400px]"
                        title="Writing reference document"
                        style={{ border: "none" }}
                      />
                    </div>
                  </div>
                )}

                {/* Media (audio/video/images) */}
                {(currentQuestion.audioUrl ||
                  currentQuestion.videoUrl ||
                  currentQuestion.imageUrl) && (
                  <div className="mb-6 space-y-4">
                    {currentQuestion.audioUrl && (
                      <div className="bg-gray-50 rounded-lg p-4">
                        <div className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-300">
                          Audio - écoutez attentivement (une seule fois)
                        </div>
                        <audio
                          src={currentQuestion.audioUrl}
                          controls
                          className="w-full"
                          onPlay={() => {
                            if (!audioPlayed.has(currentQuestion.id)) {
                              setAudioPlayed(
                                (prev) => new Set(prev).add(currentQuestion.id)
                              )
                            }
                          }}
                          onEnded={() => {
                            if (!audioPlayed.has(currentQuestion.id)) {
                              setAudioPlayed(
                                (prev) => new Set(prev).add(currentQuestion.id)
                              )
                            }
                          }}
                        />
                        {audioPlayed.has(currentQuestion.id) && (
                          <p className="mt-2 text-xs text-gray-500 dark:text-gray-400 italic">
                            Audio déjà écouté - pas de réécoute possible.
                          </p>
                        )}
                      </div>
                    )}
                    {currentQuestion.videoUrl && (
                      <div className="bg-gray-50 rounded-lg p-4">
                        <div className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-300">
                          Vidéo - regardez attentivement (une seule fois)
                        </div>
                        <video
                          src={currentQuestion.videoUrl}
                          controls
                          className="w-full rounded-lg"
                          onPlay={() => {
                            if (!videoPlayed.has(currentQuestion.id)) {
                              setVideoPlayed(
                                (prev) => new Set(prev).add(currentQuestion.id)
                              )
                            }
                          }}
                          onEnded={() => {
                            if (!videoPlayed.has(currentQuestion.id)) {
                              setVideoPlayed(
                                (prev) => new Set(prev).add(currentQuestion.id)
                              )
                            }
                          }}
                        />
                        {videoPlayed.has(currentQuestion.id) && (
                          <p className="mt-2 text-xs text-gray-500 dark:text-gray-400 italic">
                            Vidéo déjà regardée - pas de relecture possible.
                          </p>
                        )}
                      </div>
                    )}
                    {currentQuestion.imageUrl && (
                      <img
                        src={currentQuestion.imageUrl}
                        alt="Question"
                        className="max-w-full h-auto rounded-lg"
                      />
                    )}
                  </div>
                )}

                {/* Passage display for ALL questions that have a passage */}
                {currentQuestion.passage && (
                  <div className="mb-6">
                    <div className="mb-3 flex items-center justify-between pb-2 border-b border-gray-200 dark:border-gray-700">
                      <div className="flex items-center space-x-2">
                        <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300">
                          Passage
                        </h4>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setLineReaderActive(!lineReaderActive)}
                          className={`px-3 py-1.5 text-xs rounded border transition-colors ${
                            lineReaderActive
                              ? "bg-gray-900 text-white border-gray-900"
                              : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
                          }`}
                          title="Ligne par ligne"
                        >
                          Ligne par ligne
                        </button>

                        {getTotalPassagePages(currentQuestion.passage) > 1 && (
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() =>
                                setPassagePage((prev) => Math.max(1, prev - 1))
                              }
                              disabled={passagePage === 1}
                              className="px-2 py-1 text-sm bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              <ChevronLeft className="h-4 w-4" />
                            </button>
                            <span className="text-xs text-gray-600 dark:text-gray-400 px-2">
                              {passagePage} / {getTotalPassagePages(currentQuestion.passage)}
                            </span>
                            <button
                              onClick={() =>
                                setPassagePage((prev) =>
                                  Math.min(
                                    getTotalPassagePages(currentQuestion.passage),
                                    prev + 1
                                  )
                                )
                              }
                              disabled={
                                passagePage ===
                                getTotalPassagePages(currentQuestion.passage)
                              }
                              className="px-2 py-1 text-sm bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              <ChevronRight className="h-4 w-4" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                    <div
                      className={`p-5 bg-gray-50 dark:bg-gray-900/50 rounded border border-gray-200 dark:border-gray-700 max-h-[600px] overflow-y-auto ${
                        lineReaderActive ? "line-reader-active" : ""
                      }`}
                    >
                      <p className="text-sm leading-relaxed whitespace-pre-wrap text-gray-900 dark:text-gray-100">
                        {getPassagePage(currentQuestion.passage, passagePage)
                          .split("\n")
                          .map((line, idx) => (
                            <span
                              key={idx}
                              className={`block mb-1.5 transition-colors ${
                                lineReaderActive && currentLineIndex === idx
                                  ? "bg-yellow-200 dark:bg-yellow-900 px-2 py-1 rounded"
                                  : lineReaderActive
                                  ? "hover:bg-yellow-100 dark:hover:bg-yellow-900/50 px-1 rounded cursor-pointer"
                                  : ""
                              }`}
                              onMouseEnter={() =>
                                lineReaderActive && setCurrentLineIndex(idx)
                              }
                              onClick={() =>
                                lineReaderActive && setCurrentLineIndex(idx)
                              }
                            >
                              {line || "\u00A0"}
                            </span>
                          ))}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Right pane (question + answers) */}
            <div className="flex-1 overflow-y-auto bg-white relative">
              <div className="p-6 pb-32">
                {/* Section header */}
                {currentQuestion.section &&
                  (currentQuestionIndex === 0 ||
                    test.questions[currentQuestionIndex - 1]?.section !==
                      currentQuestion.section) && (
                    <div className="mb-6 pb-4 border-b-2 border-blue-500">
                      <div className="bg-blue-50 dark:bg-blue-900/20 px-4 py-3 rounded-lg border border-blue-200 dark:border-blue-800">
                        <h3 className="text-lg font-bold text-blue-900 dark:text-blue-100">
                          {currentQuestion.section}
                        </h3>
                      </div>
                    </div>
                  )}

                {/* Question header */}
                <div className="flex items-center justify-between mb-6 pb-4 border-b border-gray-200">
                  <div className="flex items-center gap-3">
                    <div className="bg-gray-900 text-white w-8 h-8 rounded flex items-center justify-center font-semibold text-sm">
                      {currentQuestionIndex + 1}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => toggleMarkForReview(currentQuestion.id)}
                        className={`flex items-center gap-2 px-3 py-1.5 rounded text-sm transition-colors ${
                          markedForReview.has(currentQuestion.id)
                            ? "bg-red-50 text-red-700 border border-red-200"
                            : "text-gray-600 hover:bg-gray-50 border border-gray-200"
                        }`}
                      >
                        <Flag
                          className={`h-4 w-4 ${
                            markedForReview.has(currentQuestion.id)
                              ? "fill-red-600 text-red-600"
                              : ""
                          }`}
                        />
                        Marquer pour révision
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button className="text-gray-600 hover:text-gray-900">
                      <Type className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Question prompt */}
                <div className="mb-6">
                  <h2 className="text-base font-medium text-gray-900 mb-4">
                    {test.category === "WRITING" && currentQuestion.writingType ? (
                      <div className="space-y-2">
                        <div className="p-3 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
                          <p className="text-sm font-semibold text-green-900 dark:text-green-100 mb-1">
                            Expression écrite -{" "}
                            {currentQuestion.writingType === "article"
                              ? "Article"
                              : currentQuestion.writingType === "essay"
                              ? "Essai"
                              : "Lettre"}
                          </p>
                          <p className="text-sm text-gray-800 dark:text-gray-200">
                            {currentQuestion.questionText ||
                              currentQuestion.text ||
                              "Écrivez votre texte en vous basant sur le passage fourni."}
                          </p>
                          {currentQuestion.minWords && currentQuestion.maxWords && (
                            <p className="text-xs text-gray-600 dark:text-gray-400 mt-2">
                              Longueur requise: {currentQuestion.minWords}-
                              {currentQuestion.maxWords} mots
                            </p>
                          )}
                        </div>
                      </div>
                    ) : currentQuestion.type === "multiple-choice" ? (
                      <div>
                        <p className="text-base font-medium text-gray-900 mb-3">
                          {currentQuestion.text || currentQuestion.questionText}
                        </p>
                        <p className="text-sm text-gray-600">
                          Sélectionnez la réponse correcte parmi les options suivantes :
                        </p>
                      </div>
                    ) : currentQuestion.type === "oral" ||
                      currentQuestion.type === "expression_orale" ||
                      test.category === "ORAL" ? (
                      <div className="space-y-3">
                        <div className="p-4 bg-purple-50 dark:bg-purple-900/20 rounded-lg border border-purple-200 dark:border-purple-800">
                          <p className="text-sm font-semibold text-purple-900 dark:text-purple-100 mb-2">
                            Sujet d'expression orale
                          </p>
                          <p className="text-base text-gray-800 dark:text-gray-200">
                            {currentQuestion.text ||
                              currentQuestion.questionText ||
                              "Sujet d'expression orale"}
                          </p>
                        </div>
                        <p className="text-sm text-gray-600 dark:text-gray-400">
                          Enregistrez votre réponse audio sur ce sujet. Votre réponse sera
                          évaluée par un expert selon les critères TCF/TEF.
                        </p>
                      </div>
                    ) : (
                      currentQuestion.text || currentQuestion.questionText
                    )}
                  </h2>
                </div>

                {/* Answer area */}
                <div className="space-y-3">
                  {/* Multiple choice */}
                  {currentQuestion.type === "multiple-choice" &&
                    currentQuestion.options && (
                      <>
                        {currentQuestion.options.map((option, idx) => {
                          const optionLabels = ["A", "B", "C", "D", "E", "F"]
                          const isSelected = answers[currentQuestion.id] === idx.toString()
                          const hasChanged =
                            (answerHistory[currentQuestion.id] || []).length > 0

                          return (
                            <button
                              key={idx}
                              onClick={() =>
                                handleAnswerChange(currentQuestion.id, idx.toString())
                              }
                              className={`w-full text-left flex items-start gap-4 p-4 rounded-lg border-2 transition-all ${
                                isSelected
                                  ? "border-blue-500 bg-blue-50"
                                  : "border-gray-200 hover:border-gray-300 hover:bg-gray-50"
                              }`}
                            >
                              <div
                                className={`flex-shrink-0 w-6 h-6 rounded-full border-2 flex items-center justify-center ${
                                  isSelected
                                    ? "border-blue-500 bg-blue-500"
                                    : "border-gray-400"
                                }`}
                              >
                                {isSelected && (
                                  <div className="w-2 h-2 rounded-full bg-white" />
                                )}
                              </div>
                              <div className="flex-1">
                                <span className="font-medium text-gray-900 mr-2">
                                  ({optionLabels[idx]})
                                </span>
                                <span className="text-gray-700">
                                  {option
                                    .replace(/\s*✓\s*/g, '') // Remove checkmarks
                                    .replace(/^[A-F]\)\s*/i, '') // Remove leading "A) ", "B) ", etc.
                                    .trim()}
                                </span>
                              </div>
                            </button>
                          )
                        })}
                      </>
                    )}

                  {/* True/False */}
                  {currentQuestion.type === "true-false" && (
                    <div className="space-y-3">
                      {[
                        { value: "true", label: t("Vrai", "True"), color: "green" },
                        { value: "false", label: t("Faux", "False"), color: "red" },
                      ].map((option) => {
                        const isSelected = answers[currentQuestion.id] === option.value
                        return (
                          <button
                            key={option.value}
                            onClick={() =>
                              handleAnswerChange(currentQuestion.id, option.value)
                            }
                            className={`w-full text-left flex items-start gap-4 p-4 rounded-lg border-2 transition-all ${
                              isSelected
                                ? `border-${option.color}-500 bg-${option.color}-50`
                                : "border-gray-200 hover:border-gray-300 hover:bg-gray-50"
                            }`}
                          >
                            <div
                              className={`flex-shrink-0 w-6 h-6 rounded-full border-2 flex items-center justify-center ${
                                isSelected
                                  ? `border-${option.color}-500 bg-${option.color}-500`
                                  : "border-gray-400"
                              }`}
                            >
                              {isSelected && (
                                <div className="w-2 h-2 rounded-full bg-white" />
                              )}
                            </div>
                            <span className="font-medium text-gray-900">
                              {option.label}
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  )}

                  {/* Oral (audio recording) */}
                  {(currentQuestion.type === "oral" ||
                    currentQuestion.type === "expression_orale" ||
                    test.category === "ORAL") && (
                    <div className="space-y-4">
                      <div className="p-4 bg-purple-50 dark:bg-purple-900/20 rounded-lg border-2 border-purple-200 dark:border-purple-800">
                        <div className="mb-3 flex items-center space-x-2">
                          <Volume2 className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                          <h4 className="text-sm font-semibold text-purple-900 dark:text-purple-100">
                            Expression orale - enregistrez votre réponse
                          </h4>
                        </div>
                        <p className="text-xs text-purple-700 dark:text-purple-300 mb-4">
                          {test.duration
                            ? `Durée maximale: ${test.duration} minutes`
                            : "Enregistrez votre réponse audio sur le sujet donné."}
                        </p>
                        <AudioRecorder
                          onRecordingComplete={async (blob) => {
                            try {
                              const formData = new FormData()
                              formData.append("file", blob, "recording.webm")
                              formData.append("category", "TEST")
                              formData.append(
                                "title",
                                `Expression_Orale_${currentQuestion.id}`
                              )

                              const uploadResponse = await apiClient.post(
                                "/upload",
                                formData,
                                {
                                  headers: { "Content-Type": "multipart/form-data" },
                                }
                              )

                              if (
                                (uploadResponse as any).success &&
                                (uploadResponse as any).data?.url
                              ) {
                                const audioUrl = (uploadResponse as any).data.url

                                const transcriptionResponse = await apiClient.post(
                                  "/ai/transcription",
                                  {
                                    videoUrl: audioUrl,
                                    lessonTitle:
                                      currentQuestion.questionText || "Expression Orale",
                                    courseTitle: test.title,
                                  }
                                )

                                const trData: any = transcriptionResponse as any
                                const transcription =
                                  trData?.data?.transcription || trData?.transcription || ""

                                // store transcription and audio url
                                handleAnswerChange(
                                  currentQuestion.id,
                                  `${transcription}|AUDIO_URL:${audioUrl}`
                                )
                              }
                            } catch (error) {
                              console.error(
                                "Error uploading/transcribing audio:",
                                error
                              )
                            }
                          }}
                          maxDuration={test.duration ? test.duration * 60 : 300}
                        />
                        {answers[currentQuestion.id] &&
                          !answers[currentQuestion.id].includes("AUDIO_URL:") && (
                            <div className="mt-3 p-3 bg-white dark:bg-gray-800 rounded border border-purple-200 dark:border-purple-800">
                              <p className="text-xs text-gray-600 dark:text-gray-400 mb-1">
                                Transcription:
                              </p>
                              <p className="text-sm text-gray-800 dark:text-gray-200">
                                {answers[currentQuestion.id].split("|")[0]}
                              </p>
                            </div>
                          )}
                      </div>
                    </div>
                  )}

                  {/* Fill-in-the-blank questions */}
                  {currentQuestion.type === "fill-in-the-blank" && (
                    <div className="space-y-4">
                      {currentQuestion.passage && (
                        <div className="mb-4 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border-2 border-blue-200 dark:border-blue-800">
                          <div className="mb-2 flex items-center space-x-2">
                            <BookOpen className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                            <h4 className="text-sm font-semibold text-blue-900 dark:text-blue-100">
                              Passage à lire
                            </h4>
                          </div>
                          <div
                            className={`p-3 bg-white dark:bg-gray-800 rounded border border-blue-100 dark:border-blue-900 max-h-[300px] overflow-y-auto ${
                              lineReaderActive ? "line-reader-active" : ""
                            }`}
                          >
                            <p
                              className={`text-sm leading-relaxed whitespace-pre-wrap text-gray-800 dark:text-gray-200 ${
                                lineReaderActive ? "line-reader-text" : ""
                              }`}
                              data-line-reader={lineReaderActive}
                            >
                              {currentQuestion.passage.split("\n").map((line, idx) => (
                                <span
                                  key={idx}
                                  className={`block mb-1 ${
                                    lineReaderActive && currentLineIndex === idx
                                      ? "bg-yellow-200 dark:bg-yellow-900 px-2 py-1 rounded"
                                      : ""
                                  }`}
                                  onMouseEnter={() =>
                                    lineReaderActive && setCurrentLineIndex(idx)
                                  }
                                >
                                  {line}
                                </span>
                              ))}
                            </p>
                          </div>
                        </div>
                      )}
                      <div className="space-y-2">
                        <Label className="text-sm font-medium text-gray-900 dark:text-gray-100">
                          Complétez avec le mot ou le groupe de mots approprié :
                        </Label>
                        <Input
                          type="text"
                          placeholder="Tapez votre réponse ici..."
                          value={answers[currentQuestion.id] || ""}
                          onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                            handleAnswerChange(currentQuestion.id, e.target.value)
                          }
                          className="border-2 border-gray-200 focus:border-blue-500 rounded-lg p-3 text-base"
                        />
                        <p className="text-xs text-gray-600 dark:text-gray-400">
                          Référez-vous au passage ci-dessus pour trouver la réponse correcte.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Written / short answer - Only show for non-MCQ questions */}
                  {(currentQuestion.type === "short-answer" ||
                    currentQuestion.type === "essay" ||
                    (test.category === "WRITING" && currentQuestion.type !== "multiple-choice" && currentQuestion.type !== "fill-in-the-blank")) && (
                    <div className="space-y-4">
                      {test.category === "WRITING" && currentQuestion.writingType && (
                        <div className="text-sm text-gray-600 dark:text-gray-400">
                          Type d'écriture: <span className="font-semibold text-gray-900 dark:text-gray-100">
                            {currentQuestion.writingType === "article"
                              ? "Article"
                              : currentQuestion.writingType === "essay"
                              ? "Essai"
                              : "Lettre"}
                          </span>
                        </div>
                      )}

                      <div className="relative">
                        <Textarea
                          placeholder={
                            test.category === "WRITING"
                              ? t(
                                  "Écrivez votre texte ici (article, essai ou lettre)...",
                                  "Write your text here (article, essay or letter)..."
                                )
                              : t(
                                  "Écrivez votre réponse ici...",
                                  "Write your answer here..."
                                )
                          }
                          value={answers[currentQuestion.id] || ""}
                          onChange={(e) =>
                            handleAnswerChange(currentQuestion.id, e.target.value)
                          }
                          className={`w-full border border-gray-300 dark:border-gray-600 focus:border-gray-400 dark:focus:border-gray-500 focus:ring-2 focus:ring-gray-200 dark:focus:ring-gray-700 resize-none rounded p-5 text-base leading-relaxed bg-white dark:bg-gray-800 ${
                            test.category === "WRITING" ? "min-h-[550px]" : "min-h-48"
                          }`}
                          spellCheck
                        />
                        {showAnnotationPanel && (
                          <div className="absolute top-2 right-2 bg-white border border-gray-200 rounded-lg shadow-lg p-2 z-10">
                            <div className="flex flex-col gap-2">
                              <button
                                onClick={() => {
                                  const selection = window.getSelection()
                                  if (selection && selection.toString()) {
                                    const questionId = currentQuestion.id
                                    const newAnnotation = {
                                      type: "highlight",
                                      text: selection.toString(),
                                      start: selection.anchorOffset,
                                      end: selection.focusOffset,
                                      timestamp: new Date().toISOString(),
                                    }
                                    setAnnotations((prev) => ({
                                      ...prev,
                                      [questionId]: [
                                        ...(prev[questionId] || []),
                                        newAnnotation,
                                      ],
                                    }))
                                  }
                                }}
                                className="px-3 py-1.5 text-sm bg-yellow-100 hover:bg-yellow-200 rounded text-yellow-900"
                              >
                                {t("Surligner", "Highlight")}
                              </button>
                              <button
                                onClick={() => {
                                  const selection = window.getSelection()
                                  if (selection && selection.toString()) {
                                    const noteText = window.prompt(
                                      t("Ajouter une note:", "Add a note:"),
                                      ""
                                    )
                                    if (noteText) {
                                      const questionId = currentQuestion.id
                                      const newAnnotation = {
                                        type: "note",
                                        text: selection.toString(),
                                        note: noteText,
                                        timestamp: new Date().toISOString(),
                                      }
                                      setAnnotations((prev) => ({
                                        ...prev,
                                        [questionId]: [
                                          ...(prev[questionId] || []),
                                          newAnnotation,
                                        ],
                                      }))
                                    }
                                  }
                                }}
                                className="px-3 py-1.5 text-sm bg-blue-100 hover:bg-blue-200 rounded text-blue-900"
                              >
                                {t("Note", "Note")}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Word count display - always visible for writing questions */}
                      {(test.category === "WRITING" || currentQuestion.type === "essay" || currentQuestion.type === "short-answer") && (
                        <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-700">
                          <div className="flex items-center gap-6 text-sm">
                            <div className="flex items-center gap-2">
                              <span className="text-gray-600 dark:text-gray-400">Mots:</span>
                              <span
                                className={(() => {
                                  const wordCount = countWords(
                                    answers[currentQuestion.id] || ""
                                  )
                                  const minWords = currentQuestion.minWords || 0
                                  const maxWords =
                                    currentQuestion.maxWords || Number.POSITIVE_INFINITY
                                  if (test.category === "WRITING" && minWords > 0 && maxWords < Number.POSITIVE_INFINITY) {
                                    if (wordCount < minWords) {
                                      return "text-orange-600 font-semibold"
                                    } else if (wordCount > maxWords) {
                                      return "text-red-600 font-semibold"
                                    } else {
                                      return "text-green-600 font-semibold"
                                    }
                                  }
                                  return "text-gray-900 dark:text-gray-100 font-semibold"
                                })()}
                              >
                                {countWords(answers[currentQuestion.id] || "")}
                              </span>
                              {test.category === "WRITING" &&
                                currentQuestion.minWords &&
                                currentQuestion.maxWords && (
                                  <span className="text-gray-500 dark:text-gray-400 text-xs">
                                    ({currentQuestion.minWords}-{currentQuestion.maxWords})
                                  </span>
                                )}
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-gray-600 dark:text-gray-400">Caractères:</span>
                              <span className="text-gray-900 dark:text-gray-100 font-semibold">
                                {(answers[currentQuestion.id] || "").length}
                              </span>
                            </div>
                            {writingWordCountMessage && (
                              <div className="ml-auto">
                                {writingWordCountMessage}
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Bottom navigation */}
        {testStarted && !loading && !submitting && (
          <footer className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 z-40">
            <div className="px-6 py-3 flex items-center justify-between">
              <button
                onClick={() => setShowQuestionList(!showQuestionList)}
                className="flex items-center gap-2 px-4 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors"
              >
                <span className="font-semibold">
                  {t("Question", "Question")} {currentQuestionIndex + 1}{" "}
                  {t("of", "of")} {test.questions.length}
                </span>
                {showQuestionList ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </button>

              <div className="flex items-center gap-3">
                <Button
                  variant="outline"
                  onClick={() =>
                    setCurrentQuestionIndex((prev) => Math.max(0, prev - 1))
                  }
                  disabled={currentQuestionIndex === 0}
                  className="border-gray-300"
                >
                  <ChevronLeft className="h-4 w-4 mr-2" />
                  Précédent
                </Button>
                {currentQuestionIndex === test.questions.length - 1 ? (
                  <Button
                    onClick={handleSubmitTest}
                    disabled={submitting || preventAdvancingDueToWritingLimits}
                    className="bg-blue-600 hover:bg-blue-700 text-white"
                  >
                    {submitting ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                        Envoi en cours...
                      </>
                    ) : (
                      <>
                        <Send className="h-4 w-4 mr-2" />
                        Soumettre
                      </>
                    )}
                  </Button>
                ) : (
                  <Button
                    onClick={() =>
                      setCurrentQuestionIndex((prev) =>
                        Math.min(test.questions.length - 1, prev + 1)
                      )
                    }
                    disabled={preventAdvancingDueToWritingLimits}
                    className="bg-blue-600 hover:bg-blue-700 text-white"
                  >
                    Suivant
                    <ChevronRight className="h-4 w-4 ml-2" />
                  </Button>
                )}
              </div>
            </div>

            {preventAdvancingDueToWritingLimits && (
              <p className="px-6 pb-3 text-xs text-red-600 text-right">
                {t(
                  "Respectez la plage de mots indiquée pour cette tâche avant de continuer.",
                  "Please stay within the required word count for this task before continuing."
                )}
              </p>
            )}

            {showQuestionList && (
              <div className="border-t border-gray-200 bg-gray-50 p-4 max-h-64 overflow-y-auto">
                <div className="grid grid-cols-10 gap-2">
                  {test.questions.map((q, idx) => {
                    const status = getQuestionStatus(idx)
                    let bgColor = "bg-gray-200 text-gray-700"
                    if (status === "answered") bgColor = "bg-blue-500 text-white"
                    else if (status === "marked") bgColor = "bg-yellow-500 text-white"
                    else if (status === "answered-marked")
                      bgColor = "bg-green-500 text-white"

                    return (
                      <button
                        key={q.id}
                        onClick={() => {
                          setCurrentQuestionIndex(idx)
                          setShowQuestionList(false)
                        }}
                        className={`w-10 h-10 rounded-lg font-semibold text-sm transition-all ${
                          idx === currentQuestionIndex
                            ? "ring-2 ring-blue-600 ring-offset-2"
                            : ""
                        } ${bgColor} hover:opacity-80`}
                      >
                        {idx + 1}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
          </footer>
        )}
      </div>

      {/* Review screen */}
      {showReviewScreen && test && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 overflow-y-auto p-4">
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-2xl max-w-3xl w-full max-h-[90vh] overflow-hidden flex flex-col">
            {/* Header */}
            <div className="px-6 py-5 border-b border-gray-200 dark:border-gray-700">
              <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100">
                {t("Révision avant soumission", "Review before submission")}
              </h2>
              <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                {t(
                  "Vérifiez vos réponses avant de soumettre le test.",
                  "Review your answers before submitting the test."
                )}
              </p>
            </div>

            {/* Content */}
            <div className="px-6 py-5 overflow-y-auto flex-1">
              {/* Summary Stats */}
              <div className="grid grid-cols-3 gap-3 mb-6">
                <div className="p-4 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg">
                  <div className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-1">
                    {
                      Object.keys(answers).filter(
                        (qId) => answers[qId] && answers[qId].trim() !== ""
                      ).length
                    }
                  </div>
                  <div className="text-sm text-gray-600 dark:text-gray-400">
                    {t("Répondues", "Answered")}
                  </div>
                </div>
                <div className="p-4 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg">
                  <div className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-1">
                    {markedForReview.size}
                  </div>
                  <div className="text-sm text-gray-600 dark:text-gray-400">
                    {t("Marquées pour révision", "Marked for review")}
                  </div>
                </div>
                <div className="p-4 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg">
                  <div className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-1">
                    {test.questions.length -
                      Object.keys(answers).filter(
                        (qId) => answers[qId] && answers[qId].trim() !== ""
                      ).length}
                  </div>
                  <div className="text-sm text-gray-600 dark:text-gray-400">
                    {t("Non répondues", "Not answered")}
                  </div>
                </div>
              </div>

              {/* Questions List */}
              <div>
                <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100 mb-3">
                  {t("Questions:", "Questions:")}
                </h3>
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {test.questions.map((q, idx) => {
                    const hasAnswer = answers[q.id] && answers[q.id].trim() !== ""
                    const isMarked = markedForReview.has(q.id)
                    return (
                      <div
                        key={q.id}
                        className={`p-3 rounded border cursor-pointer transition-all hover:shadow-sm ${
                          hasAnswer
                            ? isMarked
                              ? "border-yellow-300 bg-yellow-50/50 dark:bg-yellow-900/10"
                              : "border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/50"
                            : "border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800"
                        }`}
                        onClick={() => {
                          setCurrentQuestionIndex(idx)
                          setShowReviewScreen(false)
                        }}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3 flex-1 min-w-0">
                            <span className="text-sm font-medium text-gray-700 dark:text-gray-300 flex-shrink-0">
                              Q{idx + 1}
                            </span>
                            <span className="text-sm text-gray-600 dark:text-gray-400 truncate">
                              {q.text || q.questionText || "Question"}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 flex-shrink-0 ml-3">
                            {hasAnswer && !isMarked && (
                              <CheckCircle className="h-4 w-4 text-green-600" />
                            )}
                            {isMarked && (
                              <Flag className="h-4 w-4 text-yellow-600 fill-yellow-600" />
                            )}
                            {!hasAnswer && (
                              <AlertTriangle className="h-4 w-4 text-gray-400" />
                            )}
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-4 border-t border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/50 flex gap-3">
              <Button
                variant="outline"
                onClick={() => setShowReviewScreen(false)}
                className="flex-1 border-gray-300 dark:border-gray-600"
              >
                {t("Retour au test", "Back to test")}
              </Button>
              <Button
                onClick={confirmSubmitTest}
                disabled={submitting}
                className="flex-1 bg-gray-900 hover:bg-gray-800 text-white"
              >
                {submitting ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                    {t("Soumission...", "Submitting...")}
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4 mr-2" />
                    {t("Confirmer la soumission", "Confirm submission")}
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm end dialog */}
      {showConfirmEnd && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <Card className="p-6 max-w-sm">
            <h2 className="text-lg font-semibold mb-4">
              {t("Terminer le test?", "End test?")}
            </h2>
            <p className="text-muted-foreground mb-6">
              {t(
                "Êtes-vous sûr de vouloir terminer le test? Vos réponses seront perdues.",
                "Are you sure you want to end the test? Your answers will be lost."
              )}
            </p>
            <div className="flex gap-3">
              <Button
                variant="outline"
                onClick={() => setShowConfirmEnd(false)}
                className="flex-1"
              >
                {t("Continuer", "Continue")}
              </Button>
              <Button
                variant="destructive"
                onClick={() => router.back()}
                className="flex-1"
              >
                {t("Terminer", "End")}
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  )
}
